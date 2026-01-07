import express from 'express';
import jwt from 'jsonwebtoken';
import { getPool, sql } from '../db.js';
import { execProc } from '../execProc.js';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

async function fetchClientExtras(c_code) {
  try {
    const rows = await execProc('rpt_SelectClient', { C_code: String(c_code ?? '').trim() });
    const row = rows?.[0] ?? null;
    return row
      ? {
          bse_code: row.BSECode ? String(row.BSECode).trim() : undefined,
          display_name: row.DisplayName ? String(row.DisplayName).trim() : undefined,
        }
      : {};
  } catch (err) {
    console.error('rpt_SelectClient failed:', err);
    return {};
  }
}

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) return res.status(400).json({ error: 'Missing email or password' });

    const pool = await getPool();
    const loginResult = await pool
      .request()
      .input('username', sql.VarChar(25), String(email))
      .query(
        'SELECT TOP 1 ID, lo_username, lo_password, DisplayName, c_code FROM ClLogIn WHERE lo_username = @username',
      );

    const loginRow = loginResult.recordset?.[0];
    if (!loginRow || String(loginRow.lo_password ?? '') !== String(password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const clientResult = await pool
      .request()
      .input('c_code', sql.Char(10), loginRow.c_code)
      .query(
        `SELECT TOP 1
          c_code,
          c_name,
          c_status,
          eMail AS email,
          mobile,
          PAN AS pan,
          address,
          street,
          area,
          city,
          pincode,
          state,
          phone1,
          phone2,
          fax,
          bankName,
          DPID AS dpid,
          DPName AS dpname,
          ClientID AS client_id,
          Rm_code AS rm_code,
          Rm_Name AS rm_name
        FROM Client
        WHERE c_code = @c_code`,
      );

    const client = clientResult.recordset?.[0] ?? null;
    const extras = client ? await fetchClientExtras(client.c_code) : {};

    const token = jwt.sign(
      { id: Number(loginRow.ID), email: String(loginRow.lo_username), c_code: String(loginRow.c_code ?? '').trim() },
      JWT_SECRET,
      { expiresIn: '7d' },
    );

    return res.json({
      token,
      user: { id: Number(loginRow.ID), email: String(loginRow.lo_username) },
      client: client
        ? {
            c_code: client.c_code ? String(client.c_code).trim() : '',
            c_name: client.c_name ? String(client.c_name).trim() : '',
            c_status: client.c_status ? String(client.c_status).trim() : undefined,
            email: String(client.email ?? ''),
            mobile: client.mobile ? String(client.mobile).trim() : undefined,
            pan: client.pan ? String(client.pan).trim() : undefined,
            address: client.address ? String(client.address).trim() : undefined,
            street: client.street ? String(client.street).trim() : undefined,
            area: client.area ? String(client.area).trim() : undefined,
            city: client.city ? String(client.city).trim() : undefined,
            pincode: client.pincode ? String(client.pincode).trim() : undefined,
            state: client.state ? String(client.state).trim() : undefined,
            phone1: client.phone1 ? String(client.phone1).trim() : undefined,
            phone2: client.phone2 ? String(client.phone2).trim() : undefined,
            fax: client.fax ? String(client.fax).trim() : undefined,
            bank_name: client.bankName ? String(client.bankName).trim() : undefined,
            dpid: client.dpid ? String(client.dpid).trim() : undefined,
            dpname: client.dpname ? String(client.dpname).trim() : undefined,
            client_id: client.client_id ? String(client.client_id).trim() : undefined,
            rm_code: client.rm_code ? String(client.rm_code).trim() : undefined,
            rm_name: client.rm_name ? String(client.rm_name).trim() : undefined,
            ...extras,
          }
        : null,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Server error!!' });
  }
});

router.get('/me', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const pool = await getPool();
    const clientResult = await pool
      .request()
      .input('c_code', sql.Char(10), req.user.c_code)
      .query(
        `SELECT TOP 1
          c_code,
          c_name,
          c_status,
          eMail AS email,
          mobile,
          PAN AS pan,
          address,
          street,
          area,
          city,
          pincode,
          state,
          phone1,
          phone2,
          fax,
          bankName
          ,DPID AS dpid
          ,DPName AS dpname
          ,ClientID AS client_id
          ,Rm_code AS rm_code
          ,Rm_Name AS rm_name
        FROM Client
        WHERE c_code = @c_code`,
      );
    const client = clientResult.recordset?.[0] ?? null;
    const extras = client ? await fetchClientExtras(client.c_code) : {};
    return res.json({
      user: { id: Number(req.user.id), email: String(req.user.email) },
      client: client
        ? {
            c_code: client.c_code ? String(client.c_code).trim() : '',
            c_name: client.c_name ? String(client.c_name).trim() : '',
            c_status: client.c_status ? String(client.c_status).trim() : undefined,
            email: String(client.email ?? ''),
            mobile: client.mobile ? String(client.mobile).trim() : undefined,
            pan: client.pan ? String(client.pan).trim() : undefined,
            address: client.address ? String(client.address).trim() : undefined,
            street: client.street ? String(client.street).trim() : undefined,
            area: client.area ? String(client.area).trim() : undefined,
            city: client.city ? String(client.city).trim() : undefined,
            pincode: client.pincode ? String(client.pincode).trim() : undefined,
            state: client.state ? String(client.state).trim() : undefined,
            phone1: client.phone1 ? String(client.phone1).trim() : undefined,
            phone2: client.phone2 ? String(client.phone2).trim() : undefined,
            fax: client.fax ? String(client.fax).trim() : undefined,
            bank_name: client.bankName ? String(client.bankName).trim() : undefined,
            dpid: client.dpid ? String(client.dpid).trim() : undefined,
            dpname: client.dpname ? String(client.dpname).trim() : undefined,
            client_id: client.client_id ? String(client.client_id).trim() : undefined,
            rm_code: client.rm_code ? String(client.rm_code).trim() : undefined,
            rm_name: client.rm_name ? String(client.rm_name).trim() : undefined,
            ...extras,
          }
        : null,
    });
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

router.get('/clients', async (_req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .query(
        `SELECT TOP 2000
          RTRIM(LTRIM(c_code)) AS c_code,
          RTRIM(LTRIM(c_name)) AS c_name
        FROM Client
        ORDER BY c_name`,
      );
    return res.json(result.recordset ?? []);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/auth/clients failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

router.get('/client', async (req, res) => {
  try {
    const c_code = String(req.query.c_code ?? '').trim();
    if (!c_code) return res.status(400).json({ error: 'Missing c_code' });
    const pool = await getPool();
    const clientResult = await pool
      .request()
      .input('c_code', sql.Char(10), c_code)
      .query(
        `SELECT TOP 1
          c_code,
          c_name,
          c_status,
          eMail AS email,
          mobile,
          PAN AS pan,
          address,
          street,
          area,
          city,
          pincode,
          state,
          phone1,
          phone2,
          fax,
          bankName
          ,DPID AS dpid
          ,DPName AS dpname
          ,ClientID AS client_id
          ,Rm_code AS rm_code
          ,Rm_Name AS rm_name
        FROM Client
        WHERE c_code = @c_code`,
      );
    const client = clientResult.recordset?.[0] ?? null;
    const extras = client ? await fetchClientExtras(client.c_code) : {};
    return res.json({
      client: client
        ? {
            c_code: client.c_code ? String(client.c_code).trim() : '',
            c_name: client.c_name ? String(client.c_name).trim() : '',
            c_status: client.c_status ? String(client.c_status).trim() : undefined,
            email: String(client.email ?? ''),
            mobile: client.mobile ? String(client.mobile).trim() : undefined,
            pan: client.pan ? String(client.pan).trim() : undefined,
            address: client.address ? String(client.address).trim() : undefined,
            street: client.street ? String(client.street).trim() : undefined,
            area: client.area ? String(client.area).trim() : undefined,
            city: client.city ? String(client.city).trim() : undefined,
            pincode: client.pincode ? String(client.pincode).trim() : undefined,
            state: client.state ? String(client.state).trim() : undefined,
            phone1: client.phone1 ? String(client.phone1).trim() : undefined,
            phone2: client.phone2 ? String(client.phone2).trim() : undefined,
            fax: client.fax ? String(client.fax).trim() : undefined,
            bank_name: client.bankName ? String(client.bankName).trim() : undefined,
            dpid: client.dpid ? String(client.dpid).trim() : undefined,
            dpname: client.dpname ? String(client.dpname).trim() : undefined,
            client_id: client.client_id ? String(client.client_id).trim() : undefined,
            rm_code: client.rm_code ? String(client.rm_code).trim() : undefined,
            rm_name: client.rm_name ? String(client.rm_name).trim() : undefined,
            ...extras,
          }
        : null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/auth/client failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

router.get('/demo-client', async (_req, res) => {
  try {
    const pool = await getPool();
    const clientResult = await pool.request().query(
      `SELECT TOP 1
        c_code,
        c_name,
        c_status,
        eMail AS email,
        mobile,
        PAN AS pan,
        address,
        street,
        area,
        city,
        pincode,
        state,
        phone1,
        phone2,
        fax,
        bankName
        ,DPID AS dpid
        ,DPName AS dpname
        ,ClientID AS client_id
        ,Rm_code AS rm_code
        ,Rm_Name AS rm_name
      FROM Client
      ORDER BY c_code`,
    );

    const client = clientResult.recordset?.[0] ?? null;
    const extras = client ? await fetchClientExtras(client.c_code) : {};
    return res.json({
      client: client
        ? {
            c_code: client.c_code ? String(client.c_code).trim() : '',
            c_name: client.c_name ? String(client.c_name).trim() : '',
            c_status: client.c_status ? String(client.c_status).trim() : undefined,
            email: String(client.email ?? ''),
            mobile: client.mobile ? String(client.mobile).trim() : undefined,
            pan: client.pan ? String(client.pan).trim() : undefined,
            address: client.address ? String(client.address).trim() : undefined,
            street: client.street ? String(client.street).trim() : undefined,
            area: client.area ? String(client.area).trim() : undefined,
            city: client.city ? String(client.city).trim() : undefined,
            pincode: client.pincode ? String(client.pincode).trim() : undefined,
            state: client.state ? String(client.state).trim() : undefined,
            phone1: client.phone1 ? String(client.phone1).trim() : undefined,
            phone2: client.phone2 ? String(client.phone2).trim() : undefined,
            fax: client.fax ? String(client.fax).trim() : undefined,
            bank_name: client.bankName ? String(client.bankName).trim() : undefined,
            dpid: client.dpid ? String(client.dpid).trim() : undefined,
            dpname: client.dpname ? String(client.dpname).trim() : undefined,
            client_id: client.client_id ? String(client.client_id).trim() : undefined,
            rm_code: client.rm_code ? String(client.rm_code).trim() : undefined,
            rm_name: client.rm_name ? String(client.rm_name).trim() : undefined,
            ...extras,
          }
        : null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/auth/demo-client failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

router.post('/register', (_req, res) => {
  return res.status(501).json({ error: 'Registration is disabled for this backend' });
});

router.post('/google-login', (_req, res) => {
  return res.status(501).json({ error: 'Google login is disabled for this backend' });
});

router.post('/facebook-login', (_req, res) => {
  return res.status(501).json({ error: 'Facebook login is disabled for this backend' });
});

export default router;
