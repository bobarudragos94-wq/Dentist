import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { queryOne } from '../lib/db';

export const handler = createAuthHandler({
  GET: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const dentist = await queryOne(
      'SELECT id, email, clinic_name, phone, slug, show_prices, working_hours, buffer_minutes, push_enabled, created_at, updated_at FROM dentists WHERE id = $1',
      [dentistId]
    );
    if (!dentist) return json(404, { success: false, error: 'Dentist not found' });
    return json(200, { success: true, data: dentist });
  },
});
