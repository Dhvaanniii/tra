import dotenv from 'dotenv';
import sql from 'mssql';

dotenv.config();

const port = process.env.DB_PORT ? Number(process.env.DB_PORT) : 1433;
const encrypt = (process.env.DB_ENCRYPT ?? 'false') === 'true';
const trustServerCertificate = (process.env.DB_TRUST_CERT ?? 'true') === 'true';

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER ?? '127.0.0.1',
  database: process.env.DB_DATABASE,
  port,
  options: {
    encrypt,
    trustServerCertificate,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let poolPromise;

export function getPool() {
  if (!poolPromise) {
    poolPromise = sql.connect(config);
  }
  return poolPromise;
}

export { sql };

