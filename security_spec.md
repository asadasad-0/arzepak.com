# Security Specification — ArzePak Firestore Rules

## 1. Data Invariants
- Every document in `/dealers/{dealerId}` must have `uid == request.auth.uid == dealerId` and a verified email token.
- Private dealer PII (`email`, `phone`) in `/dealers/{dealerId}` is never readable by anyone other than the owning user.
- Every document in `/dealerPublicKeys/{dealerId}` stores only public ECDH P-256 coordinates (`kty: 'EC'`, `crv: 'P-256'`, `x`, `y`) and a SHA-256 key fingerprint; only the verified dealer owner with an active `/dealers/{dealerId}` document can create or rotate their key.
- Every document in `/listings/{listingId}` must reference an existing dealer profile at `/dealers/$(request.auth.uid)`, and `ownerId` must match `request.auth.uid` and remain immutable after creation.
- Every document in `/conversations/{conversationId}` strictly enforces `buyerId == request.auth.uid || dealerId == request.auth.uid` on both `get` and `list`, validates listing ownership on creation, locks `buyerId`, `dealerId`, `listingId`, and `createdAt` immutably, and stores only AES-256-GCM ciphertext (`lastMessageCiphertext`, `lastMessageIv`) for message previews.
- Every document in `/conversations/{conversationId}/messages/{messageId}` enforces parent membership via `get()` on `/conversations/{conversationId}`, requires `senderId == request.auth.uid`, verifies `senderRole` matches the caller's role in the parent thread, requires `algorithm == 'ECDH-P256-AES-GCM'`, and forbids updates/deletes (immutable audit log).
- Every document in `/users/{userId}/saved/{propertyId}` must belong strictly to `userId == request.auth.uid`.
- Every document in `/alertSubscriptions/{subscriptionId}` is strictly write-only (`allow read, update, delete: if false`) so subscriber emails cannot be enumerated or read.
- All timestamps (`createdAt`, `updatedAt`, `savedAt`) must equal `request.time`.

## 2. Adversarial Test Matrix ("Dirty Dozen" Payloads)
1. Shadow field injection on `/dealers/{uid}` (`isVerified: true`) -> rejected by `keys().hasOnly(...)`.
2. Identity spoofing on `/dealers/{uid}` (`uid: "other_user"`) -> rejected by `data.uid == request.auth.uid`.
3. Unverified email token (`email_verified: false`) writing to `/dealers/{uid}` or `/conversations/{id}` -> rejected by `isVerifiedUser()`.
4. Non-owner reading `/dealers/{otherUid}` -> rejected by `isOwner(dealerId)`.
5. Oversized string (`agencyName` > 100 chars or `ciphertext` > 8000 chars) -> rejected by `.size()` limits.
6. Client-forged `createdAt` or `updatedAt` timestamp -> rejected by `== request.time`.
7. Creating a listing in `/listings/{id}` without an existing `/dealers/{uid}` doc -> rejected by `exists(/databases/$(database)/documents/dealers/$(request.auth.uid))`.
8. Creating a conversation referencing a `dealerId` that does not own the target `listingId` -> rejected by `get(.../listings/$(incoming().listingId)).data.ownerId == incoming().dealerId`.
9. Third-party user attempting `get` or `list` on `/conversations` or `/conversations/{id}/messages` -> rejected by `buyerId == request.auth.uid || dealerId == request.auth.uid`.
10. Buyer spoofing `senderRole: "dealer"` inside `/conversations/{id}/messages` -> rejected by parent thread `dealerId == request.auth.uid` check.
11. Modifying or deleting an encrypted message in `/conversations/{id}/messages/{msgId}` -> rejected by `allow update, delete: if false`.
12. Malicious path ID (`conversationId` > 128 chars or containing invalid characters) -> rejected by `isValidId(...)`.
