"""
Multi-agent inventory management system for Warung AI.

Pipeline:
  OrchestratorAgent
    → StockAgent      (scans inventory, predicts stockouts)
    → PriceAgent      (fetches PriceCatcher + compares suppliers)
    → FinancialAgent  (cashflow risk assessment)
    → OrchestratorAgent (makes final recommendation via Claude)
    → TelegramAgent   (composes + sends alert via Claude)

Events are emitted to a per-run store; the API polls and streams them to the frontend.
"""
import json
import threading
import os
from datetime import datetime, date
from uuid import uuid4

import anthropic

from tools import (
    check_stock_levels,
    predict_stockout,
    compare_supplier_prices,
    calculate_cashflow_risk,
    send_telegram_alert,
    search_market_price,
)
from pricecatcher import get_cheapest_per_sku, get_price_summary, SKU_TO_ITEM_CODE
from database import (
    log_agent_decision, save_agent_insights,
    save_market_prices_bulk, save_web_prices_bulk, get_web_price_date,
)
from guardrails import validate_price, needs_approval

# ── Event store ──────────────────────────────────────────────────────────────

_runs: dict[str, dict] = {}
_lock = threading.Lock()

# ── Approval store (human-in-the-loop) ───────────────────────────────────────

_approvals: dict[str, dict] = {}
_approvals_lock = threading.Lock()


def store_pending_approval(run_id: str, decision: str, finance: dict,
                           owner_name: str, language: str,
                           stock_insights: list, price_reports: list,
                           reasons: list[str]) -> str:
    """Park an AI decision for human review. Returns approval_id."""
    approval_id = str(uuid4())[:8]
    with _approvals_lock:
        _approvals[approval_id] = {
            'run_id': run_id,
            'decision': decision,
            'finance': finance,
            'owner_name': owner_name,
            'language': language,
            'stock_insights': stock_insights,
            'price_reports': price_reports,
            'flag_reasons': reasons,
            'status': 'pending',
            'created_at': datetime.now().isoformat(),
        }
    return approval_id


def get_pending_approvals() -> list[dict]:
    with _approvals_lock:
        return [
            {'approval_id': k, **v}
            for k, v in _approvals.items()
            if v['status'] == 'pending'
        ]


def execute_approved(approval_id: str) -> tuple[bool, str]:
    """Human approved — create a new run and send the Telegram alert."""
    with _approvals_lock:
        entry = _approvals.get(approval_id)
        if not entry or entry['status'] != 'pending':
            return False, 'Not found or already processed'
        entry['status'] = 'approved'

    run_id = create_run()

    def _send():
        TelegramAgent().run(
            run_id,
            entry['decision'],
            entry['finance'],
            entry['owner_name'],
            entry['language'],
            stock_insights=entry['stock_insights'],
            price_reports=entry['price_reports'],
        )
        finish_run(run_id, entry['decision'])

    threading.Thread(target=_send, daemon=True).start()
    return True, run_id


def reject_approval(approval_id: str, reason: str = '') -> bool:
    with _approvals_lock:
        entry = _approvals.get(approval_id)
        if not entry:
            return False
        entry['status'] = 'rejected'
        entry['rejection_reason'] = reason
        entry['reviewed_at'] = datetime.now().isoformat()
    log_agent_decision(
        'reject_approval',
        {'approval_id': approval_id},
        {'reason': reason},
        f'Human rejected AI decision: {reason or "no reason given"}',
    )
    return True

import time

client = anthropic.Anthropic(api_key=os.getenv('ANTHROPIC_API_KEY'))


def _claude(**kwargs):
    """Call Claude with automatic retry on 529 overloaded errors."""
    for attempt in range(4):
        try:
            return client.messages.create(**kwargs)
        except Exception as e:
            if ('529' in str(e) or 'overloaded' in str(e).lower()) and attempt < 3:
                time.sleep(2 ** attempt)  # 1s → 2s → 4s
                continue
            raise


def create_run() -> str:
    run_id = str(uuid4())[:8]
    with _lock:
        _runs[run_id] = {'events': [], 'done': False, 'result': None}
    return run_id


def emit(run_id: str, agent: str, icon: str, event_type: str, message: str):
    event = {
        'timestamp': datetime.now().strftime('%H:%M:%S'),
        'agent': agent,
        'icon': icon,
        'type': event_type,
        'message': message,
    }
    with _lock:
        if run_id in _runs:
            _runs[run_id]['events'].append(event)


