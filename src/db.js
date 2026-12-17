import pg from 'pg';

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS patients (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      dob DATE,
      phone TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}