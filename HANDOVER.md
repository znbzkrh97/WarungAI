# Warung AI — Project Handover Document
**Last updated: 2026-05-08**

---

## What Is This Project?

An autonomous AI-powered inventory management system for Malaysian corner shops (kedai runcit). The owner gets automatic stock alerts, market price comparisons, and supplier recommendations via Telegram — all driven by a Claude multi-agent pipeline.

**Repo origin:** https://github.com/rambutdurian/WarungAI.git

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS |
| Backend | FastAPI (Python), APScheduler |
| Database | Supabase (PostgreSQL) |
| AI | Anthropic Claude claude-sonnet-4-6 (agents), claude-haiku-4-5-20251001 (price research) |
| Price Data | Malaysian Govt PriceCatcher (data.gov.my) + Claude AI knowledge |
| Alerts | Telegram Bot API |

---

## Project Structure

```
WARUNG AI - CLAUDE/
├── .env                          ← API keys (never commit)
├── frontend/
│   ├── app/
│   │   ├── page.tsx              ← Dashboard (main page)
│   │   ├── inventory/page.tsx    ← Inventory management page
│   │   ├── cashflow/page.tsx     ← Cash flow page
│   │   ├── alerts/page.tsx       ← Alerts page
│   │   ├── logs/page.tsx         ← AI logs page
│   │   ├── settings/page.tsx     ← Settings page
│   │   ├── ClientShell.tsx       ← SPA shell (mounts all pages)
│   │   └── layout.tsx
│   └── components/
│       ├── RestockBudgetCard.tsx  ← Cash vs restock cost card
│       ├── AIConfidenceTable.tsx
│       ├── PriceIntelligenceCard.tsx
│       ├── AlertsPanel.tsx
│       ├── CashFlowPanel.tsx
│       ├── ChatBox.tsx
│       ├── NavBar.tsx
│       └── TelegramAlertConfig.tsx
└── backend/
    ├── main.py                   ← FastAPI app + all API endpoints
    ├── agents.py                 ← Multi-agent pipeline (Orchestrator, Stock, Price, Financial, Telegram)
    ├── tools.py                  ← Agent tools (stock check, stockout predict, price research, Telegram)
    ├── database.py               ← All Supabase DB functions
    ├── pricecatcher.py           ← Malaysian govt PriceCatcher API integration
    ├── scheduler.py              ← APScheduler cron jobs
    ├── agent.py                  ← Legacy single-agent loop (kept for backward compat)
    ├── seed_data.py              ← One-time DB seeding script
    └── .pricecache/              ← Local CSV cache for PriceCatcher data
```

---

## Environment Variables (`.env` at project root)

```
SUPABASE_URL=...
SUPABASE_KEY=...
ANTHROPIC_API_KEY=...
TELEGRAM_BOT_TOKEN=...
TELEGRAM_CHAT_ID=...
OWNER_NAME=Puan Azizah
OWNER_LANGUAGE=ms
```

---

## How To Run

**Backend:**
```powershell
cd backend
python -m uvicorn main:app --reload --port 8000
```

**Frontend:**
```powershell
cd frontend
npm run dev
```

Access at: http://localhost:3000 (frontend), http://localhost:8000 (backend API)

---

## Supabase Tables

| Table | Purpose |
|-------|---------|
| `products` | Inventory items (name, sku, stock, reorder_point, reorder_qty, unit_cost, selling_price) |
| `sales` | Daily sales records (product_id, qty_sold, sale_date) |
| `suppliers` | Supplier names + contacts |
| `supplier_prices` | Price per unit per supplier per product |
| `cashflow` | Cash on hand records |
| `settings` | Key-value store (owner_name, language, telegram_chat_id) |
| `agent_logs` | Audit log of every AI tool call |
| `agent_insights` | Latest AI assessment per product (urgency, days_left, recommended_action) |
| `market_prices` | PriceCatcher govt prices + AI-researched prices (fetched_date, item_code, item_name, premise_name, premise_type, district, price) |
| `orders` | Pending/received restock orders |