def finish_run(run_id: str, result: str):
    with _lock:
        if run_id in _runs:
            _runs[run_id]['done'] = True
            _runs[run_id]['result'] = result


def get_run(run_id: str) -> dict | None:
    with _lock:
        return _runs.get(run_id)


def cleanup_run(run_id: str):
    with _lock:
        _runs.pop(run_id, None)


# ── Language instructions ─────────────────────────────────────────────────────

LANGUAGE_INSTRUCTIONS = {
    'ms': (
        "Tulis dalam Bahasa Malaysia yang mudah dan mesra seperti WhatsApp kepada aunty. "
        "Guna 'kita', 'dah', 'ok'. Elak bahasa formal."
    ),
    'en': (
        "Write in simple, friendly English like texting the shop owner. "
        "Short sentences. Casual tone."
    ),
    'zh': "用简单友好的简体中文写，像给店主发微信一样。句子简短易懂。",
    'ta': (
        "Telegram செய்தியை எளிய, நட்பான தமிழில் எழுதுங்கள். "
        "அன்றாட வார்த்தைகளை பயன்படுத்துங்கள்."
    ),
}

# ── Agent classes ─────────────────────────────────────────────────────────────

class StockAgent:
    """Scans all inventory and predicts stockout for each product."""

    NAME = 'Stock Agent'
    ICON = '📦'

    def run(self, run_id: str) -> dict:
        emit(run_id, self.NAME, self.ICON, 'thinking', 'Scanning all inventory levels...')

        result = check_stock_levels()
        total = result['total_products']
        low_items = result['low_stock_items']

        emit(run_id, self.NAME, self.ICON, 'result',
             f'Checked {total} products. {len(low_items)} below reorder threshold.')

        if not low_items:
            emit(run_id, self.NAME, self.ICON, 'result', 'All stock levels are healthy.')
            return {'insights': [], 'total_products': total}

        insights = []
        for item in low_items:
            stockout = predict_stockout(item['id'])
            days = stockout.get('days_until_stockout', 999)
            avg = stockout.get('avg_daily_sales', 0)

            if days < 1:
                urgency = 'critical'
                label = '🔴 CRITICAL'
            elif days < 3:
                urgency = 'critical'
                label = '🔴 URGENT'
            else:
                urgency = 'low'
                label = '🟡 LOW STOCK'

            # Human-readable assessment
            if days < 1:
                assessment = 'Runs out TODAY'
            elif days < 2:
                runs_out = 'tomorrow morning'
                assessment = f'Runs out {runs_out}'
            else:
                from datetime import timedelta
                run_date = (date.today() + timedelta(days=int(days))).strftime('%A')
                assessment = f'Runs out {run_date} (~{days:.1f} days)'

            emit(run_id, self.NAME, label, 'alert',
                 f'{item["name"]} — {item["current_stock"]} {item["unit"]} left, '
                 f'{days:.1f} days (selling {avg:.1f}/day)')

            log_agent_decision('predict_stockout', {'product_id': item['id']},
                               stockout, f'{label}: {item["name"]}')

            insights.append({
                **item,
                'days_left': round(days, 1),
                'avg_daily_sales': avg,
                'urgency': urgency,
                'assessment': assessment,
            })

        return {'insights': insights, 'total_products': total}


