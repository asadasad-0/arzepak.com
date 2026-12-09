export type EncryptedChatPayload =
  | { kind: 'text'; text: string }
  | { kind: 'offer'; amount: number; amountLabel: string; note?: string }
  | { kind: 'accept'; amount: number; amountLabel: string; offerId?: string; note?: string }
  | { kind: 'decline'; amount: number; amountLabel: string; offerId?: string; note?: string };

const PAYLOAD_PREFIX = 'ARZEPAK_ENC_V1:';

export function formatPkrAmount(amount: number, isRent = false): string {
  const safe = Math.round(Number(amount) || 0);
  if (safe <= 0) return 'PKR 0';
  let base: string;
  if (safe >= 10_000_000) {
    base = `PKR ${(safe / 10_000_000).toFixed(2).replace(/\.?0+$/, '')} Crore`;
  } else if (safe >= 100_000) {
    base = `PKR ${(safe / 100_000).toFixed(2).replace(/\.?0+$/, '')} Lac`;
  } else {
    base = `PKR ${safe.toLocaleString('en-PK')}`;
  }
  return isRent ? `${base} / month` : base;
}

export function parsePkrFromLabel(label: string): { amount: number | null; isRent: boolean } {
  const trimmed = (label || '').trim();
  const isRent = /\/\s*(month|mo)\b/i.test(trimmed) || /\brent\b/i.test(trimmed);
  const croreMatch = trimmed.match(/([\d,.]+)\s*crore/i);
  if (croreMatch) {
    const num = Number(croreMatch[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) {
      return { amount: Math.round(num * 10_000_000), isRent };
    }
  }
  const lacMatch = trimmed.match(/([\d,.]+)\s*(lac|lakh)/i);
  if (lacMatch) {
    const num = Number(lacMatch[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) {
      return { amount: Math.round(num * 100_000), isRent };
    }
  }
  const rawMatch = trimmed.match(/([\d,]{4,})/);
  if (rawMatch) {
    const num = Number(rawMatch[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) {
      return { amount: Math.round(num), isRent };
    }
  }
  return { amount: null, isRent };
}

export function encodeChatPayload(payload: EncryptedChatPayload): string {
  if (payload.kind === 'text') {
    return payload.text.trim().slice(0, 2000);
  }
  const cleanNote = payload.note ? payload.note.trim().slice(0, 300) : undefined;
  const serialized = JSON.stringify({
    kind: payload.kind,
    amount: Math.round(payload.amount),
    amountLabel: payload.amountLabel.trim().slice(0, 60),
    ...('offerId' in payload && payload.offerId
      ? { offerId: payload.offerId.slice(0, 80) }
      : {}),
    ...(cleanNote ? { note: cleanNote } : {}),
  });
  return `${PAYLOAD_PREFIX}${serialized}`.slice(0, 2000);
}

export function decodeChatPayload(rawPlaintext: string): EncryptedChatPayload {
  if (!rawPlaintext.startsWith(PAYLOAD_PREFIX)) {
    return { kind: 'text', text: rawPlaintext };
  }
  try {
    const parsed = JSON.parse(rawPlaintext.slice(PAYLOAD_PREFIX.length)) as Record<string, unknown>;
    const kind = parsed?.kind;
    const amount = Number(parsed?.amount);
    const amountLabel =
      typeof parsed?.amountLabel === 'string' && parsed.amountLabel.trim()
        ? parsed.amountLabel.trim()
        : Number.isFinite(amount) && amount > 0
          ? formatPkrAmount(amount)
          : '';
    const note =
      typeof parsed?.note === 'string' && parsed.note.trim()
        ? parsed.note.trim()
        : undefined;
    const offerId =
      typeof parsed?.offerId === 'string' && parsed.offerId.trim()
        ? parsed.offerId.trim()
        : undefined;

    if (
      (kind === 'offer' || kind === 'accept' || kind === 'decline') &&
      Number.isFinite(amount) &&
      amount > 0 &&
      amountLabel
    ) {
      if (kind === 'offer') {
        return { kind: 'offer', amount, amountLabel, note };
      }
      if (kind === 'accept') {
        return { kind: 'accept', amount, amountLabel, offerId, note };
      }
      return { kind: 'decline', amount, amountLabel, offerId, note };
    }
  } catch {
    // Fall back to plain text display if payload cannot be parsed
  }
  return { kind: 'text', text: rawPlaintext };
}

export function getPayloadPreviewText(payload: EncryptedChatPayload): string {
  switch (payload.kind) {
    case 'offer':
      return `Offer: ${payload.amountLabel}`;
    case 'accept':
      return `Price agreed: ${payload.amountLabel}`;
    case 'decline':
      return `Declined offer (${payload.amountLabel})`;
    case 'text':
    default:
      return payload.text;
  }
}

export interface DecodedTimelineEntry {
  id: string;
  senderRole: 'buyer' | 'dealer';
  payload: EncryptedChatPayload;
  createdAtMs: number;
}

export interface NegotiationSummary {
  latestOfferId: string | null;
  pendingOffer: {
    id: string;
    amount: number;
    amountLabel: string;
    proposedByRole: 'buyer' | 'dealer';
    note?: string;
    createdAtMs: number;
  } | null;
  agreedPrice: {
    amount: number;
    amountLabel: string;
    acceptedByRole: 'buyer' | 'dealer';
    acceptedAtMs: number;
  } | null;
  latestDeclined: {
    amount: number;
    amountLabel: string;
    declinedByRole: 'buyer' | 'dealer';
  } | null;
  offerOutcomes: Record<string, 'accepted' | 'declined' | 'superseded' | 'pending'>;
}

export function deriveNegotiationState(entries: DecodedTimelineEntry[]): NegotiationSummary {
  const offerOutcomes: Record<string, 'accepted' | 'declined' | 'superseded' | 'pending'> = {};
  let activeOffer: {
    id: string;
    amount: number;
    amountLabel: string;
    proposedByRole: 'buyer' | 'dealer';
    note?: string;
    createdAtMs: number;
  } | null = null;
  let agreedPrice: NegotiationSummary['agreedPrice'] = null;
  let latestDeclined: NegotiationSummary['latestDeclined'] = null;
  let latestOfferId: string | null = null;

  for (const entry of entries) {
    const p = entry.payload;
    if (p.kind === 'offer') {
      if (activeOffer) {
        offerOutcomes[activeOffer.id] = 'superseded';
      }
      activeOffer = {
        id: entry.id,
        amount: p.amount,
        amountLabel: p.amountLabel,
        proposedByRole: entry.senderRole,
        note: p.note,
        createdAtMs: entry.createdAtMs,
      };
      latestOfferId = entry.id;
      offerOutcomes[entry.id] = 'pending';
      agreedPrice = null;
      latestDeclined = null;
    } else if (p.kind === 'accept') {
      const targetId = p.offerId || activeOffer?.id;
      if (targetId && offerOutcomes[targetId]) {
        offerOutcomes[targetId] = 'accepted';
      }
      agreedPrice = {
        amount: p.amount,
        amountLabel: p.amountLabel,
        acceptedByRole: entry.senderRole,
        acceptedAtMs: entry.createdAtMs,
      };
      activeOffer = null;
      latestDeclined = null;
    } else if (p.kind === 'decline') {
      const targetId = p.offerId || activeOffer?.id;
      if (targetId && offerOutcomes[targetId]) {
        offerOutcomes[targetId] = 'declined';
      }
      latestDeclined = {
        amount: p.amount,
        amountLabel: p.amountLabel,
        declinedByRole: entry.senderRole,
      };
      activeOffer = null;
      agreedPrice = null;
    }
  }

  return {
    latestOfferId,
    pendingOffer: activeOffer,
    agreedPrice,
    latestDeclined,
    offerOutcomes,
  };
}
