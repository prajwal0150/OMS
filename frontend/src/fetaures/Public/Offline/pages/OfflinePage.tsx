import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Image, Megaphone, Newspaper, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '../../../../components/ui';
import { OrganizationLogo } from '../../Layouts/components/OrganizationLogo';
import { useOnlineStatus } from '../../../../hooks/useOnlineStatus';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api';

const SAVED_PAGES = [
  { to: '/', label: 'Home', icon: Newspaper },
  { to: '/activities', label: 'Activities and events', icon: Newspaper },
  { to: '/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/gallery', label: 'Gallery', icon: Image },
];

/**
 * Offline explanation page. Public pages visited before remain readable from
 * the device's saved copy; anything that needs the server (signing in, saving
 * or private member and admin data) waits for the connection to return.
 */
export function OfflinePage() {
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const [checkingRequested, setChecking] = useState(false);
  // A check in flight is moot once the browser reports the connection back.
  const checking = checkingRequested && !online;

  const retry = async () => {
    setChecking(true);
    try {
      // A real round trip: `navigator.onLine` only reports a network
      // interface, not whether the server is reachable.
      const response = await fetch(`${API_BASE}/organization/public`, { cache: 'no-store' });
      if (response.ok) {
        // Return to the page that failed, or home when this was the entry page.
        if (window.history.length > 1) navigate(-1);
        else navigate('/', { replace: true });
        return;
      }
    } catch {
      // still offline
    }
    setChecking(false);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-app-bg p-4">
      <div className="w-full max-w-md rounded-lg border border-line bg-white p-5 text-center shadow-sm">
        <OrganizationLogo className="mx-auto h-14 w-14" />
        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">
          Heavenly Path · Sunsari District
        </p>
        <div
          role="status"
          aria-live="polite"
          className={`mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
            online ? 'bg-green-50 text-success' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {online ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <WifiOff className="h-3.5 w-3.5" aria-hidden />}
          {online ? 'Back online' : 'No connection'}
        </div>
        <h1 className="mt-3 text-lg font-semibold text-secondary">
          {online ? 'Your connection is back' : 'You are offline'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Pages you opened before are saved on this device and still open. Signing in, saving changes and
          member or administration data need a connection.
        </p>

        <div className="mt-4 flex justify-center">
          <Button size="sm" onClick={() => void retry()} disabled={checking}>
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden />
            {checking ? 'Checking…' : 'Try again'}
          </Button>
        </div>

        <div className="mt-5 border-t border-line pt-4 text-left">
          <p className="text-xs font-medium text-muted">Saved public pages</p>
          <ul className="mt-2 grid grid-cols-2 gap-2">
            {SAVED_PAGES.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-slate-700 hover:border-primary hover:text-primary"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}

export default OfflinePage;
