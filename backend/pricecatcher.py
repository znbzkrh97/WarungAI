"""
PriceCatcher — data.gov.my (KPDN)

Primary:  OpenDOSM REST API  → fast, returns JSON, no 1M-row CSV needed
Fallback: Monthly CSV download → filters Penang stores + warung SKUs
"""
import csv
import json
import io
import httpx
from datetime import date, timedelta
from pathlib import Path

CACHE_DIR = Path(__file__).parent / '.pricecache'

# Penang state name variants found in KPDN data (case-insensitive matched below)
PENANG_NAMES = {'pulau pinang', 'penang', 'p. pinang', 'p.pinang', 'pulau penang'}

# Map warung SKUs → PriceCatcher item_codes (verified to have Penang data)
SKU_TO_ITEM_CODE: dict[str, int] = {
    'GULA1KG':   1589,   # GULA PUTIH BERTAPIS KASAR 1kg
    'SOSCILI':   1070,   # SOS CILI MAGGI 340g
    'SOSTIRAM':  1138,   # SOS TIRAM MAGGI 340g
    'SOSTOMAT':  217,    # SOS TOMATO MAGGI 325g
    'KICAP-KU':  214,    # KICAP LEMAK MANIS CAP KIPAS UDANG 345ml
    'MINYAK2KG': 1938,   # MINYAK MASAK TULEN CAP SAJI 2kg
    'KRIMER':    883,    # KRIMER MANIS BERVITAMIN CAP F&N 500g
    '100PLUS':   1355,   # 100 PLUS (ORIGINAL) 1.5L
    'NESC3IN1':  2019,   # NESCAFE 3 IN 1 ORIGINAL 25x18g
    'DLSUSU':    1619,   # SUSU TEPUNG SEGERA DUTCHLADY 600g
}
ITEM_CODE_TO_SKU: dict[int, str] = {v: k for k, v in SKU_TO_ITEM_CODE.items()}
ALL_ITEM_CODES = set(SKU_TO_ITEM_CODE.values())

OPENDOSM_API = 'https://api.data.gov.my/data-catalogue'


def _monthly_url(d: date) -> str:
    return f'https://storage.data.gov.my/pricecatcher/pricecatcher_{d.strftime("%Y-%m")}.csv'


def _download_csv(url: str) -> str:
    resp = httpx.get(url, timeout=120, follow_redirects=True)
    resp.raise_for_status()
    return resp.text


# ── REST API approach (primary) ───────────────────────────────────────────────

def _fetch_via_api(target_date: date) -> list[dict] | None:
    """
    Query OpenDOSM REST API for latest prices.
    Uses pricecatcher_latest (always has current data) filtered by Penang premises.
    Returns None if the API is unavailable or returns no data.
    """
    CACHE_DIR.mkdir(exist_ok=True)

    premises = _load_premise_lookup()
    if not premises:
        return None

    results: list[dict] = []

    for sku, item_code in SKU_TO_ITEM_CODE.items():
        try:
            resp = httpx.get(
                OPENDOSM_API,
                params={
                    'id': 'pricecatcher_latest',
                    'filter': f'item_code:={item_code}',
                    'limit': 500,
                },
                timeout=20,
                follow_redirects=True,
            )
            resp.raise_for_status()
            rows = resp.json()
        except Exception:
            continue

        if not isinstance(rows, list) or not rows:
            continue

        # Use most recent date present in results
        available_dates = {r.get('date', '') for r in rows if r.get('date')}
        if not available_dates:
            continue
        best_date = max(available_dates)

        for r in rows:
            if r.get('date') != best_date:
                continue
            try:
                pc = int(float(r.get('premise_code', 0)))
            except (ValueError, TypeError):
                continue
            if pc not in premises:
                continue
            premise = premises[pc]
            try:
                price = float(r['price'])
            except (ValueError, TypeError, KeyError):
                continue
            results.append({
                'date': best_date,
                'item_code': item_code,
                'item_name': r.get('item', sku),
                'sku': sku,
                'premise_code': pc,
                'premise_name': premise['name'],
                'address': premise['address'],
                'premise_type': premise['type'],
                'district': premise['district'],
                'price': price,
            })

    return results if results else None


