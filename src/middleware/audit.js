import { pool } from '../db.js';

export function audit(req, res, next) {
  res.on('finish', () => {
    if (req.method !== 'GET' && res.statusCode < 400 && req.user) {
      pool
        .query('INSERT INTO audit_logs (user_id, action, path) VALUES ($1,$2,$3)', [
          req.user.id, req.method, req.originalUrl
        ])
        .catch(() => {});
    }
  });
  next();
}