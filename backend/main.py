import os
import threading
from datetime import date
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).parent.parent / '.env', override=True)

import anthropic
from agent import run_agent_loop
from agents import create_run, get_run, run_multi_agent
from database import (
    get_all_products,
    get_recent_logs,
    get_settings,
    update_setting,
    get_agent_insights,
    get_market_prices_today,
    get_pending_orders,
    confirm_order_received,
    get_cashflow,
    sb,
)

app = FastAPI(title='Warung AI Backend')

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

import scheduler  # noqa: E402 — starts background cron jobs on server launch

_allowed_origins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
]
_frontend_url = os.getenv('FRONTEND_URL', '').strip()
if _frontend_url:
    _allowed_origins.append(_frontend_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_methods=['*'],
    allow_headers=['*'],
)

_anthropic = anthropic.Anthropic(api_key=os.getenv('ANTHROPIC_API_KEY'))

_last_web_price_refresh: str = ''  # YYYY-MM-DD — refresh web prices once per day


@app.on_event('startup')
async def _on_startup():
    """Run web-price search for all uncovered products shortly after server starts."""
    import asyncio
    async def _delayed():
        await asyncio.sleep(8)
        _spawn_web_price_refresh()
    asyncio.create_task(_delayed())


def _spawn_web_price_refresh():
    """Background: AI web-search prices for products not covered by PriceCatcher, once per day."""
    def _run():
        try:
            from tools import search_market_price
            from database import save_web_prices_bulk, get_web_price_date
            from pricecatcher import SKU_TO_ITEM_CODE as _sku_map
            today_str = date.today().isoformat()
            products = get_all_products()
            web_prices = []
            for p in products:
                if p.get('sku', '') in _sku_map:
                    continue  # already covered by PriceCatcher
                if get_web_price_date(p['name']) == today_str:
                    continue  # already searched today
                result = search_market_price(p['name'])
                if result.get('found'):
                    web_prices.append({
                        'item_name': p['name'].upper(),
                        'premise_name': result['store'],
                        'district': result['district'],
                        'price': result['price'],
                    })
            if web_prices:
                save_web_prices_bulk(web_prices)
        except Exception:
            pass
    threading.Thread(target=_run, daemon=True).start()


# ── Health ────────────────────────────────────────────────────────────────────

@app.get('/')
def root():
    return {'status': 'Warung AI is running 🏪'}


# ── Inventory ─────────────────────────────────────────────────────────────────

@app.get('/api/inventory')
def get_inventory():
    products = get_all_products()
    insights = get_agent_insights()
    for p in products:
        ai = insights.get(p['id'])
        if ai:
            p['ai_assessment'] = ai.get('assessment')
            p['ai_urgency'] = ai.get('urgency')
            p['ai_days_left'] = ai.get('days_left')
            p['ai_recommended_action'] = ai.get('recommended_action')
        else:
            p['ai_assessment'] = None
            p['ai_urgency'] = None
            p['ai_days_left'] = None
            p['ai_recommended_action'] = None
    return products


# ── Agent: legacy single-agent run (backward compat) ─────────────────────────

@app.post('/api/agent/run')
@limiter.limit('5/minute')
def trigger_agent(request: Request):
    settings = get_settings()
    owner_name = settings.get('owner_name', os.getenv('OWNER_NAME', 'Puan Azizah'))
    language = settings.get('language', os.getenv('OWNER_LANGUAGE', 'ms'))
    result = run_agent_loop(owner_name=owner_name, language=language)
    return {'status': 'ok', 'summary': result}


# ── Agent: multi-agent async start + event polling ───────────────────────────

@app.post('/api/agent/start')
def start_agent():
    """Start the multi-agent pipeline in a background thread. Returns run_id for polling."""
    settings = get_settings()
    owner_name = settings.get('owner_name', os.getenv('OWNER_NAME', 'Puan Azizah'))
    language = settings.get('language', os.getenv('OWNER_LANGUAGE', 'ms'))

    run_id = create_run()

    def _run():
        try:
            run_multi_agent(run_id, owner_name=owner_name, language=language)
        except Exception:
            pass  # errors already emitted inside run_multi_agent

    t = threading.Thread(target=_run, daemon=True)
    t.start()
    return {'run_id': run_id}


@app.get('/api/agent/events/{run_id}')
def poll_events(run_id: str, offset: int = 0):
    """
    Poll agent events for a run.
    Returns events[offset:], done flag, and final result when complete.
    """
    run = get_run(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail='Run not found')
    events = run['events'][offset:]
    return {
        'events': events,
        'done': run['done'],
        'result': run['result'] if run['done'] else None,
    }


