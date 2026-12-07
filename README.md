<p align="center">
  <img src="public/sellory-logo.png" alt="Sellory" width="240" />
</p>

<h1 align="center">Sellory</h1>

<p align="center">
  <strong>Multi-Tenant Commerce Operations Platform</strong> — manage products, atomic stock ledgers, omnichannel orders, customers, invoices, payments, and revenue analytics from one isolated business workspace.
</p>

---

## 🚀 Overview

**Sellory** is a multi-business commerce operations SaaS built with **Next.js 16 (App Router)**, **TypeScript**, and **Supabase (PostgreSQL + Auth + Storage)**. Each workspace is strictly isolated via PostgreSQL **Row-Level Security (RLS)** and validated on the server through a centralized **Data Access Layer (DAL)**:

1. **Authenticates** sessions via Supabase Auth (`@supabase/ssr`) and `src/proxy.ts`, automatically routing guests to `/login` and signed-in members to `/dashboard`.
2. **Isolates** tenants at both the application layer (`requireBusinessContext()` + active-workspace cookie) and database layer (`is_business_member()` / `has_business_role()` RLS policies).
3. **Executes** sensitive commerce workflows inside atomic PostgreSQL RPC transactions — stock adjustments, multi-item order creation with stock deduction, order cancellation with automatic restock, invoicing, and payment reconciliation.
4. **Tracks** every inventory change in an immutable `inventory_movements` audit ledger (`initial`, `restock`, `sale`, `adjustment`, `return`).
5. **Reconciles** invoices and payments automatically — recording completed payments updates invoice/order payment totals and auto-confirms `pending` orders once paid in full.
6. **Supports** a one-click **Explore Demo** sandbox powered by a real database workspace (`AED` currency, `Asia/Dubai` timezone) with an in-app **Reset Demo Data** action.

---

## 🏗️ Architecture

Sellory combines Next.js Server Components, Server Actions, and Supabase PostgreSQL RPCs in a unified full-stack architecture:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                             USER / BROWSER                               │
│               Next.js 16 App Router UI  (React 19 + Tailwind v4)         │
│                                                                          │
│  ┌────────────────────┐  ┌────────────────────┐  ┌────────────────────┐ │
│  │  Auth & Onboarding │  │   Dashboard CRUD   │  │  Interactive Demo  │ │
│  │  /login, /signup   │  │   Server Actions   │  │  Explore & Reset   │ │
│  └─────────┬──────────┘  └─────────┬──────────┘  └─────────┬──────────┘ │
└────────────┼───────────────────────┼───────────────────────┼────────────┘
             │ HTTP / Cookies        │ Server Actions        │ Admin Auth
             ▼                       ▼                       ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                 NEXT.JS SERVER LAYER  (port 3000)                        │
│                                                                          │
│  src/proxy.ts                   ──► Session refresh + route protection   │
│  src/lib/auth/dal.ts            ──► requireUser(), requireBusinessContext│
│  src/features/*/queries.ts      ──► Scoped server data loaders           │
│  src/features/*/actions.ts      ──► Zod-validated Server Actions         │
│  src/lib/supabase/admin.ts      ──► Service-role client (server-only)    │
└─────────────────────────┬────────────────────────────────────────────────┘
                          │ HTTPS (@supabase/ssr & @supabase/supabase-js)
                          ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                          SUPABASE BACKEND                                │
│                                                                          │
│  ┌─────────────────────────────┐   ┌──────────────────────────────────┐ │
│  │  Supabase Auth & Storage    │   │  PostgreSQL  (RLS + Triggers)    │ │
│  │   • Cookie SSR sessions     │   │   • 11 multi-tenant tables       │ │
│  │   • /auth/callback OTP/code │   │   • is_business_member() RLS     │ │
│  │   • sellory-assets bucket   │   │   • Atomic transactional RPCs    │ │
│  │     (product images)        │   │   • reset_demo_workspace()       │ │
│  └─────────────────────────────┘   └──────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 🗂️ File Structure

