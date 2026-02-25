import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { queryOne } from '../lib/db';
import { validateWorkingHours } from '@dentist/shared';

export const handler = createAuthHandler({
  GET: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const dentist = await queryOne(
      'SELECT id, email, clinic_name, phone, slug, show_prices, working_hours, buffer_minutes, push_enabled FROM dentists WHERE id = $1',
      [dentistId]
    );
    return json(200, { success: true, data: dentist });
  },
  PUT: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');

    const updates: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (body.clinic_name !== undefined) {
      updates.push(`clinic_name = $${idx++}`);
      values.push(body.clinic_name);
    }
    if (body.phone !== undefined) {
      updates.push(`phone = $${idx++}`);
      values.push(body.phone);
    }
    if (body.show_prices !== undefined) {
      updates.push(`show_prices = $${idx++}`);
      values.push(body.show_prices);
    }
    if (body.buffer_minutes !== undefined) {
      updates.push(`buffer_minutes = $${idx++}`);
      values.push(Math.max(0, Math.min(60, body.buffer_minutes)));
    }
    if (body.push_enabled !== undefined) {
      updates.push(`push_enabled = $${idx++}`);
      values.push(body.push_enabled);
    }
    if (body.working_hours !== undefined) {
      const whErrors = validateWorkingHours(body.working_hours);
      if (whErrors.length > 0) return json(400, { success: false, error: whErrors.join(', ') });
      updates.push(`working_hours = $${idx++}`);
      values.push(JSON.stringify(body.working_hours));
    }

    if (updates.length === 0) return json(400, { success: false, error: 'No fields to update' });

    updates.push(`updated_at = NOW()`);
    values.push(dentistId);

    const dentist = await queryOne(
      `UPDATE dentists SET ${updates.join(', ')} WHERE id = $${idx} RETURNING id, email, clinic_name, phone, slug, show_prices, working_hours, buffer_minutes, push_enabled`,
      values
    );

    return json(200, { success: true, data: dentist });
  },
});
