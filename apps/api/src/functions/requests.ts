import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { query, queryOne, withTransaction } from '../lib/db';
import { generateAvailableSlots } from '@dentist/shared';
import { sendEmail, appointmentConfirmedEmail } from '../lib/email';

export const handler = createAuthHandler({
  GET: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const status = event.queryStringParameters?.status || 'PENDING';

    const requests = await query(
      `SELECT ar.*,
        json_build_object('id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone) as patient,
        json_build_object('id', pr.id, 'name', pr.name, 'duration_minutes', pr.duration_minutes, 'price_ron', pr.price_ron) as procedure
       FROM appointment_requests ar
       JOIN patients p ON ar.patient_id = p.id
       JOIN procedures pr ON ar.procedure_id = pr.id
       WHERE ar.dentist_id = $1 AND ar.status = $2
       ORDER BY ar.created_at DESC`,
      [dentistId, status]
    );

    return json(200, { success: true, data: requests });
  },
  POST: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');
    const { request_id, action } = body;

    if (!request_id || !['approve', 'reject'].includes(action)) {
      return json(400, { success: false, error: 'request_id and action (approve/reject) required' });
    }

    const request = await queryOne(
      `SELECT ar.*, p.email as patient_email, p.first_name, p.last_name,
        pr.duration_minutes, pr.name as procedure_name
       FROM appointment_requests ar
       JOIN patients p ON ar.patient_id = p.id
       JOIN procedures pr ON ar.procedure_id = pr.id
       WHERE ar.id = $1 AND ar.dentist_id = $2 AND ar.status = 'PENDING'`,
      [request_id, dentistId]
    );

    if (!request) return json(404, { success: false, error: 'Request not found or already processed' });

    if (action === 'reject') {
      await queryOne(
        `UPDATE appointment_requests SET status = 'REJECTED', rejection_reason = $1, updated_at = NOW() WHERE id = $2`,
        [body.reason || null, request_id]
      );
      return json(200, { success: true, message: 'Request rejected' });
    }

    // Approve
    const date = body.date || request.requested_date;
    const startTime = body.start_time || request.requested_start_time;
    const dateStr = typeof date === 'object' ? date.toISOString().split('T')[0] : date;
    const startStr = typeof startTime === 'object' ? startTime.slice(0, 5) : startTime.slice(0, 5);

    // Calculate end time
    const [h, m] = startStr.split(':').map(Number);
    const endMinutes = h * 60 + m + request.duration_minutes;
    const endStr = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;

    // Re-check overlap
    const dentist = await queryOne('SELECT working_hours, buffer_minutes, clinic_name FROM dentists WHERE id = $1', [dentistId]);
    const existingAppointments = await query(
      `SELECT date::text, start_time::text, end_time::text FROM appointments
       WHERE dentist_id = $1 AND date = $2 AND status NOT IN ('CANCELLED')`,
      [dentistId, dateStr]
    );
    const formatted = existingAppointments.map((a: any) => ({
      date: a.date,
      start_time: a.start_time.slice(0, 5),
      end_time: a.end_time.slice(0, 5),
    }));

    const slots = generateAvailableSlots(dateStr, dentist.working_hours, request.duration_minutes, formatted, dentist.buffer_minutes);
    const slotValid = slots.some(s => s.start_time === startStr);
    if (!slotValid) {
      return json(409, { success: false, error: 'Time slot is no longer available' });
    }

    const appointment = await withTransaction(async (client) => {
      await client.query(
        `UPDATE appointment_requests SET status = 'APPROVED', updated_at = NOW() WHERE id = $1`,
        [request_id]
      );

      const appt = (await client.query(
        `INSERT INTO appointments (dentist_id, patient_id, procedure_id, appointment_request_id, date, start_time, end_time)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [dentistId, request.patient_id, request.procedure_id, request_id, dateStr, startStr, endStr]
      )).rows[0];

      return appt;
    });

    // Send confirmation email
    try {
      const emailTemplate = appointmentConfirmedEmail(
        `${request.first_name} ${request.last_name}`,
        dentist.clinic_name,
        dateStr,
        startStr
      );
      await sendEmail({ ...emailTemplate, to: request.patient_email });
    } catch (e) {
      console.error('[requests] Failed to send confirmation email:', e);
    }

    return json(200, { success: true, data: appointment, message: 'Appointment approved' });
  },
});
