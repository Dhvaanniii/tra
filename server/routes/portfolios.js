import express from 'express';
import { getPool, sql } from '../db.js';

const router = express.Router();

function pickCCode(req) {
  return String(req.user?.c_code ?? req.query.c_code ?? '').trim();
}

router.get('/', async (req, res) => {
  try {
    const c_code = pickCCode(req);
    if (!c_code) return res.status(400).json({ error: 'Missing c_code' });
    const pool = await getPool();
    const result = await pool
      .request()
      .input('c_code', sql.Char(10), c_code)
      .query('SELECT DISTINCT H_code AS h_code, H_name AS h_name FROM GroupMaster WHERE c_code = @c_code ORDER BY H_name');
    return res.json(result.recordset ?? []);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/portfolios failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

export default router;
 