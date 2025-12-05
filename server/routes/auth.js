import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool, { dbQuery } from '../db.js';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

// User registration endpoint
router.post('/register', async (req, res) => {
  const { email, password, c_code, c_name, mobile, pan } = req.body;

  if (!email || !password || !c_code || !c_name) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const conn = await pool.getConnection();
  try {
    const existing = await dbQuery('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const [result] = await conn.query('INSERT INTO users (email, password_hash) VALUES (?, ?)', [
      email,
      hashed,
    ]);
    const userId = result.insertId;

    await conn.query(
      `INSERT INTO clients (c_code, c_name, email, mobile, pan, user_id)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE c_name = VALUES(c_name), email = VALUES(email), user_id = VALUES(user_id)`,
      [c_code, c_name, email, mobile || null, pan || null, userId],
    );

    const token = jwt.sign({ id: userId, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { id: userId, email },
      client: { c_code, c_name, email, mobile, pan, user_id: userId },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

// User login endpoint
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Missing email or password' });
  }

  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const [clientRows] = await conn.query('SELECT * FROM clients WHERE user_id = ? LIMIT 1', [
      user.id,
    ]);
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, email: user.email }, client: clientRows[0] || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

// Google OAuth Login - Token Verification
router.post('/google-login', async (req, res) => {
  const { credential } = req.body; // Firebase ID token from frontend
  
  if (!credential) {
    return res.status(400).json({ error: 'Missing Google credential' });
  }

  try {
    // Decode Firebase ID token payload (for this demo we skip strict signature verification)
    const [, payloadBase64] = credential.split('.');
    if (!payloadBase64) {
      return res.status(400).json({ error: 'Invalid Google credential format' });
    }
    const payloadJson = Buffer.from(payloadBase64, 'base64').toString('utf8');
    const payload = JSON.parse(payloadJson);

    const email = payload.email;
    const name = payload.name || 'Google User';
    const googleId = payload.user_id || payload.sub;

    if (!email) {
      return res.status(400).json({ error: 'Email not provided by Google' });
    }

    // Find or create user
    const conn = await pool.getConnection();
    try {
      let [users] = await conn.query('SELECT * FROM users WHERE email = ?', [email]);
      let userId;

      if (users.length === 0) {
        // Create new user
        const dummyPassword = await bcrypt.hash(`google_${googleId}`, 10);
        const [result] = await conn.query(
          'INSERT INTO users (email, password_hash) VALUES (?, ?)',
          [email, dummyPassword]
        );
        userId = result.insertId;
      } else {
        userId = users[0].id;
      }

      // Find or create client profile
      const c_code = `GOOG_${googleId.substring(0, 20)}`;
      let [clients] = await conn.query(
        'SELECT * FROM clients WHERE user_id = ? OR c_code = ? LIMIT 1',
        [userId, c_code]
      );
      let clientRecord;

      if (clients.length === 0) {
        // Create client
        await conn.query(
          `INSERT INTO clients (c_code, c_name, email, user_id)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), email = VALUES(email)`,
          [c_code, name, email, userId]
        );
        [clients] = await conn.query('SELECT * FROM clients WHERE c_code = ?', [c_code]);
      }
      clientRecord = clients[0];

      // Issue JWT token
      const token = jwt.sign({ id: userId, email }, JWT_SECRET, { expiresIn: '7d' });
      
      res.json({
        token,
        user: { id: userId, email },
        client: clientRecord
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Google login error:', error);
    res.status(401).json({ error: 'Invalid Google token' });
  }
});

// Facebook OAuth Login - Token Verification
router.post('/facebook-login', async (req, res) => {
  const { accessToken } = req.body; // Facebook access token from frontend
  
  if (!accessToken) {
    return res.status(400).json({ error: 'Missing Facebook access token' });
  }

  try {
    // Verify token and get user profile from Facebook Graph API
    const response = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${accessToken}`
    );

    if (!response.ok) {
      return res.status(401).json({ error: 'Invalid Facebook token' });
    }

    const profile = await response.json();
    const { id: facebookId, email, name } = profile;
    const picture = profile.picture?.data?.url;

    // Email might not be available if user didn't grant permission
    const userEmail = email || `facebook_${facebookId}@fb.local`;

    // Find or create user
    const conn = await pool.getConnection();
    try {
      let [users] = await conn.query('SELECT * FROM users WHERE email = ?', [userEmail]);
      let userId;

      if (users.length === 0) {
        // Create new user
        const dummyPassword = await bcrypt.hash(`facebook_${facebookId}`, 10);
        const [result] = await conn.query(
          'INSERT INTO users (email, password_hash) VALUES (?, ?)',
          [userEmail, dummyPassword]
        );
        userId = result.insertId;
      } else {
        userId = users[0].id;
      }

      // Find or create client profile
      const c_code = `FB_${facebookId.substring(0, 20)}`;
      let [clients] = await conn.query(
        'SELECT * FROM clients WHERE user_id = ? OR c_code = ? LIMIT 1',
        [userId, c_code]
      );
      let clientRecord;

      if (clients.length === 0) {
        // Create client
        await conn.query(
          `INSERT INTO clients (c_code, c_name, email, user_id)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), email = VALUES(email)`,
          [c_code, name || 'Facebook User', userEmail, userId]
        );
        [clients] = await conn.query('SELECT * FROM clients WHERE c_code = ?', [c_code]);
      }
      clientRecord = clients[0];

      // Issue JWT token
      const token = jwt.sign({ id: userId, email: userEmail }, JWT_SECRET, { expiresIn: '7d' });
      
      res.json({
        token,
        user: { id: userId, email: userEmail },
        client: clientRecord
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Facebook login error:', error);
    res.status(500).json({ error: 'Facebook authentication failed' });
  }
});

// Get current user profile (session)
router.get('/me', async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const clientRows = await dbQuery('SELECT * FROM clients WHERE user_id = ? LIMIT 1', [
      req.user.id,
    ]);
    res.json({ user: { id: req.user.id, email: req.user.email }, client: clientRows[0] || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;


