-- BoardBazaar v4 Production Readiness SQL (Safe & Idempotent)
-- Note: The backend automatically adds image_urls, latitude, and longitude on startup/request.

-- 1. Multi-photo gallery (Day View, Night Lit View, Long-Shot Traffic View) + Map coordinates
ALTER TABLE billboards ADD COLUMN IF NOT EXISTS image_urls TEXT DEFAULT '[]';
ALTER TABLE billboards ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE billboards ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

-- 2. CLEAN UP DEAD DEMO BILLBOARDS (Choose Option A OR Option B)

-- OPTION A (Recommended once you post 1-3 real billboards): Delete dead demo listings
-- DELETE FROM billboards WHERE seller_id IN ('user-demo-1', 'user-seller-2');

-- OPTION B (Keep them temporarily as listings managed by startupbillboard@gmail.com):
-- UPDATE billboards
-- SET seller_id = (SELECT id FROM users WHERE LOWER(email) = 'startupbillboard@gmail.com' LIMIT 1),
--     seller_name = 'BoardBazaar Verified'
-- WHERE seller_id IN ('user-demo-1', 'user-seller-2')
--   AND EXISTS (SELECT 1 FROM users WHERE LOWER(email) = 'startupbillboard@gmail.com');
