import express from 'express';
import pool, { dbQuery } from '../db.js';

const router = express.Router();

// Require authentication for all transaction routes
router.use((req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});

// Get user's transactions
router.get('/', async (req, res) => {
  try {
    const rows = await dbQuery(
      `SELECT transactions.*, schemes.s_name AS scheme_name, schemes.amc AS scheme_amc, schemes.type AS scheme_type
       FROM transactions LEFT JOIN schemes ON transactions.scheme_code = schemes.s_code
       WHERE transactions.user_id = ? ORDER BY transactions.transaction_date DESC`,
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

// Update transaction
router.put('/:id', async (req, res) => {
  const { amount, units, folio_no, comment, transaction_type, scheme_code } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.query(
      `UPDATE transactions SET amount = ?, units = ?, folio_no = ?, comment = ?, transaction_type = ?, scheme_code = ?
       WHERE id = ? AND user_id = ?`,
      [
        Number(amount) || 0,
        Number(units) || 0,
        folio_no || null,
        comment || null,
        transaction_type || null,
        scheme_code || null,
        req.params.id,
        req.user.id,
      ],
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

export default router;


