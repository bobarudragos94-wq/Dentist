import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { query, queryOne } from '../lib/db';

export const handler = createAuthHandler({
  GET: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const procedures = await query(
      'SELECT * FROM procedures WHERE dentist_id = $1 ORDER BY name',
      [dentistId]
    );
    return json(200, { success: true, data: procedures });
  },
  POST: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');

    if (!body.name?.trim()) return json(400, { success: false, error: 'Name is required' });
    if (!body.duration_minutes || body.duration_minutes < 5 || body.duration_minutes > 480) {
      return json(400, { success: false, error: 'Duration must be 5-480 minutes' });
    }
    if (body.price_ron === undefined || body.price_ron < 0 || body.price_ron > 100000) {
      return json(400, { success: false, error: 'Price must be 0-100000 RON' });
    }

    const procedure = await queryOne(
      `INSERT INTO procedures (dentist_id, name, duration_minutes, price_ron)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [dentistId, body.name.trim(), body.duration_minutes, body.price_ron]
    );

    return json(201, { success: true, data: procedure });
  },
  PUT: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');
    if (!body.id) return json(400, { success: false, error: 'Procedure ID required' });

    const procedure = await queryOne(
      `UPDATE procedures SET
        name = COALESCE($3, name),
        duration_minutes = COALESCE($4, duration_minutes),
        price_ron = COALESCE($5, price_ron),
        is_active = COALESCE($6, is_active),
        updated_at = NOW()
       WHERE id = $1 AND dentist_id = $2 RETURNING *`,
      [body.id, dentistId, body.name, body.duration_minutes, body.price_ron, body.is_active]
    );

    if (!procedure) return json(404, { success: false, error: 'Procedure not found' });
    return json(200, { success: true, data: procedure });
  },
});
