-- BoardBazaar v3 Migration: Geolocation Columns for Leaflet Maps
-- Safe & Idempotent (the backend also adds these columns automatically)

ALTER TABLE billboards ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE billboards ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS idx_billboards_geo ON billboards(latitude, longitude);

-- OPTIONAL: Clean up old demo billboards belonging to disabled accounts
-- Uncomment the lines below and click Run once you have posted your own real listings:
-- DELETE FROM billboards WHERE seller_id IN ('user-demo-1', 'user-seller-2');
