const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { notifyNewCampaignPitch } = require('../utils/mailer');

const router = express.Router();
let tablesEnsured = false;

async function requirePool(res) {
  const pool = getPool();
  if (!pool) {
    res.status(503).json({ error: 'Bulk campaigns require PostgreSQL (DATABASE_URL).' });
    return null;
  }
  if (!tablesEnsured) {
    await pool.query(`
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
    `);
    tablesEnsured = true;
  }
  return pool;
}

// GET /api/campaigns
router.get('/', async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const { city = '', status = 'Open' } = req.query;
    const params = [];
    const conditions = [];

    if (status && status !== 'All') {
      params.push(status);
      conditions.push(`cr.status = $${params.length}`);
    }
    if (city && city !== 'All India') {
      params.push(city);
      conditions.push(`LOWER(cr.city) = LOWER($${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT
        cr.id, cr.buyer_id, cr.title, cr.company_name, cr.city, cr.localities,
        cr.formats, cr.boards_needed, cr.total_budget, cr.start_date,
        cr.duration_months, cr.notes, cr.status, cr.created_at,
        u.name AS buyer_name,
        (SELECT COUNT(*)::int FROM campaign_pitches cp WHERE cp.campaign_id = cr.id) AS pitch_count
      FROM campaign_requests cr
      JOIN users u ON u.id = cr.buyer_id
      ${whereClause}
      ORDER BY cr.created_at DESC`,
      params
    );

    res.json({ campaigns: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/campaigns/mine
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const { rows: campaigns } = await pool.query(
      `SELECT * FROM campaign_requests WHERE buyer_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );

    if (campaigns.length === 0) return res.json({ campaigns: [] });

    const ids = campaigns.map((c) => c.id);
    const { rows: pitches } = await pool.query(
      `SELECT
        cp.*,
        u.name AS seller_name,
        b.title AS billboard_title,
        b.city AS billboard_city,
        b.locality AS billboard_locality,
        b.width_ft AS billboard_width,
        b.height_ft AS billboard_height
      FROM campaign_pitches cp
      JOIN users u ON u.id = cp.seller_id
      LEFT JOIN billboards b ON b.id = cp.billboard_id
      WHERE cp.campaign_id = ANY($1::text[])
      ORDER BY cp.created_at DESC`,
      [ids]
    );

    const pitchesByCampaign = new Map();
    for (const p of pitches) {
      if (!pitchesByCampaign.has(p.campaign_id)) pitchesByCampaign.set(p.campaign_id, []);
      pitchesByCampaign.get(p.campaign_id).push(p);
    }

    res.json({
      campaigns: campaigns.map((c) => ({ ...c, pitches: pitchesByCampaign.get(c.id) || [] }))
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const {
      title, company_name = '', city, localities = '', formats = 'Hoarding',
      boards_needed = 3, total_budget = 0, start_date, duration_months = 1,
      contact_phone = '', notes = ''
    } = req.body;

    if (!title || !city || !start_date || !total_budget) {
      return res.status(400).json({ error: 'Title, city, start date, and budget are required.' });
    }

    const id = `eoi-${uuidv4().slice(0, 8)}`;
    const phone = String(contact_phone || '').trim();

    const { rows } = await pool.query(
      `INSERT INTO campaign_requests (
        id, buyer_id, title, company_name, city, localities, formats,
        boards_needed, total_budget, start_date, duration_months,
        contact_phone, notes, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, 'Open'
      ) RETURNING *`,
      [
        id, req.user.id, String(title).trim(), String(company_name).trim(),
        String(city).trim(), String(localities).trim(), String(formats).trim(),
        Math.max(1, Number(boards_needed) || 1),
        Math.max(1000, Number(total_budget) || 0),
        String(start_date).trim(),
        Math.max(1, Number(duration_months) || 1),
        phone, String(notes).trim()
      ]
    );

    if (phone.replace(/\D/g, '').length >= 10) {
      await pool.query(
        `UPDATE users SET phone = $1 WHERE id = $2 AND COALESCE(phone, '') = ''`,
        [phone, req.user.id]
      );
    }

    res.status(201).json({ campaign: rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/pitch
router.post('/:id/pitch', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const { billboard_id = '', proposed_price = 0, message = '' } = req.body;
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      return res.status(400).json({ error: 'Please include a short pitch message with your proposal.' });
    }

    const { rows: campaigns } = await pool.query(
      `SELECT cr.id, cr.buyer_id, cr.title, cr.status, u.email AS buyer_email
       FROM campaign_requests cr
       JOIN users u ON u.id = cr.buyer_id
       WHERE cr.id = $1`,
      [req.params.id]
    );
    const camp = campaigns[0];
    if (!camp) return res.status(404).json({ error: 'Campaign requirement not found.' });
    if (camp.status !== 'Open') {
      return res.status(400).json({ error: 'This campaign requirement is no longer accepting pitches.' });
    }
    if (camp.buyer_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot pitch on your own campaign requirement.' });
    }

    let validBoardId = null;
    if (billboard_id) {
      const { rows: boards } = await pool.query(
        'SELECT id, seller_id FROM billboards WHERE id = $1',
        [billboard_id]
      );
      if (!boards[0] || boards[0].seller_id !== req.user.id) {
        return res.status(400).json({ error: 'Please select one of your own listed billboards.' });
      }
      validBoardId = boards[0].id;
    }

    const priceNum = Math.max(0, Number(proposed_price) || 0);
    const { rows } = await pool.query(
      `INSERT INTO campaign_pitches (id, campaign_id, seller_id, billboard_id, proposed_price, message)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [`pitch-${uuidv4().slice(0, 8)}`, req.params.id, req.user.id, validBoardId, priceNum, cleanMsg]
    );

    const { rows: sellerRows } = await pool.query('SELECT name FROM users WHERE id = $1', [req.user.id]);
    notifyNewCampaignPitch({
      buyerEmail: camp.buyer_email,
      sellerName: sellerRows[0]?.name || req.user.name || 'A media owner',
      campaignTitle: camp.title,
      proposedPrice: priceNum,
      message: cleanMsg
    }).catch(() => {});

    res.status(201).json({ pitch: rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/campaigns/:id/status
router.patch('/:id/status', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const status = req.body.status === 'Closed' ? 'Closed' : 'Open';
    const { rows } = await pool.query(
      `UPDATE campaign_requests SET status = $1, updated_at = NOW()
       WHERE id = $2 AND buyer_id = $3 RETURNING *`,
      [status, req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Campaign requirement not found or access denied.' });
    res.json({ campaign: rows[0] });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/campaigns/:id
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const pool = await requirePool(res);
    if (!pool) return;

    const { rowCount } = await pool.query(
      'DELETE FROM campaign_requests WHERE id = $1 AND buyer_id = $2',
      [req.params.id, req.user.id]
    );
    if (!rowCount) return res.status(404).json({ error: 'Campaign requirement not found or access denied.' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
