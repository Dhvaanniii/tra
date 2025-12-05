import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// Shared MySQL connection pool for the whole backend
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || 'root',
  database: process.env.DB_NAME || 'transaction',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Small helper to run queries with automatic connection release
export async function dbQuery(query, params = []) {
  const conn = await pool.getConnection();
  try {
    const [result] = await conn.query(query, params);
    return result;
  } finally {
    conn.release();
  }
}

export default pool;
