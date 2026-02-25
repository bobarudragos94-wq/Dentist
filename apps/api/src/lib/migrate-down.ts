import { getPool } from './db';

async function migrateDown() {
  const pool = getPool();
  const client = await pool.connect();

  try {
    console.log('Dropping all tables...');
    await client.query(`
      DROP TABLE IF EXISTS reminders CASCADE;
      DROP TABLE IF EXISTS attachments CASCADE;
      DROP TABLE IF EXISTS appointments CASCADE;
      DROP TABLE IF EXISTS appointment_requests CASCADE;
      DROP TABLE IF EXISTS procedures CASCADE;
      DROP TABLE IF EXISTS patients CASCADE;
      DROP TABLE IF EXISTS dentist_push_subscriptions CASCADE;
      DROP TABLE IF EXISTS dentists CASCADE;
      DROP TABLE IF EXISTS migrations CASCADE;
    `);
    console.log('All tables dropped');
  } catch (error) {
    console.error('Migration down failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrateDown();
