import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Require authentication for all user routes
router.use((req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});

// Update user/client profile
router.put('/profile', async (req, res) => {
  const {
    email,
    c_name,
    mobile,
    pan,
    bank_name_1,
    acc_no_1,
    micr_1,
    ifsc_1,
    bank_name_2,
    acc_no_2,
    micr_2,
    ifsc_2,
  } = req.body;
  const conn = await pool.getConnection();
  try {
    if (email) {
      await conn.query('UPDATE users SET email = ? WHERE id = ?', [email, req.user.id]);
    }
    await conn.query(
      `UPDATE clients SET c_name = ?, email = ?, mobile = ?, pan = ?,
       bank_name_1 = ?, acc_no_1 = ?, micr_1 = ?, ifsc_1 = ?,
       bank_name_2 = ?, acc_no_2 = ?, micr_2 = ?, ifsc_2 = ?
       WHERE user_id = ?`,
      [
        c_name,
        email || req.user.email,
        mobile || null,
        pan || null,
        bank_name_1 || null,
        acc_no_1 || null,
        micr_1 || null,
        ifsc_1 || null,
        bank_name_2 || null,
        acc_no_2 || null,
        micr_2 || null,
        ifsc_2 || null,
        req.user.id,
      ],
    );
    const [clientRows] = await conn.query('SELECT * FROM clients WHERE user_id = ? LIMIT 1', [
      req.user.id,
    ]);
    res.json({ success: true, client: clientRows[0] || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

export default router;


