import json
import re
import httpx
import os
import anthropic
from database import (
    get_all_products,
    get_sales_last_n_days,
    get_supplier_prices,
    get_cashflow,
)


def check_stock_levels() -> dict:
    products = get_all_products()
    low_stock = []
    for p in products:
        if p['current_stock'] <= p['reorder_point']:
            low_stock.append({
                'id': p['id'],
                'name': p['name'],
                'sku': p.get('sku', ''),
                'current_stock': p['current_stock'],
                'reorder_point': p['reorder_point'],
                'reorder_qty': p['reorder_qty'],
                'unit': p['unit'],
            })
    return {'low_stock_items': low_stock, 'total_products': len(products)}


def predict_stockout(product_id: int) -> dict:
    sales = get_sales_last_n_days(product_id, n=14)
    if not sales:
        return {'error': 'No sales data', 'product_id': product_id}
    avg_daily = sum(s['qty_sold'] for s in sales) / 14
    products = get_all_products()
    product = next((p for p in products if p['id'] == product_id), None)
    if not product or avg_daily == 0:
        return {'days_until_stockout': 999, 'avg_daily_sales': 0}
    days_left = product['current_stock'] / avg_daily
    return {
        'product_id': product_id,
        'product_name': product['name'],
        'current_stock': product['current_stock'],
        'avg_daily_sales': round(avg_daily, 2),
        'days_until_stockout': round(days_left, 1),
        'urgent': days_left < 3,
    }


def compare_supplier_prices(product_id: int) -> dict:
    prices = get_supplier_prices(product_id)
    if not prices:
        return {'error': 'No supplier data'}
    sorted_prices = sorted(prices, key=lambda x: x['price'])
    cheapest = sorted_prices[0]
    return {
        'product_id': product_id,
        'cheapest_supplier': cheapest['suppliers']['name'],
        'cheapest_price': cheapest['price'],
        'min_order': cheapest['min_order'],
        'all_suppliers': [{
            'name': s['suppliers']['name'],
            'price': s['price'],
            'min_order': s['min_order'],
        } for s in sorted_prices],
    }


def calculate_cashflow_risk(estimated_order_total: float) -> dict:
    cf = get_cashflow()
    cash = cf['cash_on_hand']
    can_afford = cash >= estimated_order_total
    risk_level = (
        'low' if cash >= estimated_order_total * 2
        else 'medium' if can_afford
        else 'high'
    )
    return {
        'cash_on_hand': cash,
        'estimated_order': estimated_order_total,
        'can_afford': can_afford,
        'risk_level': risk_level,
        'remaining_after_order': round(cash - estimated_order_total, 2),
    }


def search_market_price(product_name: str) -> dict:
    """Ask Claude AI to research the current Malaysian retail price for a product."""
    prompt = (
        f"What is the current retail price of '{product_name}' in Malaysian supermarkets?\n"
        "Reply with ONLY a JSON object, no explanation, no markdown:\n"
        '{"price": 8.50, "store": "99 Speedmart", "district": "Malaysia"}\n'
        f"Replace the example values with the real price for '{product_name}'. "
        "Price in Malaysian Ringgit as a plain number."
    )
    try:
        response = anthropic.Anthropic(api_key=os.getenv('ANTHROPIC_API_KEY')).messages.create(
            model='claude-haiku-4-5-20251001',
            max_tokens=150,
            messages=[{'role': 'user', 'content': prompt}],
        )
        text = response.content[0].text.strip()
        # Try direct parse first, then extract JSON from surrounding text
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            match = re.search(r'\{.*?\}', text, re.DOTALL)
            if not match:
                return {'found': False}
            data = json.loads(match.group())
        price = float(data.get('price', 0))
        if price <= 0:
            return {'found': False}
        return {
            'found': True,
            'price': round(price, 2),
            'store': data.get('store', 'Supermarket Malaysia'),
            'district': data.get('district', 'Malaysia'),
            'source': 'ai_research',
        }
    except Exception:
        return {'found': False}


def send_telegram_alert(message: str, chat_id: str | None = None) -> dict:
    token = os.getenv('TELEGRAM_BOT_TOKEN')
    if not chat_id:
        chat_id = os.getenv('TELEGRAM_CHAT_ID')
    if not chat_id:
        from database import get_settings
        chat_id = get_settings().get('telegram_chat_id', '')
    if not token or not chat_id:
        return {'sent': False, 'status': 0, 'error': 'Missing token or chat_id'}
    url = f'https://api.telegram.org/bot{token}/sendMessage'
    resp = httpx.post(url, json={
        'chat_id': chat_id,
        'text': message,
        'parse_mode': 'HTML',
    })
    return {'sent': resp.status_code == 200, 'status': resp.status_code}
