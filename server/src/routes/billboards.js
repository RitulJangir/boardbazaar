const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { db, getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const uploadDir = path.join(__dirname, '..', '..', 'uploads');

const ALLOWED_OWNER_TYPES = [
  'Media Agency',
  'Individual Property Owner',
  'Commercial Building',
  'Housing Society'
];
const ALLOWED_PERMIT_STATUSES = ['Verified Permit', 'Self-Declared'];

let columnsEnsured = false;

async function ensureBillboardColumns() {
  if (columnsEnsured) return;
  const pool = getPool();
  if (!pool) return;
  try {
    await pool.query(`
      ALTER TABLE billboards ADD COLUMN IF NOT EXISTS owner_type TEXT DEFAULT 'Media Agency';
      ALTER TABLE billboards ADD COLUMN IF NOT EXISTS permit_status TEXT DEFAULT 'Self-Declared';
      ALTER TABLE billboards ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
      ALTER TABLE billboards ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
    `);
    columnsEnsured = true;
  } catch (err) {
    console.error('Could not ensure billboard metadata columns:', err.message);
  }
}

function parseCoord(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

async function attachMetadata(boards) {
  if (!Array.isArray(boards) || boards.length === 0) return boards;
  await ensureBillboardColumns();
  const pool = getPool();
  if (!pool) {
    return boards.map((b) => ({
      ...b,
      owner_type: b.owner_type || 'Media Agency',
      permit_status: b.permit_status || 'Self-Declared',
      latitude: parseCoord(b.latitude),
      longitude: parseCoord(b.longitude)
    }));
  }

  try {
    const ids = boards.map((b) => b.id);
    const { rows } = await pool.query(
      'SELECT id, owner_type, permit_status, latitude, longitude FROM billboards WHERE id = ANY($1::text[])',
      [ids]
    );
    const metaMap = new Map(rows.map((r) => [r.id, r]));
    return boards.map((b) => {
      const m = metaMap.get(b.id);
      return {
        ...b,
        owner_type: (m && m.owner_type) || b.owner_type || 'Media Agency',
        permit_status: (m && m.permit_status) || b.permit_status || 'Self-Declared',
        latitude: m ? parseCoord(m.latitude) : parseCoord(b.latitude),
        longitude: m ? parseCoord(m.longitude) : parseCoord(b.longitude)
      };
    });
  } catch (_err) {
    return boards.map((b) => ({
      ...b,
      owner_type: b.owner_type || 'Media Agency',
      permit_status: b.permit_status || 'Self-Declared',
      latitude: parseCoord(b.latitude),
      longitude: parseCoord(b.longitude)
    }));
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG, WEBP, or GIF images up to 5MB are allowed.'));
  }
});

async function saveUploadedImage(file) {
  const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
  const fileName = `bb-${Date.now()}-${uuidv4().slice(0, 6)}${ext}`;
  const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || '').trim();

  if (privateKey) {
    const form = new FormData();
    form.append('file', `data:${file.mimetype};base64,${file.buffer.toString('base64')}`);
    form.append('fileName', fileName);
    form.append('folder', '/billboards');

    const authHeader = `Basic ${Buffer.from(`${privateKey}:`).toString('base64')}`;
    const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: { Authorization: authHeader },
      body: form
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.url) {
      throw new Error(data.message || 'ImageKit upload failed. Check IMAGEKIT_PRIVATE_KEY.');
    }
    return data.url;
  }

  fs.mkdirSync(uploadDir, { recursive: true });
  fs.writeFileSync(path.join(uploadDir, fileName), file.buffer);
  return `/uploads/${fileName}`;
}