class PriceAgent:
    """Fetches live PriceCatcher prices and compares against registered suppliers."""

    NAME = 'Price Agent'
    ICON = '🌐'

    def run(self, run_id: str, items: list[dict]) -> dict:
        emit(run_id, self.NAME, self.ICON, 'thinking',
             'Fetching live prices from data.gov.my / PriceCatcher...')

        market_cheapest: dict[str, dict] = {}
        top_stores_by_sku: dict[str, list] = {}
        try:
            market_cheapest = get_cheapest_per_sku()
            summary = get_price_summary()
            top_stores_by_sku = {s['sku']: s['stores'][:3] for s in summary}
            emit(run_id, self.NAME, self.ICON, 'result',
                 f'Retrieved market prices for {len(market_cheapest)} products in Penang.')
        except Exception as e:
            emit(run_id, self.NAME, '⚠️', 'warning',
                 f'PriceCatcher unavailable ({e}). Using supplier prices only.')

        price_reports = []
        web_searched_prices = []

        for item in items:
            sku = item.get('sku', '')
            supplier_data = compare_supplier_prices(item['id'])
            supplier_price = supplier_data.get('cheapest_price') or 0
            supplier_name = supplier_data.get('cheapest_supplier', 'Unknown')
            reorder_qty = item.get('reorder_qty', 1)

            market = market_cheapest.get(sku)

            # If PriceCatcher has no data, check cache then web search — critical items only
            if not market and item.get('urgency') == 'critical':
                today_str = date.today().isoformat()
                cached_date = get_web_price_date(item['name'])

                if cached_date == today_str:
                    # Already have a fresh web price from today — skip search
                    emit(run_id, self.NAME, '✅', 'result',
                         f'{item["name"]}: Using today\'s cached web price.')
                else:
                    # Price is stale or missing — trigger web search
                    emit(run_id, self.NAME, '🔍', 'thinking',
                         f'{item["name"]}: Price outdated or missing. Searching web...')
                    web_result = search_market_price(item['name'])
                    if web_result.get('found'):
                        # ── Security filter: validate AI price before trusting it ──
                        ok, reason = validate_price(
                            item['name'],
                            web_result['price'],
                            supplier_price or None,
                        )
                        if not ok:
                            emit(run_id, self.NAME, '🛡️', 'warning',
                                 f'{item["name"]}: AI price BLOCKED by security filter — {reason}')
                            log_agent_decision(
                                'validate_price',
                                {'item': item['name'], 'ai_price': web_result['price']},
                                {'blocked': True, 'reason': reason},
                                f'Security filter rejected AI price for {item["name"]}',
                            )
                        else:
                            market = {
                                'price': web_result['price'],
                                'premise_name': web_result['store'],
                                'district': web_result['district'],
                                'address': web_result['district'],
                            }
                            web_searched_prices.append({
                                'item_name': item['name'].upper(),
                                'premise_name': web_result['store'],
                                'district': web_result['district'],
                                'price': web_result['price'],
                            })
                            emit(run_id, self.NAME, '🌐', 'insight',
                                 f'{item["name"]}: Web found RM{web_result["price"]:.2f} '
                                 f'at {web_result["store"]} ({web_result["district"]}) — validated & saved.')
                    else:
                        emit(run_id, self.NAME, '⚠️', 'warning',
                             f'{item["name"]}: Web search found no price data.')

            buy_from_market = False
            saving_per_unit = 0.0
            saving_per_order = 0.0

            if market and supplier_price and market['price'] < supplier_price:
                buy_from_market = True
                saving_per_unit = round(supplier_price - market['price'], 2)
                saving_per_order = round(saving_per_unit * reorder_qty, 2)
                emit(run_id, self.NAME, '💡', 'insight',
                     f'{item["name"]}: {market["premise_name"]} RM{market["price"]:.2f}/unit '
                     f'vs supplier RM{supplier_price:.2f} — saves RM{saving_per_unit:.2f}/unit '
                     f'(RM{saving_per_order:.2f} total order)')
            else:
                if supplier_price:
                    emit(run_id, self.NAME, '🏪', 'result',
                         f'{item["name"]}: {supplier_name} RM{supplier_price:.2f} is best price.')
                else:
                    emit(run_id, self.NAME, '⚠️', 'warning',
                         f'{item["name"]}: No supplier price data found.')

            # Top 3 stores: use PriceCatcher summary if available, else fall back to web result
            top_stores = top_stores_by_sku.get(sku, [])
            if not top_stores and market:
                top_stores = [{
                    'premise_name': market['premise_name'],
                    'district': market.get('district', 'Malaysia'),
                    'price': market['price'],
                }]

            price_reports.append({
                'product_id': item['id'],
                'product_name': item['name'],
                'sku': sku,
                'reorder_qty': reorder_qty,
                'supplier_price': supplier_price,
                'supplier_name': supplier_name,
                'market_price': market['price'] if market else None,
                'market_store': market['premise_name'] if market else None,
                'market_address': market.get('address') if market else None,
                'market_district': market.get('district') if market else None,
                'top_stores': top_stores,
                'buy_from_market': buy_from_market,
                'saving_per_unit': saving_per_unit,
                'saving_per_order': saving_per_order,
                'effective_price': market['price'] if buy_from_market else supplier_price,
            })

        # Save web-searched prices to DB (without wiping PriceCatcher data)
        if web_searched_prices:
            try:
                save_web_prices_bulk(web_searched_prices)
                emit(run_id, self.NAME, '💾', 'result',
                     f'Saved {len(web_searched_prices)} web-searched prices to database.')
            except Exception as e:
                emit(run_id, self.NAME, '⚠️', 'warning', f'Could not save web prices: {e}')

        return {'price_reports': price_reports}