```
sellory/
├── README.md
├── package.json
├── next.config.ts                                # Next.js config (cacheComponents, partialPrefetching)
├── tsconfig.json
├── eslint.config.mjs
│
├── public/
│   └── sellory-logo.png                          # Brand wordmark rendered across auth, onboarding & shell
│
├── scripts/
│   └── seed-demo.mjs                             # Provisions demo auth user & calls reset_demo_workspace()
│
├── supabase/
│   └── migrations/
│       ├── 202611300001_initial_schema.sql       # Core 11-table multi-tenant schema & triggers
│       ├── 202611300002_rls_and_storage.sql      # RLS helper functions, policies & sellory-assets bucket
│       ├── 202611300003_rpc_functions.sql        # Atomic business, inventory, order, invoice & payment RPCs
│       ├── 202611300004_business_onboarding_fields.sql
│       ├── 202611300005_order_lifecycle_rpc.sql  # update_order_status & cancel_order_with_restock
│       ├── 202611300006_harden_orders_inventory_rls.sql
│       ├── 202611300007_phase9_invoices_payments_hardening.sql
│       ├── 202612050001_auto_confirm_paid_orders.sql
│       └── 202612060001_demo_mode_seed_and_reset.sql
│
└── src/
    ├── proxy.ts                                  # Next.js 16 request proxy entry
    ├── types/
    │   └── database.ts                           # Typed Supabase Database definitions
    ├── lib/
    │   ├── env.ts                                # Validated env accessors
    │   ├── auth/
    │   │   ├── business-context.ts               # Active workspace types & constants
    │   │   ├── dal.ts                            # Server DAL (requireUser, requireBusinessContext)
    │   │   └── demo.ts                           # Demo workspace ID & account helpers
    │   ├── supabase/
    │   │   ├── client.ts                         # Browser Supabase client
    │   │   ├── server.ts                         # SSR cookie-aware Supabase client
    │   │   ├── admin.ts                          # Service-role client (server-only)
    │   │   └── proxy.ts                          # Session refresh & auth/guest route guards
    │   └── utils/
    │       ├── cn.ts                             # Tailwind class merging
    │       └── format.ts                         # Currency & timezone formatters
    ├── components/
    │   ├── shared/                               # DashboardShell, BusinessSwitcher, DemoModeControls, UserMenu, SelloryLogo
    │   └── ui/                                   # Reusable accessible primitives (Button, Card, Dialog, Table, etc.)
    ├── features/
    │   ├── auth/                                 # Sign in, signup, password recovery, Explore Demo
    │   ├── businesses/                           # Onboarding, workspace switcher & business settings
    │   ├── products/                             # Product CRUD, categories & storage uploads
    │   ├── inventory/                            # Stock adjustments & movement ledger queries
    │   ├── customers/                            # Customer directory, social handles & order history
    │   ├── orders/                               # Omnichannel order creation & lifecycle transitions
    │   ├── invoices/                             # Invoice generation, issue/void & print view
    │   ├── payments/                             # Payment transactions & status reconciliation
    │   └── analytics/                            # Revenue trends, channel attribution & top products
    └── app/
        ├── icon.png                              # App icon
        ├── favicon.ico                           # Browser favicon
        ├── layout.tsx                            # Root layout (Manrope + Inter fonts, metadata)
        ├── page.tsx                              # Redirect fallback to /login
        ├── auth/callback/route.ts                # Supabase Auth PKCE/OTP callback handler
        ├── (auth)/                               # /login, /signup, /forgot-password, /reset-password
        ├── (onboarding)/                         # /onboarding (first workspace setup)
        └── (dashboard)/                          # Authenticated workspace shell & commerce modules
```

---

## 📦 Packages & Dependencies

| Package | Version | Role |
|---|---|---|
| `next` | `16.4.6` | Full-stack React framework (App Router, Server Actions, Proxy) |
| `react` / `react-dom` | `19.3.0` | UI runtime and Server Components |
| `@supabase/supabase-js` | `^2.109.0` | PostgreSQL queries, RPC calls, Auth & Storage |
| `@supabase/ssr` | `^0.12.7` | Cookie-based SSR session management |
| `zod` | `^4.6.7` | Schema validation for forms and Server Actions |
| `recharts` | `^3.11.3` | Revenue trend and sales channel charts |
| `lucide-react` | `^1.84.0` | Application iconography |
| `clsx` + `tailwind-merge` | `^2.1.1` / `^3.7.1` | Conditional Tailwind utility composition |
| `tailwindcss` + `@tailwindcss/turbopack` | `4.3.3` | Utility-first styling engine |
| `typescript` | `^5` | Static type safety across schema, DAL, and UI |
| `eslint` + `eslint-config-next` | `^9` / `16.4.6` | Linting and Next.js best-practice enforcement |

