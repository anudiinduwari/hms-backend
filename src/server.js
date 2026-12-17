import bcrypt from 'bcryptjs';
import { app } from './app.js';
import { initDb, pool } from './db.js';

const port = process.env.PORT || 4000;

async function seedAdmin() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pass } = process.env;
  if (!email || !pass) return console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set, skipping admin seed');
  const { rows } = await pool.query('SELECT 1 FROM users LIMIT 1');
  if (rows.length) return;
  await pool.query('INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4)', [
    'Administrator', email.toLowerCase(), await bcrypt.hash(pass, 10), 'admin'
  ]);
  console.log('Admin user created');
}

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is required');
    process.exit(1);
  }
  for (let i = 1; i <= 10; i++) {
    try {
      await initDb();
      await seedAdmin();
      break;
    } catch (e) {
      console.log(`DB not ready (attempt ${i}/10): ${e.message}`);
      if (i === 10) process.exit(1);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  app.listen(port, () => console.log(`HMS backend listening on ${port}`));
}

start();