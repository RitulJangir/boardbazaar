const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_STATUSES = ['Submitted', 'Reviewing', 'Verified', 'Rejected'];
let tableEnsured = false;

async function requirePool(res) {
  const pool = getPool();
  if (!pool) {
    res.status(503).json({ error: 'Property registration requires PostgreSQL (DATABASE_URL).' });
    return null;
  }
  if (!tableEnsured) {
    await pool.query(`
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
    `);
    tableEnsured = true;
  }
  return pool;
}

function isAdminUser(user) {
  if (!user || !user.email) return false;
  const admins = String(process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(String(user.email).toLowerCase());
}

// POST /api/properties — Landowner submits rooftop / wall / plot for hoarding setup
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const {
      property_type,
      owner_type = 'Individual Property Owner',
      city,
      locality,
      landmark = '',
      area_sqft = 0,
      facing_road = '',
      expected_monthly_rent = 0,
      ownership_proof_ready = false,
      contact_phone = '',
      notes = ''
    } = req.body;

    if (!property_type || !city || !locality) {
      return res.status(400).json({ error: 'Property type, city, and locality are required.' });
    }

    const phone = String(contact_phone || '').trim();
    if (phone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile / WhatsApp number.' });
    }

    const id = `raw-${uuidv4().slice(0, 8)}`;
    const trackingCode = `PROP-${uuidv4().slice(0, 6).toUpperCase()}`;

    const { rows } = await pool.query(
      `INSERT INTO raw_properties (
        id, tracking_code, user_id, property_type, owner_type, city, locality,
        landmark, area_sqft, facing_road, expected_monthly_rent,
        ownership_proof_ready, contact_phone, notes, status, status_note
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, $14, 'Submitted',
        'Application submitted. Next step: site visibility & ownership verification.'
      ) RETURNING *`,
      [
        id,
        trackingCode,
        req.user.id,
        String(property_type).trim(),
        String(owner_type).trim(),
        String(city).trim(),
        String(locality).trim(),
        String(landmark).trim(),
        Math.max(0, Number(area_sqft) || 0),
        String(facing_road).trim(),
        Math.max(0, Number(expected_monthly_rent) || 0),
        Boolean(ownership_proof_ready),
        phone,
        String(notes).trim()
      ]
    );

    // Auto-save phone to user profile if empty
    await pool.query(
      `UPDATE users SET phone = $1 WHERE id = $2 AND COALESCE(phone, '') = ''`,
      [phone, req.user.id]
    );

    res.status(201).json({ property: rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/properties/mine — User's submitted raw properties (or all if ADMIN_EMAIL)
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const admin = isAdminUser(req.user);
    const { rows } = admin
      ? await pool.query(
          `SELECT rp.*, u.name AS owner_name, u.email AS owner_email
           FROM raw_properties rp
           JOIN users u ON u.id = rp.user_id
           ORDER BY rp.updated_at DESC`
        )
      : await pool.query(
          `SELECT * FROM raw_properties
           WHERE user_id = $1
           ORDER BY updated_at DESC`,
          [req.user.id]
        );

    res.json({ properties: rows, is_admin: admin });
  } catch (err) {
    next(err);
  }
});

// GET /api/properties/track/:code — Public status lookup by Tracking ID (e.g., PROP-A1B2C3)
router.get('/track/:code', async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Enter a valid tracking ID.' });

    const { rows } = await pool.query(
      `SELECT tracking_code, property_type, owner_type, city, locality,
              area_sqft, expected_monthly_rent, status, status_note, created_at, updated_at
       FROM raw_properties
       WHERE UPPER(tracking_code) = $1`,
      [code]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: `No application found for ID "${code}".` });
    }
    res.json({ property: rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/properties/:id/status — Admin updates application status (Submitted -> Reviewing -> Verified)
router.patch('/:id/status', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    if (!isAdminUser(req.user)) {
      return res.status(403).json({ error: 'Only platform reviewers can update verification status.' });
    }

    const { status, status_note } = req.body;
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}` });
    }

    const defaultNotes = {
      Submitted: 'Application received. Pending review.',
      Reviewing: 'Our team is checking road visibility, structural feasibility, and local permit norms.',
      Verified: 'Property verified! Ready to be matched with media agencies and advertisers.',
      Rejected: 'Application could not be verified at this time.'
    };

    const { rows } = await pool.query(
      `UPDATE raw_properties
       SET status = $1, status_note = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, String(status_note || defaultNotes[status]).trim(), req.params.id]
    );

    if (!rows[0]) return res.status(404).json({ error: 'Property application not found.' });
    res.json({ property: rows[0] });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/properties/:id — Owner withdraws their submission
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const { rows } = await pool.query('SELECT user_id FROM raw_properties WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Application not found.' });
    if (rows[0].user_id !== req.user.id && !isAdminUser(req.user)) {
      return res.status(403).json({ error: 'You can only remove your own property application.' });
    }

    await pool.query('DELETE FROM raw_properties WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
