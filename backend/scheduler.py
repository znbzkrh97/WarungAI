import os
from apscheduler.schedulers.background import BackgroundScheduler
from database import get_settings


def _get_owner_settings() -> tuple[str, str]:
    settings = get_settings()
    owner_name = settings.get('owner_name', os.getenv('OWNER_NAME', 'Puan Azizah'))
    language = settings.get('language', os.getenv('OWNER_LANGUAGE', 'ms'))
    return owner_name, language


def scheduled_run():
    """Every-6-hour stock check using the full multi-agent pipeline."""
    print('⏰ Scheduled stock check starting...')
    try:
        from agents import create_run, run_multi_agent
        owner_name, language = _get_owner_settings()
        run_id = create_run()
        run_multi_agent(run_id, owner_name=owner_name, language=language, morning_mode=False)
        print('✅ Scheduled check complete.')
    except Exception as e:
        print(f'❌ Scheduled check failed: {e}')


def fetch_prices_job():
    """7am daily: download and cache today's PriceCatcher data into DB."""
    print('🌐 Fetching daily PriceCatcher prices...')
    try:
        from pricecatcher import fetch_today
        from database import save_market_prices_bulk
        records = fetch_today()
        save_market_prices_bulk(records)
        print(f'✅ Saved {len(records)} market price records to DB.')
    except Exception as e:
        print(f'❌ PriceCatcher fetch failed: {e}')


def refresh_web_prices_job():
    """Refresh web-searched prices for CRITICAL items only (not in PriceCatcher)."""
    print('🔍 Refreshing web prices for critical items...')
    try:
        from tools import search_market_price, check_stock_levels
        from database import save_web_prices_bulk
        from pricecatcher import SKU_TO_ITEM_CODE

        # Only get items that are currently critical
        stock = check_stock_levels()
        critical_items = [
            item for item in stock['low_stock_items']
            if item.get('sku', '') not in SKU_TO_ITEM_CODE
        ]

        if not critical_items:
            print('✅ No critical items without PriceCatcher data. Skipping web search.')
            return

        web_prices = []
        for item in critical_items:
            result = search_market_price(item['name'])
            if result.get('found'):
                web_prices.append({
                    'item_name': item['name'].upper(),
                    'premise_name': result['store'],
                    'district': result['district'],
                    'price': result['price'],
                })
                print(f"  {item['name']}: RM{result['price']:.2f} @ {result['store']}")
            else:
                print(f"  {item['name']}: no price found")

        if web_prices:
            save_web_prices_bulk(web_prices)
            print(f'✅ Refreshed {len(web_prices)} web prices for critical items.')
        else:
            print('✅ No web prices found.')
    except Exception as e:
        print(f'❌ Web price refresh failed: {e}')


def morning_alert_job():
    """8am daily: refresh critical item web prices, then run full multi-agent pipeline."""
    print('☀️ Morning alert job starting...')
    try:
        # Refresh web prices for critical items before the agent runs
        refresh_web_prices_job()

        from agents import create_run, run_multi_agent
        owner_name, language = _get_owner_settings()
        run_id = create_run()
        run_multi_agent(run_id, owner_name=owner_name, language=language, morning_mode=True)
        print('✅ Morning alert pipeline complete.')
    except Exception as e:
        print(f'❌ Morning alert failed: {e}')


scheduler = BackgroundScheduler()
scheduler.add_job(fetch_prices_job,    'cron', hour=7, minute=0,  id='price_fetch')
scheduler.add_job(morning_alert_job,   'cron', hour=8, minute=0,  id='morning_alert')
scheduler.add_job(scheduled_run,       'interval', hours=6,       id='warung_check')
scheduler.start()
