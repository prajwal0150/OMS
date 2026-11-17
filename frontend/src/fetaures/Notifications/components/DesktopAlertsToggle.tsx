import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BellOff, BellRing } from 'lucide-react';
import { Button } from '../../../components/ui';
import {
  desktopAlertsEnabled,
  desktopAlertsSupported,
  disableDesktopAlerts,
  enableDesktopAlerts,
} from '../utils/desktopAlerts';
import {
  currentPushSubscription,
  pushAvailable,
  subscribeToPush,
  unsubscribeFromPush,
} from '../services/pushSubscription';
import { normalizeApiError } from '../../../services/api/apiClient';

type AlertMode = 'push' | 'page' | 'off';

/**
 * Opt-in for alerts outside the page. Uses Web Push when the server has it
 * configured and this browser supports it (alerts arrive even with the app
 * closed); otherwise falls back to alerts while a tab is open. The browser's
 * permission prompt only ever appears after this button is pressed.
 */
export function DesktopAlertsToggle() {
  const [mode, setMode] = useState<AlertMode>(() => (desktopAlertsEnabled() ? 'page' : 'off'));
  const [canPush, setCanPush] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const available = await pushAvailable();
      const subscribed = available && (await currentPushSubscription()) !== null;
      if (cancelled) return;
      setCanPush(available);
      if (subscribed) setMode('push');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!desktopAlertsSupported()) return null;

  const enable = async () => {
    if (canPush) {
      const result = await subscribeToPush();
      if (result === 'subscribed') {
        // Push already covers background tabs; avoid showing everything twice.
        disableDesktopAlerts();
        setMode('push');
        toast.success('Push notifications are on for this device.');
        return;
      }
      if (result === 'denied') {
        toast.error('Notifications are blocked for this site. Allow them in your browser settings.');
        return;
      }
    }
    const permission = await enableDesktopAlerts();
    if (permission === 'granted') {
      setMode('page');
      toast.success('Desktop alerts are on while Heavenly Path is open.');
    } else if (permission === 'denied') {
      toast.error('Notifications are blocked for this site. Allow them in your browser settings.');
    }
  };

  const disable = async () => {
    await unsubscribeFromPush();
    disableDesktopAlerts();
    setMode('off');
  };

  const toggle = async () => {
    setBusy(true);
    try {
      await (mode === 'off' ? enable() : disable());
    } catch (error) {
      toast.error(normalizeApiError(error).message);
    } finally {
      setBusy(false);
    }
  };

  const label = mode === 'push' ? 'Push notifications on' : mode === 'page' ? 'Desktop alerts on' : 'Alerts off';

  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={() => void toggle()}
      loading={busy}
      aria-pressed={mode !== 'off'}
      leftIcon={mode === 'off' ? <BellOff className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
    >
      {label}
    </Button>
  );
}

export default DesktopAlertsToggle;
