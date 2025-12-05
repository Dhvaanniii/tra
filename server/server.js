import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import pool from './db.js';
import authRoutes from './routes/auth.js';
import schemesRoutes from './routes/schemes.js';
import cartRoutes from './routes/cart.js';
import transactionsRoutes from './routes/transactions.js';
import userRoutes from './routes/user.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

app.use(cors());
app.use(express.json());

// JWT authentication middleware applied globally so req.user is available
function authMiddleware(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch {
      req.user = null;
    }
  }
  next();
}

app.use(authMiddleware);

// Initialize database tables once on startup
async function initSchema() {
  const conn = await pool.getConnection();
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    await conn.query(`CREATE TABLE IF NOT EXISTS clients (
      c_code VARCHAR(50) PRIMARY KEY,
      c_name VARCHAR(255) NOT NULL,
      email VARCHAR(255),
      mobile VARCHAR(50),
      pan VARCHAR(50),
      bank_name_1 VARCHAR(255),
      acc_no_1 VARCHAR(100),
      micr_1 VARCHAR(100),
      ifsc_1 VARCHAR(100),
      bank_name_2 VARCHAR(255),
      acc_no_2 VARCHAR(100),
      micr_2 VARCHAR(100),
      ifsc_2 VARCHAR(100),
      user_id INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    await conn.query(`CREATE TABLE IF NOT EXISTS schemes (
      s_code VARCHAR(50) PRIMARY KEY,
      s_name VARCHAR(255) NOT NULL,
      type VARCHAR(100),
      amc VARCHAR(255),
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    await conn.query(`CREATE TABLE IF NOT EXISTS transactions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      client_code VARCHAR(50),
      transaction_type VARCHAR(50) NOT NULL,
      scheme_code VARCHAR(50),
      scheme_to_code VARCHAR(50) NULL,
      amount DECIMAL(15,2) DEFAULT 0,
      units DECIMAL(15,4) DEFAULT 0,
      frequency VARCHAR(50) NULL,
      sip_day INT NULL,
      start_date DATE NULL,
      mandate_id VARCHAR(50) NULL,
      folio_no VARCHAR(100),
      all_units TINYINT(1) DEFAULT 0,
      comment TEXT,
      transaction_date DATE DEFAULT (CURRENT_DATE),
      status VARCHAR(50) DEFAULT 'Completed',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    await conn.query(`CREATE TABLE IF NOT EXISTS cart (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      client_code VARCHAR(50),
      transaction_type VARCHAR(50) NOT NULL,
      scheme_code VARCHAR(50),
      scheme_to_code VARCHAR(50) NULL,
      amount DECIMAL(15,2) DEFAULT 0,
      units DECIMAL(15,4) DEFAULT 0,
      frequency VARCHAR(50) NULL,
      sip_day INT NULL,
      start_date DATE NULL,
      mandate_id VARCHAR(50) NULL,
      folio_no VARCHAR(100),
      all_units TINYINT(1) DEFAULT 0,
      comment TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    // Add new columns to existing tables if they don't exist (for migrations)
    // Check and add columns one by one to handle existing tables gracefully
    const addColumnIfNotExists = async (tableName, columnName, columnDef) => {
      try {
        const [columns] = await conn.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
          [tableName, columnName]
        );
        if (columns.length === 0) {
          await conn.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
        }
      } catch (err) {
        console.log(`Note: Could not add column ${columnName} to ${tableName}:`, err.message);
      }
    };

    // Add new columns to transactions table
    await addColumnIfNotExists('transactions', 'scheme_to_code', 'VARCHAR(50) NULL AFTER scheme_code');
    await addColumnIfNotExists('transactions', 'frequency', 'VARCHAR(50) NULL AFTER units');
    await addColumnIfNotExists('transactions', 'sip_day', 'INT NULL AFTER frequency');
    await addColumnIfNotExists('transactions', 'start_date', 'DATE NULL AFTER sip_day');
    await addColumnIfNotExists('transactions', 'mandate_id', 'VARCHAR(50) NULL AFTER start_date');

    // Add new columns to cart table
    await addColumnIfNotExists('cart', 'scheme_to_code', 'VARCHAR(50) NULL AFTER scheme_code');
    await addColumnIfNotExists('cart', 'frequency', 'VARCHAR(50) NULL AFTER units');
    await addColumnIfNotExists('cart', 'sip_day', 'INT NULL AFTER frequency');
    await addColumnIfNotExists('cart', 'start_date', 'DATE NULL AFTER sip_day');
    await addColumnIfNotExists('cart', 'mandate_id', 'VARCHAR(50) NULL AFTER start_date');
  } finally {
    conn.release();
  }
}

initSchema();

// Route modules
app.use('/api/auth', authRoutes);
app.use('/api/schemes', schemesRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/transactions', transactionsRoutes);
app.use('/api/user', userRoutes);

// Simple health-check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
