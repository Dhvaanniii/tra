import express from 'express';
import { getPool, sql } from '../db.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const { amc, type, search, take } = req.query ?? {};
    const takeNum = Number(take);
    const resolvedTake = Number.isFinite(takeNum) ? Math.min(Math.max(Math.trunc(takeNum), 1), 20000) : 5000;

    const filters = [];
    if (amc) filters.push("RTRIM(LTRIM(ISNULL(AMC, ''))) = @amc");
    if (type) filters.push("RTRIM(LTRIM(ISNULL(Nature, ''))) = @type");
    if (search) filters.push("(RTRIM(LTRIM(s_name)) LIKE @search OR RTRIM(LTRIM(s_code)) LIKE @search)");

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const query = `
      SELECT
        TOP (@take)
        RTRIM(LTRIM(s_code)) AS s_code,
        RTRIM(LTRIM(s_name)) AS s_name,
        RTRIM(LTRIM(ISNULL(Nature, ''))) AS type,
        RTRIM(LTRIM(ISNULL(AMC, ''))) AS amc,
        CAST(1 AS bit) AS is_active
      FROM Scheme
      ${whereClause}
      ORDER BY s_name
    `;

    const request = pool.request();
    request.input('take', sql.Int, resolvedTake);
    if (amc) request.input('amc', sql.VarChar(100), String(amc));
    if (type) request.input('type', sql.VarChar(100), String(type));
    if (search) request.input('search', sql.VarChar(200), `%${String(search)}%`);

    const result = await request.query(query);
    return res.json(result.recordset ?? []);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    console.error('GET /api/schemes failed:', err);
    return res.status(500).json({ error: 'Server error', details: message });
  }
});

export default router;
