/**
 * Cache Storage housekeeping for the service worker.
 *
 * The service worker never stores API responses that depend on who is signed
 * in (see `vite.config.ts`). Uploaded images are cached, though, and some of
 * them belong to members-only posts. When a session ends - sign-out, an
 * expired refresh token, or a different account signing in - that cache is
 * dropped so the next person on a shared device cannot read it back offline.
 *
 * Cache names must match the ones declared in vite.config.ts.
 */
export const UPLOADED_IMAGES_CACHE = 'hps-uploaded-images-v1';

export function clearPrivateCaches(): void {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  void window.caches.delete(UPLOADED_IMAGES_CACHE).catch(() => {
    // Best effort: a failure here must never block signing out.
  });
}
