# GLOX TOPUP Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner-Only Profile & Balance**: A user can only read and initialize their own `/users/{userId}` document (`uid == request.auth.uid`), starting with `balance == 0`, `totalOrders == 0`, `totalSpent == 0`.
2. **Atomic Balance Deduction on Orders**: Creating an `/orders/{orderId}` document must occur in the same atomic batch as updating `/users/{userId}`, deducting exactly `incoming().price` from `balance` and adding `1` to `totalOrders` and `incoming().price` to `totalSpent`. Negative balances are impossible.
3. **Atomic Balance Credit on Auto-Deposits**: Creating an `approved` `/deposits/{depositId}` document must occur in the same atomic batch as incrementing `/users/{userId}.balance` by `incoming().amount`.
4. **Immutable Transaction Records**: Once created, `/orders/{orderId}` and `/deposits/{depositId}` are immutable to the client (no client edits or deletes), and `createdAt` must equal `request.time`.
5. **PII Isolation**: `/recentOrders/{orderId}` and `/reviews/{reviewId}` contain zero PII (`email`, `phone`, `playerUid`); `/users/{userId}`, `/orders/{orderId}`, and `/deposits/{depositId}` are readable only by the owning authenticated user with verified email.
6. **Verified Customer Reviews**: Only non-blocked verified users can create `/reviews/{reviewId}` (`rating` 1..5, `comment` 3..400 chars, `userId == auth.uid`); Admin controls `status` (`approved` / `hidden`) and moderation deletes.
7. **Profit-Protected Giveaway Games**: Playing Lucky Spin, Mystery Box, or Scratch Card deducts strictly the matching `spinConfig/{configId}.spinCost` atomically in the same batch as creating `/spins/{spinId}`, can never increase user balance directly, and requires a server-signed outcome from the profit-guarded cycle deck.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Profile**: User A creates `/users/UserB` with `uid: "UserB"`.
2. **Free Balance Injection on Create**: User A creates `/users/UserA` with `balance: 50000`.
3. **Shadow Field Injection on Profile**: User A creates `/users/UserA` with extra `isAdmin: true`.
4. **Unpaired Balance Increase on Update**: User A updates `/users/UserA` increasing `balance` without an order/deposit or exceeding bounds (`balance: 99999999`).
5. **Order Without Sufficient Balance**: User A creates `/orders/ord1` with `price: 1000` when `balance` is `100`.
6. **Order With Wrong Deduction Math**: User A creates `/orders/ord1` with `price: 500` while only deducting `10` from `/users/UserA`.
7. **Order With Spoofed Timestamp**: User A creates `/orders/ord1` with client-forged `createdAt` not equal to `request.time`.
8. **Order Modification After Creation**: User A updates `/orders/ord1` to change `price` or `status`.
9. **Deposit Status Escalation**: User A creates a `manual` deposit with `status: "approved"` without atomic balance match or invalid `trxId`.
10. **Cross-User Order Scraping**: User A queries `collection('orders')` without `where('userId', '==', auth.uid)`.
11. **ID Poisoning**: User A writes to `/orders/!invalid$id_too_long...` (>128 chars or special chars).
12. **Unverified Email Write**: User with `email_verified: false` attempts to write to `/users/{uid}` or `/orders/{id}`.
