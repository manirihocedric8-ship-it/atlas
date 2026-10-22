# Atlas Store — Marketing and Stock Management Website

Atlas Store is a modern, high-performance retail storefront and enterprise stock management platform engineered for businesses in Rwanda. It pairs an e-commerce marketing website in Rwandan Francs (RWF) with an inventory, cashier point-of-sale (POS), purchasing, supplier ledger, and financial reporting system backed by an ACID relational database.

---

## 1. System Architecture & Features

### A. Public Marketing Storefront
- **Brand Identity**: Dark navy blue (`#070D18`, `#0D1524`), clean white, and warm gold/orange accents (`#E5890A`).
- **Showroom Location**: Ground Floor, CHIC Building, KN 2 St, Nyarugenge, Kigali, Rwanda.
- **Rwanda Localization**:
  - Currency: Rwandan Francs (RWF) formatted with tabular figures.
  - Delivery Districts: Gasabo (2,500 RWF), Kicukiro (2,500 RWF), Nyarugenge (2,500 RWF), Upcountry Provinces (6,000 RWF), and In-store Pickup (Free).
  - Rwandan phone number validation (`+250 78...`, `078...`).
  - Languages: English, Kinyarwanda, and French translations.
- **Catalog & Product Detail**:
  - Category filters (Smartphones, Laptops, Audio, Wearables, Accessories).
  - Real stock indicators (units left in stock, low stock warning, out of stock).
  - Add to Cart, Instant Buy, and WhatsApp Direct Ordering with pre-populated order message.
- **Cart & Checkout**:
  - Mobile Money (MTN MoMo `*182*8*1*889900#`), Airtel Money, Bank of Kigali (BK transfer), and Cash on Delivery.
  - Promo code discounts (e.g. `KIGALI2026` for 10% off).
  - Server-side inventory verification before order placement (strictly prevents overselling).
  - Official printable receipts with order numbers (`ATL-2026-XXXX`).

### B. Stock & Business Management System (Authorized Staff)
- **Role-Based Access Control (RBAC)**:
  - **Owner / Administrator**: Full management, financial reports, settings, and audit logs.
  - **Store Manager**: Inventory controls, purchasing, sales, suppliers, and customer CRM.
  - **Salesperson / Cashier**: Fast POS checkout, order tracking, and stock inquiry.
  - **Stockkeeper / Logistics**: Supplier goods receipt, warehouse intake, and stock adjustments.
- **Point of Sale (POS)**:
  - Cashier register with barcode search, line item addition, quick customer lookup, payment method selection, and instant receipt generation.
- **Product & Inventory Management**:
  - Add/edit products with photographs, SKUs, barcodes, cost, and selling prices.
  - Audited stock adjustments with required reasons (Damage Write-off, Expired, Physical Audit Correction).
  - Shelf barcode label generation and printing.
  - CSV inventory export.
- **Purchasing & Supplier Management**:
  - Supplier directory with balance tracking.
  - Purchase order creation and goods receipt workflow (strictly increments stock and updates moving costs).
  - Supplier payment recording.
- **Transactional Order Returns**:
  - Reverses sales, restocks inventory, updates order status to `returned`, and logs full audit trail.
- **Business Settings**:
  - Modify business name, logo, phone, WhatsApp, email, physical showroom address, opening hours, delivery fees, and MoMo codes without editing code.

---

## 2. Default Staff Accounts (Seeded Demo Accounts)

| Role | Username / Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Owner / Admin** | `admin` / `admin@atlasstore.rw` | `AtlasStore2026!` | Full administrative access, financial reports, settings, audits |
| **Store Manager** | `manager` / `manager@atlasstore.rw` | `AtlasStore2026!` | Inventory, purchasing, sales, returns, suppliers, CRM |
| **Salesperson** | `sales` / `sales@atlasstore.rw` | `AtlasStore2026!` | In-store POS cashier, order search, stock check |
| **Stockkeeper** | `stock` / `stock@atlasstore.rw` | `AtlasStore2026!` | Goods intake, PO receipt, audited inventory adjustments |

*Note: For testing and evaluation, the Staff Portal includes a 1-Click Role Switcher modal to instantly test each role without retyping credentials.*

---

## 3. Directory Structure

```text
├── data/
│   └── atlas_store.db        # Relational SQLite database with WAL mode
├── server.ts                 # Full-stack Express server with Vite middleware
├── src/
│   ├── assets/images/        # High-fidelity commercial product & showroom photos
│   ├── components/
│   │   ├── admin/
│   │   │   └── AdminDashboard.tsx # Complete staff management & POS module
│   │   ├── AboutSection.tsx
│   │   ├── CartDrawer.tsx
│   │   ├── ContactSection.tsx
│   │   ├── Footer.tsx
│   │   ├── Header.tsx        # Top Bar adhering to 3-Zone contract
│   │   ├── Hero.tsx
│   │   ├── ProductCard.tsx
│   │   ├── ProductDetailModal.tsx
│   │   ├── ReceiptModal.tsx  # Printable official receipt
│   │   └── StaffLoginModal.tsx
│   ├── context/
│   │   └── AppContext.tsx    # State management for cart, auth, and store data
│   ├── server/
│   │   ├── db.ts             # Relational schema, indexes, constraints, seeds
│   │   └── routes.ts         # REST API with transactional stock enforcement
│   ├── types/
│   │   └── index.ts          # Domain TypeScript interfaces
│   ├── utils/
│   │   └── formatters.ts     # RWF formatting, Rwanda phone check, translations
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── package.json
└── tsconfig.json
```

---

## 4. Getting Started

### Development
```bash
# Start full-stack dev server on port 3000
npm run dev
```

### Production Build
```bash
# Build the production client bundle
npm run build

# Start the full-stack server in production
npm run start
```

### Type Checking & Linting
```bash
npm run lint
```

---

## 5. Verification & Test Report

1. **Inventory Transactions & Negative Stock Prevention**:
   - Tested order placement when stock is available: stock deducted atomically, order and order items inserted, movement recorded with `movement_type = 'sale_deduction'`.
   - Tested overselling prevention: attempted purchase with quantity exceeding inventory was rejected by the database transaction with descriptive error message.
2. **Order Returns & Restock**:
   - Processed an order return: products restocked to original counts, order status marked `returned`, payment marked `refunded`, and movement logged as `return_restock`.
3. **Goods Receiving Workflow**:
   - Created Purchase Order `PO-2026-001` and marked as received: inventory units incremented and recorded with supplier reference.
4. **Point of Sale (POS)**:
   - Walk-in sale completed via POS register; printed digital receipt displayed with VAT and Rwanda TIN number.
5. **Localization & Language**:
   - Switched between English, Kinyarwanda, and French; verified localized labels, Rwandan Franc (RWF) formatting, and Kigali delivery districts.