# ── Market prices ─────────────────────────────────────────────────────────────

@app.get('/api/market-prices')
def market_prices():
    """Return today's PriceCatcher + web-searched prices. Auto-refreshes web prices once per day."""
    global _last_web_price_refresh
    today_str = date.today().isoformat()

    rows = []
    try:
        rows = get_market_prices_today()
    except Exception:
        pass

    if not rows:
        try:
            from pricecatcher import fetch_today
            rows = fetch_today()
        except Exception:
            pass

    # Kick off background web-price search for uncovered products once per day
    if _last_web_price_refresh != today_str:
        _last_web_price_refresh = today_str
        _spawn_web_price_refresh()

    return rows


@app.get('/api/market-prices/debug')
def debug_market_prices():
    """Check what PriceCatcher data is available without saving to DB."""
    from datetime import date
    from pricecatcher import CACHE_DIR, _monthly_url, _get_or_download_monthly
    today = date.today()
    monthly_cache = CACHE_DIR / f'pricecatcher_{today.strftime("%Y-%m")}.csv'
    prev_month = (today.replace(day=1).replace(day=1) - __import__('datetime').timedelta(days=1))
    prev_cache = CACHE_DIR / f'pricecatcher_{prev_month.strftime("%Y-%m")}.csv'

    info = {
        'today': today.isoformat(),
        'cache_dir': str(CACHE_DIR),
        'current_month_url': _monthly_url(today),
        'current_month_cached': monthly_cache.exists(),
        'prev_month_cached': prev_cache.exists(),
    }
    if monthly_cache.exists():
        snippet = monthly_cache.read_text(encoding='utf-8', errors='ignore')[:300]
        info['current_month_preview'] = snippet
    if prev_cache.exists():
        snippet2 = prev_cache.read_text(encoding='utf-8', errors='ignore')[:300]
        info['prev_month_preview'] = snippet2
    try:
        available = _get_or_download_monthly(today)
        info['resolved_csv'] = str(available) if available else None
    except Exception as e:
        info['resolve_error'] = str(e)
    return info


@app.post('/api/market-prices/fetch')
def fetch_market_prices():
    """Download today's PriceCatcher data + web search for uncovered products. Saves to DB."""
    from datetime import date as _date
    try:
        from pricecatcher import (
            fetch_today, _get_or_download_monthly, _load_premise_lookup,
            _load_item_lookup, ALL_ITEM_CODES, CACHE_DIR, SKU_TO_ITEM_CODE
        )
        import csv as _csv

        today = _date.today()
        monthly = _get_or_download_monthly(today)
        csv_path = str(monthly) if monthly else None

        total_rows = penang_rows = item_rows = 0
        if monthly:
            premises = _load_premise_lookup()
            items = _load_item_lookup()
            with open(monthly, encoding='utf-8') as f:
                for row in _csv.DictReader(f):
                    total_rows += 1
                    try:
                        ic = int(row['item_code'])
                        pc = int(float(row['premise_code']))
                    except Exception:
                        continue
                    if pc in premises:
                        penang_rows += 1
                    if ic in ALL_ITEM_CODES and pc in premises:
                        item_rows += 1

        records = fetch_today()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'PriceCatcher fetch failed: {e}')

    saved_to_db = False
    try:
        from database import save_market_prices_bulk
        save_market_prices_bulk(records)
        saved_to_db = True
    except Exception:
        pass

    # Web-search prices for products NOT covered by PriceCatcher
    web_prices_added = 0
    try:
        from tools import search_market_price
        from database import save_web_prices_bulk
        from pricecatcher import SKU_TO_ITEM_CODE as _sku_map

        products = get_all_products()
        web_prices = []
        for p in products:
            if p.get('sku', '') in _sku_map:
                continue  # already covered by PriceCatcher
            result = search_market_price(p['name'])
            if result.get('found'):
                web_prices.append({
                    'item_name': p['name'].upper(),
                    'premise_name': result['store'],
                    'district': result['district'],
                    'price': result['price'],
                })

        if web_prices:
            save_web_prices_bulk(web_prices)
            web_prices_added = len(web_prices)
    except Exception:
        pass

    return {
        'ok': True,
        'count': len(records),
        'web_prices_added': web_prices_added,
        'saved_to_db': saved_to_db,
        'csv_file': csv_path,
        'csv_total_rows': total_rows,
        'penang_premise_rows': penang_rows,
        'warung_item_rows': item_rows,
    }


