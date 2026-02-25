import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { query, queryOne } from '../lib/db';

export const handler = createAuthHandler({
  GET: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const dateFrom = event.queryStringParameters?.date_from;
    const dateTo = event.queryStringParameters?.date_to;
    const status = event.queryStringParameters?.status;

    let whereClause = 'WHERE a.dentist_id = $1';
    const params: any[] = [dentistId];

    if (dateFrom) {
      params.push(dateFrom);
      whereClause += ` AND a.date >= $${params.length}`;
    }
    if (dateTo) {
      params.push(dateTo);
      whereClause += ` AND a.date <= $${params.length}`;
    }
    if (status) {
      params.push(status);
      whereClause += ` AND a.status = $${params.length}`;
    }

    const appointments = await query(
      `SELECT a.*,
        json_build_object('id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone) as patient,
        json_build_object('id', pr.id, 'name', pr.name, 'duration_minutes', pr.duration_minutes, 'price_ron', pr.price_ron) as procedure
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN procedures pr ON a.procedure_id = pr.id
       ${whereClause}
       ORDER BY a.date, a.start_time`,
      params
    );

    return json(200, { success: true, data: appointments });
  },
  PATCH: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');

    if (!body.id) return json(400, { success: false, error: 'Appointment ID required' });
    if (!body.status) return json(400, { success: false, error: 'Status required' });

    const appointment = await queryOne(
      `UPDATE appointments SET status = $1, notes = COALESCE($2, notes), updated_at = NOW()
       WHERE id = $3 AND dentist_id = $4 RETURNING *`,
      [body.status, body.notes, body.id, dentistId]
    );

    if (!appointment) return json(404, { success: false, error: 'Appointment not found' });
    return json(200, { success: true, data: appointment });
  },
});
