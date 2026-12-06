const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { notifyNewChatMessage } = require('../utils/mailer');

const router = express.Router();

function requirePool(res) {
  const pool = getPool();
  if (!pool) {
    res.status(503).json({ error: 'Chat requires PostgreSQL (DATABASE_URL).' });
    return null;
  }
  return pool;
}

const CONVERSATION_SELECT = `
  SELECT
    c.id, c.billboard_id, c.buyer_id, c.seller_id,
    c.whatsapp_approved, c.created_at, c.updated_at,
    b.title AS billboard_title,
    b.city AS billboard_city,
    b.locality AS billboard_locality,
    b.monthly_price AS billboard_price,
    u_buyer.name AS buyer_name,
    u_seller.name AS seller_name,
    CASE
      WHEN c.whatsapp_approved OR c.seller_id = $1
      THEN COALESCE(NULLIF(c.whatsapp_number, ''), NULLIF(b.seller_phone, ''), u_seller.phone, '')
      ELSE NULL
    END AS seller_whatsapp,
    (
      SELECT m.body FROM messages m
      WHERE m.conversation_id = c.id
      ORDER BY m.created_at DESC LIMIT 1
    ) AS last_message
  FROM conversations c
  JOIN billboards b ON b.id = c.billboard_id
  JOIN users u_buyer ON u_buyer.id = c.buyer_id
  JOIN users u_seller ON u_seller.id = c.seller_id
`;

// POST /api/chat/start
router.post('/start', requireAuth, async (req, res, next) => {
  try {
    const pool = requirePool(res);
    if (!pool) return;

    const { billboard_id } = req.body;
    if (!billboard_id) return res.status(400).json({ error: 'billboard_id is required.' });

    const { rows: boards } = await pool.query(
      'SELECT id, seller_id FROM billboards WHERE id = $1',
      [billboard_id]
    );
    const board = boards[0];
    if (!board) return res.status(404).json({ error: 'Billboard not found.' });
    if (board.seller_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot start a chat on your own billboard.' });
    }

    let convId;
    const existing = await pool.query(
      'SELECT id FROM conversations WHERE billboard_id = $1 AND buyer_id = $2',
      [billboard_id, req.user.id]
    );

    if (existing.rows[0]) {
      convId = existing.rows[0].id;
    } else {
      convId = `chat-${uuidv4().slice(0, 8)}`;
      await pool.query(
        `INSERT INTO conversations (id, billboard_id, buyer_id, seller_id)
         VALUES ($1, $2, $3, $4)`,
        [convId, billboard_id, req.user.id, board.seller_id]
      );
    }

    const { rows } = await pool.query(`${CONVERSATION_SELECT} WHERE c.id = $2`, [req.user.id, convId]);
    res.status(existing.rows[0] ? 200 : 201).json({ conversation: rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/chat
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const pool = requirePool(res);
    if (!pool) return;

    const { rows } = await pool.query(
      `${CONVERSATION_SELECT}
       WHERE c.buyer_id = $1 OR c.seller_id = $1
       ORDER BY c.updated_at DESC`,
      [req.user.id]
    );
    res.json({ conversations: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/:id/messages
router.get('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const pool = requirePool(res);
    if (!pool) return;

    const { rows: convRows } = await pool.query(
      `${CONVERSATION_SELECT}
       WHERE c.id = $2 AND (c.buyer_id = $1 OR c.seller_id = $1)`,
      [req.user.id, req.params.id]
    );
    if (!convRows[0]) return res.status(403).json({ error: 'Chat not found or access denied.' });

    const { rows: messages } = await pool.query(
      'SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC',
      [req.params.id]
    );
    res.json({ conversation: convRows[0], messages });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/:id/messages
router.post('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const pool = requirePool(res);
    if (!pool) return;

    const body = String(req.body.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Message cannot be empty.' });
    if (body.length > 1500) return res.status(400).json({ error: 'Message is too long.' });

    const { rows: convRows } = await pool.query(
      `SELECT c.id, c.buyer_id, c.seller_id, b.title AS billboard_title,
              u_buyer.email AS buyer_email, u_buyer.name AS buyer_name,
              u_seller.email AS seller_email, u_seller.name AS seller_name
       FROM conversations c
       JOIN billboards b ON b.id = c.billboard_id
       JOIN users u_buyer ON u_buyer.id = c.buyer_id
       JOIN users u_seller ON u_seller.id = c.seller_id
       WHERE c.id = $1 AND (c.buyer_id = $2 OR c.seller_id = $2)`,
      [req.params.id, req.user.id]
    );
    const conv = convRows[0];
    if (!conv) return res.status(403).json({ error: 'Access denied.' });

    const { rows } = await pool.query(
      `INSERT INTO messages (id, conversation_id, sender_id, body)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [`msg-${uuidv4().slice(0, 8)}`, req.params.id, req.user.id, body]
    );
    await pool.query('UPDATE conversations SET updated_at = NOW() WHERE id = $1', [req.params.id]);

    // Fire-and-forget email notification to the other party
    const isBuyerSender = req.user.id === conv.buyer_id;
    const recipientEmail = isBuyerSender ? conv.seller_email : conv.buyer_email;
    const senderName = isBuyerSender ? conv.buyer_name : conv.seller_name;
    notifyNewChatMessage({
      recipientEmail,
      senderName,
      billboardTitle: conv.billboard_title,
      messageBody: body
    }).catch(() => {});

    res.status(201).json({ message: rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/chat/:id/whatsapp-access
router.patch('/:id/whatsapp-access', requireAuth, async (req, res, next) => {
  try {
    const pool = requirePool(res);
    if (!pool) return;

    const approved = Boolean(req.body.approved);
    const customNumber = String(req.body.whatsapp_number || '').trim();

    const { rows: existing } = await pool.query(
      `SELECT c.id, c.whatsapp_number, b.seller_phone, u.phone AS user_phone
       FROM conversations c
       JOIN billboards b ON b.id = c.billboard_id
       JOIN users u ON u.id = c.seller_id
       WHERE c.id = $1 AND c.seller_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!existing[0]) {
      return res.status(403).json({ error: 'Only the billboard seller can control WhatsApp access.' });
    }

    const finalNumber =
      customNumber || existing[0].whatsapp_number || existing[0].seller_phone || existing[0].user_phone || '';

    if (approved && finalNumber.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit WhatsApp number first.' });
    }

    await pool.query(
      `UPDATE conversations
       SET whatsapp_approved = $1, whatsapp_number = $2, updated_at = NOW()
       WHERE id = $3`,
      [approved, finalNumber, req.params.id]
    );

    if (approved && finalNumber) {
      await pool.query(
        `UPDATE users SET phone = $1 WHERE id = $2 AND COALESCE(phone, '') = ''`,
        [finalNumber, req.user.id]
      );
    }

    const { rows } = await pool.query(`${CONVERSATION_SELECT} WHERE c.id = $2`, [req.user.id, req.params.id]);
    res.json({ conversation: rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