---

## Multi-Agent Pipeline

Triggered manually (dashboard button) or automatically every 6 hours:

```
OrchestratorAgent
  → StockAgent        checks all inventory, predicts stockout days
  → PriceAgent        fetches PriceCatcher + AI price research for gaps
  → FinancialAgent    cashflow risk (can we afford the order?)
  → OrchestratorAgent synthesises → final recommendation (Claude claude-sonnet-4-6)
  → TelegramAgent     composes friendly alert + sends via Telegram (Claude claude-sonnet-4-6)
```

Events stream in real-time to the dashboard's "Log AI Langsung" feed via polling (`GET /api/agent/events/{run_id}`).

**Urgency levels** (set by StockAgent):
- `critical` — days_until_stockout < 3
- `low` — at or below reorder_point but not critical

---

## Market Price System

### Source 1: PriceCatcher (government data)
- 10 tracked SKUs in `SKU_TO_ITEM_CODE` (pricecatcher.py)
- Fetched via OpenDOSM REST API or monthly CSV fallback
- Filtered to Penang premises only
- Scheduled daily at 7am

**Tracked SKUs:** GULA1KG, SOSCILI, SOSTIRAM, SOSTOMAT, KICAP-KU, MINYAK2KG, KRIMER, 100PLUS, NESC3IN1, DLSUSU

### Source 2: Claude AI Research (for everything else)
- Products NOT in PriceCatcher (Milo, Gardenia, Lifebuoy, Spritzer, etc.) use `search_market_price()` in `tools.py`
- Calls `claude-haiku-4-5-20251001` with a simple prompt asking for the Malaysian retail price in JSON
- Returns `{price, store, district, source: 'ai_research'}`
- Saved to `market_prices` table with `premise_type = 'Web Search'`

**Important:** Do NOT use web scraping (previously tried DuckDuckGo + Yahoo — both blocked or unreliable). Use Claude AI research instead.

### Triggering a Price Refresh
- **Manual:** Click "Muat" button in the "Harga Pasaran" card on the dashboard → calls `POST /api/market-prices/fetch`
- **Automatic:** 7am daily (PriceCatcher only), 8am daily (morning alert includes refresh for critical items)
- The `POST /api/market-prices/fetch` endpoint now fetches BOTH PriceCatcher AND AI-researched prices for all non-PriceCatcher products in one call.

---

## Dashboard Features (frontend/app/page.tsx)

1. **Stats row** — Total products, Low stock count, Critical count
2. **Multi-Agent Architecture diagram** — Shows which agent is currently active (highlighted in blue)
3. **Live Agent Feed** — Real-time log of agent events (polls every 600ms)
4. **Inventory Table** — 5 columns: PRODUK, STOK, STATUS, AI RAMALAN, HARGA TERBAIK
   - HARGA TERBAIK shows for all items at or below reorder threshold (not just critical)
   - Fuzzy keyword matching: product name keywords (length > 2) matched against `item_name` in market_prices
   - Filter pills: Semua / Kritikal / Rendah / OK
5. **RestockBudgetCard** — Cash on hand vs estimated restock cost, surplus/deficit, per-item breakdown
6. **Harga Pasaran card** — All today's market prices, highlighted if item is in your inventory
7. **Auto-loop** — Agent runs automatically every 2 minutes after completing

---

## Inventory Page Features (frontend/app/inventory/page.tsx)

Three tabs:
1. **Stock Table** — 7 columns: PRODUK, KATEGORI, STOK, HAD PESAN, HARGA (RM), HARGA PASARAN, STATUS / AI
   - HARGA PASARAN shows for all below-threshold items (fuzzy match with market_prices)
2. **AI Confidence** — AIConfidenceTable component
3. **Price Intelligence** — PriceIntelligenceCard component

---

