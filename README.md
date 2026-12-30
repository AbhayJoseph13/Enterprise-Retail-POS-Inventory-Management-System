# LEDGER — Autonomous Supermarket POS, Multi-Store Fleet & AI Inventory Platform

LEDGER is an enterprise-grade retail Point-of-Sale (POS), multi-store fleet orchestration, and autonomous inventory optimization platform built for supermarkets and retail chains. It features high-speed offline-first billing, barcode optical scanning with Open Food Facts catalog integration, split-tender digital payments via Cashfree Sandbox, Firebase Authentication with Google SSO, Firebase Cloud Messaging (FCM) push notifications, micro-climate weather-driven demand forecasting via Open-Meteo, autonomous reordering, blockchain-anchored supply chain "Chain of Custody", and a centralized Separation-of-Duties manager approval inbox.

---

## 🏛️ System Architecture

- **Frontend**: React 19, TypeScript, Vite, Neobrutalist design system (`src/index.css`), Lucide Icons, Canvas Barcode & Thermal Receipt generator, Recharts data visualization.
- **Backend**: Node.js, Express, TypeScript, MongoDB & Mongoose ORM, Ethers.js v6 for EVM Smart Contracts, WebSocket Server for Mobile Companion Device Bridge.
- **Local Resilience**: IndexedDB offline transaction queue, background heartbeat synchronization, conflict-resilient bulk sync.
- **Architecture**: 6 decomposed domain contexts (`AuthContext`, `UIContext`, `InventoryContext`, `CartContext`, `TransactionContext`, `SupplierContext`) unified through a backwards-compatible `AppContextComposer`.

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           LEDGER CLIENT (React 19)                              │
│  ┌───────────────┐ ┌──────────────────┐ ┌─────────────────┐ ┌────────────────┐  │
│  │ POS Billing   │ │ Central Approval │ │ AI Forecasting  │ │ Chain of       │  │
│  │ (Hotkeys Dock)│ │ Desk (5 Tabs)    │ │ (Open-Meteo)    │ │ Custody        │  │
│  └───────┬───────┘ └────────┬─────────┘ └────────┬────────┘ └───────┬────────┘  │
│          │                  │                    │                  │           │
│  ┌───────▼──────────────────▼────────────────────▼──────────────────▼────────┐  │
│  │                  Domain Context Architecture                              │  │
│  │     (Auth • UI • Inventory • Cart • Transactions • Suppliers)             │  │
│  └───────────────────────────────────┬───────────────────────────────────────┘  │
└──────────────────────────────────────┼──────────────────────────────────────────┘
                                       │ REST, Cookies & WebSocket
┌──────────────────────────────────────▼──────────────────────────────────────────┐
│                      LEDGER SERVER (Express + MongoDB)                          │
│  ┌────────────────────┐ ┌───────────────────┐ ┌──────────────────────────────┐  │
│  │ Cashfree Gateway   │ │ Open Food Facts   │ │ Firebase Auth & FCM Engine   │  │
│  │ Sandbox Controller │ │ Barcode Proxy     │ │ (Token Verification)         │  │
│  └────────────────────┘ └───────────────────┘ └──────────────────────────────┘  │
│  ┌──────────────────────────────────────────┐ ┌──────────────────────────────┐  │
│  │ Blockchain Service (Ethers.js v6)        │ │ Atomic Sequential Counter    │  │
│  │ (SupplyChainLedger.sol / Fallback)       │ │ (INV-{STORE}-{YYYY}-{SEQ})   │  │
│  └──────────────────────────────────────────┘ └──────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────────────────────┐  │
│  │ WebSocket Hardware Bridge: Mobile Camera Scanner & Thermal Printer        │  │
│  └───────────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🔒 Security & Architecture Hardening

1. **Bcrypt Password & PIN Hashing**: User credentials hashed with bcrypt before saving to MongoDB; authenticated via timing-safe `comparePassword()`.
2. **First-Login Password Change**: Seeded users must change their password upon initial login before entering the system.
3. **HttpOnly Session Cookies**: JWT sessions are issued inside secure, signed `httpOnly` cookies (`ledger_token`) rather than vulnerable `localStorage` tokens.
4. **Strict Startup Validation**: Backend immediately halts startup if critical configuration (`JWT_SECRET`, `MONGODB_URI`, `CORS_ORIGIN`) is missing.
5. **CORS Restriction**: Removed wildcard CORS fallback; strictly accepts origins from `CORS_ORIGIN`.
6. **Server-Side Authorization**: Financial operations enforce `requireRole` middleware on the server (`cashier`, `manager`, `owner`).
7. **Atomic Operations**:
   - Sequential invoice generation: `INV-{STOREID}-{YYYY}-{SEQUENCE}` using atomic MongoDB `$inc` sequences.
   - Stock decrements: `findOneAndUpdate` with `{ currentStock: { $gte: qty } }` preventing negative stock.
