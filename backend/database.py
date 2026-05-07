import os
from datetime import date
from pathlib import Path
from supabase import create_client
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).parent.parent / '.env', override=True)

sb = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_KEY'))


# ── Products ──────────────────────────────────────────────────────────────────

def get_all_products():
    return sb.table('products').select('*').execute().data


# ── Sales ─────────────────────────────────────────────────────────────────────

def get_sales_last_n_days(product_id: int, n: int = 14):
    from datetime import timedelta
    since = (date.today() - timedelta(days=n)).isoformat()
    return sb.table('sales') \
        .select('qty_sold, sale_date') \
        .eq('product_id', product_id) \
        .gte('sale_date', since) \
        .execute().data


def record_daily_sales(entries: list[dict]):
    """entries: [{product_id, qty_sold, revenue, sale_date}]"""
    sb.table('sales').insert(entries).execute()


# ── Suppliers ─────────────────────────────────────────────────────────────────

def get_supplier_prices(product_id: int):
    return sb.table('supplier_prices') \
        .select('price, min_order, suppliers(name, contact)') \
        .eq('product_id', product_id) \
        .execute().data


# ── Cashflow ──────────────────────────────────────────────────────────────────

def get_cashflow():
    rows = sb.table('cashflow') \
        .select('*') \
        .order('recorded_at', desc=True) \
        .limit(1) \
        .execute().data
    return rows[0] if rows else {'cash_on_hand': 0}


# ── Settings ──────────────────────────────────────────────────────────────────

def get_settings():
    rows = sb.table('settings').select('*').execute().data
    return {r['key']: r['value'] for r in rows}


def update_setting(key: str, value: str):
    existing = sb.table('settings').select('key').eq('key', key).execute().data
    if existing:
        sb.table('settings').update({'value': value}).eq('key', key).execute()
    else:
        sb.table('settings').insert({'key': key, 'value': value}).execute()


# ── Agent logs ────────────────────────────────────────────────────────────────

def log_agent_decision(tool_called, input_data, output_data, decision):
    try:
        import json as _json
        sb.table('agent_logs').insert({
            'tool_called': tool_called,
            'input': _json.dumps(input_data, default=str) if isinstance(input_data, dict) else str(input_data),
            'output': _json.dumps(output_data, default=str) if isinstance(output_data, dict) else str(output_data),
            'decision': decision,
        }).execute()
    except Exception:
        pass


def get_recent_logs(limit=20):
    return sb.table('agent_logs') \
        .select('*') \
        .order('run_at', desc=True) \
        .limit(limit) \
        .execute().data


# ── Agent insights ────────────────────────────────────────────────────────────

def save_agent_insights(rows: list[dict]):
    """Upsert latest insights per product (delete old, insert new)."""
    product_ids = [r['product_id'] for r in rows]
    if product_ids:
        sb.table('agent_insights') \
            .delete() \
            .in_('product_id', product_ids) \
            .execute()
    sb.table('agent_insights').insert(rows).execute()


def get_agent_insights() -> dict[int, dict]:
    """Returns latest insight per product_id."""
    rows = sb.table('agent_insights') \
        .select('*') \
        .order('created_at', desc=True) \
        .execute().data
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
    sb.table('market_prices').delete().eq('fetched_date', today).execute()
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
        sb.table('market_prices').insert(rows).execute()


def get_market_prices_today() -> list[dict]:
    today = date.today().isoformat()
    return sb.table('market_prices') \
        .select('*') \
        .eq('fetched_date', today) \
        .order('price') \
        .execute().data


def save_web_prices_bulk(records: list[dict]):
    """Save web-searched prices. Only deletes previous web-searched rows, keeps PriceCatcher data."""
    today = date.today().isoformat()
    sb.table('market_prices') \
        .delete() \
        .eq('fetched_date', today) \
        .eq('premise_type', 'Web Search') \
        .execute()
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
        sb.table('market_prices').insert(rows).execute()


def get_web_price_date(item_name: str) -> str | None:
    """Returns the fetched_date of the latest web-searched price for an item, or None."""
    rows = sb.table('market_prices') \
        .select('fetched_date') \
        .eq('premise_type', 'Web Search') \
        .ilike('item_name', f'%{item_name[:8]}%') \
        .order('fetched_date', desc=True) \
        .limit(1) \
        .execute().data
    return rows[0]['fetched_date'] if rows else None


# ── Orders ────────────────────────────────────────────────────────────────────

def create_order(order: dict) -> dict:
    return sb.table('orders').insert(order).execute().data[0]


def get_pending_orders() -> list[dict]:
    return sb.table('orders') \
        .select('*') \
        .eq('status', 'pending') \
        .order('created_at', desc=True) \
        .execute().data


def confirm_order_received(order_id: int):
    from datetime import datetime
    sb.table('orders').update({
        'status': 'received',
        'received_at': datetime.utcnow().isoformat(),
    }).eq('id', order_id).execute()
