import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { sendPushNotification } from '../lib/push';

export const handler = createAuthHandler({
  POST: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;

    const result = await sendPushNotification(dentistId, {
      title: 'DentPro - Test',
      body: 'Notificările push funcționează corect! 🦷',
      url: '/dashboard',
    });

    if (result.sent === 0 && result.failed === 0) {
      return json(200, {
        success: true,
        message: 'No push subscriptions found. Enable notifications first.',
        data: result,
      });
    }

    return json(200, { success: true, message: `Push sent to ${result.sent} device(s)`, data: result });
  },
});