// GET /api/billboards
router.get('/', async (req, res, next) => {
  try {
    const {
      q = '',
      city = '',
      locality = '',
      category = '',
      lighting = '',
      traffic = '',
      ownerType = '',
      permitStatus = '',
      minPrice = '',
      maxPrice = '',
      availableOnly = '',
      sort = 'newest'
    } = req.query;

    const rawAll = await db.listBillboards();
    const all = await attachMetadata(rawAll);

    const categoryCounts = {};
    const cityCounts = {};
    const localitySet = new Set();

    for (const item of all) {
      categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
      cityCounts[item.city] = (cityCounts[item.city] || 0) + 1;
      if (!city || city === 'All India' || item.city.toLowerCase() === city.toLowerCase()) {
        localitySet.add(item.locality);
      }
    }

    const filtered = all.filter((b) => {
      if (q.trim()) {
        const needle = q.trim().toLowerCase();
        const hay = `${b.title} ${b.city} ${b.locality} ${b.landmark} ${b.category} ${b.owner_type} ${b.permit_status} ${b.description}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (city && city !== 'All India' && b.city.toLowerCase() !== city.toLowerCase()) return false;
      if (locality && locality !== 'All' && b.locality.toLowerCase() !== locality.toLowerCase()) return false;
      if (category && category !== 'All' && b.category.toLowerCase() !== category.toLowerCase()) return false;
      if (lighting && lighting !== 'All' && b.lighting.toLowerCase() !== lighting.toLowerCase()) return false;
      if (traffic && traffic !== 'All' && b.traffic.toLowerCase() !== traffic.toLowerCase()) return false;
      if (ownerType && ownerType !== 'All' && (b.owner_type || '').toLowerCase() !== ownerType.toLowerCase()) return false;
      if (permitStatus && permitStatus !== 'All' && (b.permit_status || '').toLowerCase() !== permitStatus.toLowerCase()) return false;
      if (minPrice !== '' && b.monthly_price < Number(minPrice)) return false;
      if (maxPrice !== '' && b.monthly_price > Number(maxPrice)) return false;
      if (availableOnly === 'true' && !b.available) return false;
      return true;
    });

    if (sort === 'price_asc') filtered.sort((a, b) => a.monthly_price - b.monthly_price);
    else if (sort === 'price_desc') filtered.sort((a, b) => b.monthly_price - a.monthly_price);
    else if (sort === 'size_desc') filtered.sort((a, b) => (b.width_ft * b.height_ft) - (a.width_ft * a.height_ft));
    else filtered.sort((a, b) => Number(b.featured) - Number(a.featured) || new Date(b.created_at) - new Date(a.created_at));

    res.json({
      total: filtered.length,
      billboards: filtered,
      facets: {
        categories: categoryCounts,
        cities: cityCounts,
        localities: Array.from(localitySet).sort()
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/billboards/mine/list
router.get('/mine/list', requireAuth, async (req, res, next) => {
  try {
    const rawAll = await db.listBillboards();
    const all = await attachMetadata(rawAll);
    const mine = all.filter((b) => b.seller_id === req.user.id);
    res.json({ billboards: mine });
  } catch (err) {
    next(err);
  }
});

// GET /api/billboards/:id
router.get('/:id', async (req, res, next) => {
  try {
    const board = await db.getBillboardById(req.params.id);
    if (!board) return res.status(404).json({ error: 'Billboard not found.' });
    const [enriched] = await attachMetadata([board]);
    res.json({ billboard: enriched });
  } catch (err) {
    next(err);
  }
});

// POST /api/billboards
router.post('/', requireAuth, upload.single('image'), async (req, res, next) => {
  try {
    const {
      title, category, city, locality, landmark,
      width_ft, height_ft, monthly_price, lighting,
      traffic, daily_impressions, min_months, printing_cost,
      description, image_url, seller_phone,
      owner_type = 'Media Agency',
      permit_status = 'Self-Declared',
      latitude,
      longitude
    } = req.body;

    if (!title || !category || !city || !locality || !width_ft || !height_ft || !monthly_price) {
      return res.status(400).json({ error: 'Please fill in all required billboard details.' });
    }

    const safeOwnerType = ALLOWED_OWNER_TYPES.includes(owner_type)
      ? owner_type
      : 'Media Agency';
    const safePermitStatus = ALLOWED_PERMIT_STATUSES.includes(permit_status)
      ? permit_status
      : 'Self-Declared';
    const lat = parseCoord(latitude);
    const lng = parseCoord(longitude);

    const seller = await db.findUserById(req.user.id);
    const contactPhone = String(
      seller_phone || (seller ? seller.phone : '') || req.user.phone || ''
    ).trim();

    const pool = getPool();
    if (contactPhone.replace(/\D/g, '').length >= 10 && (!seller || !seller.phone) && pool) {
      await pool.query(
        `UPDATE users SET phone = $1 WHERE id = $2 AND COALESCE(phone, '') = ''`,
        [contactPhone, req.user.id]
      );
    }

    const uploadedPath = req.file
      ? await saveUploadedImage(req.file)
      : (image_url || '').trim();

    const created = await db.createBillboard({
      id: `bb-${uuidv4().slice(0, 8)}`,
      seller_id: req.user.id,
      title: title.trim(),
      category: category.trim(),
      city: city.trim(),
      locality: locality.trim(),
      landmark: (landmark || '').trim(),
      width_ft: Number(width_ft),
      height_ft: Number(height_ft),
      monthly_price: Number(monthly_price),
      lighting: (lighting || 'Frontlit').trim(),
      traffic: (traffic || 'High').trim(),
      daily_impressions: Number(daily_impressions) || 80000,
      min_months: Math.max(1, Number(min_months) || 1),
      printing_cost: Math.max(0, Number(printing_cost) || 0),
      available: true,
      featured: false,
      verified: safePermitStatus === 'Verified Permit',
      owner_type: safeOwnerType,
      permit_status: safePermitStatus,
      latitude: lat,
      longitude: lng,
      description: (description || '').trim(),
      image_url: uploadedPath,
      seller_name: seller ? seller.name : req.user.name,
      seller_phone: contactPhone,
      created_at: new Date().toISOString()
    });

    await ensureBillboardColumns();
    if (pool) {
      await pool.query(
        `UPDATE billboards
         SET owner_type = $1, permit_status = $2, latitude = $3, longitude = $4
         WHERE id = $5`,
        [safeOwnerType, safePermitStatus, lat, lng, created.id]
      );
    }

    res.status(201).json({
      billboard: {
        ...created,
        owner_type: safeOwnerType,
        permit_status: safePermitStatus,
        latitude: lat,
        longitude: lng
      }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/billboards/:id — Full Seller Edit + Availability + Map Pin
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const board = await db.getBillboardById(req.params.id);
    if (!board) return res.status(404).json({ error: 'Billboard not found.' });
    if (board.seller_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own billboard listings.' });
    }

    const updated = await db.updateBillboard(req.params.id, req.body);

    const pool = getPool();
    if (pool) {
      await ensureBillboardColumns();
      const setParts = [];
      const values = [];

      const textFields = [
        'title', 'category', 'city', 'locality', 'landmark',
        'lighting', 'traffic', 'description'
      ];
      for (const field of textFields) {
        if (req.body[field] !== undefined) {
          values.push(String(req.body[field]).trim());
          setParts.push(`${field} = $${values.length}`);
        }
      }

      const numFields = [
        'width_ft', 'height_ft', 'monthly_price',
        'daily_impressions', 'min_months', 'printing_cost'
      ];
      for (const field of numFields) {
        if (req.body[field] !== undefined && req.body[field] !== '') {
          values.push(Number(req.body[field]));
          setParts.push(`${field} = $${values.length}`);
        }
      }

      if (req.body.available !== undefined) {
        values.push(Boolean(req.body.available));
        setParts.push(`available = $${values.length}`);
      }
      if (req.body.owner_type && ALLOWED_OWNER_TYPES.includes(req.body.owner_type)) {
        values.push(req.body.owner_type);
        setParts.push(`owner_type = $${values.length}`);
      }
      if (req.body.permit_status && ALLOWED_PERMIT_STATUSES.includes(req.body.permit_status)) {
        values.push(req.body.permit_status);
        setParts.push(`permit_status = $${values.length}`);
      }
      if (req.body.latitude !== undefined) {
        values.push(parseCoord(req.body.latitude));
        setParts.push(`latitude = $${values.length}`);
      }
      if (req.body.longitude !== undefined) {
        values.push(parseCoord(req.body.longitude));
        setParts.push(`longitude = $${values.length}`);
      }

      if (setParts.length > 0) {
        values.push(req.params.id);
        await pool.query(
          `UPDATE billboards SET ${setParts.join(', ')} WHERE id = $${values.length}`,
          values
        );
      }
    }

    const fresh = await db.getBillboardById(req.params.id);
    const [enriched] = await attachMetadata([fresh || updated]);
    res.json({ billboard: enriched });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/billboards/:id
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const board = await db.getBillboardById(req.params.id);
    if (!board) return res.status(404).json({ error: 'Billboard not found.' });
    if (board.seller_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own billboard listings.' });
    }
    await db.deleteBillboard(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
