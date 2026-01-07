import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import { auth } from './middleware/auth';

const app = express();

// Middleware
app.use(bodyParser.json());
app.use(cors());
app.use(auth);

// Import routes
const bseSchemesRouter = require('./routes/bseSchemes');

// Register routes
app.use('/api/bse-schemes', bseSchemesRouter);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});

export default app;