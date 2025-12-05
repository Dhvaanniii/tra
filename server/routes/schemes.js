import express from 'express';
import { dbQuery } from '../db.js';

const router = express.Router();

// Get all active schemes
router.get('/', async (_req, res) => {
  try {
    const rows = await dbQuery(
      'SELECT s_code, s_name, type, amc, is_active FROM schemes WHERE is_active = 1',
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;