## Scheduled Jobs (scheduler.py)

| Time | Job | What it does |
|------|-----|-------------|
| 7:00 AM daily | `fetch_prices_job` | Downloads PriceCatcher CSV, saves to DB |
| 8:00 AM daily | `morning_alert_job` | Refreshes web prices for critical items, then runs full agent pipeline |
| Every 6 hours | `scheduled_run` | Full multi-agent pipeline (non-morning mode) |

---

## Key API Endpoints (backend/main.py)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/inventory` | All products + AI insights merged |
| POST | `/api/agent/start` | Start multi-agent pipeline (returns run_id) |
| GET | `/api/agent/events/{run_id}` | Poll agent events for live feed |
| GET | `/api/market-prices` | Today's market prices from DB |
| POST | `/api/market-prices/fetch` | Fetch PriceCatcher + AI prices, save to DB |
| GET | `/api/cashflow` | 7-day cashflow trend + cash_on_hand |
| GET | `/api/insights` | Latest AI assessment per product |
| POST | `/api/simulate?days=3` | Burn down stock (demo mode) |
| POST | `/api/inventory/reset` | Refill all stock to full (demo mode) |
| GET | `/api/settings` | Owner name + language |
| POST | `/api/settings` | Update owner name / language |
| POST | `/api/telegram/test` | Send test Telegram message |
| POST | `/api/chat` | Conversational AI with inventory context |

---

## Language Support

4 languages for UI and Telegram alerts: `ms` (BM), `en`, `zh`, `ta`

Stored in `settings` table, changeable via language dropdown in dashboard header.

---

## Known Issues / Limitations

1. **PriceCatcher only covers 10 products** — government dataset is limited. Claude AI fills the gap for everything else.
2. **AI prices are approximate** — Claude's training data may not reflect today's exact shelf price. Good enough for warung decision-making, not for price auditing.
3. **Lifebuoy 90g price accuracy** — AI returns ~RM 1.50-3.50 depending on run. Actual shelf price is ~RM 2-4. Acceptable range.
4. **Cashflow `cash_on_hand`** — Read from `cashflow` table (seed data = RM 450). Update this table in Supabase to reflect real cash.
5. **Simulation is destructive** — `POST /api/simulate` randomly burns stock. Only use for demos.

---

## Seed Data (seed_data.py)

Run once to populate the DB:
```powershell
cd backend
python seed_data.py
```

Uses `upsert(on_conflict='sku')` for products so re-running is safe. Checks existence before inserting suppliers, sales, cashflow, settings.

---

## What Was Built (Session History)

### Session 1–2 (previous)
- Cloned repo, set up environment
- Fixed seed_data.py (upsert on conflict, removed emoji for Windows encoding)
- Built **RestockBudgetCard** component
- Added **HARGA TERBAIK** column to dashboard inventory table
- Added **HARGA PASARAN** column to inventory page
- Added **stock filter pills** (Semua/Kritikal/Rendah/OK)
- Added PriceCatcher integration (government data for 10 items)
- Added `cash_on_hand` to `/api/cashflow` endpoint
- Built initial web search using DuckDuckGo HTML scraping

### Session 3 (this session)
- **Fixed market prices not showing for Milo/Gardenia**: Root cause was web search only fired for `urgency=critical` items. Fixed `POST /api/market-prices/fetch` to search ALL non-PriceCatcher products.
- **DuckDuckGo blocked**: Switched to Yahoo Malaysia → then replaced entirely with Claude AI research per user request.
- **`search_market_price()`**: Now calls `claude-haiku-4-5-20251001` to research Malaysian retail prices. No web scraping.
- **Frontend fuzzy matching**: Keywords filter changed from `length > 3` to `length > 2` for better product name matching.
- **HARGA TERBAIK**: Now shows for all below-threshold items (not just critical ≤50%).

---

### Session 4 — Marketplace & Supplier Portal (latest)

