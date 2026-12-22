import { Pool } from 'pg';
export const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://iklim:iklim@localhost:5432/iklimtrace' });
