import type { NotificationItem } from '../../../types';

/**
 * Optional desktop alerts for new notifications while the tab is in the
 * background. Permission is only ever requested from an explicit click
 * (`enableDesktopAlerts`), never on page load.
 *
 * These are page notifications: they need the app open in some tab. Alerts
 * with the app fully closed would require Web Push (VAPID keys and a push
 * subscription), which this deployment does not use.
 */
const PREFERENCE_KEY = 'hps.desktopAlerts';

export const desktopAlertsSupported = (): boolean =>
  typeof window !== 'undefined' && 'Notification' in window;

export const desktopAlertsEnabled = (): boolean =>
  desktopAlertsSupported() &&
  Notification.permission === 'granted' &&
  localStorage.getItem(PREFERENCE_KEY) === 'on';

export async function enableDesktopAlerts(): Promise<NotificationPermission | 'unsupported'> {
  if (!desktopAlertsSupported()) return 'unsupported';
  const permission =
    Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission === 'granted') localStorage.setItem(PREFERENCE_KEY, 'on');
  return permission;
}

export function disableDesktopAlerts(): void {
  localStorage.setItem(PREFERENCE_KEY, 'off');
}

/** Shows a desktop alert when appropriate; returns true when one was shown. */
export function showDesktopAlert(notification: NotificationItem, onClick: () => void): boolean {
  if (!desktopAlertsEnabled() || document.visibilityState === 'visible') return false;
  const alert = new Notification(notification.title, {
    body: notification.message ?? undefined,
    icon: '/pwa-192x192.png',
    tag: notification._id,
  });
  alert.onclick = () => {
    window.focus();
    onClick();
    alert.close();
  };
  return true;
}
