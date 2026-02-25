import { getPool } from './db';
import { hashPassword } from './auth';

async function seed() {
  const pool = getPool();
  const client = await pool.connect();

  try {
    console.log('Seeding database...');

    // Create demo dentist
    const passwordHash = await hashPassword('password123');
    const dentistResult = await client.query(`
      INSERT INTO dentists (email, password_hash, clinic_name, phone, slug, show_prices)
      VALUES ('demo@dentpro.ro', $1, 'Cabinet Dr. Popescu', '+40721000000', 'dr-popescu', true)
      ON CONFLICT (email) DO UPDATE SET password_hash = $1
      RETURNING id
    `, [passwordHash]);
    const dentistId = dentistResult.rows[0].id;

    // Create procedures
    const procedures = [
      { name: 'Consultație', duration: 30, price: 150 },
      { name: 'Detartraj', duration: 45, price: 250 },
      { name: 'Plombare compozit', duration: 60, price: 350 },
      { name: 'Extracție simpla', duration: 30, price: 300 },
      { name: 'Albire profesională', duration: 90, price: 800 },
      { name: 'Coroană ceramică', duration: 60, price: 1500 },
      { name: 'Tratament de canal', duration: 90, price: 600 },
      { name: 'Igienizare profesională', duration: 60, price: 300 },
    ];

    for (const proc of procedures) {
      await client.query(`
        INSERT INTO procedures (dentist_id, name, duration_minutes, price_ron)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (dentist_id, LOWER(name)) DO UPDATE SET
          duration_minutes = $3, price_ron = $4
      `, [dentistId, proc.name, proc.duration, proc.price]);
    }

    // Create sample patients
    const patients = [
      { first: 'Maria', last: 'Ionescu', email: 'maria@example.com', phone: '+40722111111' },
      { first: 'Andrei', last: 'Popa', email: 'andrei@example.com', phone: '+40722222222' },
      { first: 'Elena', last: 'Dumitrescu', email: 'elena@example.com', phone: '+40722333333' },
    ];

    for (const p of patients) {
      await client.query(`
        INSERT INTO patients (dentist_id, first_name, last_name, email, phone)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT DO NOTHING
      `, [dentistId, p.first, p.last, p.email, p.phone]);
    }

    console.log('Seed complete!');
    console.log('Demo login: demo@dentpro.ro / password123');
    console.log('Public booking: /book/dr-popescu');
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
