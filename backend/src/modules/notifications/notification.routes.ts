import { z } from 'zod';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validateBody, validateQuery } from '../../middleware/validate';
import { paginationSchema } from '../../shared/validation';
import { notificationController } from './notification.controller';

export const notificationListQuerySchema = paginationSchema.extend({
  isRead: z.enum(['true', 'false']).optional(),
  type: z.string().optional(),
});

/** A browser PushSubscription as produced by `subscription.toJSON()`. */
export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().startsWith('https://').max(1000),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().url().max(1000),
});

export const notificationRoutes = Router();

notificationRoutes.get(
  '/',
  authenticate,
  validateQuery(notificationListQuerySchema),
  notificationController.list,
);
notificationRoutes.get('/unread-count', authenticate, notificationController.unreadCount);
notificationRoutes.get('/stream', authenticate, notificationController.stream);
notificationRoutes.get('/push/config', authenticate, notificationController.pushConfig);
notificationRoutes.post(
  '/push/subscriptions',
  authenticate,
  validateBody(pushSubscriptionSchema),
  notificationController.pushSubscribe,
);
notificationRoutes.delete(
  '/push/subscriptions',
  authenticate,
  validateBody(pushUnsubscribeSchema),
  notificationController.pushUnsubscribe,
);
notificationRoutes.patch('/read-all', authenticate, notificationController.markAllRead);
notificationRoutes.patch('/:id/read', authenticate, notificationController.markRead);
notificationRoutes.delete('/:id', authenticate, notificationController.remove);

