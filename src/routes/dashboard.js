import { Router } from 'express';
import { pool } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const r = Router();
const rows = async (s) => (await pool.query(s)).rows;

r.get('/', authenticate, async (_req, res, next) => {
  try {
    const [[stats], revenue, appointments] = await Promise.all([
      rows(`SELECT
        (SELECT COUNT(*) FROM patients)::int AS patients,
        (SELECT COUNT(*) FROM appointments WHERE appt_date = CURRENT_DATE AND status='scheduled')::int AS today_appointments,
        (SELECT COALESCE(SUM(amount),0) FROM invoices WHERE status='paid') AS revenue,
        (SELECT COALESCE(SUM(amount),0) FROM invoices WHERE status='unpaid') AS outstanding,
        (SELECT COUNT(*) FROM lab_tests WHERE status <> 'completed')::int AS pending_lab,
        (SELECT COUNT(*) FROM medicines WHERE stock < 10 OR expiry < CURRENT_DATE + 30)::int AS pharmacy_alerts`),
      rows(`SELECT category, SUM(amount) AS total FROM invoices WHERE status='paid' GROUP BY category ORDER BY total DESC`),
      rows(`SELECT status, COUNT(*)::int AS count FROM appointments GROUP BY status`)
    ]);
    res.json({ stats, revenue, appointments });
  } catch (e) { next(e); }
});

export default r;