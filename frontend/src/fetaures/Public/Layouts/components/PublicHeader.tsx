import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuthState } from '../../../Auth/hooks/useAuth';
import { Logo, MAIN_ACTION } from '../kit/parts';

/** Five plain one-word nouns (system.md, Nav), each a page of the site. */
const LINKS = [
  { label: 'About', to: '/about' },
  { label: 'Structure', to: '/structure' },
  { label: 'Activities', to: '/activities' },
  { label: 'Notices', to: '/announcements' },
  { label: 'Videos', to: '/videos' },
];

/**
 * nav-centre (dealt): the logo on the left line, five words on the page
 * axis, the main action on the right line. Fixed, opaque, a hairline under
 * it; under 640px the menu button opens the kit's full-screen sheet.
 */
export function PublicHeader() {
  const location = useLocation();
  // The sheet remembers the path it was opened on, so any navigation closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === location.pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? location.pathname : null);
  const { isAuthenticated, role } = useAuthState();
  // Accounts exist (created by administrators), so the second action is real.
  const second = isAuthenticated
    ? { label: 'Dashboard', to: role === 'MEMBER' ? '/portal' : '/admin' }
    : { label: 'Sign in', to: '/login' };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenOn(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={`nav nav--centre${open ? ' is-open' : ''}`}>
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">
          Skip to content
        </a>
        <Logo />
        <nav className="nav__links" aria-label="Main">
          {LINKS.map((link) => (
            <div className="nav__item" key={link.to}>
              <NavLink
                className="nav__link"
                to={link.to}
                onClick={() => setOpen(false)}
                aria-current={location.pathname.startsWith(link.to) ? 'page' : undefined}
              >
                {link.label}
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="nav__actions">
          <NavLink className="nav__link" to={second.to} onClick={() => setOpen(false)}>
            {second.label}
          </NavLink>
          <NavLink className="btn btn--primary" to={MAIN_ACTION.to} onClick={() => setOpen(false)}>
            {MAIN_ACTION.label}
          </NavLink>
        </div>
        <button
          className="nav__toggle"
          type="button"
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Menu'}
          onClick={() => setOpen(!open)}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}

export default PublicHeader;
