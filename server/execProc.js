import { getPool, sql } from './db.js';

function inferSqlType(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isInteger(value) ? sql.Int : sql.Float;
  if (typeof value === 'boolean') return sql.Bit;
  if (value instanceof Date) return sql.DateTime;
  return sql.NVarChar;
}

export async function execProc(procName, params = {}) {
  const pool = await getPool();
  const request = pool.request();

  for (const [key, value] of Object.entries(params)) {
    const type = inferSqlType(value);
    if (type) request.input(key, type, value);
    else request.input(key, value);
  }

  const result = await request.execute(procName);
  return result.recordset ?? [];
}

