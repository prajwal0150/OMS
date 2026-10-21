import { EventEmitter } from 'node:events';

/**
 * In-process bus for realtime notification delivery.
 *
 * `NotificationService.notifyUsers` publishes every stored notification here;
 * open `/api/notifications/stream` connections subscribe for their own user.
 *
 * Scope: one API process. With several instances behind a load balancer, a
 * user connected to instance A would not hear a notification created on
 * instance B until their next page load - swap this for Redis pub/sub (or a
 * MongoDB change stream) before scaling out. Render runs a single instance.
 */
export interface NotificationEvent {
  recipient: string;
  notification: Record<string, unknown>;
}

class NotificationBus extends EventEmitter {
  publish(event: NotificationEvent): void {
    this.emit(`user:${event.recipient}`, event.notification);
  }

  subscribe(userId: string, listener: (notification: Record<string, unknown>) => void): () => void {
    const channel = `user:${userId}`;
    this.on(channel, listener);
    return () => {
      this.off(channel, listener);
    };
  }
}

export const notificationBus = new NotificationBus();
// Each open tab is one listener; the default cap of 10 would warn spuriously.
notificationBus.setMaxListeners(0);
