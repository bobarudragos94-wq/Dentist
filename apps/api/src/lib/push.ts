import webPush from 'web-push';
import { query } from './db';
import { DentistPushSubscription } from '@dentist/shared';

let configured = false;

function ensureConfigured(): boolean {
  if (configured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const email = process.env.VAPID_EMAIL || 'mailto:admin@dentist.app';

  if (!publicKey || !privateKey) {
    console.warn('[push] VAPID keys not configured. Push notifications disabled.');
    return false;
  }

  webPush.setVapidDetails(email, publicKey, privateKey);
  configured = true;
  return true;
}

export async function sendPushNotification(
  dentistId: string,
  payload: { title: string; body: string; url?: string }
): Promise<{ sent: number; failed: number }> {
  if (!ensureConfigured()) {
    console.log('[push] Skipping push - VAPID not configured');
    return { sent: 0, failed: 0 };
  }

  const subscriptions = await query<DentistPushSubscription>(
    'SELECT * FROM dentist_push_subscriptions WHERE dentist_id = $1',
    [dentistId]
  );

  let sent = 0;
  let failed = 0;

  for (const sub of subscriptions) {
    try {
      await webPush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload)
      );
      sent++;
    } catch (error: any) {
      console.error(`[push] Failed to send to ${sub.endpoint}:`, error.message);
      // Remove invalid subscriptions (410 Gone or 404)
      if (error.statusCode === 410 || error.statusCode === 404) {
        await query('DELETE FROM dentist_push_subscriptions WHERE id = $1', [sub.id]);
        console.log(`[push] Removed stale subscription ${sub.id}`);
      }
      failed++;
    }
  }

  return { sent, failed };
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || null;
}
