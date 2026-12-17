import { z } from 'zod';
import { afterCreate, afterUpdate } from './appointmentMail.js';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const time = z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM');
const phone = z.string().regex(/^(\+94|0)\d{9}$/, 'Enter a valid Sri Lankan phone number');
const email = z.string().email('Invalid email');
const name = z.string().trim().min(2, 'Too short').max(100, 'Too long');
const text = (max = 1000) => z.string().trim().max(max, 'Too long');
const id = z.coerce.number().int().positive();
const money = z.coerce.number().positive('Must be more than 0').max(10000000);
const o = (s) => s.nullish();
const notFuture = date.refine((d) => d <= new Date().toISOString().slice(0, 10), 'Cannot be in the future');
// one day of slack so Sri Lanka time (UTC+5:30) never blocks "today"
const notPast = date.refine(
  (d) => d >= new Date(Date.now() - 86400000).toISOString().slice(0, 10),
  'Cannot be in the past'
);

const ALL = ['doctor', 'nurse', 'receptionist', 'lab', 'pharmacist', 'accountant'];

export const resources = {
  departments: {
    table: 'departments', read: ALL, write: [],
    schema: z.object({ name, description: o(text()) })
  },
  doctors: {
    table: 'doctors', read: ALL, write: [],
    select: 'SELECT t.*, dp.name AS department_name FROM doctors t LEFT JOIN departments dp ON dp.id=t.department_id',
    schema: z.object({
      full_name: name, email: o(email), phone, specialization: name,
      department_id: o(id), schedule: o(text(200))
    })
  },
  patients: {
    table: 'patients', read: ALL, write: ['receptionist', 'nurse'],
    schema: z.object({
      full_name: name,
      nic: o(z.string().regex(/^(\d{9}[VvXx]|\d{12})$/, 'Invalid NIC')),
      dob: notFuture,
      gender: z.enum(['Female', 'Male', 'Other']),
      phone, email: o(email), address: o(text(300))
    })
  },
  appointments: {
    table: 'appointments', read: ['doctor', 'nurse', 'receptionist'], write: ['receptionist', 'doctor'],
    select: `SELECT t.*, p.full_name AS patient_name, d.full_name AS doctor_name
             FROM appointments t JOIN patients p ON p.id=t.patient_id JOIN doctors d ON d.id=t.doctor_id`,
    schema: z.object({
      patient_id: id, doctor_id: id, appt_date: notPast, appt_time: time,
      reason: o(text(300)), status: z.enum(['scheduled', 'completed', 'cancelled']).optional()
    }),
    afterCreate, afterUpdate
  },
  medical_records: {
    table: 'medical_records', read: ['doctor', 'nurse'], write: ['doctor'],
    select: `SELECT t.*, p.full_name AS patient_name, d.full_name AS doctor_name
             FROM medical_records t JOIN patients p ON p.id=t.patient_id LEFT JOIN doctors d ON d.id=t.doctor_id`,
    schema: z.object({
      patient_id: id, doctor_id: o(id), diagnosis: text(500).min(2, 'Required'),
      prescription: o(text()), treatment: o(text())
    })
  },
  lab_tests: {
    table: 'lab_tests', read: ['doctor', 'lab', 'nurse'], write: ['lab', 'doctor'],
    select: 'SELECT t.*, p.full_name AS patient_name FROM lab_tests t JOIN patients p ON p.id=t.patient_id',
    schema: z.object({
      patient_id: id, test_name: name,
      status: z.enum(['pending', 'collected', 'completed']).optional(), result: o(text())
    })
  },
  medicines: {
    table: 'medicines', read: ['pharmacist', 'doctor', 'nurse'], write: ['pharmacist'],
    schema: z.object({
      name, stock: z.coerce.number().int().min(0, 'Cannot be negative').max(1000000),
      unit_price: z.coerce.number().min(0).max(1000000), expiry: o(date)
    })
  },
  invoices: {
    table: 'invoices', read: ['accountant', 'receptionist'], write: ['accountant', 'receptionist'],
    select: 'SELECT t.*, p.full_name AS patient_name FROM invoices t JOIN patients p ON p.id=t.patient_id',
    schema: z.object({
      patient_id: id,
      category: z.enum(['Consultation', 'Laboratory', 'Pharmacy', 'Admission']),
      description: o(text(300)), amount: money,
      status: z.enum(['unpaid', 'paid']).optional(),
      method: o(z.enum(['cash', 'card', 'online']))
    })
  },
  employees: {
    table: 'employees', read: [], write: [],
    select: 'SELECT t.*, dp.name AS department_name FROM employees t LEFT JOIN departments dp ON dp.id=t.department_id',
    schema: z.object({ full_name: name, job_title: name, department_id: o(id), phone, hire_date: notFuture })
  }
};

export const accessFor = (role) =>
  Object.fromEntries([
    ...Object.entries(resources).map(([n, c]) => [
      n, { read: role === 'admin' || c.read.includes(role), write: role === 'admin' || c.write.includes(role) }
    ]),
    ['users', { read: role === 'admin', write: role === 'admin' }]
  ]);