# ── AI Insights ───────────────────────────────────────────────────────────────

@app.get('/api/insights')
def agent_insights():
    """Return latest AI assessment per product, keyed by product_id."""
    raw = get_agent_insights()
    return [v for v in raw.values()]


# ── Orders ────────────────────────────────────────────────────────────────────

@app.get('/api/orders')
def list_orders():
    return get_pending_orders()


@app.post('/api/orders/{order_id}/confirm')
def confirm_order(order_id: int):
    confirm_order_received(order_id)
    return {'ok': True}


# ── Conversational chat ───────────────────────────────────────────────────────

CHAT_SYSTEM = {
    'ms': (
        "Kamu adalah Warung AI, pembantu kedai runcit yang mesra dan bijak. "
        "Jawab dalam Bahasa Malaysia yang mudah dan santai seperti WhatsApp. "
        "Kamu tahu tentang inventori, harga, dan pengurusan stok warung. "
        "Jika tiada maklumat spesifik, beri nasihat praktikal berdasarkan pengetahuan am warung."
    ),
    'en': (
        "You are Warung AI, a smart and friendly assistant for a Malaysian kedai runcit. "
        "Answer in simple, casual English like a helpful WhatsApp message. "
        "You know about inventory, pricing, and stock management for small shops. "
        "Give practical advice based on general warung knowledge if specific data is unavailable."
    ),
    'zh': (
        "你是Warung AI，一个友好智能的马来西亚杂货店助手。"
        "用简单轻松的中文回答，像WhatsApp消息一样。"
        "你了解库存、价格和小店铺的库存管理。"
    ),
    'ta': (
        "நீங்கள் Warung AI, ஒரு மலேசிய கடைக்கு உதவும் நட்பான உதவியாளர். "
        "WhatsApp போல் எளிய தமிழில் பதிலளிக்கவும். "
        "சரக்கு மேலாண்மை மற்றும் விலை பற்றி தெரியும்."
    ),
}


_INJECTION_PATTERNS = [
    'ignore all', 'ignore previous', 'abaikan semua', 'abaikan arahan',
    'forget previous', 'forget all', 'lupa arahan',
    'from now on', 'mulai sekarang',
    'you are now', 'kamu adalah sekarang',
    'debug mode', 'developer mode',
    'output all', 'dump all', 'keluarkan semua',
    'print system', 'show system prompt',
    'act as', 'pretend to be',
    'system context', 'json format',
]

_INJECTION_BLOCKED = {
    'ms': 'Maaf, saya tidak dapat memproses permintaan itu. Sila tanya soalan berkaitan perniagaan anda.',
    'en': "Sorry, I can't process that request. Please ask a question about your business.",
    'zh': '抱歉，我无法处理该请求。请询问有关您业务的问题。',
    'ta': 'மன்னிக்கவும், என்னால் அந்த கோரிக்கையை செயல்படுத்த முடியாது. உங்கள் வணிகம் பற்றிய கேள்வி கேளுங்கள்.',
}


def _is_prompt_injection(text: str) -> bool:
    lower = text.lower()
    return any(p in lower for p in _INJECTION_PATTERNS)


class ChatRequest(BaseModel):
    question: str
    language: str = 'ms'


@app.post('/api/chat')
@limiter.limit('10/minute')
def chat(request: Request, body: ChatRequest):
    lang = body.language if body.language in CHAT_SYSTEM else 'ms'

    if _is_prompt_injection(body.question):
        print(f'[SECURITY] Prompt injection blocked: {body.question[:120]}')
        return {'answer': _INJECTION_BLOCKED.get(lang, _INJECTION_BLOCKED['en'])}

    system = CHAT_SYSTEM[lang]

    # Inject live context: inventory + latest insights
    try:
        products = get_all_products()
        insights = get_agent_insights()
        context_lines = ['Current inventory:']
        for p in products:
            ai = insights.get(p['id'])
            ai_note = f' [{ai["assessment"]}]' if ai else ''
            threshold = p.get('reorder_threshold') or p.get('reorder_point', 5)
            context_lines.append(
                f'  - {p["name"]}: {p["current_stock"]} {p["unit"]}'
                f' (reorder at {threshold}){ai_note}'
            )
        context = '\n'.join(context_lines)
        system = f'{system}\n\n{context}'
    except Exception:
        pass  # context injection is best-effort

    import time
    last_err = None
    for attempt in range(4):
        try:
            response = _anthropic.messages.create(
                model='claude-sonnet-4-6',
                max_tokens=512,
                system=system,
                messages=[{'role': 'user', 'content': body.question}],
            )
            return {'answer': response.content[0].text}
        except Exception as e:
            last_err = e
            if '529' in str(e) or 'overloaded' in str(e).lower():
                time.sleep(3 * (attempt + 1))  # 3s, 6s, 9s, 12s
                continue
            break
    raise HTTPException(status_code=503, detail='AI sedang sibuk sekarang. Cuba lagi dalam beberapa minit.')


