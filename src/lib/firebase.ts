import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PropertyListing } from '../data/portalData';
import {
  encryptE2eeMessage,
  getOrCreateUserE2eeIdentity,
  isValidEcPublicKeyMap,
  type EcPublicKeyMap,
  type StoredE2eeIdentity,
} from './e2ee';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface DealerProfile {
  uid: string;
  agencyName: string;
  fullName: string;
  email: string;
  phone: string;
  landline?: string;
  city: string;
  specialization: string;
  status?: 'ACTIVE · DEALER' | 'PENDING · BASIC';
}

export interface DealerProfileInput {
  agencyName: string;
  fullName: string;
  email: string;
  phone: string;
  landline?: string;
  city: string;
  specialization: string;
}

export interface NewListingInput {
  agencyName: string;
  purpose: 'sale' | 'rent';
  city: string;
  locality: string;
  fullAddress?: string;
  category: 'Houses' | 'Apartments' | 'Plots' | 'Commercial' | 'Farmhouse' | 'Rooms';
  subType?: string;
  title: string;
  price: number;
  priceLabel: string;
  area: string;
  installmentAvailable?: boolean;
  beds: number;
  baths: number;
  furnishing?: 'Unfurnished' | 'Semi-Furnished' | 'Furnished';
  amenities?: string[];
  youtubeLinks?: string[];
  images?: string[];
  description?: string;
}

export interface DealerLead {
  id: string;
  listingId: string;
  listingTitle: string;
  dealerId: string;
  buyerName: string;
  buyerContact: string;
  message: string;
  status: 'unread' | 'read';
  createdAtMs: number;
}

export async function signInDealerWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutDealer(): Promise<void> {
  await signOut(auth);
}

