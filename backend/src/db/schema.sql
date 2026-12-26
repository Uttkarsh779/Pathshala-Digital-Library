-- The Paathshala Digital Library — PostgreSQL Schema

CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(60) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS library_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  library_name VARCHAR(160) NOT NULL DEFAULT 'The Paathshala Digital Library',
  director_name VARCHAR(120) NOT NULL DEFAULT 'Sudhanshu Kr. Ray',
  director_mobile VARCHAR(20) NOT NULL DEFAULT '9123446755',
  manager_name VARCHAR(120) NOT NULL DEFAULT 'Chandrabhushan Dubey',
  manager_mobile VARCHAR(20) NOT NULL DEFAULT '7909048221',
  address TEXT NOT NULL DEFAULT 'Keorhi, Kudra Parsathua Road 821108, Kaimur',
  total_seats INTEGER NOT NULL DEFAULT 50,
  seat_prefix VARCHAR(10) NOT NULL DEFAULT '',
  admission_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  receipt_prefix VARCHAR(20) NOT NULL DEFAULT 'PDL',
  whatsapp_reminder_template TEXT NOT NULL DEFAULT 'Hello {name}, this is a reminder from {libraryName}. Your library fee of Rs.{amount} for Seat {seatNo} ({shift}) is due on {dueDate}. Please pay at your earliest.',
  whatsapp_receipt_template TEXT NOT NULL DEFAULT 'Hello {name}, thank you for your payment of Rs.{amount} ({paymentMode}) for Seat {seatNo} at {libraryName}. Receipt No: {receiptNo}. Next Due Date: {dueDate}.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shifts (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL,
  start_time VARCHAR(20) NOT NULL,
  end_time VARCHAR(20) NOT NULL,
  default_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seats (
  id SERIAL PRIMARY KEY,
  seat_number VARCHAR(20) UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  seat_id INTEGER REFERENCES seats(id) ON DELETE SET NULL,
  shift_id INTEGER REFERENCES shifts(id) ON DELETE RESTRICT,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  address TEXT DEFAULT '',
  guardian_name VARCHAR(120) DEFAULT '',
  guardian_mobile VARCHAR(20) DEFAULT '',
  id_proof VARCHAR(80) DEFAULT '',
  admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
  fee_period VARCHAR(30) NOT NULL DEFAULT 'Monthly',
  fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  next_due_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent two active students from occupying the same seat in the same shift
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_seat_shift
  ON students (seat_id, shift_id)
  WHERE status = 'active' AND seat_id IS NOT NULL AND shift_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  receipt_no VARCHAR(40) UNIQUE NOT NULL,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  payment_type VARCHAR(20) NOT NULL DEFAULT 'seat_fee' CHECK (payment_type IN ('admission', 'seat_fee', 'other')),
  fee_period VARCHAR(40) NOT NULL DEFAULT 'Monthly',
  fee_month VARCHAR(60) DEFAULT '',
  period_start DATE,
  period_end DATE,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  payment_mode VARCHAR(20) NOT NULL DEFAULT 'Cash' CHECK (payment_mode IN ('Cash', 'UPI', 'Online')),
  transaction_ref VARCHAR(100) DEFAULT '',
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expense_categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  category_id INTEGER REFERENCES expense_categories(id) ON DELETE SET NULL,
  title VARCHAR(160) NOT NULL,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  payment_mode VARCHAR(20) NOT NULL DEFAULT 'Cash' CHECK (payment_mode IN ('Cash', 'UPI', 'Online')),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS enquiries (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  preferred_shift_id INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'converted', 'closed')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
