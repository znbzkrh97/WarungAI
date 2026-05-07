# Warung AI — Setup Guide

## What You Need (one-time setup, ~30 minutes)

1. Supabase account (free) — the database
2. Anthropic API key — the AI brain
3. Telegram bot — phone alerts

---

## STEP 1 — Create Supabase Database

1. Go to **https://supabase.com** → Sign up (free)
2. Click **New Project** → name it `warung-ai` → set a password → Create
3. Wait ~2 minutes for project to be ready
4. Go to **SQL Editor** (left sidebar) → **New query**
5. Copy ALL the contents of `backend/schema.sql` → Paste → Click **Run**
6. Go to **Project Settings** → **API**
7. Copy:
   - **Project URL** → paste into `.env` as `SUPABASE_URL`
   - **anon public** key → paste into `.env` as `SUPABASE_KEY`

---

## STEP 2 — Get Anthropic API Key

1. Go to **https://console.anthropic.com** → Sign up
2. Go to **API Keys** → Create new key
3. Copy it → paste into `.env` as `ANTHROPIC_API_KEY`

---

## STEP 3 — Create Telegram Bot

1. Open **Telegram** on your phone
2. Search for **@BotFather** → tap Start
3. Send: `/newbot`
4. Give it a name: `Warung AI Alert`
5. Give it a username: `warungai_yourname_bot`
6. Copy the token → paste into `.env` as `TELEGRAM_BOT_TOKEN`
7. **Start a chat with your new bot** (search for it in Telegram, tap Start)
8. Go to this URL in your browser (replace YOUR_TOKEN):
   ```
   https://api.telegram.org/botYOUR_TOKEN/getUpdates
   ```
9. You'll see `"chat":{"id": 123456789}` — copy that number
10. Paste into `.env` as `TELEGRAM_CHAT_ID`

---

## STEP 4 — Fill in Owner Settings

Open `.env` and set:
```
OWNER_NAME=Puan Azizah        ← change to the shop owner's name
OWNER_LANGUAGE=ms             ← ms / en / zh / ta
```

Language options:
- `ms` — Bahasa Malaysia (default)
- `en` — English
- `zh` — Mandarin (简体中文)
- `ta` — Tamil (தமிழ்)

---

## STEP 5 — Seed the Database

After filling in `.env`, run once:
```bash
cd backend
python seed_data.py
```

You should see: `✅ Seed complete!`

---

## STEP 6 — Run Locally

**Terminal 1 — Backend:**
```bash
cd backend
copy ..\\.env .env          # Windows: copy env file
uvicorn main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## STEP 7 — Test Everything

1. Open http://localhost:3000
2. Click **⏩ Simulate 3 Days** — watch stock levels drop (red/yellow)
3. Click **▶ Semak Stok Sekarang** — AI runs, check your Telegram
4. You should receive a Telegram message on your phone!

---

## STEP 8 — Change Language (for aunty!)

Option A: In the dashboard, click the language buttons at the top: 🇲🇾 BM / 🇬🇧 EN / 🇨🇳 中文 / 🇮🇳 தமிழ்

Option B: Go to ⚙️ Settings page → select language → Save

The AI will immediately start sending messages in the chosen language.

---

## Deploying Online (optional, for hackathon demo)

### Backend → Railway
1. Go to **https://railway.app** → Sign up with GitHub
2. New Project → Deploy from GitHub → select this repo
3. Set root directory to `backend`
4. Add all `.env` variables in Railway's Environment tab
5. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`

### Frontend → Vercel
1. Go to **https://vercel.com** → Import from GitHub
2. Set root directory to `frontend`
3. Add env variable: `NEXT_PUBLIC_API_URL` = your Railway backend URL
4. Deploy

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `ANTHROPIC_API_KEY` error | Check your key in `.env`, no spaces |
| Telegram not sending | Make sure you sent a message to your bot first |
| Supabase connection error | Check URL has `https://` prefix |
| `seed_data.py` fails | Make sure you ran the SQL schema first |
| Frontend can't connect | Check `NEXT_PUBLIC_API_URL` in `frontend/.env.local` |
