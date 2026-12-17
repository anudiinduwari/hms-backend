import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db.js';
import { authenticate, allow } from '../middleware/auth.js';
import { accessFor } from '../resources.js';

const r = Router();
const ROLES = ['admin', 'doctor', 'nurse', 'receptionist', 'lab', 'pharmacist', 'accountant'];

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: 'Too many attempts, try again in 15 minutes' }
});

r.post('/login', loginLimit, async (req, res, next) => {
  try {
    const { email, password } = z
      .object({ email: z.string().email('Invalid email'), password: z.string().min(1, 'Required') })
      .parse(req.body);
    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email.toLowerCase()]);
    const u = rows[0];
    if (!u || !(await bcrypt.compare(password, u.password_hash))) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }
    const user = { id: u.id, name: u.name, role: u.role };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user, access: accessFor(u.role) });
  } catch (e) {
    next(e);
  }
});

r.get('/me', authenticate, (req, res) => res.json({ user: req.user, access: accessFor(req.user.role) }));

const userSchema = z.object({
  name: z.string().trim().min(2, 'Too short').max(100),
  email: z.string().email('Invalid email'),
  password: z.string().regex(/^(?=.*[A-Za-z])(?=.*\d).{8,}$/, 'Min 8 characters with a letter and a number'),
  role: z.enum(ROLES)
});

r.get('/users', authenticate, allow([]), async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY id DESC');
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

r.post('/users', authenticate, allow([]), async (req, res, next) => {
  try {
    const d = userSchema.parse(req.body);
    const { rows } = await pool.query(
      'INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id,name,email,role',
      [d.name, d.email.toLowerCase(), await bcrypt.hash(d.password, 10), d.role]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    next(e);
  }
});

r.delete('/users/:id', authenticate, allow([]), async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot delete yourself' });
    await pool.query('DELETE FROM users WHERE id=$1', [req.params.id]);
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});

export default r;