---

## 🗃️ Database Schema

All business tables are scoped by `business_id` and protected with PostgreSQL Row-Level Security (`public.is_business_member` and `public.has_business_role`):

| Table | Purpose | Key Columns / Constraints |
|---|---|---|
| `profiles` | 1:1 mirror of `auth.users` synced via trigger | `id`, `email` (unique), `full_name`, `avatar_url` |
| `businesses` | Multi-tenant workspace root & numbering sequences | `name`, `slug` (unique), `currency`, `timezone`, `order_prefix`, `next_order_number`, `invoice_prefix`, `next_invoice_number` |
| `business_members` | Workspace membership & RBAC roles | `business_id`, `user_id`, `role` (`owner` \| `admin` \| `staff`), `status` (`active` \| `invited` \| `disabled`) |
| `product_categories` | Per-business product groupings | `business_id`, `name` (unique case-insensitively per business), `description` |
| `products` | SKU catalog, pricing & inventory thresholds | `business_id`, `category_id`, `name`, `sku`, `price`, `cost_price`, `stock_quantity`, `low_stock_threshold`, `image_url`, `is_active` |
| `inventory_movements` | Immutable stock change audit ledger | `product_id`, `movement_type` (`initial` \| `restock` \| `sale` \| `adjustment` \| `return`), `quantity_change`, `stock_after`, `reference_type`, `reference_id` |
| `customers` | Buyer profiles & social handles | `business_id`, `name`, `email`, `phone`, `instagram_handle`, `whatsapp_number`, `address`, `notes` |
| `orders` | Multi-channel sales orders | `order_number`, `channel` (`instagram` \| `whatsapp` \| `website` \| `in_person` \| `other`), `status`, `payment_status`, `total_amount` |
| `order_items` | Line-item snapshots per order | `order_id`, `product_id`, `product_name`, `sku`, `quantity`, `unit_price`, `line_total` |
| `invoices` | Order billing documents & payment balances | `order_id` (1 active non-void invoice per order), `invoice_number`, `status`, `issue_date`, `due_date`, `total_amount`, `amount_paid` |
| `payments` | Payment ledger linked to orders & invoices | `order_id`, `invoice_id`, `amount`, `method` (`cash` \| `bank_transfer` \| `card` \| `mobile_wallet` \| `payment_link` \| `other`), `status`, `paid_at` |

### Key Atomic RPC Functions

- `create_business_with_owner` — creates a workspace and assigns the creator as `owner` in a single transaction.
- `adjust_inventory_stock` — updates `products.stock_quantity` and appends an `inventory_movements` audit entry.
- `create_order_with_items` — generates sequential order numbers, validates stock, creates order + line items, and logs `sale` movements.
- `update_order_status` & `cancel_order_with_restock` — manages order fulfillment states and automatically restores stock on cancellation.
- `create_invoice_for_order`, `issue_invoice`, `void_invoice` — manages invoice generation and lifecycle states.
- `record_payment_transaction` & `update_payment_status` — records/reconciles payments, syncs invoice/order paid totals, and auto-confirms `pending` orders when fully paid.
- `reset_demo_workspace` — restores the shared demo tenant (`Bloom & Co. Atelier`, `AED` / `Asia/Dubai`) to its baseline dataset.

---

## ⚙️ Prerequisites

| Requirement | Version / Notes |
|---|---|
| **Node.js** | v20+ recommended (supports `process.loadEnvFile` used by `scripts/seed-demo.mjs`) |
| **npm** | Included with Node.js |
| **Supabase Project** | PostgreSQL database, Auth, and `sellory-assets` Storage bucket via `supabase/migrations/` |

---

## 🔧 Environment Variables

Create a `.env.local` file in the project root:

```env
# Supabase Public Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

# Supabase Server-Only Key (required for admin checks & demo provisioning)
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Application URL
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Demo Mode Credentials (optional email defaults to demo@sellory.app)
DEMO_USER_EMAIL=demo@sellory.app
DEMO_USER_PASSWORD=your-demo-password-min-8-chars
```

---

## 🏃 Running the Application

### 1. Apply Database Migrations

