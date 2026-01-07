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
      .query(
        `SELECT TOP 200
          Id,
          c_code,
          AppType,
          s_code,
          s_name,
          folioNo,
          amount,
          unit,
          RedAllUnit,
          SysFreq,
          SysStartDate,
          MandateID,
          MakerComment,
          MTS,
          Approved
        FROM WFTransRegister
        WHERE c_code = @c_code AND Action IS NOT NULL AND Action <> 'CART'
        ORDER BY Id DESC`,
      );

    const rows = (result.recordset ?? []).map((r) => ({
      id: Number(r.Id),
      user_id: 0,
      client_code: String(r.c_code),
      transaction_type: String(r.AppType),
      scheme_code: String(r.s_code),
      amount: Number(r.amount ?? 0),
      units: Number(r.unit ?? 0),
      all_units: String(r.RedAllUnit ?? '').toUpperCase() === 'Y',
      comment: r.MakerComment ? String(r.MakerComment) : undefined,
      transaction_date: r.MTS ? new Date(r.MTS).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      status: r.Approved === 'Y' ? 'Completed' : 'Pending',
      created_at: r.MTS ? new Date(r.MTS).toISOString() : new Date().toISOString(),
      scheme_name: r.s_name ? String(r.s_name) : undefined,
      scheme_amc: undefined,
      scheme_type: undefined,
      folio_no: r.folioNo ? String(r.folioNo) : undefined,
      frequency: r.SysFreq ? String(r.SysFreq) : undefined,
      start_date: r.SysStartDate ? new Date(r.SysStartDate).toISOString().slice(0, 10) : undefined,
      mandate_id: r.MandateID ? String(r.MandateID) : undefined,
    }));

    return res.json(rows);
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });
    const { amount, units } = req.body ?? {};

    const pool = await getPool();
    await pool
      .request()
      .input('Id', sql.Numeric(18, 0), id)
      .input('amount', sql.Money, Number(amount ?? 0))
      .input('unit', sql.Money, Number(units ?? 0))
      .query('UPDATE WFTransRegister SET amount = @amount, unit = @unit WHERE Id = @Id');

    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

export default router;
