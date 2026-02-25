import { createHandler, json } from '../middleware/handler';
import { query, queryOne } from '../lib/db';
import { hashPassword, generateToken } from '../lib/auth';
import { validateSignup } from '@dentist/shared';

function generateSlug(clinicName: string): string {
  return clinicName
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

export const handler = createHandler({
  POST: async (event) => {
    const body = JSON.parse(event.body || '{}');
    const errors = validateSignup(body);
    if (errors.length > 0) return json(400, { success: false, error: errors.join(', ') });

    const existing = await queryOne('SELECT id FROM dentists WHERE email = $1', [body.email.toLowerCase()]);
    if (existing) return json(409, { success: false, error: 'Email already registered' });

    let slug = generateSlug(body.clinic_name);
    const slugExists = await queryOne('SELECT id FROM dentists WHERE slug = $1', [slug]);
    if (slugExists) slug += '-' + Date.now().toString(36);

    const passwordHash = await hashPassword(body.password);
    const dentist = await queryOne(
      `INSERT INTO dentists (email, password_hash, clinic_name, phone, slug)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [body.email.toLowerCase(), passwordHash, body.clinic_name, body.phone || null, slug]
    );

    const token = generateToken(dentist);
    const { password_hash, ...safe } = dentist;
    return json(201, { success: true, data: { token, dentist: safe } });
  },
});