# ── Premise lookup ────────────────────────────────────────────────────────────

def _load_premise_lookup(state_filter: bool = True) -> dict[int, dict]:
    """
    Load Penang premises from cached CSV.
    Uses case-insensitive matching against all known Penang name variants.
    If no Penang rows found, returns ALL premises (fallback for broken state col).
    """
    cache = CACHE_DIR / 'lookup_premise.csv'
    if not cache.exists():
        CACHE_DIR.mkdir(exist_ok=True)
        text = _download_csv('https://storage.data.gov.my/pricecatcher/lookup_premise.csv')
        cache.write_text(text, encoding='utf-8')

    premises: dict[int, dict] = {}
    all_premises: dict[int, dict] = {}

    with open(cache, encoding='utf-8') as f:
        for row in csv.DictReader(f):
            # Normalise column names (CSV may use different casing)
            row_lower = {k.lower().strip(): v for k, v in row.items()}
            state_val = (
                row_lower.get('state') or row_lower.get('negeri') or ''
            ).strip().lower()

            try:
                code_raw = row_lower.get('premise_code') or row_lower.get('kod_premis') or ''
                code = int(float(code_raw))
            except (ValueError, TypeError):
                continue

            entry = {
                'name':     (row_lower.get('premise') or row_lower.get('nama_premis') or '').strip(),
                'address':  (row_lower.get('address') or row_lower.get('alamat') or '').strip(),
                'type':     (row_lower.get('premise_type') or row_lower.get('jenis_premis') or '').strip(),
                'district': (row_lower.get('district') or row_lower.get('daerah') or '').strip(),
            }
            all_premises[code] = entry

            if state_val in PENANG_NAMES:
                premises[code] = entry

    # If the state column doesn't match, fall back to all premises
    return premises if premises else all_premises


def _load_item_lookup() -> dict[int, dict]:
    cache = CACHE_DIR / 'lookup_item.csv'
    if not cache.exists():
        CACHE_DIR.mkdir(exist_ok=True)
        text = _download_csv('https://storage.data.gov.my/pricecatcher/lookup_item.csv')
        cache.write_text(text, encoding='utf-8')
    items: dict[int, dict] = {}
    with open(cache, encoding='utf-8') as f:
        for row in csv.DictReader(f):
            row_lower = {k.lower().strip(): v for k, v in row.items()}
            try:
                code = int(row_lower.get('item_code', ''))
            except (ValueError, TypeError):
                continue
            items[code] = {
                'name': row_lower.get('item') or row_lower.get('item_name') or '',
                'unit': row_lower.get('unit') or '',
            }
    return items


# ── CSV fallback ──────────────────────────────────────────────────────────────

def _get_or_download_monthly(target_date: date) -> Path | None:
    """Try current month CSV, then previous month. Returns None if both unavailable."""
    candidates = [target_date, target_date.replace(day=1) - timedelta(days=1)]

    for d in candidates:
        cache = CACHE_DIR / f'pricecatcher_{d.strftime("%Y-%m")}.csv'
        # Invalidate HTML error pages
        if cache.exists():
            snippet = cache.read_text(encoding='utf-8', errors='ignore')[:300]
            if snippet.strip().startswith('<') or 'html' in snippet[:200].lower():
                cache.unlink()

        if not cache.exists():
            try:
                text = _download_csv(_monthly_url(d))
                if text.strip().startswith('<') or 'html' in text[:200].lower():
                    continue
                cache.write_text(text, encoding='utf-8')
            except Exception:
                continue
        return cache
    return None


