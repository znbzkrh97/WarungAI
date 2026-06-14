# WarungAI: Autonomous AI Inventory Agent for Kedai Runcit

An autonomous multi-agent AI system that monitors stock levels, predicts stockouts, compares supplier prices, assesses cashflow risk, and sends Telegram alerts, built for Malaysian *kedai runcit* (corner shop) owners.

Designed for ~700,000 Malaysian warung owners who still manage inventory with pen and paper. Large buttons, simple UI, no ERP needed. Supports Bahasa Malaysia, English, Mandarin, and Tamil.

**Live Demo:** [warung-ai-nine.vercel.app](https://warung-ai-nine.vercel.app/)

---

## Features

- **Multi-agent pipeline**: Orchestrator → Stock Agent → Price Agent → Financial Agent → Telegram Agent, all powered by Claude AI
- **Stockout prediction**: AI confidence scores per item based on stock level and sales velocity
- **Supplier price comparison**: Pulls from Malaysian government PriceCatcher data daily
- **Cashflow monitoring**: Daily revenue, expenses, and net profit with date-stable numbers
- **Telegram alerts**: Morning briefings and critical stock alerts delivered to your phone
- **Multilingual**: Bahasa Malaysia, English, Mandarin (中文), Tamil (தமிழ்)
- **Auto-loop dashboard**: Agent runs every 2 minutes automatically, with a live countdown
- **Background scheduler**: 7am price fetch, 8am morning briefing, every-6h stock check

---

## Tech Stack

| Layer | Technology |
|---|---|
| AI Agent | Anthropic Claude (`claude-sonnet-4-6`) with multi-agent tool use |
| Backend | FastAPI + Python 3.10+ |
| Database | Supabase (PostgreSQL) |
| Frontend | Next.js 14 + Tailwind CSS + TypeScript |
| Notifications | Telegram Bot API |
| Scheduler | APScheduler |
| Price Data | Malaysian Government PriceCatcher API |

---

## Project Structure

```
warung-ai/
├── backend/
│   ├── main.py           # FastAPI app, all API endpoints, imports scheduler on startup
│   ├── agents.py         # Multi-agent pipeline (Orchestrator → Stock → Price → Financial → Telegram)
│   ├── agent.py          # Legacy single-agent loop (kept for reference)
│   ├── scheduler.py      # APScheduler background jobs (7am, 8am, every 6h)
│   ├── tools.py          # Agent tool functions: check_stock, predict_stockout, compare_prices, etc.
│   ├── database.py       # Supabase helpers + settings reader
│   ├── pricecatcher.py   # Downloads daily Malaysian PriceCatcher price data
│   ├── schema.sql        # Full DB schema, run once in Supabase SQL Editor
│   ├── schema_v2.sql     # Schema update adding agent_logs table
│   ├── seed_data.py      # Seed script to populate demo inventory data
│   └── requirements.txt  # Python dependencies
├── frontend/
│   ├── app/
│   │   ├── page.tsx          # Dashboard: auto-loops agent every 120s, live countdown
│   │   ├── ClientShell.tsx   # SPA shell, all tabs mounted in DOM, no state loss on switch
│   │   ├── layout.tsx        # Root layout
│   │   ├── inventory/        # Stock table with AI confidence scores + price intelligence
│   │   ├── cashflow/         # Revenue & expense charts
│   │   ├── alerts/           # Alert log + Telegram config
│   │   ├── logs/             # Full agent decision history
│   │   └── settings/         # Owner name + language preference
│   ├── components/
│   │   ├── NavBar.tsx
│   │   ├── AIConfidenceTable.tsx
│   │   ├── AlertsPanel.tsx
│   │   ├── CashFlowPanel.tsx
│   │   ├── PriceIntelligenceCard.tsx
│   │   ├── TelegramAlertConfig.tsx
│   │   └── ChatBox.tsx
│   ├── package.json
│   ├── tailwind.config.ts
│   └── next.config.js
├── .env.example          # Copy this to .env and fill in your keys
└── README.md
```

---

## Prerequisites

- Python 3.10+
- Node.js 18+
- [Supabase](https://supabase.com) account (free tier works)
- [Anthropic API key](https://console.anthropic.com)
- Telegram bot token from [@BotFather](https://t.me/BotFather)

---

## Setup & Running

### 1. Clone the repo

```bash
git clone https://github.com/rambutdurian/WarungAI.git
cd WarungAI
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your real values:

```env
ANTHROPIC_API_KEY=sk-ant-...
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_KEY=eyJhbGc...
TELEGRAM_BOT_TOKEN=123456:ABC-...
TELEGRAM_CHAT_ID=your_chat_id        # optional, can be set via dashboard UI
OWNER_NAME=Puan Azizah               # optional fallback
OWNER_LANGUAGE=ms                    # ms | en | zh | ta
```

Also create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### 3. Set up the database

1. Go to [Supabase dashboard](https://app.supabase.com) → your project → SQL Editor
2. Run `backend/schema.sql` (creates all tables, disables RLS for anon key access)
3. Run `backend/schema_v2.sql` (adds `agent_logs` table)

Tables created: `products`, `sales`, `suppliers`, `supplier_prices`, `agent_logs`, `cashflow`, `settings`

### 4. Seed demo data

```bash
cd backend
pip install -r requirements.txt
python seed_data.py
```

Inserts 10 Malaysian kedai products, 2 suppliers, 30 days of sales history, and default settings.

### 5. Run the backend

```bash
cd backend
uvicorn main:app --reload --port 8000
```

API live at `http://localhost:8000`. Background scheduler starts automatically (price fetch, morning alert, 6h stock checks).

### 6. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Dashboard live at `http://localhost:3000`.

---

## How It Works

### Multi-Agent Pipeline

Every 2 minutes (or on demand), the dashboard triggers the full pipeline:

```
Orchestrator Agent
    ├── Stock Agent       → check_stock_levels(), predict_stockout()
    ├── Price Agent       → compare_supplier_prices(), PriceCatcher data
    ├── Financial Agent   → calculate_cashflow_risk()
    └── Telegram Agent    → send_telegram_alert() to owner's phone
```

Each agent uses Claude claude-sonnet-4-6 with tool use. The orchestrator decides which agents to call and in what order; you only give it the goal.

### Scheduled Jobs

| Time | Job |
|---|---|
| 7:00 AM daily | Fetch latest PriceCatcher price data |
| 8:00 AM daily | Send morning briefing via Telegram |
| Every 6 hours | Run full multi-agent stock check pipeline |

### SPA Shell Navigation

`ClientShell.tsx` mounts all 5 pages in the DOM at once and uses CSS `hidden` to show/hide them. Tab switches use `window.history.pushState()`, so there are no Next.js router remounts, no state loss, and the countdown timer keeps running while you browse other tabs.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Health check |
| GET | `/api/inventory` | All products with stock levels |
| GET | `/api/logs` | Last 30 agent decision logs |
| GET | `/api/settings` | Owner name + language |
| POST | `/api/settings` | Update owner name / language |
| POST | `/api/agent/run` | Manually trigger agent pipeline |
| GET | `/api/agent/events` | SSE stream for live agent output |
| POST | `/api/simulate?days=3` | Simulate N days of sales |
| POST | `/api/inventory/reset` | Reset all stock to full (demo use) |

---

## Telegram Setup

1. Message [@BotFather](https://t.me/BotFather) → `/newbot` → copy your token
2. Add `TELEGRAM_BOT_TOKEN` to `.env`
3. Open your bot and send it a message
4. Get your Chat ID from [@userinfobot](https://t.me/userinfobot)
5. Go to `http://localhost:3000/alerts` → Telegram Config tab → enter Chat ID and save
6. Click **Test Alert** to verify

---

## Language Support

| Code | Language |
|---|---|
| `ms` | Bahasa Malaysia (default) |
| `en` | English |
| `zh` | Mandarin (中文) |
| `ta` | Tamil (தமிழ்) |

Language is stored in the Supabase `settings` table and passed to Claude on every agent run. All responses, including dashboard text and Telegram alerts, are generated in the selected language.

---

## Demo Buttons

- **Reset Stok**: Refills all inventory to maximum stock (useful for live demos)
- **Simulasi 3 Hari**: Burns down stock by simulating 3 days of sales, then triggers the agent immediately so you can see low-stock alerts

---

## Environment Variables Reference

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Anthropic API key from console.anthropic.com |
| `SUPABASE_URL` | Yes | Supabase project URL (no trailing slash) |
| `SUPABASE_KEY` | Yes | Supabase anon or service role key |
| `TELEGRAM_BOT_TOKEN` | Yes | Bot token from BotFather |
| `TELEGRAM_CHAT_ID` | Optional | Can be set via the dashboard UI instead |
| `OWNER_NAME` | Optional | Fallback owner name |
| `OWNER_LANGUAGE` | Optional | Fallback language code: `ms`/`en`/`zh`/`ta` |

---

## License

MIT
