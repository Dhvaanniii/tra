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
          SysEndDate,
          SysNoOfInstallment,
          MandateID,
          MakerComment,
          MTS
        FROM WFTransRegister
        WHERE c_code = @c_code AND (Action IS NULL OR Action = 'CART')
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
      folio_no: r.folioNo ? String(r.folioNo) : undefined,
      frequency: r.SysFreq ? String(r.SysFreq) : undefined,
      start_date: r.SysStartDate ? new Date(r.SysStartDate).toISOString().slice(0, 10) : undefined,
      end_date: r.SysEndDate ? new Date(r.SysEndDate).toISOString().slice(0, 10) : undefined,
      no_of_installments: r.SysNoOfInstallment ? Number(r.SysNoOfInstallment) : undefined,
      mandate_id: r.MandateID ? String(r.MandateID) : undefined,
      comment: r.MakerComment ? String(r.MakerComment) : undefined,
      created_at: r.MTS ? new Date(r.MTS).toISOString() : new Date().toISOString(),
      scheme_name: r.s_name ? String(r.s_name) : undefined,
      scheme_amc: undefined,
    }));

    return res.json(rows);
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const body = req.body ?? {};
    const c_code = String(req.user?.c_code ?? body.client_code ?? body.c_code ?? req.query.c_code ?? '').trim();
    if (!c_code) return res.status(400).json({ error: 'Missing client_code' });

    const transaction_type = String(body.transaction_type ?? '');
    const scheme_code = String(body.scheme_code ?? '');
    const folio_no = body.folio_no ? String(body.folio_no) : '';

    if (!transaction_type || !scheme_code) return res.status(400).json({ error: 'Missing transaction_type or scheme_code' });

    const pool = await getPool();
    const schemeResult = await pool
      .request()
      .input('s_code', sql.VarChar(50), scheme_code)
      .query('SELECT TOP 1 s_name FROM Scheme WHERE s_code = @s_code');
    const schemeName = schemeResult.recordset?.[0]?.s_name ? String(schemeResult.recordset[0].s_name) : scheme_code;

    const clientResult = await pool
      .request()
      .input('c_code', sql.Char(10), c_code)
      .query('SELECT TOP 1 c_name FROM Client WHERE c_code = @c_code');
    const clientName = clientResult.recordset?.[0]?.c_name ? String(clientResult.recordset[0].c_name) : c_code;

    const amount = Number(body.amount ?? 0);
    const unit = Number(body.units ?? 0);
    const redAllUnit = body.all_units ? 'Y' : 'N';
    const sysFreq = body.frequency ? String(body.frequency) : '';
    const sysStartDate = body.sip_start_date || body.start_date || body.stp_start_date || body.swp_start_date ? new Date(String(body.sip_start_date || body.start_date || body.stp_start_date || body.swp_start_date)) : null;
    if (sysStartDate && isNaN(sysStartDate.getTime())) {
      // Invalid date, treat as null
    }

    const sysEndDate = body.end_date || body.stp_end_date || body.swp_end_date ? new Date(String(body.end_date || body.stp_end_date || body.swp_end_date)) : null;
    
    // Ensure sysStartDate is valid date object if provided
    const validSysStartDate = (sysStartDate && !isNaN(sysStartDate.getTime())) ? sysStartDate : null;
    const validSysEndDate = (sysEndDate && !isNaN(sysEndDate.getTime())) ? sysEndDate : null;

    const sysNoOfInstallment = body.no_of_installments || body.stp_no_of_installments || body.swp_no_of_installments ? Number(body.no_of_installments || body.stp_no_of_installments || body.swp_no_of_installments) : null;
    const mandateId = body.mandate_id ? String(body.mandate_id) : null;
    const firstOrder = body.first_order_flag ? 'Y' : null;
    const makerComment = body.comment ? String(body.comment) : null;
    const txnType = body.txn_type ? String(body.txn_type) : null;

    const insert = await pool
      .request()
      .input('AppType', sql.VarChar(50), transaction_type)
      .input('s_code', sql.VarChar(50), scheme_code)
      .input('s_name', sql.VarChar(150), schemeName)
      .input('folioNo', sql.VarChar(50), folio_no)
      .input('TDate', sql.DateTime, new Date())
      .input('amount', sql.Money, amount)
      .input('unit', sql.Money, unit)
      .input('RedAllUnit', sql.Char(1), redAllUnit)
      .input('c_code', sql.Char(10), c_code)
      .input('c_name', sql.VarChar(100), clientName)
      .input('SysFreq', sysFreq ? sql.VarChar(20) : sql.VarChar(20), sysFreq)
      .input('SysStartDate', validSysStartDate ? sql.DateTime : sql.DateTime, validSysStartDate)
      .input('SysEndDate', validSysEndDate ? sql.DateTime : sql.DateTime, validSysEndDate)
      .input('SysNoOfInstallment', sysNoOfInstallment ? sql.Int : sql.Int, sysNoOfInstallment)
      .input('MandateID', mandateId ? sql.VarChar(20) : sql.VarChar(20), mandateId)
      .input('FirstOrder', firstOrder ? sql.Char(1) : sql.Char(1), firstOrder)
      .input('MakerComment', makerComment ? sql.VarChar(500) : sql.VarChar(500), makerComment)
      .input('TxnType', txnType ? sql.VarChar(50) : sql.VarChar(50), txnType)
      .query(
        `INSERT INTO WFTransRegister
          (AppType, s_code, s_name, folioNo, TDate, amount, unit, RedAllUnit, c_code, c_name, SysFreq, SysStartDate, SysEndDate, SysNoOfInstallment, MandateID, FirstOrder, MakerComment, TxnType, MTS)
         OUTPUT INSERTED.Id
         VALUES
          (@AppType, @s_code, @s_name, @folioNo, @TDate, @amount, @unit, @RedAllUnit, @c_code, @c_name, @SysFreq, @SysStartDate, @SysEndDate, @SysNoOfInstallment, @MandateID, @FirstOrder, @MakerComment, @TxnType, GETDATE())`,
      );

    const newId = insert.recordset?.[0]?.Id ?? null;
    return res.status(201).json({ id: newId });
  } catch (error) {
    console.error('Error adding to cart:', error);
    return res.status(500).json({ error: 'Server error!', details: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });

    const c_code = pickCCode(req);
    const pool = await getPool();
    
    // Only allow deleting own cart items
    const result = await pool
      .request()
      .input('Id', sql.Numeric(18, 0), id)
      .input('c_code', sql.Char(10), c_code)
      .query('DELETE FROM WFTransRegister WHERE Id = @Id AND c_code = @c_code AND (Action IS NULL OR Action = \'CART\')');

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: 'Item not found or not in cart' });
    }

    return res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting from cart:', error);
    return res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid id' });

    const { amount, units } = req.body ?? {};
    const c_code = pickCCode(req);
    
    const pool = await getPool();
    await pool
      .request()
      .input('Id', sql.Numeric(18, 0), id)
      .input('c_code', sql.Char(10), c_code)
      .input('amount', sql.Money, Number(amount ?? 0))
      .input('unit', sql.Money, Number(units ?? 0))
      .query('UPDATE WFTransRegister SET amount = @amount, unit = @unit WHERE Id = @Id AND c_code = @c_code AND (Action IS NULL OR Action = \'CART\')');

    return res.json({ ok: true });
  } catch (error) {
    console.error('Error updating cart item:', error);
    return res.status(500).json({ error: 'Server error' });
  }
});

router.post('/execute', async (req, res) => {
  try {
    const c_code = pickCCode(req);
    if (!c_code) return res.status(400).json({ error: 'Missing c_code' });

    const pool = await getPool();
    
    // Update all cart items for this user to 'SUBMITTED' (or 'NEW' to match existing convention)
    // Using 'NEW' as Action, and 'N' as Approved based on inspection of existing data
    const result = await pool
      .request()
      .input('c_code', sql.Char(10), c_code)
      .query(`
        UPDATE WFTransRegister 
        SET Action = 'NEW', Approved = 'N', CTS = GETDATE()
        WHERE c_code = @c_code AND (Action IS NULL OR Action = 'CART')
      `);

    return res.json({ 
      ok: true, 
      processed: result.rowsAffected[0] 
    });
  } catch (error) {
    console.error('Error executing cart:', error);
    return res.status(500).json({ error: 'Server error' });
  }
});

export default router;
