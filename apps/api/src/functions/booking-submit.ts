import { createHandler, json } from '../middleware/handler';
import { query, queryOne, withTransaction } from '../lib/db';
import { validateBookingRequest, generateAvailableSlots } from '@dentist/shared';
import { sendEmail, appointmentRequestReceivedEmail } from '../lib/email';

export const handler = createHandler({
  POST: async (event) => {
    const body = JSON.parse(event.body || '{}');
    const errors = validateBookingRequest(body);
    if (errors.length > 0) return json(400, { success: false, error: errors.join(', ') });

    const dentistId = body.dentist_id;
    if (!dentistId) return json(400, { success: false, error: 'dentist_id is required' });

    const dentist = await queryOne(
      'SELECT id, clinic_name, phone, working_hours, buffer_minutes FROM dentists WHERE id = $1',
      [dentistId]
    );
    if (!dentist) return json(404, { success: false, error: 'Dentist not found' });

    const procedure = await queryOne(
      'SELECT id, duration_minutes FROM procedures WHERE id = $1 AND dentist_id = $2 AND is_active = true',
      [body.procedure_id, dentistId]
    );
    if (!procedure) return json(404, { success: false, error: 'Procedure not found' });

    // Verify slot is available
    const existingAppointments = await query(
      `SELECT date::text, start_time::text, end_time::text FROM appointments
       WHERE dentist_id = $1 AND date = $2 AND status NOT IN ('CANCELLED')`,
      [dentistId, body.requested_date]
    );
    const formatted = existingAppointments.map((a: any) => ({
      date: a.date,
      start_time: a.start_time.slice(0, 5),
      end_time: a.end_time.slice(0, 5),
    }));

    const slots = generateAvailableSlots(
      body.requested_date,
      dentist.working_hours,
      procedure.duration_minutes,
      formatted,
      dentist.buffer_minutes
    );

    const slotAvailable = slots.some(s => s.start_time === body.requested_start_time);
    if (!slotAvailable) {
      return json(409, { success: false, error: 'Selected time slot is no longer available' });
    }

    const result = await withTransaction(async (client) => {
      // Find or create patient
      let patient = (await client.query(
        'SELECT id FROM patients WHERE dentist_id = $1 AND LOWER(email) = LOWER($2)',
        [dentistId, body.email]
      )).rows[0];

      if (!patient) {
        patient = (await client.query(
          `INSERT INTO patients (dentist_id, first_name, last_name, email, phone)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [dentistId, body.first_name.trim(), body.last_name.trim(), body.email.trim(), body.phone.trim()]
        )).rows[0];
      } else {
        // Update name/phone in case they changed
        await client.query(
          'UPDATE patients SET first_name = $1, last_name = $2, phone = $3, updated_at = NOW() WHERE id = $4',
          [body.first_name.trim(), body.last_name.trim(), body.phone.trim(), patient.id]
        );
      }

      // Create appointment request
      const request = (await client.query(
        `INSERT INTO appointment_requests (dentist_id, patient_id, procedure_id, requested_date, requested_start_time, notes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [dentistId, patient.id, body.procedure_id, body.requested_date, body.requested_start_time, body.notes || null]
      )).rows[0];

      return request;
    });

    // Send email notification
    try {
      const emailTemplate = appointmentRequestReceivedEmail(
        `${body.first_name} ${body.last_name}`,
        dentist.clinic_name,
        dentist.phone
      );
      await sendEmail({ ...emailTemplate, to: body.email });
    } catch (e) {
      console.error('[booking] Failed to send email:', e);
    }

    return json(201, { success: true, data: result, message: 'Cererea de programare a fost trimisă!' });
  },
});