class FinancialAgent:
    """Checks cashflow and assesses whether the owner can afford the restock order."""

    NAME = 'Financial Agent'
    ICON = '💰'

    def run(self, run_id: str, price_reports: list[dict]) -> dict:
        emit(run_id, self.NAME, self.ICON, 'thinking',
             'Calculating total order cost and assessing cashflow risk...')

        total_cost = sum(
            r['effective_price'] * r['reorder_qty']
            for r in price_reports
            if r.get('effective_price')
        )

        risk = calculate_cashflow_risk(total_cost)
        cash = risk['cash_on_hand']
        level = risk['risk_level'].upper()
        remaining = risk['remaining_after_order']
        can_afford = risk['can_afford']

        level_icon = '🟢' if level == 'LOW' else ('🟡' if level == 'MEDIUM' else '🔴')
        emit(run_id, self.NAME, level_icon, 'result',
             f'Order total: RM{total_cost:.2f} | Cash on hand: RM{cash:.2f} | '
             f'Risk: {level} | Remaining after order: RM{remaining:.2f}')

        if not can_afford:
            emit(run_id, self.NAME, '⚠️', 'warning',
                 'Insufficient cash for full order. Recommend prioritising CRITICAL items only.')

        log_agent_decision('calculate_cashflow_risk', {'estimated_order_total': total_cost},
                           risk, f'Cashflow risk: {level}')

        return {
            'total_cost': round(total_cost, 2),
            'cash_on_hand': cash,
            'risk_level': risk['risk_level'],
            'can_afford': can_afford,
            'remaining': round(remaining, 2),
        }


class OrchestratorAgent:
    """Uses Claude to synthesise all agent reports and produce a final recommendation."""

    NAME = 'Orchestrator'
    ICON = '🤖'

    def run(self, run_id: str, stock: dict, prices: dict, finance: dict,
            owner_name: str) -> str:
        emit(run_id, self.NAME, self.ICON, 'thinking',
             'Synthesising all agent reports. Forming final recommendation...')

        context = json.dumps({
            'owner': owner_name,
            'low_stock_items': stock['insights'],
            'price_analysis': prices['price_reports'],
            'financial': finance,
        }, indent=2, default=str)

        response = _claude(
            model='claude-sonnet-4-6',
            max_tokens=1024,
            system=(
                f"You are the Orchestrator Agent for Warung AI, managing {owner_name}'s kedai runcit. "
                "You receive structured reports from 3 specialist agents (Stock, Price, Financial). "
                "Produce a clear, decisive action plan: what to order, from where (market or supplier), "
                "in what quantity, and why. Be specific. Prioritise critical items. "
                "If cashflow is tight, say which items to skip. Return plain text, no markdown headers."
            ),
            messages=[{
                'role': 'user',
                'content': f'Agent reports:\n{context}\n\nWhat should {owner_name} do today?'
            }],
        )

        decision = response.content[0].text
        emit(run_id, self.NAME, '✅', 'decision',
             'Final recommendation ready. Handing off to Telegram Agent...')
        return decision


