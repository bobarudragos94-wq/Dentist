import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { query, queryOne } from '../lib/db';

export const handler = createAuthHandler({
  GET: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const search = event.queryStringParameters?.search || '';
    const page = parseInt(event.queryStringParameters?.page || '1');
    const limit = Math.min(parseInt(event.queryStringParameters?.limit || '50'), 100);
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE dentist_id = $1';
    const params: any[] = [dentistId];

    if (search) {
      whereClause += ` AND (LOWER(first_name) LIKE $2 OR LOWER(last_name) LIKE $2 OR LOWER(email) LIKE $2 OR phone LIKE $2)`;
      params.push(`%${search.toLowerCase()}%`);
    }

    const countResult = await queryOne(`SELECT COUNT(*) as total FROM patients ${whereClause}`, params);
    const patients = await query(
      `SELECT * FROM patients ${whereClause} ORDER BY last_name, first_name LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    return json(200, { success: true, data: patients, total: parseInt(countResult.total), page, limit });
  },
  POST: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');

    if (!body.first_name?.trim() || !body.last_name?.trim() || !body.email?.trim() || !body.phone?.trim()) {
      return json(400, { success: false, error: 'First name, last name, email, and phone are required' });
    }

    const patient = await queryOne(
      `INSERT INTO patients (dentist_id, first_name, last_name, email, phone, notes)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [dentistId, body.first_name.trim(), body.last_name.trim(), body.email.trim(), body.phone.trim(), body.notes || null]
    );

    return json(201, { success: true, data: patient });
  },
});