Run all SQL migration files in `supabase/migrations/` in chronological order against your Supabase PostgreSQL instance (via Supabase SQL Editor or Supabase CLI `supabase db push`).

### 2. Install Dependencies & Seed the Demo Workspace

```bash
# Install Node.js dependencies
npm install

# Provision the demo user and seed the Bloom & Co. Atelier demo business (AED / Asia/Dubai)
npm run seed:demo
```

### 3. Start the Development Server

```bash
npm run dev
```

> **App will be live at:** `http://localhost:3000` (unauthenticated requests redirect straight to `/login`, where you can sign in, register, or click **Explore Demo**).

### Useful Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts Next.js development server |
| `npm run build` | Builds the production bundle |
| `npm run start` | Runs the production server |
| `npm run lint` | Runs ESLint across the codebase |
| `npm run seed:demo` | Creates/updates the demo auth account and resets the demo workspace |

---

## 🌐 Application Routes

| Path | Group | Description |
|---|---|---|
| `/` | Root | Server/proxy redirect (`→ /login` when signed out, `→ /dashboard` when signed in) |
| `/login` | Auth | Email/password login + one-click **Explore Demo** |
| `/signup` | Auth | Account registration with duplicate-email protection |
| `/forgot-password` & `/reset-password` | Auth | Password recovery flow |
| `/auth/callback` | Auth API | Exchanges Supabase Auth codes / OTP hashes for session cookies |
| `/onboarding` | Onboarding | First workspace creation (`name`, `currency`, `timezone`, contact details) |
| `/dashboard` | Workspace | Overview KPIs (revenue, orders, uncollected balances, low stock, recent activity) |
| `/products` | Commerce | Product catalog (`new`, `[id]`, `[id]/edit`, `categories`) with image uploads |
| `/inventory` | Commerce | Stock levels, quick adjustments, and `/inventory/movements` audit ledger |
| `/customers` | Commerce | Customer CRM (`new`, `[id]`, `[id]/edit`) with Instagram & WhatsApp handles |
| `/orders` | Commerce | Order management (`new`, `[id]`) across sales channels and fulfillment stages |
| `/invoices` | Finance | Invoice list (`new`, `[id]`) with issue, void, and printable view |
| `/payments` | Finance | Payment tracking, method breakdown, and status updates |
| `/analytics` | Finance | Date-range & channel filters, revenue trend charts, and top-selling products |
| `/settings` | System | Workspace currency, timezone, order/invoice numbering, and team member directory |

---

## 🔑 Key Features

- **🏢 Multi-Tenant Isolation & RBAC** — Multiple workspaces per user with an instant workspace switcher, backed by PostgreSQL RLS and `owner` / `admin` / `staff` roles.
- **📦 Catalog & Storage** — Products with SKU tracking, cost/margin prices, low-stock thresholds, categories, and Supabase Storage (`sellory-assets`) images.
- **📊 Atomic Inventory Ledger** — Stock updates execute via SQL RPCs so balances never drift from `inventory_movements`.
- **🛒 Omnichannel Order Workflow** — Track Instagram, WhatsApp, Website, In-Person, and Other orders with automatic stock deduction and cancel-with-restock support.
- **🧾 Invoicing & Payment Reconciliation** — Sequential invoice numbering, partial/full payments, and automatic confirmation of paid `pending` orders.
- **📈 Financial Analytics** — Interactive Recharts visualizations for revenue trends, channel mix, and top-performing SKUs.
- **🧪 Interactive Demo Sandbox** — One-click **Explore Demo** sign-in backed by isolated database data and in-dashboard **Reset Demo Data**.

---

## 🛠️ Tech Stack Summary

| Layer | Technology |
|---|---|
| Framework | Next.js `16.4.6` (App Router, Server Components, Server Actions, Proxy) |
| UI & Styling | React `19.3.0`, Tailwind CSS `4.3.3`, Lucide React |
| Charts | Recharts `3.11.3` |
| Validation | Zod `4.6.7`, TypeScript `^5` |
| Backend & Auth | Supabase Auth (`@supabase/ssr`), PostgreSQL, Row-Level Security, PL/pgSQL RPCs |
| File Storage | Supabase Storage (`sellory-assets` bucket) |

---

## 👤 Author

**Thehsina Ibrahim**
