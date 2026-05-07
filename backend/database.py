import os
import time
import logging
from datetime import date
from pathlib import Path
from supabase import create_client
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).parent.parent / '.env', override=True)

sb = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_KEY'))

logger = logging.getLogger(__name__)


def _db(fn, *args, name: str = '', retries: int = 3, delay: float = 2.0, **kwargs):
    """Run a Supabase call with retries on transient errors (e.g. Cloudflare 1101)."""
    import inspect
    label = name or (inspect.stack()[1].function if len(inspect.stack()) > 1 else '?')
    logger.debug('DB call: %s', label)
    for attempt in range(retries):
        try:
            return fn(*args, **kwargs)
        except Exception as e:
            if attempt < retries - 1:
                logger.warning('Supabase transient error in %s (attempt %d/%d): %s', label, attempt + 1, retries, e)
                time.sleep(delay * (attempt + 1))
            else:
                logger.error('Supabase call FAILED in %s after %d attempts: %s', label, retries, e)
                raise


# ── Products ──────────────────────────────────────────────────────────────────

def get_all_products():
    return _db(lambda: sb.table('products').select('*').execute().data)


# ── Sales ─────────────────────────────────────────────────────────────────────

def get_sales_last_n_days(product_id: int, n: int = 14):
    from datetime import timedelta
    since = (date.today() - timedelta(days=n)).isoformat()
    return _db(lambda: sb.table('sales')
        .select('qty_sold, sale_date')
        .eq('product_id', product_id)
        .gte('sale_date', since)
        .execute().data)


def record_daily_sales(entries: list[dict]):
    """entries: [{product_id, qty_sold, revenue, sale_date}]"""
    _db(lambda: sb.table('sales').insert(entries).execute())


# ── Suppliers ─────────────────────────────────────────────────────────────────

def get_supplier_prices(product_id: int):
    return _db(lambda: sb.table('supplier_prices')
        .select('price, min_order, suppliers(name, contact)')
        .eq('product_id', product_id)
        .execute().data)


# ── Cashflow ──────────────────────────────────────────────────────────────────

def get_cashflow():
    rows = _db(lambda: sb.table('cashflow')
        .select('*')
        .order('recorded_at', desc=True)
        .limit(1)
        .execute().data)
    return rows[0] if rows else {'cash_on_hand': 0}


# ── Settings ──────────────────────────────────────────────────────────────────

def get_settings():
    rows = _db(lambda: sb.table('settings').select('*').execute().data)
    return {r['key']: r['value'] for r in rows}


def update_setting(key: str, value: str):
    existing = _db(lambda: sb.table('settings').select('key').eq('key', key).execute().data)
    if existing:
        _db(lambda: sb.table('settings').update({'value': value}).eq('key', key).execute())
    else:
        _db(lambda: sb.table('settings').insert({'key': key, 'value': value}).execute())


# ── Agent logs ────────────────────────────────────────────────────────────────

def log_agent_decision(tool_called, input_data, output_data, decision):
    try:
        import json as _json
        _db(lambda: sb.table('agent_logs').insert({
            'tool_called': tool_called,
            'input': _json.dumps(input_data, default=str) if isinstance(input_data, dict) else str(input_data),
            'output': _json.dumps(output_data, default=str) if isinstance(output_data, dict) else str(output_data),
            'decision': decision,
        }).execute())
    except Exception:
        pass


def get_recent_logs(limit=20):
    return _db(lambda: sb.table('agent_logs')
        .select('*')
        .order('run_at', desc=True)
        .limit(limit)
        .execute().data)


# ── Agent insights ────────────────────────────────────────────────────────────

def save_agent_insights(rows: list[dict]):
    """Upsert latest insights per product (delete old, insert new)."""
    product_ids = [r['product_id'] for r in rows]
    if product_ids:
        _db(lambda: sb.table('agent_insights')
            .delete()
            .in_('product_id', product_ids)
            .execute())
    _db(lambda: sb.table('agent_insights').insert(rows).execute())


def get_agent_insights() -> dict[int, dict]:
    """Returns latest insight per product_id."""
    rows = _db(lambda: sb.table('agent_insights')
        .select('*')
        .order('created_at', desc=True)
        .execute().data)
    seen: dict[int, dict] = {}
    for r in rows:
        pid = r['product_id']
        if pid not in seen:
            seen[pid] = r
    return seen


