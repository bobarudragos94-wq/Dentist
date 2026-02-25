import { createHandler, json } from '../middleware/handler';
import { queryOne } from '../lib/db';
import { verifyPassword, generateToken } from '../lib/auth';

export const handler = createHandler({
  POST: async (event) => {
    const body = JSON.parse(event.body || '{}');
    if (!body.email || !body.password) {
      return json(400, { success: false, error: 'Email and password are required' });
    }

    const dentist = await queryOne(
      'SELECT * FROM dentists WHERE email = $1',
      [body.email.toLowerCase()]
    );
    if (!dentist) return json(401, { success: false, error: 'Invalid credentials' });

    const valid = await verifyPassword(body.password, dentist.password_hash);
    if (!valid) return json(401, { success: false, error: 'Invalid credentials' });

    const token = generateToken(dentist);
    const { password_hash, ...safe } = dentist;
    return json(200, { success: true, data: { token, dentist: safe } });
  },
});
