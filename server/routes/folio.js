import express from 'express';
import { execProc } from '../execProc.js';
import { getPool, sql } from '../db.js';

const router = express.Router();

function pickCCode(req) {
  return String(req.query.c_code ?? req.user?.c_code ?? '');
}

router.get('/balance', async (req, res) => {
  try {
    const c_code = pickCCode(req);
    if (!c_code) return res.status(400).json({ error: 'Missing c_code' });
    const rows = await execProc('rpt_BSEBalList', { C_code: c_code });
    return res.json(rows);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/folio/balance failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

router.get('/details', async (req, res) => {
  try {
    const c_code = pickCCode(req);
    if (!c_code) return res.status(400).json({ error: 'Missing c_code' });
    const rows = await execProc('rpt_FolioDetail', { C_code: c_code });
    return res.json(rows);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/folio/details failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

router.get('/bank-details', async (req, res) => {
  try {
    const bs_client_code = String(req.query.bs_client_code ?? '').trim();
    if (!bs_client_code) return res.status(400).json({ error: 'Missing bs_client_code' });
    
    const pool = await getPool();
    const result = await pool.request()
      .input('BSclientcode', sql.VarChar(20), bs_client_code)
      .query(`
        Select '0' AS AccNo,'********** Select Bank **********' AS [BankName] 
        union 
        select rtrim(CLIENT_ACCNO) AS AccNo , rtrim(CLIENT_ACCNO) + ' | '+ dbo.GetBSE_BankName(1,id) AS [BankName] from BS_Client where client_Code =@BSclientcode and CLIENT_ACCNO is not null and CLIENT_ACCNO<>'' 
        union 
        select rtrim(CLIENT_ACCNO2) AS AccNo, rtrim(CLIENT_ACCNO2) + ' | '+ dbo.GetBSE_BankName(2,id) AS [BankName] from BS_Client where client_Code =@BSclientcode and CLIENT_ACCNO2 is not null and CLIENT_ACCNO2<>'' 
        union 
        select rtrim(CLIENT_ACCNO3) AS AccNo,rtrim(CLIENT_ACCNO3) + ' | '+ dbo.GetBSE_BankName(3,id) AS [BankName] from BS_Client where client_Code =@BSclientcode and CLIENT_ACCNO3 is not null and CLIENT_ACCNO3<>'' 
        union 
        select rtrim(CLIENT_ACCNO4) AS AccNo,rtrim(CLIENT_ACCNO4) + ' | '+ dbo.GetBSE_BankName(4,id) AS [BankName] from BS_Client where client_Code =@BSclientcode and CLIENT_ACCNO4 is not null and CLIENT_ACCNO4<>'' 
        union 
        select rtrim(CLIENT_ACCNO5) AS AccNo,rtrim(CLIENT_ACCNO5) +  ' | '+ dbo.GetBSE_BankName(5,id) AS [BankName] from BS_Client where client_Code =@BSclientcode and CLIENT_ACCNO5 is not null and CLIENT_ACCNO5<>''
      `);
      
    return res.json(result.recordset);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/folio/bank-details failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

router.get('/folios', async (req, res) => {
  try {
    const c_code = pickCCode(req);
    if (!c_code) return res.status(400).json({ error: 'Missing c_code' });
    const pool = await getPool();
    const result = await pool
      .request()
      .input('c_code', sql.Char(10), c_code)
      .query('SELECT DISTINCT folioNo AS folio_no FROM MTransaction WHERE c_code = @c_code ORDER BY folioNo');
    return res.json(result.recordset ?? []);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/folio/folios failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

export default router;