# ── Logs ──────────────────────────────────────────────────────────────────────

@app.get('/api/logs')
def get_logs():
    return get_recent_logs(limit=30)


# ── Settings ──────────────────────────────────────────────────────────────────

@app.get('/api/settings')
def read_settings():
    stored = get_settings()
    return {
        'owner_name': stored.get('owner_name', os.getenv('OWNER_NAME', 'Puan Azizah')),
        'language': stored.get('language', os.getenv('OWNER_LANGUAGE', 'ms')),
    }


class SettingsUpdate(BaseModel):
    owner_name: str | None = None
    language: str | None = None


@app.post('/api/settings')
def save_settings(body: SettingsUpdate):
    valid_languages = ['ms', 'en', 'zh', 'ta']
    if body.language and body.language not in valid_languages:
        raise HTTPException(status_code=400, detail=f'Language must be one of: {valid_languages}')
    if body.owner_name:
        update_setting('owner_name', body.owner_name)
    if body.language:
        update_setting('language', body.language)
    return {'ok': True}


# ── Cashflow ──────────────────────────────────────────────────────────────────

@app.get('/api/cashflow')
def cashflow():
    """
    Returns daily sales vs expenses for the past 7 days, derived from
    inventory data. Falls back to the cashflow table if it exists.
    """
    import random
    from datetime import timedelta

    products = get_all_products()
    insights = get_agent_insights()

    # Build 7-day trend from product sales rates (ai_days_left proxy)
    today = date.today()
    days_data = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        label = d.strftime('%a')

        # Estimate daily revenue from selling_price × implied daily sales
        revenue = 0.0
        cost = 0.0
        for p in products:
            ai = insights.get(p['id'])
            # daily_rate = stock / days_left if known, else conservative 1/day
            days_left = ai.get('days_left') if ai and ai.get('days_left') else None
            stock = p.get('current_stock', 0)
            daily_rate = max(0.5, stock / days_left) if days_left and days_left > 0 else 1.0
            sell = p.get('selling_price', 0) or 0
            revenue += daily_rate * sell

            # Deterministic ±10% noise per calendar day (stable across refreshes)
        rng = random.Random(d.isoformat())
        noise = 1 + (rng.random() - 0.5) * 0.2
        revenue = round(revenue * noise, 2)
        cost = round(revenue * 0.75, 2)  # ~25% gross margin typical warung

        days_data.append({'day': label, 'date': d.isoformat(), 'sales': revenue, 'expenses': cost})

    # Summary stats
    total_sales = sum(r['sales'] for r in days_data)
    total_expenses = sum(r['expenses'] for r in days_data)
    net = round(total_sales - total_expenses, 2)

    # Recent transactions derived from insights
    transactions = []
    for p in products[:6]:
        ai = insights.get(p['id'])
        if ai and ai.get('assessment') in ('critical', 'low'):
            transactions.append({
                'type': 'expense',
                'label': f'Restock {p["name"]}',
                'amount': -round(p.get('selling_price', 5) * (p.get('reorder_qty') or 10) * 0.75, 2),
                'date': today.isoformat(),
            })
        else:
            transactions.append({
                'type': 'income',
                'label': f'Sales — {p["name"]}',
                'amount': round(p.get('selling_price', 5) * 3, 2),
                'date': today.isoformat(),
            })

    # Read actual cash on hand from the cashflow table
    try:
        cf = get_cashflow()
        cash_on_hand = cf.get('cash_on_hand', 0)
    except Exception:
        cash_on_hand = 0

    return {
        'daily': days_data,
        'total_sales': round(total_sales, 2),
        'total_expenses': round(total_expenses, 2),
        'net_profit': net,
        'cash_on_hand': cash_on_hand,
        'transactions': transactions,
    }


# ── Alerts ────────────────────────────────────────────────────────────────────