8. **Zero Browser Dialogs**: Eradicated `alert()`, `confirm()`, and `prompt()`; replaced with animated Neobrutalist toasts and modal dialogs.

---

## ⛓️ Blockchain Supply Chain & "Chain of Custody"

LEDGER tracks batch provenance from manufacturer to store shelf with cryptographic immutability:
- **Smart Contract (`SupplyChainLedger.sol`)**: Deployed on Ethereum/Hardhat EVM. Records every handoff with SHA-256 / `keccak256` hashing and block heights.
- **Graceful Degradation**: If an EVM node is offline, the backend transparently uses an in-memory cryptographically-anchored ledger so POS operations never fail.
- **Emergency Product Recall**: Authorizes Quality Assurance managers to immediately freeze a contaminated batch across all stores, locking it against POS checkout.
- **UI Terminal (`ChainOfCustody.tsx`)**: Interactive timeline, QR verification, live barcode custody scanning, and cold-chain temperature monitoring.

---

## 🛒 Quick-Commerce Product Catalog

Populated with authentic packaged grocery products from **Blinkit**, **BigBasket**, and **Swiggy Instamart**:
- **Brands**: Amul, Tata, Fortune, Maggi, Aashirvaad, Wagh Bakri, Everest, Parle-G, Vim, Lay's, Mother Dairy, Daawat, Haldiram's, Cadbury Silk, Surf Excel, Nandini, iD Fresh, MTR, Mysore Sandal, Dettol.
- **Enrichment**: Real packshot images, MRPs, EAN/UPC barcodes, GST rates, nutritional highlights, and FEFO expiry batches.

---

## 🌐 External API Integrations

### 1. Cashfree Payments API (Sandbox Gateway)
- **UPI QR & Split-Tender Digital Payments**: Live payment sessions, dynamic NPCI UPI QR codes, split-tender checkout (Cash + UPI + Card).
- **Transaction States**: Handles `PAID`, `PENDING`, `FAILED`, and `CANCELLED` transactions with simulated testing triggers.

### 2. Open Food Facts API (Barcode Lookup)
- Queries Open Food Facts REST API to retrieve product name, brand, category, packaging, and imagery for newly scanned barcodes with an editable verification drawer.

### 3. Firebase Authentication & Google SSO
- Google Sign-In with client SDK (`firebase/auth`) and server-side token verification (`firebase-admin`).

### 4. Firebase Cloud Messaging (FCM)
- Role-targeted push alerts for low stock, near-expiry risk, high-value purchase orders (>₹25k), and stock count audits.

### 5. Open-Meteo Weather API
- Queries 7-day microclimate forecasts for retail store locations and applies predictive category demand lift (e.g. extreme heat increases beverage velocity).

---

## ⌨️ POS Ergonomics & Cashier Hotkeys

The POS screen includes a persistent bottom hotkey dock wired to global keyboard shortcuts:
- `F1`: Cashier Quick Reference & Help Modal
- `F2`: Start New Bill / Clear Cart
- `F3`: Focus Search Input
- `F4`: Park / Hold Current Cart
- `F8`: Recall Held Order Drawer
- `F9`: Quick Pay with Cash
- `F10`: Quick Pay with UPI / Cashfree
- `Esc`: Dismiss active dialog / Clear Cart

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ (tested on Node v20+)
- npm or pnpm
- MongoDB running locally on `mongodb://127.0.0.1:27017`

### 1. Configure Environment

Copy `.env.example` in `server/`:
```bash
cp server/.env.example server/.env
```

Ensure the following variables are present:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/retail_pos
JWT_SECRET=super_secret_pos_jwt_key_2026_dev_secure
CORS_ORIGIN=http://localhost:5173
```

### 2. Install Dependencies

```bash
npm install
npm --prefix server install
```

### 3. Seed Database (Optional)

```bash
npm --prefix server run seed
```

### 4. Run Development Servers

Run both Frontend (Vite) and Backend (Express) simultaneously:
```bash
npm run dev:all
```
- Client runs at: `http://localhost:5173`
- Server runs at: `http://localhost:5000`

### 5. Run Unit Tests

Execute the Vitest unit test suite (Cart calculations, RBAC permissions, ML forecasting, and Blockchain custody):
```bash
npm test
```

### 6. Build for Production

```bash
# Build Frontend
npm run build

# Build Backend
npm --prefix server run build
```

---

## 📄 License
ISC License — Developed for Enterprise Supermarket Retail Chains & Hypermarkets.

## 👥 Contributors
- **[Rahul Parmar](https://github.com/rhlprmr)**
