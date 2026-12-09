import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  Check,
  ExternalLink,
  Handshake,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  computeKeyFingerprint,
  decryptE2eeMessage,
  getOrCreateUserE2eeIdentity,
  type StoredE2eeIdentity,
} from '../lib/e2ee';
import {
  ensureDealerPublishedPublicKey,
  markConversationRead,
  sendEncryptedChatMessage,
  subscribeConversationMessages,
  subscribeConversationsForRole,
  type DealerLead,
  type EncryptedConversation,
  type EncryptedMessageRecord,
} from '../lib/firebase';
import {
  decodeChatPayload,
  deriveNegotiationState,
  encodeChatPayload,
  formatPkrAmount,
  getPayloadPreviewText,
  parsePkrFromLabel,
  type EncryptedChatPayload,
} from '../lib/negotiation';

interface EncryptedInboxViewProps {
  uid: string;
  role: 'dealer' | 'buyer';
  leads?: DealerLead[];
  onMarkLeadRead?: (leadId: string) => Promise<void> | void;
  initialConversationId?: string;
}

type SelectedItem =
  | { kind: 'conversation'; id: string }
  | { kind: 'lead'; id: string }
  | null;

interface DecryptedMessageItem {
  record: EncryptedMessageRecord;
  payload: EncryptedChatPayload;
  decryptFailed: boolean;
}

function formatClockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return formatClockTime(ms);
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function EncryptedInboxView({
  uid,
  role,
  leads = [],
  onMarkLeadRead,
  initialConversationId,
}: EncryptedInboxViewProps) {
  const [identity, setIdentity] = useState<StoredE2eeIdentity | null>(null);
  const [conversations, setConversations] = useState<EncryptedConversation[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  const [filterMode, setFilterMode] = useState<'all' | 'encrypted' | 'leads'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selected, setSelected] = useState<SelectedItem>(
    initialConversationId ? { kind: 'conversation', id: initialConversationId } : null
  );

  const [messages, setMessages] = useState<EncryptedMessageRecord[]>([]);
  const [decryptedMessages, setDecryptedMessages] = useState<DecryptedMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [showKeyDetails, setShowKeyDetails] = useState(false);
  const [peerFingerprint, setPeerFingerprint] = useState('');

  // Inline price negotiation form state
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [offerAmountInput, setOfferAmountInput] = useState('');
  const [offerNoteInput, setOfferNoteInput] = useState('');
  const [mobilePane, setMobilePane] = useState<'list' | 'thread'>(
    initialConversationId ? 'thread' : 'list'
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize local E2EE keypair (and publish dealer key if dealer)
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const id =
          role === 'dealer'
            ? await ensureDealerPublishedPublicKey(uid)
            : await getOrCreateUserE2eeIdentity(uid);
        if (active) setIdentity(id);
      } catch (err) {
        console.error('Failed to initialize encryption identity:', err);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [uid, role]);

  // Subscribe to conversations in real time
  useEffect(() => {
    setLoadingThreads(true);
    const unsub = subscribeConversationsForRole(
      uid,
      role,
      (items) => {
        setConversations(items);
        setLoadingThreads(false);
      },
      (err) => {
        console.error('Could not load conversations:', err);
        setLoadingThreads(false);
      }
    );
    return unsub;
  }, [uid, role]);

  // Decrypt thread last-message previews client-side
  useEffect(() => {
    if (!identity || conversations.length === 0) {
      setPreviews({});
      return;
    }
    let active = true;
    const run = async () => {
      const next: Record<string, string> = {};
      await Promise.all(
        conversations.map(async (conv) => {
          if (!conv.lastMessageCiphertext || !conv.lastMessageIv) {
            next[conv.id] = 'Encrypted thread started';
            return;
          }
          const peerKey = role === 'dealer' ? conv.buyerPublicKey : conv.dealerPublicKey;
          try {
            const raw = await decryptE2eeMessage(
              conv.lastMessageCiphertext,
              conv.lastMessageIv,
              identity.privateKeyJwk,
              peerKey
            );
            next[conv.id] = getPayloadPreviewText(decodeChatPayload(raw));
          } catch {
            next[conv.id] = 'Encrypted message (other device key)';
          }
        })
      );
      if (active) setPreviews(next);
    };
    void run();
    return () => {
      active = false;
    };
  }, [identity, conversations, role]);

  // Auto-select first thread if nothing selected
  useEffect(() => {
    if (selected) return;
    if (conversations.length > 0) {
      setSelected({ kind: 'conversation', id: conversations[0].id });
    } else if (role === 'dealer' && leads.length > 0) {
      setSelected({ kind: 'lead', id: leads[0].id });
    }
  }, [selected, conversations, leads, role]);

  const activeConversation = useMemo(
    () =>
      selected?.kind === 'conversation'
        ? conversations.find((c) => c.id === selected.id) || null
        : null,
    [selected, conversations]
  );

  const activeLead = useMemo(
    () =>
      selected?.kind === 'lead'
        ? leads.find((l) => l.id === selected.id) || null
        : null,
    [selected, leads]
  );

  // Reset offer composer when changing threads
  useEffect(() => {
    setShowOfferForm(false);
    setOfferAmountInput('');
    setOfferNoteInput('');
    setSendError('');
  }, [activeConversation?.id]);

  // Compute counterparty safety fingerprint when conversation changes
  useEffect(() => {
    if (!activeConversation) {
      setPeerFingerprint('');
      return;
    }
    let active = true;
    const peerKey =
      role === 'dealer'
        ? activeConversation.buyerPublicKey
        : activeConversation.dealerPublicKey;
    computeKeyFingerprint(peerKey)
      .then((fp) => {
        if (active) setPeerFingerprint(fp);
      })
      .catch(() => {
        if (active) setPeerFingerprint('');
      });
    return () => {
      active = false;
    };
  }, [activeConversation, role]);

  // Subscribe to messages for active conversation
  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      setDecryptedMessages([]);
      return;
    }
    setLoadingMessages(true);
    const unsub = subscribeConversationMessages(
      activeConversation.id,
      (items) => {
        setMessages(items);
        setLoadingMessages(false);
      },
      (err) => {
        console.error('Could not load conversation messages:', err);
        setLoadingMessages(false);
      }
    );
    return unsub;
  }, [activeConversation?.id]);

  // Mark active conversation read when unread count > 0
  useEffect(() => {
    if (!activeConversation) return;
    const unreadCount =
      role === 'dealer'
        ? activeConversation.unreadByDealer
        : activeConversation.unreadByBuyer;
    if (unreadCount > 0) {
      void markConversationRead(activeConversation.id, role).catch((err) =>
        console.error('Could not mark conversation read:', err)
      );
    }
  }, [
    activeConversation?.id,
    activeConversation?.unreadByDealer,
    activeConversation?.unreadByBuyer,
    role,
  ]);

  // Decrypt all messages in active thread client-side
  useEffect(() => {
    if (!identity || messages.length === 0) {
      setDecryptedMessages([]);
      return;
    }
    let active = true;
    const decryptAll = async () => {
      const results: DecryptedMessageItem[] = await Promise.all(
        messages.map(async (msg) => {
          const peerKey =
            msg.senderId === uid ? msg.recipientPublicKey : msg.senderPublicKey;
          try {
            const rawPlaintext = await decryptE2eeMessage(
              msg.ciphertext,
              msg.iv,
              identity.privateKeyJwk,
              peerKey
            );
            return {
              record: msg,
              payload: decodeChatPayload(rawPlaintext),
              decryptFailed: false,
            };
          } catch {
            return {
              record: msg,
              payload: {
                kind: 'text',
                text: 'Encrypted with an earlier device key — cannot be decrypted on this device.',
              },
              decryptFailed: true,
            };
          }
        })
      );
      if (active) setDecryptedMessages(results);
    };
    void decryptAll();
    return () => {
      active = false;
    };
  }, [identity, messages, uid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [decryptedMessages.length]);

  const parsedAsking = useMemo(
    () =>
      parsePkrFromLabel(activeConversation?.listingPriceLabel || ''),
    [activeConversation?.listingPriceLabel]
  );

  const negotiation = useMemo(
    () =>
      deriveNegotiationState(
        decryptedMessages
          .filter((item) => !item.decryptFailed)
          .map((item) => ({
            id: item.record.id,
            senderRole: item.record.senderRole,
            payload: item.payload,
            createdAtMs: item.record.createdAtMs,
          }))
      ),
    [decryptedMessages]
  );

  const sendEncryptedPayload = async (payload: EncryptedChatPayload) => {
    if (!activeConversation || !identity || sending) return;
    const encoded = encodeChatPayload(payload);
    if (!encoded) return;

    setSendError('');
    setSending(true);
    try {
      await sendEncryptedChatMessage({
        conversation: activeConversation,
        senderId: uid,
        senderRole: role,
        plaintext: encoded,
        myIdentity: identity,
      });
    } catch (err) {
      console.error('Failed to send encrypted message:', err);
      setSendError('Could not send encrypted message. Please try again.');
      throw err;
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    try {
      await sendEncryptedPayload({ kind: 'text', text: clean });
      setDraft('');
    } catch {
      // error already handled in sendEncryptedPayload
    }
  };

  const openOfferComposer = (prefillAmount?: number | null) => {
    const baseAmount =
      prefillAmount ||
      negotiation.pendingOffer?.amount ||
      parsedAsking.amount ||
      0;
    if (baseAmount > 0 && !offerAmountInput) {
      setOfferAmountInput(String(baseAmount));
    }
    setShowOfferForm(true);
    setSendError('');
  };

  const parsedOfferNumeric = useMemo(() => {
    const num = Number(offerAmountInput.replace(/[^0-9.]/g, ''));
    return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
  }, [offerAmountInput]);

  const handleOfferSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (parsedOfferNumeric <= 0) {
      setSendError('Enter a valid price amount in PKR.');
      return;
    }
    const amountLabel = formatPkrAmount(parsedOfferNumeric, parsedAsking.isRent);
    try {
      await sendEncryptedPayload({
        kind: 'offer',
        amount: parsedOfferNumeric,
        amountLabel,
        note: offerNoteInput.trim() || undefined,
      });
      setOfferAmountInput('');
      setOfferNoteInput('');
      setShowOfferForm(false);
    } catch {
      // error already shown
    }
  };

  const handleAcceptOffer = async (offer: {
    id: string;
    amount: number;
    amountLabel: string;
  }) => {
    try {
      await sendEncryptedPayload({
        kind: 'accept',
        amount: offer.amount,
        amountLabel: offer.amountLabel,
        offerId: offer.id,
      });
      setShowOfferForm(false);
    } catch {
      // error already shown
    }
  };

  const handleDeclineOffer = async (offer: {
    id: string;
    amount: number;
    amountLabel: string;
  }) => {
    try {
      await sendEncryptedPayload({
        kind: 'decline',
        amount: offer.amount,
        amountLabel: offer.amountLabel,
        offerId: offer.id,
      });
    } catch {
      // error already shown
    }
  };

  const queryNorm = searchTerm.trim().toLowerCase();

  const filteredConversations = useMemo(() => {
    if (filterMode === 'leads') return [];
    return conversations.filter((c) => {
      if (!queryNorm) return true;
      const party = role === 'dealer' ? c.buyerName : c.dealerAgencyName;
      return `${party} ${c.listingTitle} ${c.listingCity}`
        .toLowerCase()
        .includes(queryNorm);
    });
  }, [conversations, filterMode, queryNorm, role]);

  const filteredLeads = useMemo(() => {
    if (role !== 'dealer' || filterMode === 'encrypted') return [];
    return leads.filter((l) => {
      if (!queryNorm) return true;
      return `${l.buyerName} ${l.buyerContact} ${l.listingTitle}`
        .toLowerCase()
        .includes(queryNorm);
    });
  }, [leads, role, filterMode, queryNorm]);

  const totalUnreadChats = conversations.reduce(
    (sum, c) => sum + (role === 'dealer' ? c.unreadByDealer : c.unreadByBuyer),
    0
  );
  const totalUnreadLeads =
    role === 'dealer' ? leads.filter((l) => l.status === 'unread').length : 0;

  return (
    <div className="max-w-[1080px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[22px] font-extrabold text-[#172c40] m-0 mb-1">
            {role === 'dealer' ? 'Messages & Inquiries' : 'My Messages'}
          </h1>
          <p className="text-[12px] text-[#64748b] m-0 flex flex-wrap items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#008e49]" aria-hidden="true" />
            <span>
              End-to-end encrypted buyer &amp; dealer inbox to chat and agree on property prices
            </span>
          </p>
        </div>
        {identity && (
          <div className="text-[11px] text-[#64748b] font-mono tabular-nums break-all">
            Key ID: <strong className="text-[#172c40]">{identity.fingerprint}</strong>
          </div>
        )}
      </div>

      <div className="bg-white border border-[#e5eae6] rounded-[12px] shadow-[0_2px_10px_rgba(21,32,51,0.03)] overflow-hidden grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] min-h-[540px] lg:min-h-[580px]">
        {/* Left Thread List */}
        <div
          className={`${
            mobilePane === 'list' ? 'flex' : 'hidden lg:flex'
          } border-b lg:border-b-0 lg:border-r border-[#edf0ed] flex-col bg-white min-w-0`}
        >
          <div className="p-3.5 border-b border-[#edf0ed] grid gap-2.5">
            {role === 'dealer' && (
              <div
                className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[#f1f5f3]"
                role="tablist"
                aria-label="Filter inbox"
              >
                {(
                  [
                    { key: 'all', label: `All (${conversations.length + leads.length})` },
                    { key: 'encrypted', label: `Chats (${conversations.length})` },
                    { key: 'leads', label: `Leads (${leads.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={filterMode === tab.key}
                    onClick={() => setFilterMode(tab.key)}
                    className={`py-1.5 px-2 rounded-[6px] text-[11px] font-bold transition-colors whitespace-nowrap ${
                      filterMode === tab.key
                        ? 'bg-white text-[#172c40] shadow-sm'
                        : 'text-[#64748b] hover:text-[#172c40]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  role === 'dealer'
                    ? 'Search customer or property…'
                    : 'Search agency or property…'
                }
                aria-label="Search messages"
                className="w-full h-9 pl-8 pr-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40] bg-[#f8faf9] focus:bg-white focus:outline-none focus:border-[#008e49]"
              />
            </div>

            {(totalUnreadChats > 0 || totalUnreadLeads > 0) && (
              <div className="text-[11px] font-semibold text-[#008e49] tabular-nums">
                {totalUnreadChats + totalUnreadLeads} unread{' '}
                {totalUnreadChats + totalUnreadLeads === 1 ? 'inquiry' : 'inquiries'}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto max-h-[480px] lg:max-h-[560px] divide-y divide-[#f1f5f3]">
            {loadingThreads ? (
              <div className="p-5 grid gap-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="animate-pulse grid gap-2 py-2">
                    <div className="h-3.5 w-1/2 bg-[#edf0ed] rounded" />
                    <div className="h-3 w-4/5 bg-[#f4f7f5] rounded" />
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 && filteredLeads.length === 0 ? (
              <div className="p-8 text-center text-[#64748b]">
                <MessageSquare
                  className="w-7 h-7 mx-auto mb-2.5 text-[#94a3b8]"
                  aria-hidden="true"
                />
                <p className="text-[13px] font-bold text-[#172c40] m-0 mb-1">
                  No inquiries yet
                </p>
                <p className="text-[12px] m-0 leading-relaxed">
                  {role === 'dealer'
                    ? 'Buyer inquiries, encrypted messages, and price offers on your listed properties will appear here.'
                    : 'Open any property listing to message the dealer and negotiate a final price.'}
                </p>
              </div>
            ) : (
              <>
                {filteredConversations.map((conv) => {
                  const isActive =
                    selected?.kind === 'conversation' && selected.id === conv.id;
                  const unreadCount =
                    role === 'dealer' ? conv.unreadByDealer : conv.unreadByBuyer;
                  const counterparty =
                    role === 'dealer' ? conv.buyerName : conv.dealerAgencyName;
                  const previewText =
                    previews[conv.id] || 'Decrypting preview…';

                  return (
                    <button
                      key={`conv-${conv.id}`}
                      type="button"
                      onClick={() => {
                        setSelected({ kind: 'conversation', id: conv.id });
                        setMobilePane('thread');
                        setSendError('');
                      }}
                      className={`w-full text-left p-3.5 transition-colors flex flex-col gap-1 border-0 ${
                        isActive
                          ? 'bg-[#ecfaf1]'
                          : 'bg-white hover:bg-[#f8faf9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Lock
                            className="w-3 h-3 text-[#008e49] shrink-0"
                            aria-hidden="true"
                          />
                          <strong
                            className={`text-[13px] truncate ${
                              unreadCount > 0 ? 'text-[#0b3d26]' : 'text-[#172c40]'
                            }`}
                          >
                            {counterparty}
                          </strong>
                        </span>
                        <span className="text-[11px] text-[#64748b] tabular-nums shrink-0">
                          {formatShortDate(conv.updatedAtMs)}
                        </span>
                      </div>

                      <div className="text-[11px] font-semibold text-[#00783d] truncate w-full">
                        {conv.listingTitle}
                      </div>

                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-[12px] text-[#64748b] truncate">
                          {previewText}
                        </span>
                        {unreadCount > 0 && (
                          <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#008e49] text-white text-[10px] font-extrabold grid place-items-center tabular-nums">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}

                {filteredLeads.map((lead) => {
                  const isActive =
                    selected?.kind === 'lead' && selected.id === lead.id;
                  return (
                    <button
                      key={`lead-${lead.id}`}
                      type="button"
                      onClick={() => {
                        setSelected({ kind: 'lead', id: lead.id });
                        setMobilePane('thread');
                      }}
                      className={`w-full text-left p-3.5 transition-colors flex flex-col gap-1 border-0 ${
                        isActive
                          ? 'bg-[#f1f6ff]'
                          : 'bg-white hover:bg-[#f8faf9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Mail
                            className="w-3 h-3 text-[#2563eb] shrink-0"
                            aria-hidden="true"
                          />
                          <strong className="text-[13px] text-[#172c40] truncate">
                            {lead.buyerName}
                          </strong>
                        </span>
                        <span className="text-[11px] text-[#64748b] tabular-nums shrink-0">
                          {formatShortDate(lead.createdAtMs)}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[#334155] truncate w-full">
                        {lead.listingTitle}
                      </div>
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-[12px] text-[#64748b] truncate">
                          {lead.message || lead.buyerContact}
                        </span>
                        {lead.status === 'unread' && (
                          <span className="shrink-0 text-[10px] font-extrabold text-[#2563eb]">
                            New
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* Right Conversation / Inquiry & Price Negotiation Pane */}
        <div
          className={`${
            mobilePane === 'thread' ? 'flex' : 'hidden lg:flex'
          } flex-col bg-[#fafcfb] min-h-[500px] lg:min-h-[520px] min-w-0`}
        >
          {activeConversation ? (
            <>
              {/* Conversation & Price Decision Header */}
              <div className="bg-white border-b border-[#edf0ed]">
                <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setMobilePane('list')}
                      className="lg:hidden mb-2 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#00783d] bg-transparent border-0 p-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>All Conversations</span>
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-[#ecfaf1] text-[#008e49] text-[12px] font-extrabold grid place-items-center shrink-0">
                        {(role === 'dealer'
                          ? activeConversation.buyerName
                          : activeConversation.dealerAgencyName
                        )
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                      <h2 className="m-0 text-[15px] font-extrabold text-[#172c40] truncate">
                        {role === 'dealer'
                          ? activeConversation.buyerName
                          : activeConversation.dealerAgencyName}
                      </h2>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#64748b]">
                      <a
                        href={`#property/${encodeURIComponent(activeConversation.listingId)}`}
                        className="font-bold text-[#00783d] hover:underline inline-flex items-center gap-1"
                      >
                        <span>{activeConversation.listingTitle}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <span aria-hidden="true">·</span>
                      <span>{activeConversation.listingCity}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Asking: {activeConversation.listingPriceLabel}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowKeyDetails((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border border-[#cde8d6] bg-[#f4fbf6] hover:bg-[#e6f6ec] text-[#00783d] text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>End-to-End Encrypted</span>
                  </button>
                </div>

                {/* Price Negotiation & Decision Strip */}
                <div
                  className={`px-5 py-2.5 border-t border-[#edf0ed] flex flex-wrap items-center justify-between gap-3 ${
                    negotiation.agreedPrice
                      ? 'bg-[#eaf8ef]'
                      : negotiation.pendingOffer
                        ? 'bg-[#fffbeb]'
                        : 'bg-[#f8faf9]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
                    {negotiation.agreedPrice ? (
                      <div className="flex items-center gap-2 text-[#065f46]">
                        <BadgeCheck className="w-4 h-4 text-[#008e49] shrink-0" aria-hidden="true" />
                        <div className="text-[12px]">
                          <span className="font-bold mr-1.5">Agreed Price:</span>
                          <strong className="text-[14px] font-extrabold tabular-nums">
                            {negotiation.agreedPrice.amountLabel}
                          </strong>
                          <span className="ml-2 text-[11px] text-[#047857]">
                            (Confirmed by{' '}
                            {negotiation.agreedPrice.acceptedByRole === role
                              ? 'you'
                              : negotiation.agreedPrice.acceptedByRole === 'dealer'
                                ? 'dealer'
                                : 'buyer'}
                            )
                          </span>
                        </div>
                      </div>
                    ) : negotiation.pendingOffer ? (
                      <div className="flex items-center gap-2 text-[#172c40]">
                        <Handshake className="w-4 h-4 text-[#b45309] shrink-0" aria-hidden="true" />
                        <div className="text-[12px]">
                          <span className="font-bold text-[#92400e] mr-1.5">
                            {negotiation.pendingOffer.proposedByRole === 'buyer'
                              ? 'Buyer Offer:'
                              : 'Dealer Counter-Offer:'}
                          </span>
                          <strong className="text-[14px] font-extrabold tabular-nums">
                            {negotiation.pendingOffer.amountLabel}
                          </strong>
                          {negotiation.pendingOffer.proposedByRole === role && (
                            <span className="ml-2 text-[11px] text-[#78350f]">
                              · Waiting for response
                            </span>
                          )}
                        </div>
                      </div>
                    ) : negotiation.latestDeclined ? (
                      <div className="flex items-center gap-2 text-[#475569] text-[12px]">
                        <Banknote className="w-4 h-4 text-[#64748b] shrink-0" aria-hidden="true" />
                        <span>
                          Offer of{' '}
                          <strong className="tabular-nums text-[#172c40]">
                            {negotiation.latestDeclined.amountLabel}
                          </strong>{' '}
                          was declined · Propose a new price
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-[#475569] text-[12px]">
                        <Banknote className="w-4 h-4 text-[#008e49] shrink-0" aria-hidden="true" />
                        <span>
                          Asking{' '}
                          <strong className="tabular-nums text-[#172c40]">
                            {activeConversation.listingPriceLabel}
                          </strong>{' '}
                          · Negotiate and decide a final price here
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {negotiation.pendingOffer &&
                      negotiation.pendingOffer.proposedByRole !== role && (
                        <>
                          <button
                            type="button"
                            disabled={!identity || sending}
                            onClick={() => void handleAcceptOffer(negotiation.pendingOffer!)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] bg-[#008e49] hover:bg-[#00783d] disabled:opacity-50 text-white text-[11px] font-extrabold transition-colors whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Accept Price</span>
                          </button>
                          <button
                            type="button"
                            disabled={!identity || sending}
                            onClick={() => openOfferComposer(negotiation.pendingOffer?.amount)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] border border-[#cbd5e1] bg-white hover:bg-[#f8fafc] text-[#172c40] text-[11px] font-bold transition-colors whitespace-nowrap"
                          >
                            <span>Counter</span>
                          </button>
                          <button
                            type="button"
                            disabled={!identity || sending}
                            onClick={() => void handleDeclineOffer(negotiation.pendingOffer!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] border border-[#f1cfd4] bg-white hover:bg-[#fff2f4] text-[#bf3f4e] text-[11px] font-bold transition-colors whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Decline</span>
                          </button>
                        </>
                      )}

                    {(!negotiation.pendingOffer ||
                      negotiation.pendingOffer.proposedByRole === role) && (
                      <button
                        type="button"
                        disabled={!identity || sending}
                        onClick={() =>
                          showOfferForm
                            ? setShowOfferForm(false)
                            : openOfferComposer(
                                negotiation.agreedPrice?.amount ||
                                  negotiation.pendingOffer?.amount ||
                                  parsedAsking.amount
                              )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                          showOfferForm
                            ? 'border border-[#cbd5e1] bg-white text-[#475569]'
                            : negotiation.agreedPrice
                              ? 'border border-[#b9dec6] bg-white hover:bg-[#f4fbf6] text-[#00783d]'
                              : 'bg-[#172c40] hover:bg-[#243f59] text-white'
                        }`}
                      >
                        <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {showOfferForm
                            ? 'Close Price Form'
                            : negotiation.agreedPrice
                              ? 'Revise Price'
                              : negotiation.pendingOffer
                                ? 'Update Offer'
                                : role === 'buyer'
                                  ? 'Propose Price'
                                  : 'Send Price Quote'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Expandable Propose / Counter Price Form */}
                {showOfferForm && (
                  <form
                    onSubmit={handleOfferSubmit}
                    className="px-5 py-3.5 bg-[#f4fbf6] border-t border-[#d7ede0] grid gap-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] font-extrabold text-[#172c40]">
                        {negotiation.pendingOffer &&
                        negotiation.pendingOffer.proposedByRole !== role
                          ? 'Send Encrypted Counter-Offer'
                          : role === 'buyer'
                            ? 'Propose Your Offer Price'
                            : 'Send Encrypted Price Quote'}
                      </span>
                      {parsedAsking.amount && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-[#64748b] mr-1">Quick fill:</span>
                          {[
                            { label: 'Asking', factor: 1 },
                            { label: '-2%', factor: 0.98 },
                            { label: '-5%', factor: 0.95 },
                            { label: '-10%', factor: 0.9 },
                          ].map((preset) => {
                            const presetVal = Math.round(parsedAsking.amount! * preset.factor);
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => setOfferAmountInput(String(presetVal))}
                                className="px-2 py-0.5 rounded-[5px] border border-[#cbe6d4] bg-white hover:bg-[#ecfaf1] text-[10px] font-bold text-[#00783d] transition-colors"
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[185px_1fr_auto] gap-2 items-center">
                      <div>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-extrabold text-[#64748b]">
                            PKR
                          </span>
                          <input
                            type="number"
                            min={1000}
                            step={1000}
                            required
                            value={offerAmountInput}
                            onChange={(e) => setOfferAmountInput(e.target.value)}
                            placeholder="e.g. 42500000"
                            aria-label="Offer amount in PKR"
                            className="w-full h-9 pl-11 pr-2.5 border border-[#cbe6d4] rounded-[7px] bg-white text-[12px] font-bold text-[#172c40] tabular-nums focus:outline-none focus:border-[#008e49]"
                          />
                        </div>
                      </div>

                      <input
                        type="text"
                        maxLength={140}
                        value={offerNoteInput}
                        onChange={(e) => setOfferNoteInput(e.target.value)}
                        placeholder="Optional note (e.g. Ready for token payment this week)"
                        aria-label="Optional offer note"
                        className="w-full h-9 px-3 border border-[#cbe6d4] rounded-[7px] bg-white text-[12px] text-[#172c40] focus:outline-none focus:border-[#008e49]"
                      />

                      <button
                        type="submit"
                        disabled={!identity || sending || parsedOfferNumeric <= 0}
                        className="h-9 px-4 rounded-[7px] bg-[#008e49] hover:bg-[#00783d] disabled:opacity-50 text-white text-[11px] font-extrabold transition-colors whitespace-nowrap"
                      >
                        {sending ? 'Encrypting…' : 'Send Price Offer'}
                      </button>
                    </div>

                    {parsedOfferNumeric > 0 && (
                      <div className="text-[11px] text-[#00783d] font-semibold tabular-nums">
                        Formatted preview: {formatPkrAmount(parsedOfferNumeric, parsedAsking.isRent)}
                      </div>
                    )}
                  </form>
                )}

                {/* Expandable Cryptographic Verification Panel */}
                {showKeyDetails && (
                  <div className="px-5 py-3 bg-[#f3faf5] border-t border-[#d7ede0] text-[11px] text-[#1f3b2c] grid sm:grid-cols-2 gap-2">
                    <div>
                      <span className="font-bold block text-[#00783d]">
                        Cipher &amp; Key Exchange
                      </span>
                      <span className="font-mono">ECDH P-256 · AES-256-GCM</span>
                    </div>
                    <div>
                      <span className="font-bold block text-[#00783d]">
                        Verified Safety Fingerprints
                      </span>
                      <span className="font-mono tabular-nums block">
                        You: {identity?.fingerprint || 'Generating…'}
                      </span>
                      <span className="font-mono tabular-nums block">
                        Peer: {peerFingerprint || 'Computing…'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 md:p-5 space-y-3 min-h-[260px] max-h-[54dvh] lg:max-h-[400px]">
                <div className="text-center py-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748b]">
                    <KeyRound className="w-3 h-3 text-[#008e49]" aria-hidden="true" />
                    Messages and price offers are end-to-end encrypted on your device.
                  </span>
                </div>

                {loadingMessages ? (
                  <p className="text-center text-[12px] text-[#64748b] py-6">
                    Decrypting messages…
                  </p>
                ) : decryptedMessages.length === 0 ? (
                  <div className="text-center py-10 text-[#64748b]">
                    <p className="text-[13px] font-semibold text-[#172c40] m-0 mb-1">
                      Start the conversation
                    </p>
                    <p className="text-[12px] m-0 max-w-[38ch] mx-auto">
                      Send an encrypted message below or propose a price above to negotiate and agree on a deal.
                    </p>
                  </div>
                ) : (
                  decryptedMessages.map(({ record, payload, decryptFailed }) => {
                    const isMine = record.senderRole === role;

                    if (payload.kind === 'offer') {
                      const status = negotiation.offerOutcomes[record.id] || 'pending';
                      const canRespond = status === 'pending' && !isMine;
                      return (
                        <div
                          key={record.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`w-full max-w-[330px] rounded-[12px] p-3.5 border ${
                              isMine
                                ? 'bg-[#f4fbf6] border-[#bfe3cb]'
                                : 'bg-white border-[#e2e8f0]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#00783d]">
                                {record.senderRole === 'buyer'
                                  ? 'Buyer Price Offer'
                                  : 'Dealer Counter-Offer'}
                              </span>
                              <span
                                className={`text-[10px] font-bold ${
                                  status === 'accepted'
                                    ? 'text-[#008e49]'
                                    : status === 'declined'
                                      ? 'text-[#bf3f4e]'
                                      : status === 'superseded'
                                        ? 'text-[#94a3b8]'
                                        : 'text-[#b45309]'
                                }`}
                              >
                                {status === 'accepted'
                                  ? 'Accepted'
                                  : status === 'declined'
                                    ? 'Declined'
                                    : status === 'superseded'
                                      ? 'Updated'
                                      : 'Pending'}
                              </span>
                            </div>

                            <div className="text-[18px] font-extrabold text-[#172c40] tabular-nums">
                              {payload.amountLabel}
                            </div>

                            {payload.note && (
                              <p className="m-0 mt-1.5 text-[12px] text-[#475569] leading-relaxed">
                                {payload.note}
                              </p>
                            )}

                            {canRespond && (
                              <div className="mt-3 pt-2.5 border-t border-[#edf0ed] flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={!identity || sending}
                                  onClick={() =>
                                    void handleAcceptOffer({
                                      id: record.id,
                                      amount: payload.amount,
                                      amountLabel: payload.amountLabel,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#008e49] hover:bg-[#00783d] disabled:opacity-50 text-white text-[11px] font-extrabold transition-colors"
                                >
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  <span>Accept Price</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!identity || sending}
                                  onClick={() => openOfferComposer(payload.amount)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border border-[#dce2e8] bg-white hover:bg-[#f8fafc] text-[#172c40] text-[11px] font-bold transition-colors"
                                >
                                  <span>Counter</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!identity || sending}
                                  onClick={() =>
                                    void handleDeclineOffer({
                                      id: record.id,
                                      amount: payload.amount,
                                      amountLabel: payload.amountLabel,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border border-[#f1cfd4] bg-white hover:bg-[#fff2f4] text-[#bf3f4e] text-[11px] font-bold transition-colors"
                                >
                                  <span>Decline</span>
                                </button>
                              </div>
                            )}
                          </div>
                          <span className="mt-1 px-1 text-[10px] text-[#64748b] tabular-nums inline-flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>{formatClockTime(record.createdAtMs)}</span>
                          </span>
                        </div>
                      );
                    }

                    if (payload.kind === 'accept') {
                      return (
                        <div key={record.id} className="flex flex-col items-center py-1">
                          <div className="w-full max-w-[380px] rounded-[11px] px-4 py-3 bg-[#eaf8ef] border border-[#bde6cb] text-center">
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#00783d] mb-0.5">
                              <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                              <span>Final Price Agreed</span>
                            </div>
                            <div className="text-[17px] font-extrabold text-[#065f46] tabular-nums">
                              {payload.amountLabel}
                            </div>
                            <p className="m-0 mt-0.5 text-[11px] text-[#047857]">
                              Confirmed by{' '}
                              {record.senderRole === role
                                ? 'you'
                                : record.senderRole === 'dealer'
                                  ? activeConversation.dealerAgencyName
                                  : activeConversation.buyerName}{' '}
                              · {formatClockTime(record.createdAtMs)}
                            </p>
                          </div>
                        </div>
                      );
                    }

                    if (payload.kind === 'decline') {
                      return (
                        <div key={record.id} className="flex flex-col items-center py-1">
                          <div className="rounded-[9px] px-3.5 py-2 bg-[#fff7f8] border border-[#f2d4d8] text-[11px] text-[#9f2f3d] font-semibold tabular-nums">
                            {record.senderRole === role
                              ? 'You'
                              : record.senderRole === 'dealer'
                                ? 'Dealer'
                                : 'Buyer'}{' '}
                            declined offer of {payload.amountLabel} · {formatClockTime(record.createdAtMs)}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={record.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] sm:max-w-[72%] rounded-[12px] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                            isMine
                              ? 'bg-[#008e49] text-white'
                              : 'bg-white border border-[#e5eae6] text-[#172c40]'
                          } ${decryptFailed ? 'opacity-80 italic' : ''}`}
                        >
                          {payload.text}
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-[#64748b] tabular-nums inline-flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>{formatClockTime(record.createdAtMs)}</span>
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-3.5 bg-white border-t border-[#edf0ed]"
              >
                {sendError && (
                  <p role="alert" className="m-0 mb-2 text-[11px] font-semibold text-[#bf3f4e]">
                    {sendError}
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder={
                      identity
                        ? 'Write an end-to-end encrypted message or discuss terms…'
                        : 'Preparing encryption keys…'
                    }
                    aria-label="Encrypted message reply"
                    disabled={!identity || sending}
                    className="flex-1 min-h-[44px] max-h-[120px] px-3 py-2 border border-[#dce2e8] rounded-[8px] text-[13px] text-[#172c40] resize-y focus:outline-none focus:border-[#008e49]"
                  />
                  <button
                    type="button"
                    disabled={!identity || sending}
                    onClick={() =>
                      showOfferForm
                        ? setShowOfferForm(false)
                        : openOfferComposer(
                            negotiation.pendingOffer?.amount || parsedAsking.amount
                          )
                    }
                    title="Propose or counter a price"
                    className="h-[44px] px-3 rounded-[8px] border border-[#dce2e8] bg-[#f8faf9] hover:bg-[#ecfaf1] hover:border-[#b9dec6] text-[#172c40] text-[12px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Banknote className="w-4 h-4 text-[#008e49]" aria-hidden="true" />
                    <span className="hidden sm:inline">Offer Price</span>
                  </button>
                  <button
                    type="submit"
                    disabled={!identity || sending || !draft.trim()}
                    className="h-[44px] px-4 rounded-[8px] bg-[#00a854] hover:bg-[#008e49] disabled:opacity-50 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{sending ? 'Encrypting…' : 'Send'}</span>
                  </button>
                </div>
              </form>
            </>
          ) : activeLead ? (
            <div className="p-4 sm:p-6 flex-1 flex flex-col justify-between bg-white">
              <div>
                <button
                  type="button"
                  onClick={() => setMobilePane('list')}
                  className="lg:hidden mb-3 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#00783d] bg-transparent border-0 p-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>All Conversations</span>
                </button>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#edf0ed]">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-[#eef5ff] text-[#2563eb] grid place-items-center shrink-0">
                      <UserIcon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="m-0 text-[16px] font-extrabold text-[#172c40]">
                        {activeLead.buyerName}
                      </h2>
                      <p className="m-0 mt-0.5 text-[12px] text-[#64748b] tabular-nums">
                        Contact: <strong className="text-[#172c40]">{activeLead.buyerContact}</strong>
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#64748b] tabular-nums">
                    {new Date(activeLead.createdAtMs).toLocaleString()}
                  </span>
                </div>

                <div className="my-5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#7d8a99] mb-1">
                    Property Inquired
                  </span>
                  <a
                    href={`#property/${encodeURIComponent(activeLead.listingId)}`}
                    className="text-[14px] font-bold text-[#008e49] hover:underline inline-flex items-center gap-1.5"
                  >
                    <span>{activeLead.listingTitle}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>

                <div className="p-4 rounded-[10px] bg-[#f8faf9] border border-[#edf0ed]">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#7d8a99] mb-1.5">
                    Buyer Message
                  </span>
                  <p className="m-0 text-[13px] text-[#172c40] leading-relaxed whitespace-pre-wrap">
                    {activeLead.message || 'No additional message provided.'}
                  </p>
                </div>
              </div>

              <div className="pt-5 border-t border-[#edf0ed] flex flex-wrap items-center justify-between gap-3">
                <p className="m-0 text-[11px] text-[#64748b]">
                  Guest inquiry submitted without account login. Reach out directly via{' '}
                  <strong className="text-[#172c40]">{activeLead.buyerContact}</strong> to discuss pricing.
                </p>
                {activeLead.status === 'unread' && onMarkLeadRead ? (
                  <button
                    type="button"
                    onClick={() => onMarkLeadRead(activeLead.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-[#00a854] hover:bg-[#008e49] text-white text-[12px] font-extrabold transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mark as Read</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#008e49]">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Read</span>
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#64748b]">
              <Handshake className="w-9 h-9 mb-3 text-[#008e49]" aria-hidden="true" />
              <p className="text-[15px] font-extrabold text-[#172c40] m-0 mb-1.5">
                Buyer &amp; Dealer Negotiation Inbox
              </p>
              <p className="text-[12px] m-0 max-w-[38ch] leading-relaxed">
                Select an inquiry from the left to send end-to-end encrypted messages, propose offers, and agree on a final property price.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