class TelegramAgent:
    """Uses Claude to compose a card-style alert and sends it via Telegram."""

    NAME = 'Telegram Agent'
    ICON = '📱'

    def run(self, run_id: str, decision: str, finance: dict,
            owner_name: str, language: str,
            stock_insights: list[dict] | None = None,
            price_reports: list[dict] | None = None) -> dict:
        lang_instruction = LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS['ms'])
        emit(run_id, self.NAME, self.ICON, 'thinking',
             f'Composing alert in {language.upper()} for {owner_name}...')

        now = datetime.now()
        day_ms  = ['Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu','Ahad']
        day_en  = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
        day_name = day_ms[now.weekday()] if language == 'ms' else day_en[now.weekday()]
        date_str = f"{day_name}, {now.strftime('%d %B %Y')} | {now.strftime('%I:%M %p')}"

        price_by_id = {r['product_id']: r for r in (price_reports or [])}
        critical = [i for i in (stock_insights or []) if i.get('urgency') == 'critical']
        low      = [i for i in (stock_insights or []) if i.get('urgency') == 'low']

        # Build per-item structured data including top stores
        def _item_data(item: dict) -> dict:
            pr = price_by_id.get(item['id'], {})
            top_stores = pr.get('top_stores') or []
            if not top_stores and pr.get('market_store'):
                top_stores = [{
                    'premise_name': pr['market_store'],
                    'district': pr.get('market_district', 'Malaysia'),
                    'price': pr.get('market_price'),
                }]
            order_cost = round((pr.get('effective_price') or 0) * item.get('reorder_qty', 0), 2)
            return {
                'name': item['name'],
                'unit': item.get('unit', 'unit'),
                'current_stock': item['current_stock'],
                'avg_daily_sales': item.get('avg_daily_sales', 0),
                'days_left': item.get('days_left', 0),
                'assessment': item.get('assessment', ''),
                'reorder_qty': item.get('reorder_qty', 0),
                'order_cost': order_cost,
                'top_stores': top_stores[:3],
                'supplier_name': pr.get('supplier_name', ''),
                'supplier_price': pr.get('supplier_price'),
                'saving_per_order': pr.get('saving_per_order', 0),
            }

        context = json.dumps({
            'owner': owner_name,
            'date': date_str,
            'critical_items': [_item_data(i) for i in critical],
            'low_stock_items': [_item_data(i) for i in low],
            'finance': finance,
            'ai_recommendation': decision,
        }, indent=2, default=str)

        response = _claude(
            model='claude-sonnet-4-6',
            max_tokens=2500,
            system=(
                f"You are the Telegram Agent for Warung AI. Compose a Telegram HTML alert for {owner_name}.\n"
                f"Language rule: {lang_instruction}\n\n"
                "Use <b>bold</b> for headers. Use Unicode box-drawing characters to make each critical "
                "item look like a card. Use EXACTLY this card template for every critical item:\n\n"
                "┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓\n"
                "┃ 🔴 N. NAMA PRODUK            ┃\n"
                "┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫\n"
                "┃ Stok: X unit  🚨 [status]   ┃\n"
                "┃ Jualan: X.X unit/hari        ┃\n"
                "┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫\n"
                "┃ 🏪 HARGA PASARAN BERDEKATAN  ┃\n"
                "┃ 1. Nama Kedai     RM X.XX    ┃\n"
                "┃ 2. Nama Kedai     RM X.XX    ┃\n"
                "┃ 3. Nama Kedai     RM X.XX    ┃\n"
                "┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫\n"
                "┃ 📦 Order: X unit             ┃\n"
                "┃ 💰 Anggaran kos: RM XX.XX    ┃\n"
                "┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛\n\n"
                "If top_stores has fewer than 3 entries, show only what is available. "
                "If top_stores is empty, write '┃ Harga pasaran tiada data        ┃'.\n\n"
                "FULL MESSAGE STRUCTURE — follow this order exactly:\n\n"
                "🏪 <b>WARUNG AI — LAPORAN PINTAR</b>\n"
                f"Kedai {owner_name} | [date from context]\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "🧠 <b>ANALISIS AI</b>\n"
                "[2 sentences: how many products scanned, what data was used]\n\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "🔴 <b>KRITIKAL — Kena Order SEKARANG</b>\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "[one card per critical item]\n\n"
                "[if low_stock_items is not empty:]\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "🟡 <b>STOK RENDAH — Order Minggu Ini</b>\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "[brief list: • Product — X hari lagi — order Y unit]\n\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "💰 <b>RINGKASAN KEWANGAN</b>\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "Baki tunai: RM [cash_on_hand]\n"
                "Jumlah restock: RM [total_cost]\n"
                "Baki selepas order: RM [remaining]\n"
                "[1–2 sentences: smart advice based on cashflow — what to prioritise if tight]\n\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "📊 <b>RINGKASAN AI</b>\n"
                "━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                "• Produk dianalisis: [total]\n"
                "• Kritikal: [n] | Rendah: [n] | Selamat: [n]\n"
                "• Penjimatan vs harga pasaran: RM [total savings]\n\n"
                "<i>🤖 Warung AI | Dikuasakan oleh Claude AI</i>"
            ),
            messages=[{'role': 'user', 'content': f'Data inventori:\n{context}'}],
        )

        message = response.content[0].text
        result = send_telegram_alert(message)

        if result.get('sent'):
            emit(run_id, self.NAME, '✅', 'done',
                 f'Alert sent to {owner_name} via Telegram successfully!')
        else:
            emit(run_id, self.NAME, '❌', 'error',
                 f'Telegram send failed (HTTP {result.get("status")}). Check bot token.')

        log_agent_decision('send_telegram_alert', {'language': language}, result,
                           'Morning/agent alert sent')
        return result


