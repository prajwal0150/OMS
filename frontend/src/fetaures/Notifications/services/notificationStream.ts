import apiClient, { API_BASE_URL, tokenStorage } from '../../../services/api/apiClient';
import type { NotificationItem } from '../../../types';

export interface NotificationStreamHandlers {
  onReady: (unread: number) => void;
  onNotification: (notification: NotificationItem) => void;
}

const MIN_RETRY_MS = 2_000;
const MAX_RETRY_MS = 60_000;

/** Splits a Server-Sent Events buffer into complete events. */
const parseEvents = (buffer: string): { events: Array<{ event: string; data: string }>; rest: string } => {
  const blocks = buffer.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events = blocks
    .map((block) => {
      let event = 'message';
      const data: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data.push(line.slice(5).trim());
      }
      return { event, data: data.join('\n') };
    })
    .filter((entry) => entry.data.length > 0);
  return { events, rest };
};

/**
 * Opens the authenticated notification stream and keeps it open: it
 * reconnects with backoff, pauses while offline, and refreshes an expired
 * access token through the Axios client before trying again. Returns a
 * function that closes it for good.
 *
 * `fetch` is used instead of EventSource so the token goes in the
 * Authorization header, never in the URL.
 */
export function openNotificationStream(handlers: NotificationStreamHandlers): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retryMs = MIN_RETRY_MS;
  let retryTimer: number | undefined;

  const scheduleRetry = () => {
    if (stopped) return;
    window.clearTimeout(retryTimer);
    retryTimer = window.setTimeout(() => void connect(), retryMs);
    retryMs = Math.min(MAX_RETRY_MS, retryMs * 2);
  };

  const connect = async (): Promise<void> => {
    if (stopped) return;
    if (!navigator.onLine) return; // resumed by the `online` listener
    const token = tokenStorage.getAccess();
    if (!token) return; // signed out

    controller = new AbortController();
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
        signal: controller.signal,
        cache: 'no-store',
      });

      if (response.status === 401) {
        // Let the Axios interceptor refresh the token (or end the session).
        await apiClient.get('/notifications/unread-count').catch(() => undefined);
        if (tokenStorage.getAccess()) scheduleRetry();
        return;
      }
      if (!response.ok || !response.body) {
        scheduleRetry();
        return;
      }

      retryMs = MIN_RETRY_MS;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseEvents(buffer);
        buffer = parsed.rest;
        for (const { event, data } of parsed.events) {
          try {
            const payload = JSON.parse(data) as unknown;
            if (event === 'ready') handlers.onReady(Number((payload as { unread?: number }).unread ?? 0));
            if (event === 'notification') handlers.onNotification(payload as NotificationItem);
          } catch {
            // ignore a malformed event rather than dropping the stream
          }
        }
      }
      // The server closes streams periodically; reconnect straight away.
      if (!stopped) {
        retryMs = MIN_RETRY_MS;
        void connect();
      }
    } catch {
      if (!controller?.signal.aborted) scheduleRetry();
    }
  };

  const onOnline = () => {
    retryMs = MIN_RETRY_MS;
    void connect();
  };
  const onOffline = () => controller?.abort();
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  void connect();

  return () => {
    stopped = true;
    window.clearTimeout(retryTimer);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    controller?.abort();
  };
}
