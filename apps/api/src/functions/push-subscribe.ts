import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { queryOne } from '../lib/db';
import { getVapidPublicKey, sendPushNotification } from '../lib/push';

export const handler = createAuthHandler({
  GET: async () => {
    const publicKey = getVapidPublicKey();
    return json(200, { success: true, data: { publicKey } });
  },
  POST: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');

    if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
      return json(400, { success: false, error: 'Invalid push subscription' });
    }

    await queryOne(
      `INSERT INTO dentist_push_subscriptions (dentist_id, endpoint, p256dh, auth, user_agent)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (dentist_id, endpoint) DO UPDATE SET p256dh = $3, auth = $4, user_agent = $5`,
      [dentistId, body.endpoint, body.keys.p256dh, body.keys.auth, body.userAgent || null]
    );

    return json(200, { success: true, message: 'Subscription saved' });
  },
});