# ── Main pipeline ─────────────────────────────────────────────────────────────

def run_multi_agent(run_id: str, owner_name: str = 'Puan Azizah',
                    language: str = 'ms', morning_mode: bool = False) -> str:
    """
    Runs the full multi-agent pipeline.
    morning_mode=True sends a brief morning summary even if no critical items.
    """
    emit(run_id, 'Orchestrator', '⚡', 'start',
         f'Agent activated. Starting full inventory analysis for {owner_name}...')

    try:
        # ── Stage 1: Stock Agent ──────────────────────────────────────────
        emit(run_id, 'Orchestrator', '🤖', 'thinking',
             'Delegating to Stock Agent...')
        stock_report = StockAgent().run(run_id)

        if not stock_report['insights'] and not morning_mode:
            msg = 'All stock levels healthy. No urgent action needed.'
            emit(run_id, 'Orchestrator', '✅', 'done', msg)
            finish_run(run_id, msg)
            return msg

        # ── Stage 2: Price Agent ──────────────────────────────────────────
        items_to_check = stock_report['insights']
        if not items_to_check and morning_mode:
            # Morning mode: check all products for price tips even if none low
            from database import get_all_products
            items_to_check = get_all_products()[:5]  # top 5 for brevity
            emit(run_id, 'Orchestrator', '🤖', 'thinking',
                 'No critical stock. Checking market prices for savings opportunities...')

        emit(run_id, 'Orchestrator', '🤖', 'thinking',
             'Delegating to Price Agent...')
        price_report = PriceAgent().run(run_id, items_to_check)

        # ── Stage 3: Financial Agent ──────────────────────────────────────
        emit(run_id, 'Orchestrator', '🤖', 'thinking',
             'Delegating to Financial Agent...')
        finance_report = FinancialAgent().run(run_id, price_report['price_reports'])

        # ── Stage 4: Orchestrator decides ────────────────────────────────
        decision = OrchestratorAgent().run(
            run_id, stock_report, price_report, finance_report, owner_name)

        # ── Stage 5: Save insights to DB ─────────────────────────────────
        emit(run_id, 'Orchestrator', '💾', 'thinking', 'Saving AI insights to database...')
        try:
            _persist_insights(stock_report['insights'], price_report['price_reports'])
        except Exception as e:
            emit(run_id, 'Orchestrator', '⚠️', 'warning',
                 f'DB save skipped ({e}). Run schema_v2.sql in Supabase to enable.')

        # ── Stage 6: Telegram Agent sends alert ──────────────────────────
        emit(run_id, 'Orchestrator', '🤖', 'thinking',
             'Delegating to Telegram Agent...')
        TelegramAgent().run(
            run_id, decision, finance_report, owner_name, language,
            stock_insights=stock_report['insights'],
            price_reports=price_report['price_reports'],
        )

        flagged = len(stock_report['insights'])
        total_savings = sum(r['saving_per_order'] for r in price_report['price_reports'])
        summary = (
            f'Pipeline complete. {flagged} items flagged. '
            f'Total savings identified: RM{total_savings:.2f}. Alert sent.'
        )
        emit(run_id, 'Orchestrator', '🏁', 'done', summary)
        finish_run(run_id, decision)
        return decision

    except Exception as e:
        error_msg = f'Agent pipeline error: {str(e)}'
        emit(run_id, 'Orchestrator', '❌', 'error', error_msg)
        finish_run(run_id, error_msg)
        raise


def _persist_insights(stock_insights: list[dict], price_reports: list[dict]):
    """Save agent insights to DB so the frontend can display AI assessments."""
    price_by_id = {r['product_id']: r for r in price_reports}
    rows = []
    for s in stock_insights:
        p = price_by_id.get(s['id'], {})
        rows.append({
            'product_id': s['id'],
            'days_left': s['days_left'],
            'urgency': s['urgency'],
            'assessment': s['assessment'],
            'recommended_action': (
                f'Order {s.get("reorder_qty","?")} {s.get("unit","units")} '
                f'from {"market" if p.get("buy_from_market") else "supplier"}'
            ),
            'buy_from_market': p.get('buy_from_market', False),
            'market_store': p.get('market_store'),
            'market_price': p.get('market_price'),
            'supplier_price': p.get('supplier_price'),
            'saving_per_unit': p.get('saving_per_unit'),
            'saving_per_order': p.get('saving_per_order'),
        })
    if rows:
        save_agent_insights(rows)