export async function fetchDealerProfile(uid: string): Promise<DealerProfile | null> {
  const path = `dealers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'dealers', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      agencyName: String(data.agencyName || ''),
      fullName: String(data.fullName || ''),
      email: String(data.email || ''),
      phone: String(data.phone || ''),
      landline: data.landline ? String(data.landline) : undefined,
      city: String(data.city || ''),
      specialization: String(data.specialization || ''),
      status:
        data.status === 'ACTIVE · DEALER' ? 'ACTIVE · DEALER' : 'PENDING · BASIC',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createDealerProfile(
  uid: string,
  input: DealerProfileInput
): Promise<DealerProfile> {
  const path = `dealers/${uid}`;
  const payload: Record<string, unknown> = {
    uid,
    agencyName: input.agencyName.trim().slice(0, 100),
    fullName: input.fullName.trim().slice(0, 80),
    email: input.email.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 24),
    city: input.city.trim().slice(0, 40),
    specialization: input.specialization.trim().slice(0, 60),
    status: 'PENDING · BASIC',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.landline?.trim()) {
    payload.landline = input.landline.trim().slice(0, 24);
  }
  try {
    await setDoc(doc(db, 'dealers', uid), payload);
    return {
      uid,
      agencyName: String(payload.agencyName),
      fullName: String(payload.fullName),
      email: String(payload.email),
      phone: String(payload.phone),
      landline: input.landline?.trim() || undefined,
      city: String(payload.city),
      specialization: String(payload.specialization),
      status: 'PENDING · BASIC',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDealerProfile(
  uid: string,
  input: Pick<
    DealerProfileInput,
    'agencyName' | 'fullName' | 'phone' | 'landline' | 'city' | 'specialization'
  >
): Promise<void> {
  const path = `dealers/${uid}`;
  const payload: Record<string, unknown> = {
    agencyName: input.agencyName.trim().slice(0, 100),
    fullName: input.fullName.trim().slice(0, 80),
    phone: input.phone.trim().slice(0, 24),
    city: input.city.trim().slice(0, 40),
    specialization: input.specialization.trim().slice(0, 60),
    updatedAt: serverTimestamp(),
  };
  if (input.landline !== undefined) {
    payload.landline = input.landline.trim().slice(0, 24);
  }
  try {
    await updateDoc(doc(db, 'dealers', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchFirestoreListings(): Promise<PropertyListing[]> {
  const path = 'listings';
  try {
    const q = query(collection(db, 'listings'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const images = Array.isArray(data.images)
        ? data.images.filter((v): v is string => typeof v === 'string')
        : [];
      return {
        id: d.id,
        purpose: data.purpose === 'rent' ? 'rent' : 'sale',
        city: String(data.city || ''),
        locality: String(data.locality || ''),
        fullAddress: data.fullAddress ? String(data.fullAddress) : undefined,
        category: String(data.category || 'Houses'),
        subType: data.subType ? String(data.subType) : undefined,
        title: String(data.title || ''),
        price: Number(data.price || 0),
        priceLabel: String(data.priceLabel || ''),
        area: String(data.area || ''),
        installmentAvailable: Boolean(data.installmentAvailable),
        beds: Number(data.beds || 0),
        baths: Number(data.baths || 0),
        furnishing:
          data.furnishing === 'Semi-Furnished' || data.furnishing === 'Furnished'
            ? data.furnishing
            : 'Unfurnished',
        amenities: Array.isArray(data.amenities)
          ? data.amenities.filter((v): v is string => typeof v === 'string')
          : [],
        youtubeLinks: Array.isArray(data.youtubeLinks)
          ? data.youtubeLinks.filter((v): v is string => typeof v === 'string')
          : [],
        images,
        image: images[0] || '',
        alt: images[0] ? String(data.title || 'Property photo') : '',
        ownerId: String(data.ownerId || ''),
        agencyName: String(data.agencyName || ''),
        description: data.description ? String(data.description) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishDealerListing(
  uid: string,
  input: NewListingInput
): Promise<PropertyListing> {
  const ref = doc(collection(db, 'listings'));
  const path = `listings/${ref.id}`;
  const cleanDescription = input.description?.trim().slice(0, 2000);
  const cleanAddress = input.fullAddress?.trim().slice(0, 200);
  const cleanAmenities = (input.amenities || []).slice(0, 20);
  const cleanYoutube = (input.youtubeLinks || []).filter((l) => l.trim()).slice(0, 5);
  const cleanImages = (input.images || []).slice(0, 4);

  const payload: Record<string, unknown> = {
    ownerId: uid,
    agencyName: input.agencyName.trim().slice(0, 100),
    purpose: input.purpose,
    city: input.city.trim().slice(0, 40),
    locality: input.locality.trim().slice(0, 120),
    category: input.category,
    title: input.title.trim().slice(0, 100),
    price: Math.max(1, Math.round(input.price)),
    priceLabel: input.priceLabel.trim().slice(0, 40),
    area: input.area.trim().slice(0, 40),
    installmentAvailable: Boolean(input.installmentAvailable),
    beds: Math.max(0, Math.min(50, Math.round(input.beds))),
    baths: Math.max(0, Math.min(50, Math.round(input.baths))),
    furnishing: input.furnishing || 'Unfurnished',
    amenities: cleanAmenities,
    youtubeLinks: cleanYoutube,
    images: cleanImages,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanAddress) payload.fullAddress = cleanAddress;
  if (input.subType?.trim()) payload.subType = input.subType.trim().slice(0, 40);
  if (cleanDescription) payload.description = cleanDescription;

  try {
    await setDoc(ref, payload);
    return {
      id: ref.id,
      purpose: input.purpose,
      city: String(payload.city),
      locality: String(payload.locality),
      fullAddress: cleanAddress,
      category: input.category,
      subType: input.subType,
      title: String(payload.title),
      price: Number(payload.price),
      priceLabel: String(payload.priceLabel),
      area: String(payload.area),
      installmentAvailable: Boolean(payload.installmentAvailable),
      beds: Number(payload.beds),
      baths: Number(payload.baths),
      furnishing: input.furnishing || 'Unfurnished',
      amenities: cleanAmenities,
      youtubeLinks: cleanYoutube,
      images: cleanImages,
      image: cleanImages[0] || '',
      alt: cleanImages[0] ? String(payload.title) : '',
      ownerId: uid,
      agencyName: String(payload.agencyName),
      description: cleanDescription,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDealerListing(listingId: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await deleteDoc(doc(db, 'listings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitDealerLead(input: {
  listingId: string;
  listingTitle: string;
  dealerId: string;
  buyerName: string;
  buyerContact: string;
  message: string;
}): Promise<void> {
  const ref = doc(collection(db, 'leads'));
  const path = `leads/${ref.id}`;
  try {
    await setDoc(ref, {
      listingId: input.listingId,
      listingTitle: input.listingTitle.trim().slice(0, 140),
      dealerId: input.dealerId,
      buyerName: input.buyerName.trim().slice(0, 80),
      buyerContact: input.buyerContact.trim().slice(0, 120),
      message: input.message.trim().slice(0, 1000),
      status: 'unread',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchDealerLeads(dealerId: string): Promise<DealerLead[]> {
  const path = 'leads';
  try {
    const q = query(
      collection(db, 'leads'),
      where('dealerId', '==', dealerId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt;
      const createdAtMs =
        ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
      return {
        id: d.id,
        listingId: String(data.listingId || ''),
        listingTitle: String(data.listingTitle || ''),
        dealerId: String(data.dealerId || dealerId),
        buyerName: String(data.buyerName || ''),
        buyerContact: String(data.buyerContact || ''),
        message: String(data.message || ''),
        status: data.status === 'read' ? 'read' : 'unread',
        createdAtMs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markLeadAsRead(leadId: string): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    await updateDoc(doc(db, 'leads', leadId), { status: 'read' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserSavedIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/saved`;
  try {
    const q = query(
      collection(db, 'users', uid, 'saved'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().propertyId || d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserProperty(uid: string, propertyId: string): Promise<void> {
  const path = `users/${uid}/saved/${propertyId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'saved', propertyId), {
      userId: uid,
      propertyId,
      savedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeUserProperty(uid: string, propertyId: string): Promise<void> {
  const path = `users/${uid}/saved/${propertyId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'saved', propertyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitAlertSubscription(
  name: string,
  email: string,
  city: string
): Promise<void> {
  const ref = doc(collection(db, 'alertSubscriptions'));
  const path = `alertSubscriptions/${ref.id}`;
  try {
    await setDoc(ref, {
      name: name.trim().slice(0, 80),
      email: email.trim().slice(0, 120),
      city: city.trim().slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface EncryptedConversation {
  id: string;
  listingId: string;
  listingTitle: string;
  listingCity: string;
  listingPriceLabel: string;
  dealerId: string;
  dealerAgencyName: string;
  buyerId: string;
  buyerName: string;
  buyerPublicKey: EcPublicKeyMap;
  dealerPublicKey: EcPublicKeyMap;
  lastMessageCiphertext: string;
  lastMessageIv: string;
  lastMessageSenderId: string;
  unreadByDealer: number;
  unreadByBuyer: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EncryptedMessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: 'buyer' | 'dealer';
  algorithm: 'ECDH-P256-AES-GCM';
  ciphertext: string;
  iv: string;
  senderPublicKey: EcPublicKeyMap;
  recipientPublicKey: EcPublicKeyMap;
  createdAtMs: number;
}

function toTimestampMs(val: unknown): number {
  if (val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function parseConversationDoc(id: string, data: Record<string, unknown>): EncryptedConversation | null {
  if (
    !isValidEcPublicKeyMap(data.buyerPublicKey) ||
    !isValidEcPublicKeyMap(data.dealerPublicKey)
  ) {
    return null;
  }
  return {
    id,
    listingId: String(data.listingId || ''),
    listingTitle: String(data.listingTitle || ''),
    listingCity: String(data.listingCity || ''),
    listingPriceLabel: String(data.listingPriceLabel || ''),
    dealerId: String(data.dealerId || ''),
    dealerAgencyName: String(data.dealerAgencyName || ''),
    buyerId: String(data.buyerId || ''),
    buyerName: String(data.buyerName || ''),
    buyerPublicKey: data.buyerPublicKey,
    dealerPublicKey: data.dealerPublicKey,
    lastMessageCiphertext: String(data.lastMessageCiphertext || ''),
    lastMessageIv: String(data.lastMessageIv || ''),
    lastMessageSenderId: String(data.lastMessageSenderId || ''),
    unreadByDealer: Number(data.unreadByDealer || 0),
    unreadByBuyer: Number(data.unreadByBuyer || 0),
    createdAtMs: toTimestampMs(data.createdAt),
    updatedAtMs: toTimestampMs(data.updatedAt),
  };
}

export function buildConversationId(listingId: string, buyerId: string): string {
  const cleanListing = listingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
  const cleanBuyer = buyerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
  return `${cleanListing}_${cleanBuyer}`;
}

export async function ensureDealerPublishedPublicKey(
  dealerUid: string
): Promise<StoredE2eeIdentity> {
  const identity = await getOrCreateUserE2eeIdentity(dealerUid);
  const path = `dealerPublicKeys/${dealerUid}`;
  try {
    const keyRef = doc(db, 'dealerPublicKeys', dealerUid);
    const snap = await getDoc(keyRef);
    const existingData = snap.exists() ? snap.data() : null;
    if (
      !existingData ||
      existingData.fingerprint !== identity.fingerprint ||
      !isValidEcPublicKeyMap(existingData.publicKey)
    ) {
      await setDoc(keyRef, {
        uid: dealerUid,
        publicKey: identity.publicKey,
        fingerprint: identity.fingerprint.slice(0, 64),
        updatedAt: serverTimestamp(),
      });
    }
    return identity;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchDealerPublicKey(
  dealerId: string
): Promise<{ publicKey: EcPublicKeyMap; fingerprint: string } | null> {
  const path = `dealerPublicKeys/${dealerId}`;
  try {
    const snap = await getDoc(doc(db, 'dealerPublicKeys', dealerId));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!isValidEcPublicKeyMap(data.publicKey)) return null;
    return {
      publicKey: data.publicKey,
      fingerprint: String(data.fingerprint || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchBuyerListingConversation(
  listingId: string,
  buyerId: string
): Promise<EncryptedConversation | null> {
  const convId = buildConversationId(listingId, buyerId);
  const path = `conversations/${convId}`;
  try {
    const snap = await getDoc(doc(db, 'conversations', convId));
    if (!snap.exists()) return null;
    return parseConversationDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureEncryptedConversation(input: {
  listing: PropertyListing;
  buyerId: string;
  buyerName: string;
  buyerPublicKey: EcPublicKeyMap;
  dealerPublicKey: EcPublicKeyMap;
}): Promise<EncryptedConversation> {
  if (!input.listing.ownerId) {
    throw new Error('This listing does not have an active dealer account.');
  }
  const convId = buildConversationId(input.listing.id, input.buyerId);
  const path = `conversations/${convId}`;
  const convRef = doc(db, 'conversations', convId);

  try {
    const snap = await getDoc(convRef);
    if (snap.exists()) {
      const parsed = parseConversationDoc(snap.id, snap.data());
      if (parsed) return parsed;
    }

    const cleanTitle = input.listing.title.trim().slice(0, 140) || 'Property Inquiry';
    const cleanCity = input.listing.city.trim().slice(0, 40) || 'Pakistan';
    const cleanPrice = input.listing.priceLabel.trim().slice(0, 40) || 'Contact Dealer';
    const cleanAgency = (input.listing.agencyName || 'ArzePak Dealer').trim().slice(0, 100);
    const cleanBuyer = input.buyerName.trim().slice(0, 80) || 'ArzePak User';

    await setDoc(convRef, {
      listingId: input.listing.id,
      listingTitle: cleanTitle.length >= 2 ? cleanTitle : 'Property Listing',
      listingCity: cleanCity.length >= 2 ? cleanCity : 'Pakistan',
      listingPriceLabel: cleanPrice.length >= 2 ? cleanPrice : 'PKR',
      dealerId: input.listing.ownerId,
      dealerAgencyName: cleanAgency.length >= 2 ? cleanAgency : 'Dealer',
      buyerId: input.buyerId,
      buyerName: cleanBuyer.length >= 2 ? cleanBuyer : 'Buyer',
      buyerPublicKey: input.buyerPublicKey,
      dealerPublicKey: input.dealerPublicKey,
      lastMessageCiphertext: '',
      lastMessageIv: '',
      lastMessageSenderId: input.buyerId,
      unreadByDealer: 0,
      unreadByBuyer: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: convId,
      listingId: input.listing.id,
      listingTitle: cleanTitle,
      listingCity: cleanCity,
      listingPriceLabel: cleanPrice,
      dealerId: input.listing.ownerId,
      dealerAgencyName: cleanAgency,
      buyerId: input.buyerId,
      buyerName: cleanBuyer,
      buyerPublicKey: input.buyerPublicKey,
      dealerPublicKey: input.dealerPublicKey,
      lastMessageCiphertext: '',
      lastMessageIv: '',
      lastMessageSenderId: input.buyerId,
      unreadByDealer: 0,
      unreadByBuyer: 0,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendEncryptedChatMessage(input: {
  conversation: EncryptedConversation;
  senderId: string;
  senderRole: 'buyer' | 'dealer';
  plaintext: string;
  myIdentity: StoredE2eeIdentity;
}): Promise<void> {
  const cleanText = input.plaintext.trim().slice(0, 2000);
  if (!cleanText) return;

  const peerPublicKey =
    input.senderRole === 'buyer'
      ? input.conversation.dealerPublicKey
      : input.conversation.buyerPublicKey;

  const { ciphertext, iv } = await encryptE2eeMessage(
    cleanText,
    input.myIdentity.privateKeyJwk,
    peerPublicKey
  );

  const convRef = doc(db, 'conversations', input.conversation.id);
  const msgRef = doc(collection(db, 'conversations', input.conversation.id, 'messages'));
  const path = `conversations/${input.conversation.id}/messages/${msgRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      conversationId: input.conversation.id,
      senderId: input.senderId,
      senderRole: input.senderRole,
      algorithm: 'ECDH-P256-AES-GCM',
      ciphertext: ciphertext.slice(0, 8000),
      iv: iv.slice(0, 64),
      senderPublicKey: input.myIdentity.publicKey,
      recipientPublicKey: peerPublicKey,
      createdAt: serverTimestamp(),
    });

    const convUpdate: Record<string, unknown> = {
      lastMessageCiphertext: ciphertext.slice(0, 4000),
      lastMessageIv: iv.slice(0, 64),
      lastMessageSenderId: input.senderId,
      updatedAt: serverTimestamp(),
    };

    if (input.senderRole === 'buyer') {
      convUpdate.buyerPublicKey = input.myIdentity.publicKey;
      convUpdate.unreadByDealer = Math.min(1000, (input.conversation.unreadByDealer || 0) + 1);
      convUpdate.unreadByBuyer = 0;
    } else {
      convUpdate.dealerPublicKey = input.myIdentity.publicKey;
      convUpdate.unreadByBuyer = Math.min(1000, (input.conversation.unreadByBuyer || 0) + 1);
      convUpdate.unreadByDealer = 0;
    }

    batch.update(convRef, convUpdate);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markConversationRead(
  conversationId: string,
  role: 'buyer' | 'dealer'
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      ...(role === 'dealer' ? { unreadByDealer: 0 } : { unreadByBuyer: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeConversationsForRole(
  uid: string,
  role: 'dealer' | 'buyer',
  onUpdate: (items: EncryptedConversation[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const field = role === 'dealer' ? 'dealerId' : 'buyerId';
  const q = query(collection(db, 'conversations'), where(field, '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const parsed: EncryptedConversation[] = [];
      for (const d of snap.docs) {
        const item = parseConversationDoc(d.id, d.data());
        if (item) parsed.push(item);
      }
      parsed.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(parsed);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Conversation subscription error:', error);
    }
  );
}

export function subscribeConversationMessages(
  conversationId: string,
  onUpdate: (items: EncryptedMessageRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const records: EncryptedMessageRecord[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (
          !isValidEcPublicKeyMap(data.senderPublicKey) ||
          !isValidEcPublicKeyMap(data.recipientPublicKey)
        ) {
          continue;
        }
        records.push({
          id: d.id,
          conversationId: String(data.conversationId || conversationId),
          senderId: String(data.senderId || ''),
          senderRole: data.senderRole === 'dealer' ? 'dealer' : 'buyer',
          algorithm: 'ECDH-P256-AES-GCM',
          ciphertext: String(data.ciphertext || ''),
          iv: String(data.iv || ''),
          senderPublicKey: data.senderPublicKey,
          recipientPublicKey: data.recipientPublicKey,
          createdAtMs: toTimestampMs(data.createdAt),
        });
      }
      records.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onUpdate(records);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Messages subscription error:', error);
    }
  );
}

