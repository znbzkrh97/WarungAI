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


def morning_alert_job():
    """8am daily: run full multi-agent pipeline in background, send morning Telegram alert."""
    print('☀️ Morning alert job starting...')
    try:
        from agents import create_run, run_multi_agent
        owner_name, language = _get_owner_settings()
        run_id = create_run()
        run_multi_agent(run_id, owner_name=owner_name, language=language, morning_mode=True)
        print('✅ Morning alert pipeline complete.')
    except Exception as e:
        print(f'❌ Morning alert failed: {e}')


scheduler = BackgroundScheduler()
scheduler.add_job(fetch_prices_job,   'cron', hour=7, minute=0,  id='price_fetch')
scheduler.add_job(morning_alert_job,  'cron', hour=8, minute=0,  id='morning_alert')
scheduler.add_job(scheduled_run,      'interval', hours=6,       id='warung_check')
scheduler.start()
