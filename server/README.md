# Retail POS Backend (Phase 1 - MongoDB & Express)

A production-ready Node.js, Express, TypeScript, and MongoDB backend for the Retail POS and Inventory Management system.

---

## 🏗 Architecture & Features
* **Database**: MongoDB with Mongoose (Local `mongodb://127.0.0.1:27017/retail_pos` or Atlas URI)
* **Auth & RBAC**: JWT Bearer token + fast 4-digit PIN authentication (Owner, Manager, Cashier, Inventory Staff)
* **Inventory & Batches**:
  * Product catalog with HSN codes, GST tax slabs (0%, 5%, 12%, 18%, 28%), and stock thresholds.
  * FEFO (First-Expired, First-Out) indexed batch allocation with automatic near-expiry flags.
* **POS Checkout & Transactions**:
  * Atomic stock and batch deductions during billing.
  * Split payments (Cash, UPI, Card) and automated invoice generation.
* **Returns & Refunds**:
  * Real-time return processing with conditional restocking into inventory.
* **Supplier & PO Management**:
  * Complete lifecycle: Draft -> Approval -> Receiving Goods -> Auto-creation of Batches in MongoDB.
* **Audit Trail**:
  * Immutable event logging with timestamps, user IDs, roles, and terminal tags.

---

## 🚀 Quick Start

### 1. Install Dependencies
Navigate into the `server` directory and install the packages:
```bash
cd server
npm install
```

### 2. Verify MongoDB
Ensure your local MongoDB service is running (default port `27017`):
```powershell
Get-Service MongoDB
```

Check configuration in [server/.env](file:///d:/projects/New%20folder/server/.env):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/retail_pos
JWT_SECRET=super_secret_pos_jwt_key_2026_dev
```

### 3. Seed Database
Populate MongoDB with the full master catalog, suppliers, batches, and users:
```bash
npm run seed
```

### 4. Start Development Server
```bash
npm run dev
```
The server will start at `http://localhost:5000/api`.

---

## 📡 API Endpoints Reference

### Health Check
* `GET /api/health` - Check server and DB status.

### Authentication
* `POST /api/auth/login-pin` - Authenticate cashier with 4-digit PIN.
  * Body: `{ "pin": "1234" }` (Owner: `1234`, Manager: `2345`, Cashier: `3456`, Inventory: `4567`)
* `GET /api/auth/users` - List all active users.
* `GET /api/auth/me` - Get logged-in user profile (Bearer token required).

### Products & Inventory
* `GET /api/products` - List products with optional query params `?category=Dairy%20&search=milk`
* `GET /api/products/barcode/:barcode` - Fast barcode scan lookup (e.g. `8901262010051`)
* `POST /api/products` - Create new product
* `PUT /api/products/:id` - Update product details
* `PATCH /api/products/:id/markdown` - Apply markdown discount (`{ "discountPercent": 15 }`)
* `POST /api/products/:id/adjust-stock` - Adjust stock with audit log (`{ "quantityDelta": 10, "reason": "Restock" }`)

### Batches (FEFO Tracking)
* `GET /api/batches` - List batches (`?productId=prod-1&status=active`)
* `POST /api/batches` - Add new batch manually

### Transactions & Billing
* `POST /api/transactions/checkout` - Process sale, atomically deduct product/batch stock, and generate invoice.
* `GET /api/transactions` - List past sales invoices.
* `GET /api/transactions/:invoiceNumber` - Retrieve single invoice.

### Refunds & Returns
* `POST /api/refunds` - Process customer return, restock items, and record audit trail.
* `GET /api/refunds` - List refund records.

### Suppliers & Purchase Orders
* `GET /api/suppliers` - List supplier directory.
* `POST /api/suppliers` - Add supplier.
* `GET /api/purchase-orders` - List all purchase orders.
* `POST /api/purchase-orders` - Generate purchase order.
* `PATCH /api/purchase-orders/:id/approve` - Approve purchase order.
* `POST /api/purchase-orders/:id/receive` - Receive goods, auto-create batches, and update stock.

### Audit Logs
* `GET /api/audit-logs` - Retrieve audit log records.