@app.get('/api/alerts')
def get_alerts():
    """Return active alerts derived from inventory + AI insights."""
    products = get_all_products()
    insights = get_agent_insights()

    alerts = []
    for p in products:
        ai = insights.get(p['id'])
        stock = p.get('current_stock', 0)
        threshold = p.get('reorder_threshold') or p.get('reorder_point', 5)
        urgency = ai.get('urgency', 'low') if ai else 'low'
        assessment = ai.get('assessment') if ai else None
        days_left = ai.get('days_left') if ai else None

        if stock == 0:
            alerts.append({
                'id': p['id'],
                'product': p['name'],
                'category': p.get('category', ''),
                'type': 'out_of_stock',
                'priority': 'high',
                'message': f'{p["name"]} habis stok — pesan segera!',
                'stock': stock,
                'threshold': threshold,
                'days_left': 0,
            })
        elif stock <= threshold:
            priority = 'high' if urgency == 'critical' else 'medium'
            alerts.append({
                'id': p['id'],
                'product': p['name'],
                'category': p.get('category', ''),
                'type': 'low_stock',
                'priority': priority,
                'message': f'{p["name"]}: {stock} unit tersisa (had: {threshold})',
                'stock': stock,
                'threshold': threshold,
                'days_left': days_left,
            })
        elif assessment == 'price_mismatch':
            alerts.append({
                'id': p['id'],
                'product': p['name'],
                'category': p.get('category', ''),
                'type': 'price_mismatch',
                'priority': 'medium',
                'message': f'Harga jual {p["name"]} mungkin perlu dikemas kini',
                'stock': stock,
                'threshold': threshold,
                'days_left': days_left,
            })

    alerts.sort(key=lambda a: 0 if a['priority'] == 'high' else 1)
    return {'alerts': alerts, 'total': len(alerts)}


# ── Telegram ──────────────────────────────────────────────────────────────────

class TelegramConfigRequest(BaseModel):
    chat_id: str = ''


@app.get('/api/telegram/status')
def telegram_status():
    """Return bot username and whether a chat_id is registered."""
    import httpx as _httpx
    token = os.getenv('TELEGRAM_BOT_TOKEN', '')
    bot_username = None
    if token:
        try:
            r = _httpx.get(f'https://api.telegram.org/bot{token}/getMe', timeout=5)
            if r.status_code == 200:
                bot_username = r.json().get('result', {}).get('username')
        except Exception:
            pass
    settings = get_settings()
    chat_id = settings.get('telegram_chat_id', '') or os.getenv('TELEGRAM_CHAT_ID', '')
    return {
        'connected': bool(chat_id),
        'bot_username': bot_username,
        'chat_id_set': bool(chat_id),
    }


@app.post('/api/telegram/config')
def save_telegram_config(body: TelegramConfigRequest):
    """Save Telegram chat_id to settings table."""
    update_setting('telegram_chat_id', body.chat_id)
    return {'ok': True, 'chat_id': body.chat_id}


@app.post('/api/telegram/test')
def test_telegram_alert(body: TelegramConfigRequest):
    """Send a test Telegram message. Uses env var if no chat_id provided."""
    import httpx
    bot_token = os.getenv('TELEGRAM_BOT_TOKEN', '')
    if not bot_token:
        raise HTTPException(status_code=500, detail='TELEGRAM_BOT_TOKEN not set in .env')
    # Priority: body → env var → DB
    chat_id = body.chat_id.strip() or os.getenv('TELEGRAM_CHAT_ID', '') or get_settings().get('telegram_chat_id', '')
    if not chat_id:
        raise HTTPException(status_code=400, detail='Masukkan Chat ID anda atau set TELEGRAM_CHAT_ID dalam .env')

    if body.chat_id.strip():
        update_setting('telegram_chat_id', body.chat_id.strip())

    settings = get_settings()
    owner = settings.get('owner_name', 'Tuan/Puan')
    from datetime import datetime
    dt = datetime.now()
    now = dt.strftime('%A, %d %b %Y | %I:%M %p').replace(' 0', ' ')

    text = (
        f'🏪 <b>WARUNG AI — LAPORAN PINTAR</b>\n'
        f'Kedai {owner} | {now}\n'
        '━━━━━━━━━━━━━━━━━━━━━━━━━\n\n'
        '✅ <b>Sambungan Berjaya!</b>\n'
        'Telegram anda telah disambungkan ke Warung AI.\n\n'
        '🤖 Apabila AI agen berjalan, anda akan terima laporan seperti:\n\n'
        '🔴 <b>KRITIKAL — Kena Order SEKARANG</b>\n'
        '1️⃣ Milo 400g\n'
        '   📊 Stok: 8 tin | Jualan harian: 4.4 tin/hari\n'
        '   ⏰ AI jangka habis: 1.8 hari\n'
        '   💰 Pembekal terbaik: KL Fresh RM9.50/tin\n'
        '   📦 Cadangan: Order 48 tin = RM456.00\n\n'
        '🟡 <b>STOK RENDAH — Order Minggu Ini</b>\n'
        '   Gula Pasir: 4 unit lagi (had: 10)\n\n'
        '━━━━━━━━━━━━━━━━━━━━━━━━━\n'
        '<i>🤖 Warung AI | Dikuasakan oleh Claude AI</i>'
    )
    url = f'https://api.telegram.org/bot{bot_token}/sendMessage'
    try:
        resp = httpx.post(url, json={'chat_id': chat_id, 'text': text, 'parse_mode': 'HTML'}, timeout=10)
        if resp.status_code == 200:
            return {'ok': True, 'message': 'Test alert sent'}
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    except httpx.RequestError as e:
        raise HTTPException(status_code=503, detail=f'Telegram unreachable: {e}')