def _parse_csv_filtered(monthly_csv: Path, target_date_str: str,
                         items: dict, premises: dict) -> list[dict]:
    results = []
    with open(monthly_csv, encoding='utf-8') as f:
        for row in csv.DictReader(f):
            row_lower = {k.lower().strip(): v for k, v in row.items()}
            if row_lower.get('date', '') != target_date_str:
                continue
            try:
                item_code = int(row_lower.get('item_code', ''))
                premise_code = int(float(row_lower.get('premise_code', '0')))
            except (ValueError, TypeError):
                continue
            if item_code not in ALL_ITEM_CODES:
                continue
            if premise_code not in premises:
                continue
            premise = premises[premise_code]
            try:
                price = float(row_lower.get('price', ''))
            except (ValueError, TypeError):
                continue
            results.append({
                'date': target_date_str,
                'item_code': item_code,
                'item_name': items.get(item_code, {}).get('name', 'Unknown'),
                'sku': ITEM_CODE_TO_SKU.get(item_code, ''),
                'premise_code': premise_code,
                'premise_name': premise['name'],
                'address': premise['address'],
                'premise_type': premise['type'],
                'district': premise['district'],
                'price': price,
            })
    return results


def _get_most_recent_available(monthly_csv: Path, items: dict, premises: dict) -> list[dict]:
    # Find the most recent date that has matching warung items in Penang premises
    latest_date = ''
    with open(monthly_csv, encoding='utf-8') as f:
        for row in csv.DictReader(f):
            row_lower = {k.lower().strip(): v for k, v in row.items()}
            try:
                item_code = int(row_lower.get('item_code', ''))
                premise_code = int(float(row_lower.get('premise_code', '0')))
            except (ValueError, TypeError):
                continue
            if item_code not in ALL_ITEM_CODES:
                continue
            if premise_code not in premises:
                continue
            d = row_lower.get('date', '')
            if d > latest_date:
                latest_date = d
    if not latest_date:
        return []
    return _parse_csv_filtered(monthly_csv, latest_date, items, premises)


# ── Public API ────────────────────────────────────────────────────────────────

def fetch_today(target_date: date | None = None, state: str = 'Pulau Pinang') -> list[dict]:
    """
    Returns price records for warung SKUs in Penang.
    Tries REST API first, falls back to CSV.
    Results cached per day.
    """
    CACHE_DIR.mkdir(exist_ok=True)
    if target_date is None:
        target_date = date.today()

    daily_cache = CACHE_DIR / f'daily_Pulau_Pinang_{target_date.isoformat()}.json'
    if daily_cache.exists():
        cached = json.loads(daily_cache.read_text(encoding='utf-8'))
        if cached:
            return cached
        daily_cache.unlink()

    # ── Try REST API first ────────────────────────────────────────────────────
    try:
        api_results = _fetch_via_api(target_date)
        if api_results:
            daily_cache.write_text(json.dumps(api_results, ensure_ascii=False), encoding='utf-8')
            return api_results
    except Exception:
        pass

    # ── Fallback: CSV ─────────────────────────────────────────────────────────
    monthly_cache = _get_or_download_monthly(target_date)
    if monthly_cache is None:
        raise RuntimeError('PriceCatcher data unavailable (API and CSV both failed).')

    items = _load_item_lookup()
    premises = _load_premise_lookup()

    today_str = target_date.isoformat()
    results = _parse_csv_filtered(monthly_csv=monthly_cache, target_date_str=today_str,
                                   items=items, premises=premises)
    if not results:
        results = _get_most_recent_available(monthly_cache, items, premises)

    if results:
        daily_cache.write_text(json.dumps(results, ensure_ascii=False), encoding='utf-8')
    return results


def get_cheapest_per_sku(target_date: date | None = None) -> dict[str, dict]:
    records = fetch_today(target_date)
    cheapest: dict[str, dict] = {}
    for r in records:
        sku = r['sku']
        if not sku:
            continue
        if sku not in cheapest or r['price'] < cheapest[sku]['price']:
            cheapest[sku] = r
    return cheapest


def get_price_summary(target_date: date | None = None) -> list[dict]:
    records = fetch_today(target_date)
    by_sku: dict[str, list] = {}
    for r in records:
        sku = r['sku']
        if sku:
            by_sku.setdefault(sku, []).append(r)
    for sku in by_sku:
        by_sku[sku].sort(key=lambda x: x['price'])
    return [{'sku': sku, 'stores': stores} for sku, stores in by_sku.items()]
