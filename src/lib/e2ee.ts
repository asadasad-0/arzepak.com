export interface EcPublicKeyMap {
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
}

export interface StoredE2eeIdentity {
  publicKey: EcPublicKeyMap;
  privateKeyJwk: JsonWebKey;
  fingerprint: string;
}

const KEY_STORAGE_PREFIX = 'arzepak_e2ee_v1_';

function requireSubtleCrypto(): SubtleCrypto {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is required for end-to-end encryption.');
  }
  return window.crypto.subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isValidEcPublicKeyMap(val: unknown): val is EcPublicKeyMap {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    obj.kty === 'EC' &&
    obj.crv === 'P-256' &&
    typeof obj.x === 'string' &&
    obj.x.length >= 20 &&
    obj.x.length <= 128 &&
    typeof obj.y === 'string' &&
    obj.y.length >= 20 &&
    obj.y.length <= 128
  );
}

export async function computeKeyFingerprint(pub: EcPublicKeyMap): Promise<string> {
  const subtle = requireSubtleCrypto();
  const encoded = new TextEncoder().encode(`${pub.kty}|${pub.crv}|${pub.x}|${pub.y}`);
  const digest = await subtle.digest('SHA-256', encoded);
  const hex = Array.from(new Uint8Array(digest).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  return `${hex.slice(0, 4)} · ${hex.slice(4, 8)} · ${hex.slice(8, 12)} · ${hex.slice(12, 16)}`;
}

async function importPrivateEcdhKey(privateKeyJwk: JsonWebKey): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  return subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveKey']
  );
}

async function importPublicEcdhKey(pub: EcPublicKeyMap): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  return subtle.importKey(
    'jwk',
    {
      kty: pub.kty,
      crv: pub.crv,
      x: pub.x,
      y: pub.y,
      ext: true,
    },
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
}

export async function getOrCreateUserE2eeIdentity(
  uid: string
): Promise<StoredE2eeIdentity> {
  const subtle = requireSubtleCrypto();
  const storageKey = `${KEY_STORAGE_PREFIX}${uid}`;

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredE2eeIdentity;
      if (
        isValidEcPublicKeyMap(parsed?.publicKey) &&
        parsed?.privateKeyJwk &&
        typeof parsed.privateKeyJwk.d === 'string'
      ) {
        await importPrivateEcdhKey(parsed.privateKeyJwk);
        const fingerprint =
          parsed.fingerprint || (await computeKeyFingerprint(parsed.publicKey));
        return {
          publicKey: parsed.publicKey,
          privateKeyJwk: parsed.privateKeyJwk,
          fingerprint,
        };
      }
    }
  } catch {
    // Regenerate below if stored key is unreadable or corrupted
  }

  const pair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  );

  const pubJwk = await subtle.exportKey('jwk', pair.publicKey);
  const privJwk = await subtle.exportKey('jwk', pair.privateKey);

  if (!pubJwk.x || !pubJwk.y) {
    throw new Error('Failed to export public ECDH coordinates.');
  }

  const publicKey: EcPublicKeyMap = {
    kty: 'EC',
    crv: 'P-256',
    x: pubJwk.x,
    y: pubJwk.y,
  };
  const fingerprint = await computeKeyFingerprint(publicKey);

  const identity: StoredE2eeIdentity = {
    publicKey,
    privateKeyJwk: privJwk,
    fingerprint,
  };

  try {
    localStorage.setItem(storageKey, JSON.stringify(identity));
  } catch {
    // Continue with in-memory identity if localStorage is blocked
  }

  return identity;
}

async function deriveSharedAesGcmKey(
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKey: EcPublicKeyMap
): Promise<CryptoKey> {
  const subtle = requireSubtleCrypto();
  const [privKey, pubKey] = await Promise.all([
    importPrivateEcdhKey(myPrivateKeyJwk),
    importPublicEcdhKey(peerPublicKey),
  ]);

  return subtle.deriveKey(
    { name: 'ECDH', public: pubKey },
    privKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptE2eeMessage(
  plaintext: string,
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKey: EcPublicKeyMap
): Promise<{ ciphertext: string; iv: string }> {
  const subtle = requireSubtleCrypto();
  const aesKey = await deriveSharedAesGcmKey(myPrivateKeyJwk, peerPublicKey);
  const ivBytes = window.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const plainBytes = new TextEncoder().encode(plaintext);
  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    aesKey,
    plainBytes
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64(ivBytes),
  };
}

export async function decryptE2eeMessage(
  ciphertextB64: string,
  ivB64: string,
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKey: EcPublicKeyMap
): Promise<string> {
  const subtle = requireSubtleCrypto();
  const aesKey = await deriveSharedAesGcmKey(myPrivateKeyJwk, peerPublicKey);
  const ivBytes = base64ToBytes(ivB64);
  const cipherBytes = base64ToBytes(ciphertextB64);
  const plainBuffer = await subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes },
    aesKey,
    cipherBytes
  );
  return new TextDecoder().decode(plainBuffer);
}
