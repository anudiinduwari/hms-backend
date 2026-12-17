import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM patients ORDER BY id DESC LIMIT 100');
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { full_name, dob = null, phone = null } = req.body;
    if (!full_name || !full_name.trim()) {
      return res.status(400).json({ error: 'full_name is required' });
    }
    const { rows } = await pool.query(
      'INSERT INTO patients (full_name, dob, phone) VALUES ($1, $2, $3) RETURNING *',
      [full_name.trim(), dob, phone]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    next(e);
  }
});

export default router;