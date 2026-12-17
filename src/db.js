import pg from 'pg';

pg.types.setTypeParser(1082, (v) => v); // DATE as 'YYYY-MM-DD' string
pg.types.setTypeParser(1700, parseFloat); // NUMERIC as number

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, role TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY, name TEXT UNIQUE NOT NULL, description TEXT);
CREATE TABLE IF NOT EXISTS doctors (
  id SERIAL PRIMARY KEY, full_name TEXT NOT NULL, email TEXT, phone TEXT NOT NULL,
  specialization TEXT NOT NULL, department_id INT REFERENCES departments(id), schedule TEXT);
CREATE TABLE IF NOT EXISTS patients (
  id SERIAL PRIMARY KEY, full_name TEXT NOT NULL, dob DATE, phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE patients ADD COLUMN IF NOT EXISTS nic TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS address TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS patients_nic_key ON patients(nic);
CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  patient_id INT NOT NULL REFERENCES patients(id),
  doctor_id INT NOT NULL REFERENCES doctors(id),
  appt_date DATE NOT NULL, appt_time TIME NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled', reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS appt_slot
  ON appointments(doctor_id, appt_date, appt_time) WHERE status <> 'cancelled';
CREATE TABLE IF NOT EXISTS medical_records (
  id SERIAL PRIMARY KEY, patient_id INT NOT NULL REFERENCES patients(id),
  doctor_id INT REFERENCES doctors(id), diagnosis TEXT NOT NULL,
  prescription TEXT, treatment TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS lab_tests (
  id SERIAL PRIMARY KEY, patient_id INT NOT NULL REFERENCES patients(id),
  test_name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', result TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS medicines (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, stock INT NOT NULL DEFAULT 0,
  unit_price NUMERIC(10,2) NOT NULL, expiry DATE);
CREATE TABLE IF NOT EXISTS invoices (
  id SERIAL PRIMARY KEY, patient_id INT NOT NULL REFERENCES patients(id),
  category TEXT NOT NULL, description TEXT, amount NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid', method TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS employees (
  id SERIAL PRIMARY KEY, full_name TEXT NOT NULL, job_title TEXT NOT NULL,
  department_id INT REFERENCES departments(id), phone TEXT NOT NULL, hire_date DATE NOT NULL);
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY, user_id INT, action TEXT, path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
`;

export const initDb = () => pool.query(SCHEMA);