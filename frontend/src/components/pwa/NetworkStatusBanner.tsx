import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

/**
 * Thin, app-wide notice while the device is offline. Changes cannot be saved
 * without the server, so the banner says so rather than letting a form fail
 * silently.
 */
export function NetworkStatusBanner() {
  const online = useOnlineStatus();
  return (
    <AnimatePresence>
      {!online && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="print:hidden fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-secondary px-3 py-1.5 text-xs text-white"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden />
          <span>You are offline. Saved public pages still open; changes cannot be saved until you reconnect.</span>
          <Link to="/offline" className="underline underline-offset-2">
            Details
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default NetworkStatusBanner;
