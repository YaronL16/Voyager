# Voyager

**Multi-currency voyage budgeting, expense splitting, and automated mobile spend tracking — online or offline.**

[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react)](https://react.dev)
[![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154?style=flat-square)](https://tanstack.com/start)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%26_Auth-3ecf8e?style=flat-square&logo=supabase)](https://supabase.com)

Voyager is an installable Progressive Web App (PWA) built for travelers who need a single, reliable ledger across currencies, payment methods, and patchy connectivity. It combines group bill splitting, personal spend isolation, physical cash tracking, receipt storage, interactive route mapping, and hands-free mobile payment logging in one full-stack TypeScript application.

---

## Capabilities

### Multi-Currency Ledger & Flexible Splitting
- **13 supported currencies** (`USD`, `EUR`, `ILS`, `CAD`, `AUD`, `NPR`, `JPY`, `TWD`, `NZD`, `AED`, `SGD`, `PHP`, `THB`) with weekly cached exchange rates, offline fallbacks, and non-destructive conversion when rates or a voyage's base currency change.
- **Four split modes** — Equal (with remainder handling), Exact Amount, Percentage, and weighted **Shares** — alongside multi-payer support, real-time balance validation, and paid / lent / borrowed breakdowns in the ledger.
- **Solo Spend**: Mark personal expenses so they stay in your personal analytics and budget without affecting group balances.

### Debt Simplification & Settlements
- **Simplify Debts or Pairwise Mode**: Toggle per voyage between a greedy minimax settlement plan (fewest possible transfers) and direct pairwise balances.
- **Full Settlement Lifecycle**: Work through a collapsible settlement checklist on the overview, record manual settlements, and inspect, edit, or delete settlements directly in the expense ledger while keeping them excluded from spending totals, charts, and budgets.

### Phone Automation (MacroDroid & Apple Shortcuts)
Capture card taps automatically from **MacroDroid** (Android Google Wallet / bank notifications) or **Apple Shortcuts** (iOS Wallet / Apple Pay transaction automations) using the public webhook endpoint:

- **Per-user `vgr_` API keys**: Managed from the Profile dialog, displayed once on creation, revocable at any time, and stored only as SHA-256 hashes in `webhook_tokens`.
- **Intelligent parsing**: Extracts amounts, qualified currency symbols (`A$`, `AU$`, `NZ$`, `C$`, `CA$`, `S$`, `SG$`, `US$`, `NT$`, `₪`, `€`, `£`, `¥`, etc.), merchant names (including colon-formatted notifications), and infers an expense category.
- **Geotagging & routing**: Optional `lat`/`lon` coordinates pin the expense on the Journey Map and reverse-geocode a place name via OpenStreetMap Nominatim. Expenses route to a pinned voyage or the active voyage by date, defaulting to personal card spend (pass `"personal": false` to split equally).

```bash
curl -X POST https://<your-domain>/api/public/expense \
  -H "Authorization: Bearer vgr_<your_key>" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "JB HI-FI GROUP PTY LTD: A$341.50 with Mastercard",
    "lat": -33.8688,
    "lon": 151.2093
  }'
```

### Offline-First PWA
- **Installable app shell**: Configured with `manifest.webmanifest` and `vite-plugin-pwa` (Workbox `/sw.js`), precaching static assets and serving visited routes with a `NetworkFirst` strategy.
- **Zero-connection startup**: Mirrors the active voyage snapshot to `localStorage` (`voyager_snapshot_cache`, cleared on sign-out) and trusts the local session when offline so the app opens cleanly without signal.
- **Background sync queue**: Expenses and receipt previews created offline are queued in `voyager_sync_queue` and automatically synced once connectivity returns.

### Cash Stash, Receipts, Maps & Analytics
- **ATM & Cash-in-Pocket Tracker**: Log ATM withdrawals (banknotes received vs. multi-currency card charges) and track remaining physical cash per member and currency.
- **Private Photo Receipts**: Capture from camera or upload to a private Supabase Storage bucket protected by member-scoped Row-Level Security (RLS) and view via signed-URL lightbox.
- **Interactive Journey Map**: Plot geotagged expenses on a Leaflet route map color-coded by category, with browser GPS, Nominatim reverse geocoding, and place-search autocomplete.
- **Spending Analytics & Budgets**: Category donut breakdowns (group vs. fronted vs. consumed), daily burn-rate charts, paid-vs-owed member comparisons, and separate group and personal budget trackers.
- **Splitwise Interoperability**: Export voyages to Splitwise-compatible CSV or import Splitwise CSVs with member mapping and duplicate detection.
- **Notifications & Appearance**: In-app activity bell with unread badges, plus a site-wide dark/light theme provider persisted locally across public and authenticated routes.

---

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework & Routing** | [TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router) (file-based SSR + client routing) |
| **UI & Styling** | [React 19](https://react.dev), [Tailwind CSS v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) (Radix UI), [Lucide React](https://lucide.dev) |
| **State & Data** | [TanStack Query v5](https://tanstack.com/query), React Context, TanStack Server Functions (`createServerFn`) |
| **Database & Auth** | [Supabase](https://supabase.com) (PostgreSQL, RLS, Storage, Email/Password & Google OAuth), [Drizzle ORM](https://orm.drizzle.team) |
| **PWA & Offline** | [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (Workbox `generateSW`), `localStorage` snapshot cache & sync queue |
| **Visualization** | [Recharts](https://recharts.org), [Leaflet](https://leafletjs.com) / [React-Leaflet](https://react-leaflet.js.org) |
| **Tooling & Testing** | [Vite](https://vitejs.dev), [Nitro](https://nitro.build), TypeScript, ESLint, Prettier, `node:test` (`tsx`) |

---

## Project Structure

```text
├── drizzle/                        # Drizzle schema and SQL migrations
├── public/                         # Icons, robots.txt, and manifest.webmanifest
├── src/
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives
│   │   └── voyager/                # Domain UI (dialogs, map, notifications, phone automation, theme)
│   ├── integrations/
│   │   └── supabase/               # Browser/server Supabase clients and auth middleware
│   ├── lib/voyager/                # Core domain logic, FX rates, calc engine, PWA, offline queue,
│   │                               # Splitwise CSV parser, webhook parser, and server functions
│   ├── routes/
│   │   ├── __root.tsx              # Document shell, providers, theme bootstrap, PWA registration
│   │   ├── index.tsx               # Public landing page
│   │   ├── auth.tsx                # Sign-in / sign-up
│   │   ├── join.$code.tsx          # Voyage invite flow
│   │   ├── api/public/expense.ts   # Phone-automation webhook endpoint
│   │   └── _authenticated/         # Protected app routes (trips, expenses, analytics, map, admin)
│   ├── server.ts                   # Nitro SSR entry point
│   └── start.ts                    # TanStack Start request/CSRF/auth middleware
├── supabase/                       # Supabase config and SQL migrations
└── tests/                          # Unit tests (webhook notification parser)
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) v20+ (`npm` or `bun`)
- A [Supabase](https://supabase.com) project with the migrations in `supabase/migrations/` and `drizzle/migrations/` applied

### Installation & Local Development

1. **Clone and install dependencies:**

   ```sh
   git clone https://github.com/YaronL16/Voyager.git
   cd Voyager
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env` and fill in your Supabase and database credentials:

   ```sh
   cp .env.example .env
   ```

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

3. **Run the development server:**

   ```sh
   npm run dev
   ```

### Scripts & Verification

```sh
npm run build                                 # Production SSR + client + PWA build
npm run preview                               # Preview the production build locally
npm run lint                                  # Run ESLint
npx tsc --noEmit                              # TypeScript type-check
npx tsx --test tests/webhook-parse.test.ts    # Run webhook parser unit tests
```
