-- Run this in Supabase SQL Editor AFTER schema.sql
-- Adds: market_prices, agent_insights tables

-- Daily cached prices from PriceCatcher (data.gov.my)
CREATE TABLE IF NOT EXISTS market_prices (
  id           SERIAL PRIMARY KEY,
  fetched_date DATE NOT NULL,
  item_code    INTEGER NOT NULL,
  item_name    TEXT,
  premise_code INTEGER,
  premise_name TEXT,
  address      TEXT,
  premise_type TEXT,
  district     TEXT,
  price        NUMERIC(10,2),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_market_prices_date_item ON market_prices(fetched_date, item_code);

-- AI-generated insights per product (latest run)
CREATE TABLE IF NOT EXISTS agent_insights (
  id                 SERIAL PRIMARY KEY,
  product_id         INTEGER REFERENCES products(id),
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  days_left          NUMERIC(5,1),
  urgency            TEXT,
  assessment         TEXT,
  recommended_action TEXT,
  buy_from_market    BOOLEAN DEFAULT FALSE,
  market_store       TEXT,
  market_price       NUMERIC(10,2),
  supplier_price     NUMERIC(10,2),
  saving_per_unit    NUMERIC(10,2),
  saving_per_order   NUMERIC(10,2)
);
CREATE INDEX IF NOT EXISTS idx_agent_insights_product ON agent_insights(product_id);

-- Orders tracking (pending → received)
CREATE TABLE IF NOT EXISTS orders (
  id              SERIAL PRIMARY KEY,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  product_id      INTEGER REFERENCES products(id),
  product_name    TEXT,
  qty             INTEGER,
  unit_price      NUMERIC(10,2),
  total_price     NUMERIC(10,2),
  source          TEXT,  -- 'supplier' or 'market'
  supplier_name   TEXT,
  store_name      TEXT,
  store_address   TEXT,
  status          TEXT DEFAULT 'pending',  -- pending, received, cancelled
  confirmed_at    TIMESTAMPTZ,
  received_at     TIMESTAMPTZ
);

ALTER TABLE market_prices   DISABLE ROW LEVEL SECURITY;
ALTER TABLE agent_insights  DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders          DISABLE ROW LEVEL SECURITY;
