const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { OAuth2Client } = require('google-auth-library');
const { db, getPool } = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    company: u.company || '',
    avatar_url: u.avatar_url || '',
    created_at: u.created_at
  };
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, company = '', password } = req.body;
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ error: 'Name, email, mobile number, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await db.findUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const password_hash = await bcrypt.hash(String(password), 10);
    const created = await db.createUser({
      id: `user-${uuidv4().slice(0, 8)}`,
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      company: String(company || '').trim(),
      password_hash,
      created_at: new Date().toISOString()
    });

    const token = signToken(created);
    res.status(201).json({ token, user: publicUser(created) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await db.findUserByEmail(String(email).trim().toLowerCase());
    if (!user || user.password_hash === 'DISABLED') {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.password_hash) {
      return res.status(401).json({ error: 'This account uses Google Sign-In. Please click Continue with Google.' });
    }

    const match = await bcrypt.compare(String(password), user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/google — Verify Google Sign-In ID token
router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Missing Google credential.' });
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({ error: 'Google Sign-In is not configured on the server.' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    const { sub: googleId, email, name, picture } = ticket.getPayload();
    const normalizedEmail = String(email).toLowerCase();

    let user = await db.findUserByEmail(normalizedEmail);
    if (!user) {
      user = await db.createUser({
        id: `user-${uuidv4().slice(0, 8)}`,
        name: name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        phone: '',
        company: '',
        google_id: googleId,
        avatar_url: picture || '',
        password_hash: '',
        created_at: new Date().toISOString()
      });
    }

    const token = signToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    res.status(401).json({ error: 'Google authentication failed.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await db.findUserById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/phone — Save mobile/WhatsApp number for Google users
router.patch('/phone', requireAuth, async (req, res, next) => {
  try {
    const phone = String(req.body.phone || '').trim();
    if (phone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }

    const pool = getPool();
    if (pool) {
      await pool.query('UPDATE users SET phone = $1 WHERE id = $2', [phone, req.user.id]);
    }

    const updated = await db.findUserById(req.user.id);
    res.json({ user: publicUser(updated) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
