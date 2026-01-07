import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';

import authRoutes from './routes/auth.js';
import schemesRoutes from './routes/schemes.js';
import folioRoutes from './routes/folio.js';
import portfoliosRoutes from './routes/portfolios.js';
import cartRoutes from './routes/cart.js';
import transactionsRoutes from './routes/transactions.js';
import bseSchemesRoutes from './routes/bseSchemes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use((req, _res, next) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length);
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/schemes', schemesRoutes);
app.use('/api/folio', folioRoutes);
app.use('/api/portfolios', portfoliosRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/transactions', transactionsRoutes);
app.use('/api/bse-schemes', bseSchemesRoutes);

app.listen(PORT, () => {
  process.stdout.write(`Backend listening on http://localhost:${PORT}\n`);
});

