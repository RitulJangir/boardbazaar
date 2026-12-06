require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const { initDb, getPool } = require('./db');
const { requireAuth } = require('./middleware/auth');
const { notifyNewBooking, notifyBookingStatusUpdate } = require('./utils/mailer');

const authRoutes = require('./routes/auth');
const billboardRoutes = require('./routes/billboards');
const bookingRoutes = require('./routes/bookings');
const favoriteRoutes = require('./routes/favorites');
const chatRoutes = require('./routes/chat');
const propertyRoutes = require('./routes/properties');
const campaignRoutes = require('./routes/campaigns');

const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'script-src': [
          "'self'",
          "'unsafe-inline'",
          'https://accounts.google.com/gsi/client',
          'https://unpkg.com'
        ],
        'frame-src': ["'self'", 'https://accounts.google.com/gsi/'],
        'connect-src': [
          "'self'",
          'https://accounts.google.com/gsi/',
          'https://*.tile.openstreetmap.org',
          'https://nominatim.openstreetmap.org'
        ],
        'style-src': [
          "'self'",
          "'unsafe-inline'",
          'https://accounts.google.com/gsi/style',
          'https://unpkg.com'
        ],
        'img-src': [
          "'self'",
          'data:',
          'blob:',
          'https://ik.imagekit.io',
          'https://*.googleusercontent.com',
          'https://*.tile.openstreetmap.org',
          'https://unpkg.com',
          'https:'
        ]
      }
    }
  })
);

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Lightweight health endpoint placed BEFORE rate limiter for UptimeRobot (GET & HEAD)
app.all('/api/health', (req, res) => {
  if (req.method === 'HEAD') return res.status(200).end();
  res.json({
    status: 'ok',
    service: 'BoardBazaar API',
    uptime_sec: Math.round(process.uptime())
  });
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api/', apiLimiter);

// Serve locally uploaded images (dev fallback)
const uploadsDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Booking Approval Workflow:
// 1) New bookings default to "Pending Approval" so sellers verify offline availability first
app.use('/api/bookings', (req, res, next) => {
  if (req.method === 'POST' && (req.path === '/' || req.path === '')) {
    const origJson = res.json.bind(res);
    res.json = (payload) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && payload && payload.booking) {
        const bk = payload.booking;
        const pool = getPool();
        if (pool && bk.id) {
          pool
            .query("UPDATE bookings SET status = 'Pending Approval' WHERE id = $1", [bk.id])
            .then(() => {
              bk.status = 'Pending Approval';
              // Keep billboard available until seller explicitly approves the request
              if (bk.billboard_id) {
                return pool
                  .query('UPDATE billboards SET available = TRUE WHERE id = $1', [bk.billboard_id])
                  .catch(() => {});
              }
            })
            .then(() => {
              if (!bk.billboard_id) return { rows: [] };
              return pool.query(
                `SELECT b.title, u.email AS seller_email
                 FROM billboards b
                 JOIN users u ON u.id = b.seller_id
                 WHERE b.id = $1`,
                [bk.billboard_id]
              );
            })
            .then(({ rows }) => {
              if (rows && rows[0] && rows[0].seller_email) {
                notifyNewBooking({
                  sellerEmail: rows[0].seller_email,
                  buyerName: bk.buyer_name || bk.company_name || 'Advertiser',
                  campaignName: bk.campaign_name,
                  billboardTitle: rows[0].title,
                  startDate: bk.start_date,
                  months: bk.months,
                  grandTotal: bk.grand_total
                }).catch(() => {});
              }
            })
            .catch((err) => console.error('Booking approval hook error:', err.message))
            .finally(() => {
              if (!res.headersSent) origJson(payload);
            });
          return res;
        }
      }
      return origJson(payload);
    };
  }
  next();
});

// 2) Seller Approve / Reject / Complete & Buyer Cancel workflow with availability sync + email
app.patch('/api/bookings/:id/status', requireAuth, async (req, res, next) => {
  const pool = getPool();
  if (!pool) return next();

  try {
    const requestedStatus = String(req.body.status || '').trim();
    const allowed = ['Pending Approval', 'Approved', 'Confirmed', 'Rejected', 'Completed', 'Cancelled'];
    if (!allowed.includes(requestedStatus)) {
      return res.status(400).json({ error: `Invalid booking status "${requestedStatus}".` });
    }

    const { rows } = await pool.query(
      `SELECT bk.id, bk.buyer_id, bk.billboard_id, bk.status, bk.campaign_name,
              b.seller_id, b.title AS billboard_title,
              u_buyer.email AS buyer_email, u_buyer.name AS buyer_name
       FROM bookings bk
       JOIN billboards b ON b.id = bk.billboard_id
       LEFT JOIN users u_buyer ON u_buyer.id = bk.buyer_id
       WHERE bk.id = $1`,
      [req.params.id]
    );

    const bk = rows[0];
    if (!bk) return res.status(404).json({ error: 'Booking not found.' });

    const isSeller = bk.seller_id === req.user.id;
    const isBuyer = bk.buyer_id === req.user.id;

    if (!isSeller && !isBuyer) {
      return res.status(403).json({ error: 'You do not have permission to update this booking.' });
    }
    if (!isSeller && requestedStatus !== 'Cancelled') {
      return res.status(403).json({ error: 'Only the billboard seller can approve, reject, or complete bookings.' });
    }

    const { rows: updatedRows } = await pool.query(
      'UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *',
      [requestedStatus, req.params.id]
    );

    // Sync billboard availability to prevent double bookings
    if (requestedStatus === 'Approved' || requestedStatus === 'Confirmed') {
      await pool.query('UPDATE billboards SET available = FALSE WHERE id = $1', [bk.billboard_id]);
    } else if (
      requestedStatus === 'Completed' ||
      (requestedStatus === 'Cancelled' && (bk.status === 'Approved' || bk.status === 'Confirmed'))
    ) {
      await pool.query('UPDATE billboards SET available = TRUE WHERE id = $1', [bk.billboard_id]);
    }

    // Notify buyer by email when seller updates status
    if (isSeller && bk.buyer_email && ['Approved', 'Confirmed', 'Rejected', 'Completed'].includes(requestedStatus)) {
      notifyBookingStatusUpdate({
        buyerEmail: bk.buyer_email,
        buyerName: bk.buyer_name || 'Advertiser',
        billboardTitle: bk.billboard_title,
        campaignName: bk.campaign_name,
        status: requestedStatus
      }).catch(() => {});
    }

    res.json({ booking: updatedRows[0] });
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/billboards', billboardRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/campaigns', campaignRoutes);

// Serve built React frontend in production (supports /privacy, /faq, etc.)
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`BoardBazaar server listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });
