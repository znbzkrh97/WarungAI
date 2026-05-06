-- Run this in Supabase SQL Editor (one-time setup)
-- Go to: supabase.com → your project → SQL Editor → New query → paste this → Run

-- Products / inventory
CREATE TABLE products (
  id             SERIAL PRIMARY KEY,
  name           TEXT NOT NULL,
  sku            TEXT UNIQUE NOT NULL,
  category       TEXT,
  unit           TEXT DEFAULT 'unit',
  current_stock  INTEGER DEFAULT 0,
  reorder_point  INTEGER DEFAULT 10,
  reorder_qty    INTEGER DEFAULT 50,
  unit_cost      NUMERIC(10,2),
  selling_price  NUMERIC(10,2),
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Daily sales records
CREATE TABLE sales (
  id          SERIAL PRIMARY KEY,
  product_id  INTEGER REFERENCES products(id),
  qty_sold    INTEGER NOT NULL,
  revenue     NUMERIC(10,2),
  sale_date   DATE DEFAULT CURRENT_DATE
);

-- Suppliers
CREATE TABLE suppliers (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  contact     TEXT,
  telegram_id TEXT
);

-- Supplier price list
CREATE TABLE supplier_prices (
  id          SERIAL PRIMARY KEY,
  supplier_id INTEGER REFERENCES suppliers(id),
  product_id  INTEGER REFERENCES products(id),
  price       NUMERIC(10,2),
  min_order   INTEGER DEFAULT 1,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Agent decision log
CREATE TABLE agent_logs (
  id          SERIAL PRIMARY KEY,
  run_at      TIMESTAMPTZ DEFAULT NOW(),
  tool_called TEXT,
  input       JSONB,
  output      JSONB,
  decision    TEXT,
  status      TEXT DEFAULT 'completed'
);

-- Owner cashflow snapshot
CREATE TABLE cashflow (
  id              SERIAL PRIMARY KEY,
  recorded_at     TIMESTAMPTZ DEFAULT NOW(),
  cash_on_hand    NUMERIC(10,2),
  monthly_revenue NUMERIC(10,2),
  monthly_costs   NUMERIC(10,2)
);

-- App settings (owner name, language preference, etc.)
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- Disable Row Level Security on all tables
-- (safe for this project — backend holds the API keys, not end users)
ALTER TABLE products       DISABLE ROW LEVEL SECURITY;
ALTER TABLE sales          DISABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers      DISABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_prices DISABLE ROW LEVEL SECURITY;
ALTER TABLE agent_logs     DISABLE ROW LEVEL SECURITY;
ALTER TABLE cashflow       DISABLE ROW LEVEL SECURITY;
ALTER TABLE settings       DISABLE ROW LEVEL SECURITY;
