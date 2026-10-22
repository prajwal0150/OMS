import webpush from 'web-push';
import { env } from '../../../config/env';
import { logger } from '../../../utils/logger';
import { ApiError } from '../../../utils/ApiError';
import { pushSubscriptionRepository } from './pushSubscription.repository';
import type { PushSubscriptionInput } from './pushSubscription.repository';

/** Devices kept per account; the oldest are dropped beyond this. */
const MAX_DEVICES_PER_USER = 10;

export interface PushMessage {
  title: string;
  body?: string;
  /** Collapses repeats of the same notification on a device. */
  tag?: string;
  /** Opened when the notification is clicked. */
  url: string;
}

interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/**
 * Web Push delivery. Disabled unless VAPID keys are configured; every public
 * method is then a no-op (or a 503 for subscribe), so the rest of the
 * notification system never depends on it.
 */
export class PushService {
  private keys: VapidKeys | null = null;

  constructor() {
    if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
      this.configure({
        publicKey: env.VAPID_PUBLIC_KEY,
        privateKey: env.VAPID_PRIVATE_KEY,
        subject: env.VAPID_SUBJECT || 'mailto:admin@localhost',
      });
    }
  }

  /** Sets (or clears) the VAPID identity. Also used by tests. */
  configure(keys: VapidKeys | null): void {
    this.keys = keys;
    if (keys) webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  }

  get enabled(): boolean {
    return this.keys !== null;
  }

  get publicKey(): string | null {
    return this.keys?.publicKey ?? null;
  }

  async subscribe(userId: string, input: PushSubscriptionInput): Promise<void> {
    if (!this.enabled) throw new ApiError(503, 'Push notifications are not configured on this server');
    await pushSubscriptionRepository.upsertForUser(userId, input);
    if ((await pushSubscriptionRepository.countForUser(userId)) > MAX_DEVICES_PER_USER) {
      await pushSubscriptionRepository.trimForUser(userId, MAX_DEVICES_PER_USER);
    }
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await pushSubscriptionRepository.removeForUser(userId, endpoint);
  }

  /**
   * Sends one message per recipient to each of their devices. Never throws:
   * push is best effort, and the notification is already stored and streamed.
   * Devices the push service reports as gone (404 / 410) are forgotten.
   */
  async sendToUsers(messages: Map<string, PushMessage>): Promise<void> {
    if (!this.enabled || messages.size === 0) return;
    const subscriptions = await pushSubscriptionRepository.findForUsers([...messages.keys()]);
    await Promise.all(
      subscriptions.map(async (subscription) => {
        const message = messages.get(String(subscription.user));
        if (!message) return;
        try {
          await webpush.sendNotification(
            { endpoint: subscription.endpoint, keys: subscription.keys },
            JSON.stringify(message),
            { TTL: 24 * 60 * 60, urgency: 'normal' },
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await pushSubscriptionRepository.removeByEndpoint(subscription.endpoint);
          } else {
            logger.warn('Push delivery failed', { status });
          }
        }
      }),
    );
  }
}

export const pushService = new PushService();
