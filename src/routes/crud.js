import { Router } from 'express';
import { pool } from '../db.js';
import { authenticate, allow } from '../middleware/auth.js';

export function crud(cfg) {
  const r = Router();
  const base = cfg.select || `SELECT t.* FROM ${cfg.table} t`;
  r.use(authenticate);

  r.get('/', allow(cfg.read), async (_req, res, next) => {
    try {
      res.json((await pool.query(`${base} ORDER BY t.id DESC LIMIT 500`)).rows);
    } catch (e) { next(e); }
  });

  r.post('/', allow(cfg.write), async (req, res, next) => {
    try {
      const data = cfg.schema.parse(req.body); // unknown fields are stripped
      const keys = Object.keys(data);
      const { rows } = await pool.query(
        `INSERT INTO ${cfg.table} (${keys.join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
        keys.map((k) => data[k])
      );
      cfg.afterCreate?.(rows[0]).catch(console.error);
      res.status(201).json(rows[0]);
    } catch (e) { next(e); }
  });

  r.patch('/:id', allow(cfg.write), async (req, res, next) => {
    try {
      const data = cfg.schema.partial().parse(req.body);
      const keys = Object.keys(data);
      if (!keys.length) return res.status(400).json({ error: 'Nothing to update' });
      const old = (await pool.query(`SELECT * FROM ${cfg.table} WHERE id=$1`, [req.params.id])).rows[0];
      if (!old) return res.status(404).json({ error: 'Not found' });
      const { rows } = await pool.query(
        `UPDATE ${cfg.table} SET ${keys.map((k, i) => `${k}=$${i + 1}`).join(',')} WHERE id=$${keys.length + 1} RETURNING *`,
        [...keys.map((k) => data[k]), req.params.id]
      );
      cfg.afterUpdate?.(old, rows[0]).catch(console.error);
      res.json(rows[0]);
    } catch (e) { next(e); }
  });

  r.delete('/:id', allow([]), async (req, res, next) => {
    try {
      await pool.query(`DELETE FROM ${cfg.table} WHERE id=$1`, [req.params.id]);
      res.status(204).end();
    } catch (e) { next(e); }
  });

  return r;
}