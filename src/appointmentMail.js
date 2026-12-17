import { pool } from './db.js';
import { sendMail, esc } from './mailer.js';

async function info(a) {
  const { rows } = await pool.query(
    'SELECT p.full_name AS pn, p.email AS pe, d.full_name AS dn FROM patients p, doctors d WHERE p.id=$1 AND d.id=$2',
    [a.patient_id, a.doctor_id]
  );
  return rows[0];
}

const body = (x, a, line) =>
  `<div style="font-family:Arial,sans-serif;max-width:480px">
     <h2 style="color:#1f5c4d">HMS Hospital</h2>
     <p>Dear ${esc(x.pn)},</p><p>${line}</p>
     <p><b>Doctor:</b> ${esc(x.dn)}<br><b>Date:</b> ${esc(a.appt_date)}<br><b>Time:</b> ${esc(String(a.appt_time).slice(0, 5))}</p>
   </div>`;

export async function afterCreate(a) {
  const x = await info(a);
  if (x?.pe) await sendMail({ to: x.pe, subject: 'Appointment confirmed', html: body(x, a, 'Your appointment is confirmed.') });
}

export async function afterUpdate(old, a) {
  const x = await info(a);
  if (!x?.pe) return;
  if (a.status === 'cancelled' && old.status !== 'cancelled') {
    await sendMail({ to: x.pe, subject: 'Appointment cancelled', html: body(x, a, 'Your appointment has been cancelled.') });
  } else if (old.appt_date !== a.appt_date || old.appt_time !== a.appt_time) {
    await sendMail({ to: x.pe, subject: 'Appointment rescheduled', html: body(x, a, 'Your appointment has been rescheduled.') });
  }
}