import os
import json
import anthropic
from tools import (
    check_stock_levels,
    predict_stockout,
    compare_supplier_prices,
    calculate_cashflow_risk,
    send_telegram_alert,
)
from database import log_agent_decision

client = anthropic.Anthropic(api_key=os.getenv('ANTHROPIC_API_KEY'))

# ── Language instructions for Claude ────────────────────────────────────────
# Each entry tells Claude exactly how to write the Telegram message.
# Claude already understands all four languages natively.
LANGUAGE_INSTRUCTIONS = {
    'ms': (
        "Tulis mesej Telegram dalam Bahasa Malaysia yang mudah dan mesra. "
        "Guna perkataan harian seperti 'kita', 'dah', 'ok'. "
        "Elak bahasa formal. Tulis seperti WhatsApp kepada aunty."
    ),
    'en': (
        "Write the Telegram message in simple, friendly English. "
        "Use everyday words. Keep sentences short. "
        "Write like a helpful assistant texting the shop owner."
    ),
    'zh': (
        "用简单友好的简体中文写Telegram消息。"
        "使用日常用语，句子简短易懂。"
        "像在给店主发微信一样写。"
    ),
    'ta': (
        "Telegram செய்தியை எளிய, நட்பான தமிழில் எழுதுங்கள். "
        "அன்றாட வார்த்தைகளை பயன்படுத்துங்கள். "
        "கடை உரிமையாளருக்கு WhatsApp அனுப்புவது போல் எழுதுங்கள்."
    ),
}

# ── Tool schema for Claude ───────────────────────────────────────────────────
TOOLS = [
    {
        'name': 'check_stock_levels',
        'description': 'Get all products that are below their reorder threshold.',
        'input_schema': {'type': 'object', 'properties': {}, 'required': []},
    },
    {
        'name': 'predict_stockout',
        'description': 'Predict how many days until a product runs out, based on 14-day sales history.',
        'input_schema': {
            'type': 'object',
            'properties': {
                'product_id': {'type': 'integer', 'description': 'Product ID from the inventory'},
            },
            'required': ['product_id'],
        },
    },
    {
        'name': 'compare_supplier_prices',
        'description': 'Get and compare all registered supplier prices for a product. Returns cheapest option.',
        'input_schema': {
            'type': 'object',
            'properties': {
                'product_id': {'type': 'integer', 'description': 'Product ID'},
            },
            'required': ['product_id'],
        },
    },
    {
        'name': 'calculate_cashflow_risk',
        'description': 'Check if the owner can afford a given total order amount given current cash on hand.',
        'input_schema': {
            'type': 'object',
            'properties': {
                'estimated_order_total': {
                    'type': 'number',
                    'description': 'Total estimated cost of the recommended order in RM',
                },
            },
            'required': ['estimated_order_total'],
        },
    },
    {
        'name': 'send_telegram_alert',
        'description': 'Send the final alert message to the owner via Telegram.',
        'input_schema': {
            'type': 'object',
            'properties': {
                'message': {
                    'type': 'string',
                    'description': 'The full message to send. Use HTML: <b>bold</b>. Include emojis.',
                },
            },
            'required': ['message'],
        },
    },
]


def dispatch_tool(name: str, inputs: dict) -> str:
    if name == 'check_stock_levels':
        result = check_stock_levels()
    elif name == 'predict_stockout':
        result = predict_stockout(**inputs)
    elif name == 'compare_supplier_prices':
        result = compare_supplier_prices(**inputs)
    elif name == 'calculate_cashflow_risk':
        result = calculate_cashflow_risk(**inputs)
    elif name == 'send_telegram_alert':
        result = send_telegram_alert(**inputs)
    else:
        result = {'error': f'Unknown tool: {name}'}

    log_agent_decision(name, inputs, result, f'Tool called: {name}')
    return json.dumps(result)


def run_agent_loop(owner_name: str = 'Puan Azizah', language: str = 'ms') -> str:
    lang_instruction = LANGUAGE_INSTRUCTIONS.get(language, LANGUAGE_INSTRUCTIONS['ms'])

    system_prompt = f"""You are Warung AI, an autonomous inventory management agent for {owner_name}'s kedai runcit in Malaysia.

Your job — complete ALL steps every run:
1. Call check_stock_levels → find products below reorder threshold
2. For each low-stock item, call predict_stockout → know urgency
3. For each urgent/low item, call compare_supplier_prices → find cheapest supplier
4. Sum up estimated order cost, then call calculate_cashflow_risk
5. Call send_telegram_alert with a clear, friendly summary

Message language rule: {lang_instruction}

Telegram message format (use HTML):
- Start with shop name and owner greeting
- 🔴 URGENT items (< 2 days stock)
- 🟡 LOW STOCK items (2–5 days)
- Cheapest supplier for each item with price
- Total order cost and cashflow status
- End with simple YES/NO reply instruction

Always be decisive. Never skip steps. Keep the message simple enough for a non-tech-savvy shop owner."""

    messages = [{'role': 'user', 'content': 'Run your full inventory check now.'}]

    while True:
        response = client.messages.create(
            model='claude-sonnet-4-6',
            max_tokens=4096,
            system=system_prompt,
            tools=TOOLS,
            messages=messages,
        )

        tool_use_blocks = [b for b in response.content if b.type == 'tool_use']

        if not tool_use_blocks or response.stop_reason == 'end_turn':
            final = next((b.text for b in response.content if b.type == 'text'), 'Agent completed.')
            return final

        messages.append({'role': 'assistant', 'content': response.content})

        tool_results = []
        for tb in tool_use_blocks:
            result = dispatch_tool(tb.name, tb.input)
            tool_results.append({
                'type': 'tool_result',
                'tool_use_id': tb.id,
                'content': result,
            })
        messages.append({'role': 'user', 'content': tool_results})
