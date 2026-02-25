import { createHandler, json } from '../middleware/handler';
import { query, queryOne } from '../lib/db';
import { generateAvailableSlots } from '@dentist/shared';

export const handler = createHandler({
  GET: async (event) => {
    const dentistId = event.queryStringParameters?.dentist_id;
    const procedureId = event.queryStringParameters?.procedure_id;
    const date = event.queryStringParameters?.date;

    if (!dentistId || !procedureId || !date) {
      return json(400, { success: false, error: 'dentist_id, procedure_id, and date are required' });
    }

    const dentist = await queryOne(
      'SELECT working_hours, buffer_minutes FROM dentists WHERE id = $1',
      [dentistId]
    );
    if (!dentist) return json(404, { success: false, error: 'Dentist not found' });

    const procedure = await queryOne(
      'SELECT duration_minutes FROM procedures WHERE id = $1 AND dentist_id = $2',
      [procedureId, dentistId]
    );
    if (!procedure) return json(404, { success: false, error: 'Procedure not found' });

    const existingAppointments = await query(
      `SELECT date::text, start_time::text, end_time::text FROM appointments
       WHERE dentist_id = $1 AND date = $2 AND status NOT IN ('CANCELLED')`,
      [dentistId, date]
    );

    // Format times (strip seconds)
    const formatted = existingAppointments.map((a: any) => ({
      date: a.date,
      start_time: a.start_time.slice(0, 5),
      end_time: a.end_time.slice(0, 5),
    }));

    const slots = generateAvailableSlots(
      date,
      dentist.working_hours,
      procedure.duration_minutes,
      formatted,
      dentist.buffer_minutes
    );

    return json(200, { success: true, data: slots });
  },
});
