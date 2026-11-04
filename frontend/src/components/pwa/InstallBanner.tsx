import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { InstallAppButton } from './InstallAppButton';

const DISMISSED_KEY = 'hps.installBanner.dismissedAt';
/** Ask again after a month, not on every visit. */
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

const wasDismissedRecently = (): boolean => {
  const raw = localStorage.getItem(DISMISSED_KEY);
  return raw !== null && Date.now() - Number(raw) < SNOOZE_MS;
};

/**
 * Dismissible install invitation for the public website. Hidden once
 * installed, where installation is unsupported, or for 30 days after the
 * visitor closes it.
 */
export function InstallBanner() {
  const { state } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(wasDismissedRecently);
  const reduceMotion = useReducedMotion();

  const visible = !dismissed && (state === 'available' || state === 'ios');

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setDismissed(true);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          aria-label="Install the app"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md items-center gap-3 rounded-lg border border-line bg-white p-3 shadow-lg sm:inset-x-auto sm:right-4"
        >
          <img src="/pwa-64x64.png" alt="" className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-secondary">Get the Heavenly Path app</p>
            <p className="text-xs text-muted">Quick access from your home screen, even on a weak connection.</p>
          </div>
          <InstallAppButton variant="primary" label="Install" />
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install suggestion"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export default InstallBanner;
