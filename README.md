# Voyager — Voyage Budget & Expense Sharing

[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react)](https://react.dev)
[![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154?style=flat-square)](https://tanstack.com/start)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-3ecf8e?style=flat-square&logo=supabase)](https://supabase.com)

**Voyager** is a responsive, installable multi-currency voyage budget and expense-sharing PWA built for group travelers. Track spending across 13 world currencies, split bills with precision, auto-log mobile card taps via MacroDroid or Apple Shortcuts, manage ATM cash stashes, geotag expenses on an interactive route map, attach photo receipts, and settle group debts cleanly — online or offline.

---

## Key Features

### 💱 Dynamic Multi-Currency & Weekly FX Engine

- **13 Supported Currencies**: `USD`, `EUR`, `ILS`, `CAD`, `AUD`, `NPR`, `JPY`, `TWD`, `NZD`, `AED`, `SGD`, `PHP`, and `THB`.
- **Live Weekly Exchange Rates**: Automatically fetches up-to-date rates from open exchange services, caches them in `localStorage`, and auto-refreshes weekly with offline fallback rates.
- **Non-Destructive Conversion**: Expenses always preserve their original cost and currency. Base currency conversions are dynamic and re-calculated cleanly if rates update or if the voyage's base currency changes.

### ⚖️ Flexible Expense Splitting & Debt Settlement

- **Multi-Payer Contributions**: Support multiple group members contributing custom amounts to a single bill.
- **Four Split Modes**:
  - **Equal**: Splits evenly among selected participants with remainder unit handling.
  - **Exact Amount**: Explicit amounts owed per traveler.
  - **Percentage**: Proportional shares with automated validation.
  - **Shares**: Weighted ratio splits (e.g., `2x`, `1x`, `0.5x`) per participant.
- **Real-Time Validation & Ledger Clarity**: Instant status feedback ensuring total paid and total owed match before saving, plus clear paid / lent / borrowed rows in the expense ledger.
- **Simplify Debts or Pairwise Mode**: Per-voyage setting (default on) to either minimize transfers via a greedy minimax settlement engine (e.g., _"Sarah pays Alex $42.50"_) or track direct pairwise debts.
- **Manual Settlements & Ledger Integration**: Record custom settlements via the settlement dialog, work through a collapsible settlement checklist on the overview, and view, edit, or delete settlements directly in the expense ledger (while keeping them excluded from spending totals, charts, and budgets).

### 📱 Phone Automation (MacroDroid & Apple Shortcuts)

- **Automatic Mobile Payment Logging**: Push card payments straight from your phone to `POST /api/public/expense` using **MacroDroid** (Android Google Wallet / Google Pay or bank notifications) or **Apple Shortcuts** (iOS Wallet / Apple Pay transaction automations).
- **Per-User Webhook Keys**: Generate, replace, or revoke a private `vgr_` Bearer token from your Profile dialog. Tokens are shown once and stored only as SHA-256 hashes in `webhook_tokens`.
- **Smart Notification Parsing**: Automatically extracts amounts, qualified currency symbols (`A$`, `AU$`, `NZ$`, `C$`, `CA$`, `S$`, `SG$`, `US$`, `NT$`, `₪`, `€`, `£`, `¥`, etc.), merchant names (including colon-formatted notifications), and guesses an expense category.
- **Automatic Geotagging**: Passing `lat` and `lon` pins the pushed expense on the Journey Map and reverse-geocodes a place name via OpenStreetMap Nominatim.
- **Target Voyage & Split Defaults**: Route pushes to a specific voyage or automatically pick the active voyage by today's date. Arrives as personal card spending by default, or pass `"personal": false` to split equally across the voyage.

### 📶 Installable PWA & Offline-First Resilience

- **Installable Web App**: Ships with a Web App Manifest (`manifest.webmanifest`) and a `vite-plugin-pwa` (Workbox) service worker (`/sw.js`) that precaches app assets and caches visited pages (`NetworkFirst`).
- **Offline App Startup**: Mirrors the voyage snapshot to `localStorage` (`voyager_snapshot_cache`, cleared on sign-out) and trusts the local auth session when offline so the app opens cleanly with no connection.
- **Offline Sync Queue**: Captures new expenses and receipt previews in `voyager_sync_queue` while offline and automatically drains and syncs them once connectivity returns.

### 🔔 In-App Notification Center

- **Voyage Activity Feed**: Header notification bell with unread count badges and mark-as-read controls covering voyage updates, shared expenses, and settlements.

### 💵 Cash Stash & ATM Tracker

- **Physical Banknote Tracking**: Log ATM withdrawals with banknotes received vs. card charges (including multi-currency card charge tracking).
- **Cash in Pocket**: Computes remaining physical cash held per member and currency (`withdrawn - spent_cash`) so groups always know who holds paper money.

### 🔒 Personal vs. Group Expenses ("Solo Spend")

- Toggle expenses as **Solo Spend** to keep personal purchases inside your voyage record and analytics without impacting group debts or settlement calculations.

### 🗺️ Geotagged Expenses & Interactive Journey Map

- **GPS & Reverse Geocoding**: Automatically detect place names and coordinates via browser geolocation and OpenStreetMap Nominatim, or search locations with instant autocomplete.
- **Interactive Route Map**: Explore all geotagged expenses plotted on an interactive Leaflet map, color-coded by category, and connect pins in chronological order to visualize your travel path.

### 🧾 Photo Receipt Storage & Lightbox

- Capture and attach receipts directly from mobile camera or file upload.
- Stored securely in a private Supabase Storage bucket with member-scoped Row-Level Security (RLS) and displayed via an in-app lightbox with signed URLs.

### 📊 Comprehensive Spending Analytics

- **Category Donut Chart**: Spend breakdown by category with toggleable filters to inspect group spend vs. individual out-of-pocket fronting vs. consumption.
- **Daily Burn Rate**: Area chart tracking daily expenses and cumulative voyage cost over time.
- **Paid vs. Owed Comparison**: Side-by-side member breakdown bar chart highlighting net balances.

### 📥 Two-Way Splitwise Interoperability

- **Splitwise CSV Export**: Download a fully formatted, Splitwise-compatible CSV ledger of your voyage.
- **Splitwise CSV Import**: Drag-and-drop import that maps participant names, allows creating new travelers or linking to existing ones, and detects duplicate expenses.

### 🎯 Group & Personal Budget Pace & 🌗 Dark Mode

- **Group & Personal Budgets**: Track a voyage-wide budget in base currency alongside private personal spending allowances with burn-pace indicators.
- **Site-Wide Appearance**: Root theme provider with system-preference detection, manual light/dark toggle, and `localStorage` persistence shared across public and signed-in pages.

---

## Tech Stack

| Layer               | Technologies                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Framework**       | [TanStack Start](https://tanstack.com/start) (`@tanstack/react-start`) + [TanStack Router](https://tanstack.com/router)          |
| **UI & Styling**    | [React 19](https://react.dev), [Tailwind CSS v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) (Radix primitives) |
| **State & Caching** | [TanStack Query](https://tanstack.com/query) (React Query v5) + React Context                                                    |
| **Backend & RPC**   | TanStack Server Functions (`createServerFn`) with auth middleware + public webhook route (`/api/public/expense`)                 |
| **Database & Auth** | [Supabase](https://supabase.com) (PostgreSQL, Row-Level Security, Storage, Auth + Google OAuth)                                  |
| **PWA & Offline**   | [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (Workbox `generateSW`), `localStorage` snapshot cache & sync queue          |
| **Charts & Maps**   | [Recharts](https://recharts.org), [Leaflet](https://leafletjs.com) & [React-Leaflet](https://react-leaflet.js.org)               |
| **Icons & Tooling** | [Lucide React](https://lucide.dev), [Vite](https://vitejs.dev), [Drizzle ORM](https://orm.drizzle.team), `node:test`             |

---

## Project Structure

```
├── drizzle/                    # Drizzle ORM schema & SQL migrations
├── public/                     # Static assets, icons, and manifest.webmanifest
├── src/
│   ├── components/
│   │   ├── ui/                 # Reusable shadcn/ui primitives
│   │   └── voyager/            # Voyager domain components
│   │       ├── AppShell.tsx              # Top navigation, mobile bottom bar, voyage switcher
│   │       ├── CashWithdrawalDialog.tsx  # Modal to log ATM cash withdrawals
│   │       ├── ExpenseDialog.tsx         # Multi-currency split expense editor (equal/exact/%/shares)
│   │       ├── JourneyMap.tsx            # Leaflet interactive map with route polylines
│   │       ├── NameSetupDialog.tsx       # First-sign-in display name prompt
│   │       ├── NewTripDialog.tsx         # Create a new voyage modal
│   │       ├── NotificationCenter.tsx    # Header activity bell & unread notifications
│   │       ├── PhoneAutomationRow.tsx    # Webhook key management & MacroDroid/Shortcuts setup
│   │       ├── PlaceSearchInput.tsx      # Nominatim place search autocomplete
│   │       ├── ProfileDialog.tsx         # User profile, stats, and phone automation settings
│   │       ├── ReceiptLightbox.tsx       # Receipt image viewer
│   │       ├── SettlementDialog.tsx      # Manual debt settlement dialog
│   │       ├── SplitwiseImportDialog.tsx # Splitwise CSV importer and member mapper
│   │       ├── ThemeProvider.tsx         # Site-wide light/dark theme provider & toggle
│   │       └── TripSettingsDialog.tsx    # Budgets, base currency, simplify-debts, and members
│   ├── integrations/
│   │   └── supabase/           # Supabase client, server client, and auth middleware
│   ├── lib/
│   │   └── voyager/            # Core calculations, server functions & types
│   │       ├── admin.functions.ts        # Server functions for platform administration
│   │       ├── calc.ts                   # Debt simplification, pairwise balances, cash pocket, split math
│   │       ├── currencies.ts             # Currency metadata, formatting, and conversion
│   │       ├── geo.ts                    # Geolocation and Nominatim place search
│   │       ├── offline.ts                # Offline sync queue and online status hook
│   │       ├── profile.functions.ts      # Profile and account server functions
│   │       ├── pwa.ts                    # Service worker registration guard
│   │       ├── rates.ts                  # Exchange rate fetching and cache management
│   │       ├── receipts.functions.ts     # Receipt upload and signed URL generation
│   │       ├── splitwise.ts              # Splitwise CSV import/export parser
│   │       ├── store.tsx                 # Central Voyager React context, offline cache & sync manager
│   │       ├── trips.functions.ts        # Server functions for voyages, members, expenses & settlements
│   │       ├── types.ts                  # Domain models and TypeScript interfaces
│   │       ├── webhook-parse.ts          # Notification amount, currency, merchant & category parser
│   │       └── webhook.functions.ts      # Server functions for webhook token management
│   ├── routes/                 # File-based routes (TanStack Router)
│   │   ├── __root.tsx                    # Root shell with query client, theme provider & PWA setup
│   │   ├── index.tsx                     # Landing page
│   │   ├── auth.tsx                      # Sign in / Sign up page
│   │   ├── join.$code.tsx                # Voyage invite code handler
│   │   ├── api/public/expense.ts         # Public phone-automation webhook endpoint
│   │   └── _authenticated/               # Protected route tree
│   │       ├── trips.tsx                 # Overview dashboard, budgets, and debt settlement
│   │       ├── expenses.tsx              # Expense & settlement ledger with search and filters
│   │       ├── analytics.tsx             # Spending charts and balance breakdowns
│   │       ├── map.tsx                   # Interactive journey map
│   │       └── admin.tsx                 # Superadmin platform statistics
│   ├── server.ts               # Nitro SSR entry point
│   ├── start.ts                # TanStack Start configuration & CSRF middleware
│   └── styles.css              # Global styles & design tokens
├── supabase/                   # Supabase configuration & SQL migrations
└── tests/                      # Unit tests (e.g., webhook notification parser)
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) (v20+ recommended)
- `npm` or `bun`

### Setup

1. **Clone the repository:**

   ```sh
   git clone <repository-url>
   cd Voyager
   ```

2. **Install dependencies:**

   ```sh
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env` in the project root and fill in your Supabase credentials:

   ```env
   SUPABASE_URL="https://<your-project>.supabase.co"
   SUPABASE_PROJECT_ID="<your-project-id>"
   SUPABASE_PUBLISHABLE_KEY="<your-publishable-key>"
   SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>"
   DATABASE_URL="postgresql://postgres:<password>@db.<your-project>.supabase.co:5432/postgres"
   VITE_SUPABASE_URL="https://<your-project>.supabase.co"
   VITE_SUPABASE_PROJECT_ID="<your-project-id>"
   VITE_SUPABASE_PUBLISHABLE_KEY="<your-publishable-key>"
   ```

4. **Start the development server:**

   ```sh
   npm run dev
   ```

5. **Run tests:**

   ```sh
   npx tsx --test tests/webhook-parse.test.ts
   ```

6. **Build for production:**
   ```sh
   npm run build
   ```