All files edited in **main root** `frontend/` — NOT in the worktree.

#### New Files Created
| File | Purpose |
|------|---------|
| `frontend/components/LoginPage.tsx` | Role selector (Pemilik Kedai vs Pembekal). Exports `SUPPLIERS` array. |
| `frontend/components/MarketplacePage.tsx` | Shop owner price comparison across all 4 suppliers |
| `frontend/components/SupplierPortal.tsx` | 3-tab supplier portal (Produk, Pelanggan & Prospek, Perisikan Harga) |
| `frontend/components/RamadanBanner.tsx` | Dynamic festive demand predictor — export name `FestiveBanner` |

#### Modified Files
| File | Change |
|------|--------|
| `frontend/app/ClientShell.tsx` | Added login gate (`role` state), supplier role routing |
| `frontend/components/NavBar.tsx` | Added `showMarketplace` + `onLogout` props |
| `frontend/app/page.tsx` | Added `<FestiveBanner />` between stats row and architecture diagram |

#### Feature Details

**Login simulation** — `ClientShell.tsx` holds `role: 'owner' | 'supplier' | null`. On null → shows `<LoginPage />`. On supplier → renders `<SupplierPortal />`. Completely separate React trees so suppliers cannot see competitor data.

**Marketplace** — Owner only. Shows 8 products with price offers from 4 hardcoded suppliers. Sorted cheapest first. Green highlight + "Termurah" badge for cheapest. Others show "+RM diff". No WhatsApp buttons anywhere.

**SupplierPortal** — 3 tabs:
1. 📦 Produk Saya: editable product list (click pencil → edit price → save → price immediately updates in Perisikan Harga tab)
2. 👥 Pelanggan & Prospek: existing customers who ordered + shops looking for same products. Phone numbers as plain text only.
3. 💹 Perisikan Harga: compares supplier live price vs retail market (Giant, Tesco, Mydin, Pasar Borong). Green = cheaper than market, orange = pricier.

**FestiveBanner** — `getNextFestive()` auto-detects next upcoming festive. 4 festivities: Raya Haji (2026-05-27), Merdeka (2026-08-31), Deepavali (2026-11-08), Krismas (2026-12-25). Shows demand spike per item (urgency: high/medium/low). Expandable section shows last-year vs current stock with deficit. Closes on X button.

#### Critical Constraints Added This Session
- **NO WhatsApp buttons** — banned (stated as app limitation in presentation). Show phone numbers as plain text only.
- **DO NOT touch AI logic** — `page.tsx` axios calls, all backend files are off-limits.
- **AxiosError: Network Error on dashboard** = Python backend not running at localhost:8000. Pre-existing issue, not caused by frontend changes.
- **Always edit main root**, never the worktree path `.claude/worktrees/...`

#### Real-World Implementation (Judge Q&A)
- **Auth:** Replace role state with NextAuth / Supabase Auth. `supplier_id` in JWT claim.
- **Data:** PostgreSQL tables — `suppliers`, `supplier_products`, `market_prices`, `orders`. Row-Level Security for supplier privacy.
- **Price Intel:** Weekly cron scrapes retail prices into `market_prices` table. Supplier fetches via `GET /api/market-prices/:supplier_id`.
- **Festive Predictor:** ML model (or moving average) on `sales_history` grouped by festive season → predicted demand multiplier per product. Dates stay hardcoded.
- **Prospect Discovery:** When shop raises "Supplier Request" for a category → appears in matching suppliers' Prospek tab.

---

## What Could Be Done Next

- Add ability for owner to manually update/correct a product's market price
- Add order tracking workflow (create order → mark received → auto-update stock)
- Add historical price trend chart per product
- Add competitor price comparison (if multiple market price sources available)
- Mobile-responsive improvements
- Allow owner to add/edit/delete products from the UI (currently DB-only)
- Add confidence indicator on AI-researched prices (to distinguish from live PriceCatcher data)
