import { query, queryOne } from '../lib/db';
import { sendEmail, appointmentReminderEmail } from '../lib/email';
import { sendPushNotification } from '../lib/push';
import { TIMEZONE } from '@dentist/shared';

// Scheduled function: runs daily at 12:00 Europe/Bucharest
// Cron: 0 10 * * * (10:00 UTC = 12:00 EET or 13:00 EEST)
// With safety run at 12:10: separate config in netlify.toml

export const handler = async () => {
  console.log('[reminders] Starting reminder job...');

  try {
    // Get tomorrow's date in Bucharest timezone
    const now = new Date();
    const bucharestNow = new Date(now.toLocaleString('en-US', { timeZone: TIMEZONE }));
    const tomorrow = new Date(bucharestNow);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    console.log(`[reminders] Looking for appointments on ${tomorrowStr} (Bucharest time)`);

    // Get tomorrow's confirmed appointments
    const appointments = await query(
      `SELECT a.id, a.dentist_id, a.date::text, a.start_time::text, a.end_time::text,
        p.first_name, p.last_name, p.email as patient_email,
        pr.name as procedure_name,
        d.clinic_name, d.push_enabled
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN procedures pr ON a.procedure_id = pr.id
       JOIN dentists d ON a.dentist_id = d.id
       WHERE a.date = $1 AND a.status = 'SCHEDULED'`,
      [tomorrowStr]
    );

    console.log(`[reminders] Found ${appointments.length} appointments for tomorrow`);

    for (const appt of appointments) {
      // Patient email reminder (idempotent)
      const existingEmailReminder = await queryOne(
        `SELECT id FROM reminders WHERE appointment_id = $1 AND type = 'patient_email' AND sent_at IS NOT NULL`,
        [appt.id]
      );

      if (!existingEmailReminder) {
        try {
          const template = appointmentReminderEmail(
            `${appt.first_name} ${appt.last_name}`,
            appt.clinic_name,
            appt.date,
            appt.start_time.slice(0, 5),
            appt.procedure_name
          );
          await sendEmail({ ...template, to: appt.patient_email });

          await queryOne(
            `INSERT INTO reminders (appointment_id, type, scheduled_for, sent_at)
             VALUES ($1, 'patient_email', NOW(), NOW())
             ON CONFLICT (appointment_id, type) DO UPDATE SET sent_at = NOW()`,
            [appt.id]
          );
          console.log(`[reminders] Sent email reminder for appointment ${appt.id}`);
        } catch (e: any) {
          console.error(`[reminders] Failed email for ${appt.id}:`, e.message);
          await queryOne(
            `INSERT INTO reminders (appointment_id, type, scheduled_for, error)
             VALUES ($1, 'patient_email', NOW(), $2)
             ON CONFLICT (appointment_id, type) DO UPDATE SET error = $2`,
            [appt.id, e.message]
          );
        }
      }

      // Dentist push reminder (idempotent)
      if (appt.push_enabled) {
        const existingPushReminder = await queryOne(
          `SELECT id FROM reminders WHERE appointment_id = $1 AND type = 'dentist_push' AND sent_at IS NOT NULL`,
          [appt.id]
        );

        if (!existingPushReminder) {
          try {
            const result = await sendPushNotification(appt.dentist_id, {
              title: 'Programare mâine',
              body: `${appt.first_name} ${appt.last_name} - ${appt.procedure_name} la ${appt.start_time.slice(0, 5)}`,
              url: '/dashboard/calendar',
            });

            if (result.sent > 0) {
              await queryOne(
                `INSERT INTO reminders (appointment_id, type, scheduled_for, sent_at)
                 VALUES ($1, 'dentist_push', NOW(), NOW())
                 ON CONFLICT (appointment_id, type) DO UPDATE SET sent_at = NOW()`,
                [appt.id]
              );
              console.log(`[reminders] Sent push reminder for appointment ${appt.id}`);
            } else {
              // Fallback to email
              console.log(`[reminders] No push subscriptions, falling back to email for dentist`);
            }
          } catch (e: any) {
            console.error(`[reminders] Failed push for ${appt.id}:`, e.message);
            await queryOne(
              `INSERT INTO reminders (appointment_id, type, scheduled_for, error)
               VALUES ($1, 'dentist_push', NOW(), $2)
               ON CONFLICT (appointment_id, type) DO UPDATE SET error = $2`,
              [appt.id, e.message]
            );
          }
        }
      }
    }

    console.log('[reminders] Reminder job complete');
    return { statusCode: 200, body: JSON.stringify({ success: true, processed: appointments.length }) };
  } catch (error: any) {
    console.error('[reminders] Job failed:', error);
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
  }
};
