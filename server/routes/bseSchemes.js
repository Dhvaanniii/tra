import express from 'express';
import { getPool } from '../db.js';

const router = express.Router();

// GET /api/bse-schemes - Get all BSE schemes
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT 
        ID,
        Unique_No,
        Scheme_Code,
        RTA_Scheme_Code,
        AMC_Scheme_Code,
        ISIN,
        AMC_Code,
        Scheme_Name,
        Scheme_Type,
        SIP_FLAG,
        STP_FLAG,
        SWP_FLAG,
        Purchase_Allowed,
        Redemption_Allowed,
        Purchase_Transaction_mode,
        Redemption_Transaction_Mode
      FROM BS_Scheme
      WHERE AMC_Active_Flag = 1
      ORDER BY Scheme_Name
    `);
    
    res.json(result.recordset);
  } catch (error) {
    console.error('Error fetching BSE schemes:', error);
    res.status(500).json({ error: 'Failed to fetch BSE schemes', details: error.message });
  }
});

export default router;