# ── Market prices ─────────────────────────────────────────────────────────────

def save_market_prices_bulk(records: list[dict]):
    """Save today's PriceCatcher records. Deletes today's existing rows first."""
    today = date.today().isoformat()
    _db(lambda: sb.table('market_prices').delete().eq('fetched_date', today).execute())
    if records:
        rows = [{
            'fetched_date': today,
            'item_code': r['item_code'],
            'item_name': r.get('item_name'),
            'premise_code': r.get('premise_code'),
            'premise_name': r.get('premise_name'),
            'address': r.get('address'),
            'premise_type': r.get('premise_type'),
            'district': r.get('district'),
            'price': r['price'],
        } for r in records]
        # Chunk inserts to avoid Supabase worker timeouts on large payloads
        chunk_size = 200
        for i in range(0, len(rows), chunk_size):
            chunk = rows[i:i + chunk_size]
            _db(lambda c=chunk: sb.table('market_prices').insert(c).execute())


def get_market_prices_today() -> list[dict]:
    """Return today's PriceCatcher data + most recent web-searched prices (up to 30 days back)."""
    today = date.today().isoformat()
    # Today's official PriceCatcher rows
    pricecatcher = _db(lambda: sb.table('market_prices')
        .select('*')
        .eq('fetched_date', today)
        .neq('premise_type', 'Web Search')
        .order('price')
        .limit(1000)
        .execute().data)
    # Most recent web-searched prices regardless of date (prices don't change that fast)
    web = _db(lambda: sb.table('market_prices')
        .select('*')
        .eq('premise_type', 'Web Search')
        .order('fetched_date', desc=True)
        .limit(500)
        .execute().data)
    # Deduplicate web prices: keep only the latest per item_name
    seen: set[str] = set()
    deduped_web = []
    for r in web:
        key = (r.get('item_name') or '').upper()
        if key not in seen:
            seen.add(key)
            deduped_web.append(r)
    return pricecatcher + deduped_web


# In-memory cache: avoids ILIKE on market_prices which crashes PostgREST (Cloudflare 1101)
_web_price_cache: dict[str, str] = {}  # item_key → fetched_date
_web_price_cache_date: str = ''


def _web_cache_key(item_name: str) -> str:
    return item_name[:8].upper()


def get_web_price_date(item_name: str) -> str | None:
    """Check in-memory cache instead of DB — ILIKE queries crash PostgREST on large tables."""
    global _web_price_cache, _web_price_cache_date
    today = date.today().isoformat()
    if _web_price_cache_date != today:
        _web_price_cache = {}
        _web_price_cache_date = today
    return _web_price_cache.get(_web_cache_key(item_name))


def save_web_prices_bulk(records: list[dict]):
    """Save web-searched prices. Only deletes previous web-searched rows, keeps PriceCatcher data."""
    global _web_price_cache, _web_price_cache_date
    today = date.today().isoformat()
    _web_price_cache_date = today
    for r in records:
        key = _web_cache_key(r.get('item_name', ''))
        if key:
            _web_price_cache[key] = today
    _db(lambda: sb.table('market_prices')
        .delete()
        .eq('fetched_date', today)
        .eq('premise_type', 'Web Search')
        .execute())
    if records:
        rows = [{
            'fetched_date': today,
            'item_code': 0,
            'item_name': r.get('item_name', '').upper(),
            'premise_code': 0,
            'premise_name': r.get('premise_name'),
            'address': r.get('address', r.get('district', '')),
            'premise_type': 'Web Search',
            'district': r.get('district', 'Malaysia'),
            'price': r['price'],
        } for r in records]
        chunk_size = 200
        for i in range(0, len(rows), chunk_size):
            chunk = rows[i:i + chunk_size]
            _db(lambda c=chunk: sb.table('market_prices').insert(c).execute())


# ── Orders ────────────────────────────────────────────────────────────────────

def create_order(order: dict) -> dict:
    return _db(lambda: sb.table('orders').insert(order).execute().data[0])


def get_pending_orders() -> list[dict]:
    return _db(lambda: sb.table('orders')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', desc=True)
        .execute().data)


def confirm_order_received(order_id: int):
    from datetime import datetime
    _db(lambda: sb.table('orders').update({
        'status': 'received',
        'received_at': datetime.utcnow().isoformat(),
    }).eq('id', order_id).execute())
