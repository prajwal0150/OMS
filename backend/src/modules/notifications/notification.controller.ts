import type { Request, Response } from 'express';
import { ApiResponder } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { ApiError } from '../../utils/ApiError';
import { notificationService } from './notification.service';
import { notificationBus } from './notification.events';
import { pushService } from './push/push.service';

/** Keeps proxies (Render, Netlify, corporate) from closing an idle stream. */
const HEARTBEAT_MS = 25_000;
/**
 * A stream outlives the 15 minute access token it was opened with. Closing it
 * periodically makes the client reconnect with a fresh token, so a signed-out
 * or deactivated account stops receiving within this window.
 */
const MAX_STREAM_MS = 10 * 60_000;

const sse = (event: string, data: unknown): string =>
  `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

const requireUserId = (req: Request): string => {
  if (!req.user) throw ApiError.unauthorized();
  return req.user.id;
};

export const notificationController = {
  /** Whether push is available, and the key the browser subscribes with. */
  pushConfig: asyncHandler(async (_req: Request, res: Response) =>
    ApiResponder.success(
      res,
      { enabled: pushService.enabled, publicKey: pushService.publicKey },
      'Push configuration retrieved',
    ),
  ),

  pushSubscribe: asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as { endpoint: string; keys: { p256dh: string; auth: string } };
    await pushService.subscribe(requireUserId(req), {
      endpoint: body.endpoint,
      keys: body.keys,
      userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300),
    });
    return ApiResponder.success(res, null, 'Push notifications enabled on this device', 201);
  }),

  pushUnsubscribe: asyncHandler(async (req: Request, res: Response) => {
    await pushService.unsubscribe(requireUserId(req), String((req.body as { endpoint: string }).endpoint));
    return ApiResponder.success(res, null, 'Push notifications disabled on this device');
  }),

  /**
   * Server-Sent Events stream of the caller's new notifications. Read with
   * fetch (not EventSource) so the access token travels in the Authorization
   * header rather than in the URL, where logs would keep it.
   */
  stream: asyncHandler(async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const unread = await notificationService.unreadCount(userId);

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    // `no-transform` also stops the compression middleware buffering events.
    res.setHeader('Cache-Control', 'no-store, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(sse('ready', { unread }));

    const unsubscribe = notificationBus.subscribe(userId, (notification) => {
      res.write(sse('notification', notification));
    });
    const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
    const lifetime = setTimeout(() => res.end(), MAX_STREAM_MS);

    req.on('close', () => {
      unsubscribe();
      clearInterval(heartbeat);
      clearTimeout(lifetime);
    });
  }),

  list: asyncHandler(async (req, res: Response) => {
    const { items, meta } = await notificationService.list(
      requireUserId(req),
      req.query as Record<string, unknown>,
    );
    return ApiResponder.success(res, items, 'Notifications retrieved', 200, { pagination: meta });
  }),

  unreadCount: asyncHandler(async (req, res: Response) => {
    const count = await notificationService.unreadCount(requireUserId(req));
    return ApiResponder.success(res, { unread: count }, 'Unread notifications retrieved');
  }),

  markRead: asyncHandler(async (req, res: Response) => {
    const updated = await notificationService.markRead(
      requireUserId(req),
      String(req.params.id),
    );
    if (!updated) throw ApiError.notFound('Notification not found');
    return ApiResponder.success(res, { read: true }, 'Notification marked as read');
  }),

  markAllRead: asyncHandler(async (req, res: Response) => {
    const count = await notificationService.markAllRead(requireUserId(req));
    return ApiResponder.success(res, { updated: count }, 'All notifications marked as read');
  }),

  remove: asyncHandler(async (req, res: Response) => {
    await notificationService.remove(requireUserId(req), String(req.params.id));
    return ApiResponder.success(res, null, 'Notification deleted');
  }),
};
