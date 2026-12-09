import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BadgeCheck,
  Banknote,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  ImageOff,
  Lock,
  MapPin,
  Play,
  Send,
  Share2,
  ShieldCheck,
  Video,
} from 'lucide-react';
import {
  PROJECTS,
  extractYouTubeId,
  getYouTubeThumbnail,
  type PropertyListing,
} from '../data/portalData';
import {
  decryptE2eeMessage,
  getOrCreateUserE2eeIdentity,
  type EcPublicKeyMap,
  type StoredE2eeIdentity,
} from '../lib/e2ee';
import {
  ensureEncryptedConversation,
  fetchBuyerListingConversation,
  fetchDealerPublicKey,
  markConversationRead,
  sendEncryptedChatMessage,
  signInDealerWithGoogle,
  submitDealerLead,
  subscribeConversationMessages,
  type EncryptedConversation,
  type EncryptedMessageRecord,
} from '../lib/firebase';
import {
  decodeChatPayload,
  deriveNegotiationState,
  encodeChatPayload,
  formatPkrAmount,
  parsePkrFromLabel,
  type EncryptedChatPayload,
} from '../lib/negotiation';

interface PropertyDetailViewProps {
  allListings: PropertyListing[];
  id: string;
  mode: 'property' | 'project';
  savedIds: string[];
  onToggleSave: (id: string) => void;
  user?: User | null;
}

type GalleryMediaItem =
  | { kind: 'image'; src: string; alt: string }
  | { kind: 'video'; videoId: string; url: string; thumbnail: string };

