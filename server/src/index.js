require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const { initDb, getPool } = require('./db');
const { notifyNewBooking } = require('./utils/mailer');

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

// Health check (ping this from UptimeRobot every 10 mins to prevent cold starts)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'BoardBazaar API' });
});

// Non-intrusive email alert hook when a new booking is created
app.use('/api/bookings', (req, res, next) => {
  if (req.method === 'POST' && (req.path === '/' || req.path === '')) {
    const origJson = res.json.bind(res);
    res.json = (payload) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && payload && payload.booking) {
        const bk = payload.booking;
        const pool = getPool();
        if (pool && bk.billboard_id) {
          pool
            .query(
              `SELECT b.title, u.email AS seller_email
               FROM billboards b
               JOIN users u ON u.id = b.seller_id
               WHERE b.id = $1`,
              [bk.billboard_id]
            )
            .then(({ rows }) => {
              if (rows[0] && rows[0].seller_email) {
                notifyNewBooking({
                  sellerEmail: rows[0].seller_email,
                  buyerName: bk.buyer_name || bk.company_name || 'Advertiser',
                  campaignName: bk.campaign_name,
                  billboardTitle: rows[0].title,
                  startDate: bk.start_date,
                  months: bk.months,
                  grandTotal: bk.grand_total
                });
              }
            })
            .catch(() => {});
        }
      }
      return origJson(payload);
    };
  }
  next();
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
