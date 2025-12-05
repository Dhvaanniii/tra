import express from 'express';
import pool, { dbQuery } from '../db.js';

const router = express.Router();

// Require authentication for all cart routes
router.use((req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});

// Get user's cart items
router.get('/', async (req, res) => {
  try {
    const rows = await dbQuery(
      `SELECT cart.*, schemes.s_name AS scheme_name, schemes.amc AS scheme_amc
       FROM cart LEFT JOIN schemes ON cart.scheme_code = schemes.s_code
       WHERE cart.user_id = ? ORDER BY cart.created_at DESC`,
      [req.user.id],
    );
    const normalized = rows.map((row) => ({
      ...row,
      amount: row.amount !== null ? Number(row.amount) : 0,
      units: row.units !== null ? Number(row.units) : 0,
      all_units: !!row.all_units,
    }));
    res.json(normalized);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add item to cart
router.post('/', async (req, res) => {
  const {
    transaction_type,
    scheme_code,
    scheme_to_code,
    amount,
    units,
    folio_no,
    all_units,
    comment,
    frequency,
    sip_day,
    start_date,
    mandate_id,
  } = req.body;
  const conn = await pool.getConnection();

  try {
    const [clientRows] = await conn.query('SELECT c_code FROM clients WHERE user_id = ? LIMIT 1', [
      req.user.id,
    ]);
    if (clientRows.length === 0) {
      return res.status(400).json({ error: 'Client record not found for user' });
    }

    const [result] = await conn.query(
      `INSERT INTO cart (user_id, client_code, transaction_type, scheme_code, scheme_to_code, amount, units, frequency, sip_day, start_date, mandate_id, folio_no, all_units, comment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        clientRows[0].c_code,
        transaction_type,
        scheme_code || null,
        scheme_to_code || null,
        Number(amount) || 0,
        Number(units) || 0,
        frequency || null,
        sip_day ? parseInt(sip_day) : null,
        start_date || null,
        mandate_id || null,
        folio_no || null,
        all_units ? 1 : 0,
        comment || null,
      ],
    );
    res.json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

// Update cart item
router.put('/:id', async (req, res) => {
  try {
    await dbQuery('UPDATE cart SET amount = ?, units = ? WHERE id = ? AND user_id = ?', [
      Number(req.body.amount) || 0,
      Number(req.body.units) || 0,
      req.params.id,
      req.user.id,
    ]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete cart item
router.delete('/:id', async (req, res) => {
  try {
    await dbQuery('DELETE FROM cart WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Execute cart (convert cart items to transactions)
router.post('/execute', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const cartItems = await dbQuery('SELECT * FROM cart WHERE user_id = ?', [req.user.id]);
    if (cartItems.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    await conn.beginTransaction();
    for (const item of cartItems) {
      await conn.query(
        `INSERT INTO transactions (user_id, client_code, transaction_type, scheme_code, scheme_to_code, amount, units, frequency, sip_day, start_date, mandate_id, folio_no, all_units, comment)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user.id,
          item.client_code,
          item.transaction_type,
          item.scheme_code,
          item.scheme_to_code || null,
          item.amount,
          item.units,
          item.frequency || null,
          item.sip_day || null,
          item.start_date || null,
          item.mandate_id || null,
          item.folio_no,
          item.all_units,
          item.comment,
        ],
      );
    }
    await conn.query('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

// Get cart log (history of executed carts)
router.get('/log', async (req, res) => {
  try {
    const rows = await dbQuery(
      `SELECT transactions.*, schemes.s_name AS scheme_name, schemes.amc AS scheme_amc
       FROM transactions LEFT JOIN schemes ON transactions.scheme_code = schemes.s_code
       WHERE transactions.user_id = ? ORDER BY transactions.created_at DESC LIMIT 50`,
      [req.user.id],
    );
    const normalized = rows.map((row) => ({
      ...row,
      amount: row.amount !== null ? Number(row.amount) : 0,
      units: row.units !== null ? Number(row.units) : 0,
      all_units: !!row.all_units,
    }));
    res.json(normalized);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;


