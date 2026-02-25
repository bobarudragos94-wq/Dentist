import { createHandler, json } from '../middleware/handler';
import { query, queryOne } from '../lib/db';
import { generateAvailableSlots } from '@dentist/shared';

export const handler = createHandler({
  GET: async (event) => {
    const slug = event.queryStringParameters?.slug;
    if (!slug) return json(400, { success: false, error: 'Slug required' });

    const dentist = await queryOne(
      'SELECT id, clinic_name, slug, show_prices, phone, working_hours, buffer_minutes FROM dentists WHERE slug = $1',
      [slug]
    );
    if (!dentist) return json(404, { success: false, error: 'Dentist not found' });

    const procedures = await query(
      'SELECT id, name, duration_minutes, price_ron FROM procedures WHERE dentist_id = $1 AND is_active = true ORDER BY name',
      [dentist.id]
    );

    // Hide prices if setting is off
    const procData = procedures.map((p: any) => ({
      id: p.id,
      name: p.name,
      duration_minutes: p.duration_minutes,
      ...(dentist.show_prices ? { price_ron: parseFloat(p.price_ron) } : {}),
    }));

    return json(200, {
      success: true,
      data: {
        dentist: {
          id: dentist.id,
          clinic_name: dentist.clinic_name,
          slug: dentist.slug,
          show_prices: dentist.show_prices,
          phone: dentist.phone,
        },
        procedures: procData,
      },
    });
  },
});
