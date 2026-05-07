"""
Run this ONCE to populate your Supabase database with realistic Malaysian kedai data.
Usage: python seed_data.py
"""
import os
import random
import datetime
from pathlib import Path
from supabase import create_client
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).parent.parent / '.env', override=True)

sb = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_KEY'))

products = [
    {'name': 'Milo 400g',         'sku': 'MILO400',   'category': 'Drinks',          'unit': 'tin',    'current_stock': 8,  'reorder_point': 15, 'reorder_qty': 48, 'unit_cost': 9.50,  'selling_price': 12.90},
    {'name': 'Maggi Mee Ayam',    'sku': 'MAGGI-AYM', 'category': 'Instant Noodles', 'unit': 'pack',   'current_stock': 45, 'reorder_point': 20, 'reorder_qty': 100,'unit_cost': 0.85,  'selling_price': 1.30},
    {'name': 'Roti Gardenia 400g','sku': 'GARD400',   'category': 'Bread',           'unit': 'loaf',   'current_stock': 6,  'reorder_point': 12, 'reorder_qty': 24, 'unit_cost': 2.10,  'selling_price': 2.80},
    {'name': '100 Plus Can',      'sku': '100PLUS',   'category': 'Drinks',          'unit': 'can',    'current_stock': 30, 'reorder_point': 24, 'reorder_qty': 72, 'unit_cost': 1.20,  'selling_price': 2.00},
    {'name': 'Spritzer 1.5L',     'sku': 'SPRTZ15',   'category': 'Water',           'unit': 'bottle', 'current_stock': 18, 'reorder_point': 12, 'reorder_qty': 48, 'unit_cost': 0.90,  'selling_price': 1.50},
    {'name': 'Nescafe 3in1',      'sku': 'NESC3IN1',  'category': 'Drinks',          'unit': 'box',    'current_stock': 5,  'reorder_point': 10, 'reorder_qty': 30, 'unit_cost': 8.50,  'selling_price': 11.90},
    {'name': 'Susu Dutch Lady 1L','sku': 'DL1L',      'category': 'Dairy',           'unit': 'carton', 'current_stock': 9,  'reorder_point': 8,  'reorder_qty': 24, 'unit_cost': 5.20,  'selling_price': 7.00},
    {'name': 'Keropok Roller',    'sku': 'KRPK-RL',   'category': 'Snacks',          'unit': 'pack',   'current_stock': 40, 'reorder_point': 20, 'reorder_qty': 60, 'unit_cost': 0.30,  'selling_price': 0.60},
    {'name': 'Cap Panda Kicap',   'sku': 'KICAP-CP',  'category': 'Condiments',      'unit': 'bottle', 'current_stock': 12, 'reorder_point': 8,  'reorder_qty': 24, 'unit_cost': 2.50,  'selling_price': 3.50},
    {'name': 'Sabun Mandi Lifebuoy','sku':'LIFE-100', 'category': 'Personal Care',   'unit': 'bar',    'current_stock': 20, 'reorder_point': 12, 'reorder_qty': 48, 'unit_cost': 1.10,  'selling_price': 1.80},
]

print('Inserting products...')
sb.table('products').upsert(products, on_conflict='sku').execute()

suppliers = [
    {'name': 'Syarikat Jaya Distributor', 'contact': '+60123456789'},
    {'name': 'KL Fresh Wholesale',        'contact': '+60198765432'},
]

existing_suppliers = sb.table('suppliers').select('id').execute().data
if not existing_suppliers:
    print('Inserting suppliers...')
    sb.table('suppliers').insert(suppliers).execute()
else:
    print('Suppliers already exist, skipping...')

prods = sb.table('products').select('id,unit_cost').execute().data
supps = sb.table('suppliers').select('id').execute().data

existing_prices = sb.table('supplier_prices').select('id').execute().data
if not existing_prices:
    prices = []
    for p in prods:
        for s in supps:
            prices.append({
                'supplier_id': s['id'],
                'product_id':  p['id'],
                'price':       round(p['unit_cost'] * random.uniform(0.92, 1.08), 2),
                'min_order':   random.choice([6, 12, 24]),
            })
    print('Inserting supplier prices...')
    sb.table('supplier_prices').insert(prices).execute()
else:
    print('Supplier prices already exist, skipping...')

existing_sales = sb.table('sales').select('id').limit(1).execute().data
if not existing_sales:
    today = datetime.date.today()
    sales = []
    for day in range(30):
        sale_date = (today - datetime.timedelta(days=day)).isoformat()
        for p in prods:
            qty = random.randint(1, 8)
            sales.append({
                'product_id': p['id'],
                'qty_sold':   qty,
                'revenue':    round(qty * 1.4 * p['unit_cost'], 2),
                'sale_date':  sale_date,
            })
    print('Inserting 30 days of sales history...')
    sb.table('sales').insert(sales).execute()
else:
    print('Sales data already exists, skipping...')

existing_cashflow = sb.table('cashflow').select('id').limit(1).execute().data
if not existing_cashflow:
    sb.table('cashflow').insert([{
        'cash_on_hand':    450.00,
        'monthly_revenue': 8200.00,
        'monthly_costs':   6800.00,
    }]).execute()
    print('Inserted cashflow data.')
else:
    print('Cashflow data already exists, skipping...')

existing_settings = sb.table('settings').select('key').execute().data
existing_keys = [s['key'] for s in existing_settings]
new_settings = [
    {'key': 'owner_name', 'value': 'Puan Azizah'},
    {'key': 'language',   'value': 'ms'},
]
to_insert = [s for s in new_settings if s['key'] not in existing_keys]
if to_insert:
    sb.table('settings').insert(to_insert).execute()
    print('Inserted settings.')
else:
    print('Settings already exist, skipping...')

print('Seed complete! Your database is ready.')
