import { useCallback, useEffect, useState } from 'react';

/** Chromium's install event; not in the DOM lib typings. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallState =
  /** Running as the installed app: never offer installation. */
  | 'installed'
  /** The browser can show its native install dialog. */
  | 'available'
  /** iPhone / iPad Safari: installation is manual, via Share → Add to Home Screen. */
  | 'ios'
  /** The browser offers no install path (or it was already declined this visit). */
  | 'unsupported';

const isStandalone = (): boolean =>
  window.matchMedia('(display-mode: standalone)').matches ||
  // iOS Safari exposes this non-standard flag instead of the media query.
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIosSafari = (): boolean => {
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  // Other iOS browsers (CriOS, FxiOS, EdgiOS) cannot add to the home screen.
  return iOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
};

/*
 * `beforeinstallprompt` can fire before React mounts, so the event is caught
 * at module load and handed to whichever component asks for it.
 */
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

const currentState = (): InstallState => {
  if (isStandalone()) return 'installed';
  if (deferredPrompt) return 'available';
  if (isIosSafari()) return 'ios';
  return 'unsupported';
};

/**
 * Installation status plus an `install()` action. `install()` opens the
 * browser's own dialog; the result is what the user chose there, never assumed.
 */
export function useInstallPrompt() {
  const [state, setState] = useState<InstallState>(() =>
    typeof window === 'undefined' ? 'unsupported' : currentState(),
  );

  useEffect(() => {
    const update = () => setState(currentState());
    listeners.add(update);
    const media = window.matchMedia('(display-mode: standalone)');
    media.addEventListener('change', update);
    update();
    return () => {
      listeners.delete(update);
      media.removeEventListener('change', update);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const event = deferredPrompt;
    if (!event) return 'unavailable';
    await event.prompt();
    const { outcome } = await event.userChoice;
    // A prompt event can only be used once.
    deferredPrompt = null;
    notify();
    return outcome;
  }, []);

  return { state, install };
}

export default useInstallPrompt;
