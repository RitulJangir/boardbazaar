-- BoardBazaar v2 Upgrade Migration (Safe & Idempotent)
-- Run once in Neon Console -> SQL Editor (the backend also auto-ensures these on startup/request)

-- 1. Property & Permit Verification fields on billboards
ALTER TABLE billboards ADD COLUMN IF NOT EXISTS owner_type TEXT DEFAULT 'Media Agency';
ALTER TABLE billboards ADD COLUMN IF NOT EXISTS permit_status TEXT DEFAULT 'Self-Declared';

-- 2. Raw Space Supply: Offer Your Rooftop / Wall / Plot + Application Status Tracker
CREATE TABLE IF NOT EXISTS raw_properties (
  id TEXT PRIMARY KEY,
  tracking_code TEXT UNIQUE NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_type TEXT NOT NULL,
  owner_type TEXT NOT NULL DEFAULT 'Individual Property Owner',
  city TEXT NOT NULL,
  locality TEXT NOT NULL,
  landmark TEXT DEFAULT '',
  area_sqft INTEGER DEFAULT 0,
  facing_road TEXT DEFAULT '',
  expected_monthly_rent INTEGER DEFAULT 0,
  ownership_proof_ready BOOLEAN DEFAULT FALSE,
  contact_phone TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Submitted',
  status_note TEXT DEFAULT 'Application received. Our team will review site details shortly.',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_raw_prop_user ON raw_properties(user_id);
CREATE INDEX IF NOT EXISTS idx_raw_prop_city ON raw_properties(city);
CREATE INDEX IF NOT EXISTS idx_raw_prop_status ON raw_properties(status);

-- 3. Bulk Campaign Requests (Open EoI) & Seller Pitches
CREATE TABLE IF NOT EXISTS campaign_requests (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  company_name TEXT DEFAULT '',
  city TEXT NOT NULL,
  localities TEXT DEFAULT '',
  formats TEXT NOT NULL DEFAULT 'Hoarding',
  boards_needed INTEGER NOT NULL DEFAULT 1,
  total_budget INTEGER NOT NULL DEFAULT 0,
  start_date TEXT NOT NULL,
  duration_months INTEGER NOT NULL DEFAULT 1,
  contact_phone TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaign_pitches (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaign_requests(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  billboard_id TEXT REFERENCES billboards(id) ON DELETE SET NULL,
  proposed_price INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_city ON campaign_requests(city);
CREATE INDEX IF NOT EXISTS idx_campaign_buyer ON campaign_requests(buyer_id);
CREATE INDEX IF NOT EXISTS idx_pitch_campaign ON campaign_pitches(campaign_id);
