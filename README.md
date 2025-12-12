# Accounte Dashboard

A React + Vite + Tailwind + Firebase app for a campus-style book marketplace. Students browse, buy, sell, chat, and manage profiles; admins run an inventory-backed store. Data is stored in Firebase Realtime Database, files in Firebase Storage, and auth via Firebase Auth.

## How the system works
- **Books**: Two sources flow into the UI: admin inventory (`adminPortal/inventory/books`) and student marketplace listings (`marketplace`). Filters let you switch admin vs pre-owned, by department, and search.
- **Cart/Favorites**: Per-user cart and favorites live under `cart/{uid}` and `favorites/{uid}`. Counts update live.
- **Orders**:
  - Buyer view merges admin orders (`orders/{uid}`) and marketplace orders (`marketOrders/{uid}`), sorted by created date. Admin status mirror (`admin/orders`) can override buyer order status to move items to history when admins mark them completed.
  - Seller view pulls `sellerOrders/{uid}` to track sales of your listings.
  - Order receipts show items, pickup details, QR, and allow cancel while pending.
- **Chat**: Conversations are stored under `chats`. Buyers can message sellers from listings or profile cards. Unread counts show in the header.
- **Profile**: Profiles live in `members/{uid}` with names, avatar, and cover URLs. Owners can edit names, upload avatar/cover (stored under `members/{uid}/` in Storage), and save; others can view, message, or report. The header avatar button opens your own profile.
- **Notifications**: `notifications/{uid}` holds order and system events; unread badges display in the header.
- **Admin activity**: Admin actions are logged in `adminPortal/activityLog` for audit.

## Run locally
1. Install dependencies:
	```bash
	npm install
	```
2. Create `.env.local` with your Firebase values (see below).
3. Start Vite dev server:
	```bash
	npm run dev
	```

## Environment variables
These are read via `VITE_FIREBASE_*` in `src/utils/firebase.js`:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
```

## Deploy to Firebase Hosting
```
npm install -g firebase-tools
firebase login
firebase init
firebase deploy
```