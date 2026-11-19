import apiClient, { unwrap } from '../../../services/api/apiClient';

/**
 * Web Push on this device: the subscription lives in the browser's push
 * manager (tied to the service worker) and is registered with the API for the
 * signed-in account.
 */
interface PushConfig {
  enabled: boolean;
  publicKey: string | null;
}

export const pushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

/** The active service worker registration, if the app installed one. */
const registration = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!pushSupported()) return null;
  // The worker is only registered in production builds (see vite.config.ts).
  return (await navigator.serviceWorker.getRegistration()) ?? null;
};

/** VAPID keys are base64url; the push manager wants raw bytes. */
const toBytes = (base64url: string): Uint8Array<ArrayBuffer> => {
  const padded = `${base64url}${'='.repeat((4 - (base64url.length % 4)) % 4)}`
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
};

export const fetchPushConfig = async (): Promise<PushConfig> =>
  unwrap(await apiClient.get<{ data: PushConfig }>('/notifications/push/config'));

/** True when this device can use push for this server (supported, worker registered, keys configured). */
export const pushAvailable = async (): Promise<boolean> => {
  if (!(await registration())) return false;
  try {
    return (await fetchPushConfig()).enabled;
  } catch {
    return false;
  }
};

export const currentPushSubscription = async (): Promise<PushSubscription | null> =>
  (await registration())?.pushManager.getSubscription() ?? null;

/**
 * Subscribes this device. Call only from a user action: it triggers the
 * browser's permission prompt when permission has not been decided yet.
 */
export async function subscribeToPush(): Promise<'subscribed' | 'denied' | 'unavailable'> {
  const reg = await registration();
  if (!reg) return 'unavailable';
  const config = await fetchPushConfig();
  if (!config.enabled || !config.publicKey) return 'unavailable';

  const permission =
    Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') return 'denied';

  const subscription =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(config.publicKey) }));
  await apiClient.post('/notifications/push/subscriptions', subscription.toJSON());
  return 'subscribed';
}

/**
 * Stops push on this device: tells the API (while still signed in) and drops
 * the browser subscription. Safe to call when nothing is subscribed.
 */
export async function unsubscribeFromPush(): Promise<void> {
  const subscription = await currentPushSubscription().catch(() => null);
  if (!subscription) return;
  await apiClient
    .delete('/notifications/push/subscriptions', { data: { endpoint: subscription.endpoint } })
    .catch(() => undefined);
  await subscription.unsubscribe().catch(() => false);
}