export function PropertyDetailView({
  allListings,
  id,
  mode,
  savedIds,
  onToggleSave,
  user = null,
}: PropertyDetailViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [failedThumbIndices, setFailedThumbIndices] = useState<Record<number, boolean>>({});
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (mode === 'project') {
    const project = PROJECTS.find((item) => item.slug === decodeURIComponent(id));
    if (!project) {
      return (
        <section className="min-h-[65vh] bg-[#f7f9f8] py-8 md:py-[38px]">
          <div className="w-[min(1180px,92%)] mx-auto">
            <div className="text-center bg-white border border-[#e5eae6] rounded-[10px] py-11 px-5 text-[#65758b]">
              <h2 className="text-[#172c40] text-[20px] font-extrabold m-0 mb-2">
                Project unavailable
              </h2>
              <p className="text-[13px] m-0 mb-5">
                This development could not be found in the available project data.
              </p>
              <a
                href="#projects"
                className="inline-block bg-[#008e49] hover:bg-[#00783d] text-white rounded-[7px] py-3 px-4 text-[12px] font-extrabold"
              >
                Back to projects
              </a>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section className="min-h-[65vh] bg-[#f7f9f8] py-7 md:py-[38px] pb-16">
        <div className="w-[min(1180px,92%)] mx-auto">
          <a
            href="#projects"
            className="text-[#00783d] text-[12px] font-extrabold hover:underline"
          >
            ← Back to new projects
          </a>

          <article className="mt-[18px] overflow-hidden bg-white border border-[#e5eae6] rounded-[13px] shadow-[0_8px_28px_rgba(24,44,63,0.04)]">
            <div className="h-[230px] sm:h-[320px] md:h-[clamp(280px,44vw,460px)] relative bg-[#e8ede9]">
              {!imgFailed ? (
                <img
                  src={project.image}
                  alt={project.alt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#6d7c72] text-[13px]">
                  <ImageOff className="w-6 h-6 opacity-70" aria-hidden="true" />
                  <span>Image not provided for this project</span>
                </div>
              )}
              <span className="absolute left-3.5 top-3.5 bg-[#008e49] text-white rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide">
                Booking Open
              </span>
            </div>

            <div className="p-5 md:p-[clamp(18px,4vw,34px)]">
              <div className="md:flex md:justify-between md:items-start gap-5">
                <div>
                  <h1 className="text-[22px] md:text-[30px] font-extrabold text-[#172c40] m-0 mb-2">
                    {project.name}
                  </h1>
                  <p className="flex items-center gap-1.5 m-0 text-[#64748b] text-[12px]">
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {project.city} · by {project.developer}
                    </span>
                  </p>
                </div>
                <strong className="block mt-2.5 md:mt-0 text-[19px] md:text-[22px] font-extrabold text-[#008e49] whitespace-nowrap tabular-nums">
                  Starting from {project.price}
                </strong>
              </div>

              <div className="flex flex-wrap gap-2.5 border-y border-[#edf0ed] py-3.5 my-[18px] text-[12px] text-[#26394c]">
                <span className="px-3 py-2 rounded-[6px] bg-[#f3f7f4] font-medium">
                  {project.propertyTypes}
                </span>
                <span className="px-3 py-2 rounded-[6px] bg-[#f3f7f4] font-medium">
                  {project.developer}
                </span>
                <span className="px-3 py-2 rounded-[6px] bg-[#f3f7f4] font-medium">
                  {project.city}
                </span>
              </div>

              <h2 className="text-[16px] font-extrabold text-[#172c40] m-0 mb-2">
                Development overview
              </h2>
              <p className="text-[#647487] text-[13px] leading-[1.8] m-0">
                {project.summary} Contact the developer directly to verify floor plans, payment
                schedules, and unit availability before booking.
              </p>
            </div>
          </article>
        </div>
      </section>
    );
  }

  const p = allListings.find((item) => item.id === decodeURIComponent(id));

  const mediaItems: GalleryMediaItem[] = useMemo(() => {
    if (!p) return [];
    const items: GalleryMediaItem[] = [];
    const photoUrls =
      p.images && p.images.length > 0 ? p.images : p.image ? [p.image] : [];
    for (const src of photoUrls) {
      if (src) {
        items.push({ kind: 'image', src, alt: p.alt || p.title });
      }
    }
    for (const url of p.youtubeLinks || []) {
      const videoId = extractYouTubeId(url);
      if (videoId) {
        items.push({
          kind: 'video',
          videoId,
          url,
          thumbnail: getYouTubeThumbnail(videoId),
        });
      }
    }
    return items;
  }, [p]);

  if (!p) {
    return (
      <section className="min-h-[65vh] bg-[#f7f9f8] py-10 md:py-[38px]">
        <div className="w-[min(1180px,92%)] mx-auto">
          <div className="text-center bg-white border border-[#e5eae6] rounded-[10px] py-11 px-5 text-[#65758b]">
            <h2 className="text-[#172c40] text-[20px] font-extrabold m-0 mb-2">
              Property unavailable
            </h2>
            <p className="text-[13px] m-0 mb-5">
              This listing could not be found in the available property data.
            </p>
            <a
              href="#properties"
              className="inline-block bg-[#008e49] hover:bg-[#00783d] text-white rounded-[7px] py-3 px-4 text-[12px] font-extrabold"
            >
              Browse properties
            </a>
          </div>
        </div>
      </section>
    );
  }

  const saved = savedIds.includes(p.id);
  const safeIdx = Math.min(activeMediaIdx, Math.max(0, mediaItems.length - 1));
  const activeItem = mediaItems[safeIdx];
  const nonEmbeddableYoutubeLinks = (p.youtubeLinks || []).filter(
    (url) => !extractYouTubeId(url)
  );

  const selectMedia = (idx: number) => {
    setImgFailed(false);
    setActiveMediaIdx(idx);
  };

  return (
    <section className="min-h-[65vh] bg-[#f7f9f8] py-7 md:py-[38px] pb-16">
      <div className="w-[min(1180px,92%)] mx-auto">
        <a
          href="#properties"
          className="text-[#00783d] text-[12px] font-extrabold hover:underline"
        >
          ← Back to properties
        </a>

        <div className="mt-[18px] grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.95fr)] gap-6 items-start">
          <article className="min-w-0 overflow-hidden bg-white border border-[#e5eae6] rounded-[13px] shadow-[0_8px_28px_rgba(24,44,63,0.04)]">
            {/* Main Media Stage: Photos + Embedded YouTube Player */}
            <div className="h-[220px] min-[420px]:h-[270px] sm:h-[360px] lg:h-[420px] relative bg-[#111c26]">
              {activeItem?.kind === 'video' ? (
                <iframe
                  key={activeItem.videoId}
                  src={`https://www.youtube-nocookie.com/embed/${activeItem.videoId}?rel=0`}
                  title={`${p.title} video walkthrough`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0 block"
                />
              ) : activeItem?.kind === 'image' && !imgFailed ? (
                <img
                  src={activeItem.src}
                  alt={activeItem.alt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#eef2ef] to-[#e1e8e3] text-[#6d7c72] text-[13px] font-medium px-4 text-center">
                  <ImageOff className="w-6 h-6 opacity-70" aria-hidden="true" />
                  <span>Image not provided for this listing</span>
                </div>
              )}

              <span
                className={`pointer-events-none absolute left-3.5 top-3.5 text-white rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide ${
                  p.purpose === 'rent' ? 'bg-[#315eaa]' : 'bg-[#008e49]'
                }`}
              >
                {p.purpose === 'rent' ? 'For Rent' : 'For Sale'}
              </span>

              {mediaItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous media"
                    onClick={() =>
                      selectMedia((safeIdx - 1 + mediaItems.length) % mediaItems.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#172c40] grid place-items-center shadow-md"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next media"
                    onClick={() => selectMedia((safeIdx + 1) % mediaItems.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#172c40] grid place-items-center shadow-md"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="pointer-events-none absolute right-3.5 bottom-3 bg-black/65 text-white text-[11px] font-bold px-2.5 py-1 rounded-md tabular-nums">
                    {safeIdx + 1} / {mediaItems.length}
                  </span>
                </>
              )}
            </div>

            {/* Unified Photos & Video Thumbnail Strip */}
            {mediaItems.length > 0 && (
              <div className="flex items-center gap-2.5 p-3 bg-[#f8faf9] border-b border-[#edf0ed] overflow-x-auto">
                {mediaItems.map((item, idx) => {
                  const selected = safeIdx === idx;
                  const thumbFailed = Boolean(failedThumbIndices[idx]);

                  if (item.kind === 'video') {
                    return (
                      <button
                        key={`vid-${item.videoId}-${idx}`}
                        type="button"
                        onClick={() => selectMedia(idx)}
                        aria-label={`Play property video ${idx + 1}`}
                        className={`relative w-16 h-12 sm:w-20 sm:h-14 rounded-[7px] overflow-hidden border-2 shrink-0 bg-[#172c40] text-white transition-all ${
                          selected
                            ? 'border-[#008e49] ring-2 ring-[#008e49]/20'
                            : 'border-[#cbd5e1] opacity-85 hover:opacity-100'
                        }`}
                      >
                        {!thumbFailed && (
                          <img
                            src={item.thumbnail}
                            alt="Video preview"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedThumbIndices((prev) => ({ ...prev, [idx]: true }))
                            }
                            className="w-full h-full object-cover opacity-75"
                          />
                        )}
                        <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-black/35">
                          <span className="w-6 h-6 rounded-full bg-[#dc2626] text-white grid place-items-center shadow">
                            <Play className="w-3 h-3 fill-current ml-0.5" aria-hidden="true" />
                          </span>
                          <span className="text-[9px] font-extrabold uppercase tracking-wider">
                            Video
                          </span>
                        </span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={`img-${idx}`}
                      type="button"
                      onClick={() => selectMedia(idx)}
                      aria-label={`View photo ${idx + 1}`}
                      className={`w-16 h-12 sm:w-20 sm:h-14 rounded-[7px] overflow-hidden border-2 shrink-0 bg-[#e8ede9] transition-all ${
                        selected
                          ? 'border-[#008e49] ring-2 ring-[#008e49]/20'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={item.src}
                        alt={`${p.title} view ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}

                {activeItem?.kind === 'video' && (
                  <a
                    href={activeItem.url}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-[#475569] hover:text-[#008e49] whitespace-nowrap px-2"
                  >
                    <span>Open on YouTube</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

            <div className="p-5 md:p-7">
              <h1 className="text-[22px] md:text-[28px] font-extrabold text-[#172c40] m-0 mb-2 leading-tight">
                {p.title}
              </h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 m-0 text-[#64748b] text-[13px]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {p.fullAddress ? `${p.fullAddress}, ` : ''}
                    {p.locality}, {p.city}
                  </span>
                </span>
                {p.agencyName && (
                  <span className="inline-flex items-center gap-1.5 text-[#00783d] font-semibold">
                    <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Listed by {p.agencyName}</span>
                  </span>
                )}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-[#edf0ed] py-4 my-5 tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider font-bold text-[#7d8a99] mb-1">
                    Type
                  </span>
                  <strong className="text-[13px] text-[#172c40]">
                    {p.subType || p.category}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider font-bold text-[#7d8a99] mb-1">
                    Area Size
                  </span>
                  <strong className="text-[13px] text-[#172c40]">{p.area}</strong>
                </div>
                {p.beds > 0 && (
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-[#7d8a99] mb-1">
                      Bedrooms
                    </span>
                    <strong className="text-[13px] text-[#172c40]">{p.beds}</strong>
                  </div>
                )}
                {p.baths > 0 && (
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-[#7d8a99] mb-1">
                      Bathrooms
                    </span>
                    <strong className="text-[13px] text-[#172c40]">{p.baths}</strong>
                  </div>
                )}
                {p.furnishing && (
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-[#7d8a99] mb-1">
                      Furnishing
                    </span>
                    <strong className="text-[13px] text-[#172c40]">{p.furnishing}</strong>
                  </div>
                )}
                {p.installmentAvailable && (
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-[#7d8a99] mb-1">
                      Payment
                    </span>
                    <strong className="text-[13px] text-[#008e49]">
                      Installments Available
                    </strong>
                  </div>
                )}
              </div>

              <h2 className="text-[16px] font-extrabold text-[#172c40] m-0 mb-2">
                Listing information
              </h2>
              <p className="text-[#526478] text-[13px] leading-[1.8] m-0">
                {p.description ||
                  'The available listing data includes the title, advertised price, location, property type, and specifications shown above. Contact the advertiser to confirm all details before making a decision.'}
              </p>

              {p.amenities && p.amenities.length > 0 && (
                <div className="mt-6 pt-5 border-t border-[#edf0ed]">
                  <h2 className="text-[15px] font-extrabold text-[#172c40] m-0 mb-3">
                    Features &amp; Amenities
                  </h2>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-[#334155]">
                    {p.amenities.map((amenity) => (
                      <span key={amenity} className="inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#008e49]" aria-hidden="true" />
                        <span>{amenity}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {nonEmbeddableYoutubeLinks.length > 0 && (
                <div className="mt-6 pt-5 border-t border-[#edf0ed]">
                  <h2 className="text-[15px] font-extrabold text-[#172c40] m-0 mb-2.5 flex items-center gap-2">
                    <Video className="w-4 h-4 text-[#ef4444]" aria-hidden="true" />
                    <span>Additional Video Links</span>
                  </h2>
                  <ul className="list-none p-0 m-0 grid gap-1.5 text-[12px]">
                    {nonEmbeddableYoutubeLinks.map((url, idx) => (
                      <li key={idx}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#00783d] font-semibold hover:underline break-all"
                        >
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </article>

          {/* Right Sticky Price & Inquiry Card */}
          <aside className="lg:sticky lg:top-[96px] bg-white border border-[#e5eae6] rounded-[13px] p-5 md:p-6 shadow-[0_8px_28px_rgba(24,44,63,0.04)]">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748b] mb-1">
              {p.purpose === 'rent' ? 'Monthly Rent' : 'Asking Price'}
            </span>
            <strong className="block text-[24px] font-extrabold text-[#008e49] tabular-nums mb-4">
              {p.priceLabel}
            </strong>

            <div className="grid grid-cols-2 gap-2.5 mb-5">
              <button
                type="button"
                onClick={() => onToggleSave(p.id)}
                aria-pressed={saved}
                className={`inline-flex items-center justify-center gap-1.5 rounded-[7px] py-2.5 px-3 text-[12px] font-extrabold transition-colors ${
                  saved
                    ? 'bg-[#fff2f4] border border-[#f2c4cb] text-[#bf3f4e]'
                    : 'bg-[#008e49] hover:bg-[#00783d] text-white border border-transparent'
                }`}
              >
                <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
                <span>{saved ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center justify-center gap-1.5 border border-[#dce3de] hover:bg-[#f6f8f7] rounded-[7px] py-2.5 px-3 text-[12px] font-bold text-[#172c40] transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#008e49]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>Share</span>
                  </>
                )}
              </button>
            </div>

            <PropertyEncryptedInquiryPanel listing={p} user={user} />
          </aside>
        </div>
      </div>
    </section>
  );
}

interface PropertyEncryptedInquiryPanelProps {
  listing: PropertyListing;
  user: User | null;
}

function PropertyEncryptedInquiryPanel({
  listing,
  user,
}: PropertyEncryptedInquiryPanelProps) {
  const [dealerPubKey, setDealerPubKey] = useState<{
    publicKey: EcPublicKeyMap;
    fingerprint: string;
  } | null>(null);
  const [checkingKey, setCheckingKey] = useState(false);

  const [buyerIdentity, setBuyerIdentity] = useState<StoredE2eeIdentity | null>(null);
  const [conversation, setConversation] = useState<EncryptedConversation | null>(null);
  const [messages, setMessages] = useState<EncryptedMessageRecord[]>([]);
  const [decryptedMsgs, setDecryptedMsgs] = useState<
    { id: string; senderRole: 'buyer' | 'dealer'; payload: EncryptedChatPayload; createdAtMs: number }[]
  >([]);

  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [showOfferBox, setShowOfferBox] = useState(false);
  const [offerPkrInput, setOfferPkrInput] = useState('');

  // Quick guest inquiry fallback state
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryContact, setInquiryContact] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryError, setInquiryError] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load dealer's E2EE public key if listing belongs to a Firestore dealer
  useEffect(() => {
    if (!listing.ownerId) {
      setDealerPubKey(null);
      return;
    }
    let active = true;
    setCheckingKey(true);
    fetchDealerPublicKey(listing.ownerId)
      .then((res) => {
        if (active) setDealerPubKey(res);
      })
      .catch((err) => {
        console.error('Could not check dealer public key:', err);
        if (active) setDealerPubKey(null);
      })
      .finally(() => {
        if (active) setCheckingKey(false);
      });
    return () => {
      active = false;
    };
  }, [listing.ownerId]);

  // Load buyer identity & existing conversation when signed in
  useEffect(() => {
    if (!user || !listing.ownerId || !dealerPubKey) {
      setBuyerIdentity(null);
      setConversation(null);
      setMessages([]);
      return;
    }
    let active = true;
    const init = async () => {
      try {
        const identity = await getOrCreateUserE2eeIdentity(user.uid);
        if (!active) return;
        setBuyerIdentity(identity);

        const existingConv = await fetchBuyerListingConversation(listing.id, user.uid);
        if (!active) return;
        if (existingConv) {
          setConversation(existingConv);
          if (existingConv.unreadByBuyer > 0) {
            void markConversationRead(existingConv.id, 'buyer').catch(() => {});
          }
        } else {
          setConversation(null);
        }
      } catch (err) {
        console.error('Could not initialize buyer E2EE chat:', err);
        if (active) {
          setChatError('Could not load encrypted chat status. Please refresh and try again.');
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [user, listing.id, listing.ownerId, listing.title, listing.city, listing.priceLabel, listing.agencyName, dealerPubKey]);

  // Subscribe to conversation messages if thread exists
  useEffect(() => {
    if (!conversation) {
      setMessages([]);
      return;
    }
    const unsub = subscribeConversationMessages(
      conversation.id,
      (items) => setMessages(items),
      (err) => console.error('Failed to stream encrypted chat:', err)
    );
    return unsub;
  }, [conversation?.id]);

  // Decrypt chat messages locally
  useEffect(() => {
    if (!buyerIdentity || !user || messages.length === 0) {
      setDecryptedMsgs([]);
      return;
    }
    let active = true;
    const run = async () => {
      const next = await Promise.all(
        messages.map(async (m) => {
          const peerKey =
            m.senderId === user.uid ? m.recipientPublicKey : m.senderPublicKey;
          try {
            const raw = await decryptE2eeMessage(
              m.ciphertext,
              m.iv,
              buyerIdentity.privateKeyJwk,
              peerKey
            );
            return {
              id: m.id,
              senderRole: m.senderRole,
              payload: decodeChatPayload(raw),
              createdAtMs: m.createdAtMs,
            };
          } catch {
            return {
              id: m.id,
              senderRole: m.senderRole,
              payload: { kind: 'text', text: 'Encrypted with another device key.' } as EncryptedChatPayload,
              createdAtMs: m.createdAtMs,
            };
          }
        })
      );
      if (active) setDecryptedMsgs(next);
    };
    void run();
    return () => {
      active = false;
    };
  }, [buyerIdentity, user, messages]);

  const parsedAsking = useMemo(
    () => parsePkrFromLabel(listing.priceLabel),
    [listing.priceLabel]
  );

  const negotiation = useMemo(
    () => deriveNegotiationState(decryptedMsgs),
    [decryptedMsgs]
  );

  useEffect(() => {
    if (decryptedMsgs.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [decryptedMsgs.length]);

  const handleSignInForChat = async () => {
    setChatError('');
    setAuthLoading(true);
    try {
      await signInDealerWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setChatError('Google sign-in could not be completed. Please try again.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const sendEncryptedPayload = async (payload: EncryptedChatPayload) => {
    if (!user || !dealerPubKey || !buyerIdentity || sendingChat) return;
    const encoded = encodeChatPayload(payload);
    if (!encoded) return;

    setChatError('');
    setSendingChat(true);
    try {
      const activeConv =
        conversation ||
        (await ensureEncryptedConversation({
          listing,
          buyerId: user.uid,
          buyerName: user.displayName || user.email?.split('@')[0] || 'Customer',
          buyerPublicKey: buyerIdentity.publicKey,
          dealerPublicKey: dealerPubKey.publicKey,
        }));
      if (!conversation) {
        setConversation(activeConv);
      }

      await sendEncryptedChatMessage({
        conversation: activeConv,
        senderId: user.uid,
        senderRole: 'buyer',
        plaintext: encoded,
        myIdentity: buyerIdentity,
      });
    } catch (err) {
      console.error('Could not send encrypted inquiry:', err);
      setChatError('Could not send encrypted message. Please try again.');
      throw err;
    } finally {
      setSendingChat(false);
    }
  };

  const handleSendEncrypted = async (e: FormEvent) => {
    e.preventDefault();
    const clean = chatDraft.trim();
    if (!clean) return;
    try {
      await sendEncryptedPayload({ kind: 'text', text: clean });
      setChatDraft('');
    } catch {
      // error handled
    }
  };

  const parsedOfferPkr = useMemo(() => {
    const num = Number(offerPkrInput.replace(/[^0-9.]/g, ''));
    return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
  }, [offerPkrInput]);

  const handleSendBuyerOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (parsedOfferPkr <= 0) {
      setChatError('Enter a valid PKR price offer.');
      return;
    }
    const amountLabel = formatPkrAmount(parsedOfferPkr, parsedAsking.isRent);
    try {
      await sendEncryptedPayload({
        kind: 'offer',
        amount: parsedOfferPkr,
        amountLabel,
      });
      setOfferPkrInput('');
      setShowOfferBox(false);
    } catch {
      // error handled
    }
  };

  const handleInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInquiryError('');
    setInquiryBusy(true);
    try {
      if (listing.ownerId) {
        await submitDealerLead({
          listingId: listing.id,
          listingTitle: listing.title,
          dealerId: listing.ownerId,
          buyerName: inquiryName,
          buyerContact: inquiryContact,
          message: inquiryMessage || `Interested in ${listing.title}`,
        });
      }
      setInquirySent(true);
    } catch {
      setInquiryError('Could not send inquiry right now. Please try again.');
    } finally {
      setInquiryBusy(false);
    }
  };

  const supportsE2eeChat = Boolean(listing.ownerId && dealerPubKey);

  return (
    <div className="border-t border-[#edf0ed] pt-5">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h2 className="text-[15px] font-extrabold text-[#172c40] m-0">
          Message {listing.agencyName || 'Dealer'}
        </h2>
        {supportsE2eeChat && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00783d]">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>E2EE</span>
          </span>
        )}
      </div>

      {checkingKey ? (
        <p className="text-[12px] text-[#64748b] m-0 py-3">
          Checking dealer encryption status…
        </p>
      ) : supportsE2eeChat && user ? (
        <div>
          <p className="text-[11px] text-[#64748b] m-0 mb-3 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#008e49] shrink-0" aria-hidden="true" />
            <span>
              End-to-end encrypted chat with {listing.agencyName || 'dealer'}.
            </span>
          </p>

          {negotiation.agreedPrice && (
            <div className="mb-3 px-3 py-2 rounded-[8px] bg-[#eaf8ef] border border-[#bde6cb] flex items-center gap-2 text-[12px] text-[#065f46]">
              <BadgeCheck className="w-4 h-4 text-[#008e49] shrink-0" aria-hidden="true" />
              <span>
                Agreed Price:{' '}
                <strong className="tabular-nums">{negotiation.agreedPrice.amountLabel}</strong>
              </span>
            </div>
          )}

          {decryptedMsgs.length > 0 && (
            <div className="mb-3 p-3 rounded-[9px] bg-[#f8faf9] border border-[#edf0ed] max-h-[220px] overflow-y-auto space-y-2">
              {decryptedMsgs.map((msg) => {
                const isBuyer = msg.senderRole === 'buyer';
                const p = msg.payload;

                if (p.kind === 'offer') {
                  const status = negotiation.offerOutcomes[msg.id] || 'pending';
                  const canAccept = status === 'pending' && !isBuyer;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isBuyer ? 'items-end' : 'items-start'}`}
                    >
                      <div className="max-w-[92%] rounded-[9px] px-3 py-2 bg-white border border-[#cde8d6] text-[#172c40]">
                        <span className="block text-[9px] font-extrabold uppercase tracking-wider text-[#00783d]">
                          {isBuyer ? 'Your Offer' : 'Dealer Counter-Offer'} · {status}
                        </span>
                        <strong className="text-[13px] font-extrabold tabular-nums">
                          {p.amountLabel}
                        </strong>
                        {p.note && (
                          <p className="m-0 mt-1 text-[11px] text-[#475569]">{p.note}</p>
                        )}
                        {canAccept && (
                          <div className="mt-2 flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={sendingChat}
                              onClick={() =>
                                void sendEncryptedPayload({
                                  kind: 'accept',
                                  amount: p.amount,
                                  amountLabel: p.amountLabel,
                                  offerId: msg.id,
                                })
                              }
                              className="px-2.5 py-1 rounded-[5px] bg-[#008e49] hover:bg-[#00783d] text-white text-[10px] font-extrabold"
                            >
                              Accept Price
                            </button>
                            <button
                              type="button"
                              disabled={sendingChat}
                              onClick={() => {
                                setOfferPkrInput(String(p.amount));
                                setShowOfferBox(true);
                              }}
                              className="px-2 py-1 rounded-[5px] border border-[#dce2e8] bg-white text-[#172c40] text-[10px] font-bold"
                            >
                              Counter
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                if (p.kind === 'accept') {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-[8px] px-3 py-2 bg-[#eaf8ef] border border-[#bde6cb] text-center text-[11px] font-bold text-[#065f46] tabular-nums"
                    >
                      Price Agreed: {p.amountLabel}
                    </div>
                  );
                }

                if (p.kind === 'decline') {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-[8px] px-3 py-1.5 bg-[#fff7f8] border border-[#f2d4d8] text-center text-[11px] text-[#9f2f3d] tabular-nums"
                    >
                      Offer declined ({p.amountLabel})
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isBuyer ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-[9px] px-3 py-2 text-[12px] leading-relaxed whitespace-pre-wrap break-words ${
                        isBuyer
                          ? 'bg-[#008e49] text-white'
                          : 'bg-white border border-[#e5eae6] text-[#172c40]'
                      }`}
                    >
                      {p.text}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>
          )}

          {showOfferBox && (
            <form
              onSubmit={handleSendBuyerOffer}
              className="mb-3 p-3 rounded-[9px] bg-[#f4fbf6] border border-[#cde8d6] grid gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[#172c40]">
                  Propose Offer Price (PKR)
                </span>
                <button
                  type="button"
                  onClick={() => setShowOfferBox(false)}
                  className="text-[11px] font-bold text-[#64748b] hover:text-[#172c40] border-0 bg-transparent p-0"
                >
                  Cancel
                </button>
              </div>
              <input
                type="number"
                min={1000}
                step={1000}
                required
                value={offerPkrInput}
                onChange={(e) => setOfferPkrInput(e.target.value)}
                placeholder="e.g. 42500000"
                aria-label="Offer amount in PKR"
                className="h-9 px-3 border border-[#cbe6d4] rounded-[7px] bg-white text-[12px] font-bold text-[#172c40] tabular-nums"
              />
              {parsedOfferPkr > 0 && (
                <span className="text-[11px] font-semibold text-[#00783d] tabular-nums">
                  {formatPkrAmount(parsedOfferPkr, parsedAsking.isRent)}
                </span>
              )}
              <button
                type="submit"
                disabled={sendingChat || !buyerIdentity || parsedOfferPkr <= 0}
                className="h-9 bg-[#172c40] hover:bg-[#243f59] disabled:opacity-60 text-white rounded-[7px] text-[11px] font-extrabold transition-colors"
              >
                {sendingChat ? 'Encrypting Offer…' : 'Send Encrypted Price Offer'}
              </button>
            </form>
          )}

          <form onSubmit={handleSendEncrypted} className="grid gap-2.5">
            <textarea
              rows={3}
              maxLength={2000}
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder={`Ask ${listing.agencyName || 'the dealer'} about "${listing.title}"…`}
              aria-label="Encrypted message"
              className="p-3 border border-[#dce2e8] rounded-[7px] text-[12px] text-[#172c40] resize-y focus:outline-none focus:border-[#008e49]"
            />
            {chatError && (
              <p role="alert" className="m-0 text-[11px] font-semibold text-[#bf3f4e]">
                {chatError}
              </p>
            )}
            <div className="grid grid-cols-1 min-[360px]:grid-cols-[1fr_auto] gap-2">
              <button
                type="submit"
                disabled={sendingChat || !buyerIdentity || !chatDraft.trim()}
                className="h-10 bg-[#008e49] hover:bg-[#00783d] disabled:opacity-60 text-white rounded-[7px] text-[12px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{sendingChat ? 'Encrypting…' : 'Send Message'}</span>
              </button>
              <button
                type="button"
                disabled={sendingChat || !buyerIdentity}
                onClick={() => {
                  if (!offerPkrInput && parsedAsking.amount) {
                    setOfferPkrInput(String(parsedAsking.amount));
                  }
                  setShowOfferBox((v) => !v);
                }}
                className="h-10 px-3 rounded-[7px] border border-[#dce2e8] bg-white hover:bg-[#f4fbf6] text-[#172c40] text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Banknote className="w-3.5 h-3.5 text-[#008e49]" aria-hidden="true" />
                <span>Offer Price</span>
              </button>
            </div>
          </form>

          <div className="mt-3 pt-3 border-t border-[#edf0ed] flex items-center justify-between text-[11px]">
            <span className="text-[#64748b] font-mono truncate max-w-[160px]">
              Key: {dealerPubKey?.fingerprint.slice(0, 11)}
            </span>
            <a
              href="#messages"
              className="font-bold text-[#00783d] hover:underline whitespace-nowrap"
            >
              Open full inbox →
            </a>
          </div>
        </div>
      ) : supportsE2eeChat && !user ? (
        <div>
          <p className="text-[12px] text-[#64748b] m-0 mb-3 leading-relaxed">
            Sign in to start an end-to-end encrypted conversation directly in{' '}
            {listing.agencyName || 'the dealer'}&apos;s inbox.
          </p>

          {chatError && (
            <p role="alert" className="m-0 mb-2.5 text-[11px] font-semibold text-[#bf3f4e]">
              {chatError}
            </p>
          )}

          <button
            type="button"
            disabled={authLoading}
            onClick={handleSignInForChat}
            className="w-full h-10 bg-[#008e49] hover:bg-[#00783d] disabled:opacity-60 text-white rounded-[7px] text-[12px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors mb-3"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {authLoading ? 'Signing in…' : 'Sign in with Google for E2EE Chat'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuestForm((v) => !v)}
            className="w-full border-0 bg-transparent p-0 text-[11px] font-bold text-[#475569] hover:text-[#172c40] hover:underline"
          >
            {showGuestForm ? 'Hide quick inquiry form' : 'Or send a quick guest inquiry instead'}
          </button>

          {showGuestForm && (
            <div className="mt-3 pt-3 border-t border-[#edf0ed]">
              {inquirySent ? (
                <div
                  role="status"
                  className="p-3.5 rounded-[8px] bg-[#eaf8ef] border border-[#bde6cb] text-[#00783d] text-[12px] font-semibold leading-relaxed"
                >
                  Your inquiry was delivered to {listing.agencyName || 'the dealer'}&apos;s Messages inbox.
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="grid gap-2.5">
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={inquiryName}
                    onChange={(e) => setInquiryName(e.target.value)}
                    placeholder="Your full name"
                    aria-label="Your full name"
                    className="h-9 px-3 border border-[#dce2e8] rounded-[7px] text-[12px] text-[#172c40]"
                  />
                  <input
                    type="text"
                    required
                    minLength={6}
                    maxLength={120}
                    value={inquiryContact}
                    onChange={(e) => setInquiryContact(e.target.value)}
                    placeholder="Phone or email"
                    aria-label="Phone or email"
                    className="h-9 px-3 border border-[#dce2e8] rounded-[7px] text-[12px] text-[#172c40]"
                  />
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    placeholder={`I am interested in "${listing.title}"…`}
                    aria-label="Message"
                    className="p-2.5 border border-[#dce2e8] rounded-[7px] text-[12px] text-[#172c40] resize-y"
                  />
                  {inquiryError && (
                    <p role="alert" className="m-0 text-[11px] font-semibold text-[#bf3f4e]">
                      {inquiryError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={inquiryBusy}
                    className="w-full h-9 bg-[#172c40] hover:bg-[#243f59] disabled:opacity-60 text-white rounded-[7px] text-[12px] font-extrabold transition-colors"
                  >
                    {inquiryBusy ? 'Sending…' : 'Send Guest Inquiry'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          <p className="text-[12px] text-[#64748b] m-0 mb-4">
            {listing.agencyName
              ? `Send an inquiry directly to ${listing.agencyName}'s dashboard inbox.`
              : 'Leave your details to prepare an inquiry.'}
          </p>

          {inquirySent ? (
            <div
              role="status"
              className="p-3.5 rounded-[8px] bg-[#eaf8ef] border border-[#bde6cb] text-[#00783d] text-[12px] font-semibold leading-relaxed"
            >
              {listing.ownerId
                ? `Your inquiry was delivered to ${listing.agencyName || 'the dealer'}'s dashboard.`
                : `Inquiry prepared for ${listing.title}. Verify availability directly with the advertiser before finalizing any transaction.`}
            </div>
          ) : (
            <form onSubmit={handleInquirySubmit} className="grid gap-3">
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={inquiryName}
                onChange={(e) => setInquiryName(e.target.value)}
                placeholder="Your full name"
                aria-label="Your full name"
                className="h-10 px-3 border border-[#dce2e8] rounded-[7px] text-[12px] text-[#172c40]"
              />
              <input
                type="text"
                required
                minLength={6}
                maxLength={120}
                value={inquiryContact}
                onChange={(e) => setInquiryContact(e.target.value)}
                placeholder="Phone or email"
                aria-label="Phone or email"
                className="h-10 px-3 border border-[#dce2e8] rounded-[7px] text-[12px] text-[#172c40]"
              />
              <textarea
                rows={3}
                maxLength={1000}
                value={inquiryMessage}
                onChange={(e) => setInquiryMessage(e.target.value)}
                placeholder={`I am interested in "${listing.title}"…`}
                aria-label="Message"
                className="p-3 border border-[#dce2e8] rounded-[7px] text-[12px] text-[#172c40] resize-y"
              />
              {inquiryError && (
                <p role="alert" className="m-0 text-[11px] font-semibold text-[#bf3f4e]">
                  {inquiryError}
                </p>
              )}
              <button
                type="submit"
                disabled={inquiryBusy}
                className="w-full h-10 bg-[#172c40] hover:bg-[#243f59] disabled:opacity-60 text-white rounded-[7px] text-[12px] font-extrabold transition-colors"
              >
                {inquiryBusy ? 'Sending…' : 'Send Inquiry'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