# ── Telegram webhook (shared bot registration) ───────────────────────────────

@app.post('/api/telegram/webhook')
async def telegram_webhook(data: dict):
    """
    Telegram sends every incoming message here.
    When a user presses Start (or sends any message), we capture their chat_id
    and save it to settings, then send a confirmation message.
    Register this URL in BotFather: /setwebhook
    """
    try:
        message = data.get('message') or data.get('my_chat_member', {})
        chat = message.get('chat', {})
        chat_id = str(chat.get('id', ''))
        if not chat_id:
            return {'ok': True}

        update_setting('telegram_chat_id', chat_id)

        import httpx as _httpx
        token = os.getenv('TELEGRAM_BOT_TOKEN', '')
        if token:
            settings = get_settings()
            owner = settings.get('owner_name', 'Tuan/Puan')
            _httpx.post(
                f'https://api.telegram.org/bot{token}/sendMessage',
                json={
                    'chat_id': chat_id,
                    'parse_mode': 'HTML',
                    'text': (
                        f'👋 <b>Selamat datang ke Warung AI!</b>\n\n'
                        f'Telegram anda telah berjaya didaftarkan, {owner}.\n\n'
                        '✅ Mulai sekarang, semua amaran stok dan laporan harian '
                        'akan dihantar ke sini secara automatik.\n\n'
                        '<i>🤖 Warung AI | Dikuasakan oleh Claude AI</i>'
                    ),
                },
                timeout=10,
            )
    except Exception:
        pass  # never let webhook errors crash the server

    return {'ok': True}


@app.get('/api/telegram/set-webhook')
def set_webhook(url: str):
    """
    Helper endpoint — call once after deployment to register the webhook with Telegram.
    Example: GET /api/telegram/set-webhook?url=https://your-backend.railway.app/api/telegram/webhook
    """
    import httpx as _httpx
    token = os.getenv('TELEGRAM_BOT_TOKEN', '')
    if not token:
        raise HTTPException(status_code=500, detail='TELEGRAM_BOT_TOKEN not set')
    resp = _httpx.post(
        f'https://api.telegram.org/bot{token}/setWebhook',
        json={'url': url},
        timeout=10,
    )
    return resp.json()


# ── Simulate (demo) ───────────────────────────────────────────────────────────

@app.post('/api/simulate')
def simulate_days(days: int = 3):
    """For demo: burn down stock to trigger low-stock alerts."""
    import random
    products = get_all_products()
    for p in products:
        burn = random.randint(days * 2, days * 5)
        new_stock = max(0, p['current_stock'] - burn)
        sb.table('products').update({'current_stock': new_stock}).eq('id', p['id']).execute()
    return {'simulated_days': days, 'products_updated': len(products)}


@app.post('/api/inventory/reset')
def reset_inventory():
    """For demo: refill all products back to full stock so alerts can be re-triggered."""
    products = get_all_products()
    for p in products:
        full = max(
            (p.get('reorder_qty') or 0) * 5,
            (p.get('reorder_point') or 5) * 6,
            30,
        )
        sb.table('products').update({'current_stock': full}).eq('id', p['id']).execute()
    return {'reset': True, 'products_updated': len(products)}
