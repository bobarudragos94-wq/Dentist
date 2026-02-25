import { getPool } from './db';

const MIGRATIONS = [
  {
    name: '001_initial',
    up: `
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

      CREATE TABLE IF NOT EXISTS dentists (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        clinic_name VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        slug VARCHAR(100) UNIQUE NOT NULL,
        show_prices BOOLEAN DEFAULT true,
        working_hours JSONB NOT NULL DEFAULT '{"monday":{"start":"09:00","end":"17:00"},"tuesday":{"start":"09:00","end":"17:00"},"wednesday":{"start":"09:00","end":"17:00"},"thursday":{"start":"09:00","end":"17:00"},"friday":{"start":"09:00","end":"17:00"},"saturday":null,"sunday":null}',
        buffer_minutes INTEGER DEFAULT 0,
        push_enabled BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS dentist_push_subscriptions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        dentist_id UUID NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
        endpoint TEXT NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_agent TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(dentist_id, endpoint)
      );

      CREATE TABLE IF NOT EXISTS patients (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        dentist_id UUID NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_patients_dentist ON patients(dentist_id);
      CREATE INDEX IF NOT EXISTS idx_patients_email ON patients(dentist_id, email);

      CREATE TABLE IF NOT EXISTS procedures (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        dentist_id UUID NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
        name VARCHAR(120) NOT NULL,
        duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 5 AND duration_minutes <= 480),
        price_ron NUMERIC(10,2) NOT NULL CHECK (price_ron >= 0 AND price_ron <= 100000),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(dentist_id, LOWER(name))
      );

      CREATE INDEX IF NOT EXISTS idx_procedures_dentist ON procedures(dentist_id);

      CREATE TABLE IF NOT EXISTS appointment_requests (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        dentist_id UUID NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
        patient_id UUID NOT NULL REFERENCES patients(id),
        procedure_id UUID NOT NULL REFERENCES procedures(id),
        requested_date DATE NOT NULL,
        requested_start_time TIME NOT NULL,
        notes TEXT,
        status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
        rejection_reason TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_requests_dentist ON appointment_requests(dentist_id);
      CREATE INDEX IF NOT EXISTS idx_requests_status ON appointment_requests(dentist_id, status);

      CREATE TABLE IF NOT EXISTS appointments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        dentist_id UUID NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
        patient_id UUID NOT NULL REFERENCES patients(id),
        procedure_id UUID NOT NULL REFERENCES procedures(id),
        appointment_request_id UUID REFERENCES appointment_requests(id),
        date DATE NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW')),
        notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_appointments_dentist ON appointments(dentist_id);
      CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(dentist_id, date);
      CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(dentist_id, status);

      CREATE TABLE IF NOT EXISTS attachments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        dentist_id UUID NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
        patient_id UUID NOT NULL REFERENCES patients(id),
        appointment_id UUID REFERENCES appointments(id),
        file_name VARCHAR(255) NOT NULL,
        file_type VARCHAR(100) NOT NULL,
        file_size INTEGER NOT NULL,
        storage_key TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_attachments_patient ON attachments(patient_id);

      CREATE TABLE IF NOT EXISTS reminders (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
        type VARCHAR(20) NOT NULL CHECK (type IN ('dentist_push', 'patient_email')),
        scheduled_for TIMESTAMPTZ NOT NULL,
        sent_at TIMESTAMPTZ,
        error TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(appointment_id, type)
      );

      CREATE INDEX IF NOT EXISTS idx_reminders_pending ON reminders(scheduled_for) WHERE sent_at IS NULL;

      CREATE TABLE IF NOT EXISTS migrations (
        name VARCHAR(255) PRIMARY KEY,
        executed_at TIMESTAMPTZ DEFAULT NOW()
      );
    `,
  },
];

async function migrate() {
  const pool = getPool();
  const client = await pool.connect();

  try {
    // Ensure migrations table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        name VARCHAR(255) PRIMARY KEY,
        executed_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    for (const migration of MIGRATIONS) {
      const exists = await client.query(
        'SELECT 1 FROM migrations WHERE name = $1',
        [migration.name]
      );

      if (exists.rows.length === 0) {
        console.log(`Running migration: ${migration.name}`);
        await client.query('BEGIN');
        await client.query(migration.up);
        await client.query('INSERT INTO migrations (name) VALUES ($1)', [migration.name]);
        await client.query('COMMIT');
        console.log(`Migration ${migration.name} completed`);
      } else {
        console.log(`Migration ${migration.name} already applied`);
      }
    }

    console.log('All migrations complete');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
