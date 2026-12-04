# Voyager — Trip Budget & Expense Sharing

[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react)](https://react.dev)
[![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154?style=flat-square)](https://tanstack.com/start)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-3ecf8e?style=flat-square&logo=supabase)](https://supabase.com)

**Voyager** is a responsive, multi-currency trip budget and expense-sharing web application built for group travelers. Track spending across 13 world currencies, split bills with precision, manage ATM cash stashes, geotag expenses on an interactive route map, attach photo receipts, and settle group debts with the fewest possible payments — online or offline.

---

## Key Features

### 💱 Dynamic Multi-Currency & Weekly FX Engine

- **13 Supported Currencies**: `USD`, `EUR`, `ILS`, `CAD`, `AUD`, `NPR`, `JPY`, `TWD`, `NZD`, `AED`, `SGD`, `PHP`, and `THB`.
- **Live Weekly Exchange Rates**: Automatically fetches up-to-date rates from open exchange services, caches them in `localStorage`, and auto-refreshes weekly with offline fallback rates.
- **Non-Destructive Conversion**: Expenses always preserve their original cost and currency. Base currency conversions are dynamic and re-calculated cleanly if rates update or if the trip's base currency changes.

### ⚖️ Flexible Expense Splitting & Debt Simplification

- **Multi-Payer Contributions**: Support multiple group members contributing custom amounts to a single bill.
- **Flexible Split Modes**:
  - **Equal**: Splits evenly among selected participants with remainder unit handling.
  - **Exact Amount**: Explicit amounts owed per traveler.
  - **Percentage**: Proportional shares with automated validation.
- **Real-Time Validation**: Instant status feedback ensuring total paid and total owed match before saving.
- **Debt Simplification**: Greedy minimax settlement engine reduces all balances down to the absolute minimum number of bank transfers (e.g., _"Sarah pays Alex $42.50"_), with one-click **Mark Settled** and **Unsettle** actions.

### 💵 Cash Stash & ATM Tracker

- **Physical Banknote Tracking**: Log ATM withdrawals with banknotes received vs. card charges.
- **Cash in Pocket**: Computes remaining physical cash held per member and currency (`withdrawn - spent_cash`) so groups always know who holds paper money.

### 🔒 Personal vs. Group Expenses ("Solo Spend")

- Toggle expenses as **Solo Spend** to keep personal purchases inside your trip record and analytics without impacting group debts or settlement calculations.

### 🗺️ Geotagged Expenses & Interactive Journey Map

- **GPS & Reverse Geocoding**: Automatically detect place names and coordinates via browser geolocation and OpenStreetMap Nominatim, or search locations with instant autocomplete.
- **Interactive Route Map**: Explore all geotagged expenses plotted on an interactive Leaflet map, color-coded by category, and connect pins in chronological order to visualize your travel path.

### 🧾 Photo Receipt Storage & Lightbox

- Capture and attach receipts directly from mobile camera or file upload.
- Stored securely in a private Supabase Storage bucket with member-scoped Row-Level Security (RLS) and displayed via an in-app lightbox with signed URLs.

### 📊 Comprehensive Spending Analytics

- **Category Donut Chart**: Spend breakdown by category with toggleable filters to inspect group spend vs. individual out-of-pocket fronting vs. consumption.
- **Daily Burn Rate**: Area chart tracking daily expenses and cumulative trip cost over time.
- **Paid vs. Owed Comparison**: Side-by-side member breakdown bar chart highlighting net balances.

### 📥 Two-Way Splitwise Interoperability

- **Splitwise CSV Export**: Download a fully formatted, Splitwise-compatible CSV ledger of your trip.
- **Splitwise CSV Import**: Drag-and-drop import that maps participant names, allows creating new travelers or linking to existing ones, and detects duplicate expenses.

### 📶 Offline-First Resilience

- Built-in offline queue (`voyager_sync_queue`) captures expenses and receipt previews when traveling without service.
- Automatically drains and synchronizes records with the server once an internet connection is re-established.

### 🎯 Group & Personal Budget Pace

- **Group Budget**: Trip-wide budget in base currency with a progress meter and burn pace.
- **Personal Budget**: Private budget limit set per traveler to manage personal spending allowances.

---

## Tech Stack

| Layer               | Technologies                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Framework**       | [TanStack Start](https://tanstack.com/start) (`@tanstack/react-start`) + [TanStack Router](https://tanstack.com/router)          |
| **UI & Styling**    | [React 19](https://react.dev), [Tailwind CSS v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) (Radix primitives) |
| **State & Caching** | [TanStack Query](https://tanstack.com/query) (React Query v5) + React Context                                                    |
| **Backend & RPC**   | TanStack Server Functions (`createServerFn`) with auth middleware                                                                |
| **Database & Auth** | [Supabase](https://supabase.com) (PostgreSQL, Row-Level Security, Storage, Auth + Google OAuth)                                  |
| **Charts & Maps**   | [Recharts](https://recharts.org), [Leaflet](https://leafletjs.com) & [React-Leaflet](https://react-leaflet.js.org)               |
| **Icons & Tooling** | [Lucide React](https://lucide.dev), [Vite](https://vitejs.dev), [Drizzle ORM](https://orm.drizzle.team)                          |

---

## Project Structure

```
├── drizzle/                    # Drizzle ORM migrations
├── public/                     # Static assets and icons
├── src/
│   ├── components/
│   │   ├── ui/                 # Reusable shadcn/ui primitives
│   │   └── voyager/            # Voyager domain components
│   │       ├── AppShell.tsx              # Top navigation, mobile bottom bar, trip switcher
│   │       ├── CashWithdrawalDialog.tsx  # Modal to log ATM cash withdrawals
│   │       ├── ExpenseDialog.tsx         # Multi-currency split expense editor
│   │       ├── JourneyMap.tsx            # Leaflet interactive map with route polylines
│   │       ├── ProfileDialog.tsx         # User profile and stats modal
│   │       ├── ReceiptLightbox.tsx       # Receipt image viewer
│   │       ├── SplitwiseImportDialog.tsx # Splitwise CSV importer and member mapper
│   │       └── TripSettingsDialog.tsx    # Budgets, base currency, and member management
│   ├── integrations/
│   │   └── supabase/           # Supabase client, server client, and auth middleware
│   ├── lib/
│   │   └── voyager/            # Core calculations, server functions & types
│   │       ├── admin.functions.ts        # Server functions for platform administration
│   │       ├── calc.ts                   # Debt simplification, cash pocket, and split math
│   │       ├── currencies.ts             # Currency metadata, formatting, and conversion
│   │       ├── geo.ts                    # Geolocation and Nominatim place search
│   │       ├── offline.ts                # Offline sync queue and online status hook
│   │       ├── profile.functions.ts      # Profile and account server functions
│   │       ├── rates.ts                  # Exchange rate fetching and cache management
│   │       ├── receipts.functions.ts     # Receipt upload and signed URL generation
│   │       ├── splitwise.ts              # Splitwise CSV import/export parser
│   │       ├── store.tsx                 # Central Voyager React context & sync manager
│   │       ├── trips.functions.ts        # Server functions for trips, members, and expenses
│   │       └── types.ts                  # Domain models and TypeScript interfaces
│   ├── routes/                 # File-based routes (TanStack Router)
│   │   ├── __root.tsx                    # Root shell with query client & providers
│   │   ├── index.tsx                     # Landing page
│   │   ├── auth.tsx                      # Sign in / Sign up page
│   │   ├── join.$code.tsx                # Trip invite code handler
│   │   └── _authenticated/               # Protected route tree
│   │       ├── trips.tsx                 # Overview dashboard, budgets, and debt settlement
│   │       ├── expenses.tsx              # Expense ledger with search and filters
│   │       ├── analytics.tsx             # Spending charts and balance breakdowns
│   │       ├── map.tsx                   # Interactive journey map
│   │       └── admin.tsx                 # Superadmin platform statistics
│   ├── server.ts               # Nitro SSR entry point
│   ├── start.ts                # TanStack Start configuration & CSRF middleware
│   └── styles.css              # Global styles & design tokens
└── supabase/                   # Supabase configuration & SQL migrations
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

5. **Build for production:**
   ```sh
   npm run build
   ```
