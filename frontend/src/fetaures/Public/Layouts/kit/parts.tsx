import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { OrganizationLogo } from '../components/OrganizationLogo';
import { refreshMotion } from './useTasteKit';

/** The organization's name as the logo and the footer print it. */
export const ORG_NAME = 'Heavenly Path Sunsari';

/** The one main action: the same words in the nav, the hero, the close. */
export const MAIN_ACTION = { label: 'Send a message', to: '/contact' } as const;

/** The kit's drawn arrow, last child of a primary button or a linked head row. */
export function Arrow() {
  return (
    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path className="m-arrow__stem" d="M1 6h8" />
      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

/** The client's own emblem in place of a dealt mark, then the name. */
export function Logo({ size = 'h-7 w-7' }: { size?: string }) {
  return (
    <Link className="nav__logo" to="/">
      <OrganizationLogo className={size} />
      <span className="nav__name">{ORG_NAME}</span>
    </Link>
  );
}

/**
 * Runs the kit's hero entrance once the page's hero is in the DOM
 * (`data-enter` on the hero section; motion.md).
 */
export function useHeroEntrance(ready: boolean) {
  useEffect(() => {
    if (ready) void refreshMotion();
  }, [ready]);
}

/** A homepage section: one or two screens, one .wrap, the h2 first. */
export function Section({
  id,
  h = 1,
  hm,
  className = '',
  labelledBy,
  children,
  moment,
}: {
  id: string;
  h?: 1 | 2;
  hm?: 1 | 2;
  className?: string;
  labelledBy?: string;
  children: ReactNode;
  moment?: string;
}) {
  const style = { '--h': h, ...(hm ? { '--hm': hm } : {}) } as React.CSSProperties;
  return (
    <section
      id={id}
      className={`section ${className}`.trim()}
      style={style}
      aria-labelledby={labelledBy ?? `${id}-h`}
      {...(moment ? { 'data-moment': moment } : {})}
    >
      <div className="wrap">{children}</div>
    </section>
  );
}

/**
 * The head row: the h2 and its one line on the left line, the link at the
 * right on the h2's baseline (text never starts off the two page lines).
 */
export function HeadRow({ id, title, line, link }: { id: string; title: ReactNode; line?: ReactNode; link?: { to: string; label: string } }) {
  return (
    <div className="section-head section-head--row">
      <div>
        <h2 id={`${id}-h`}>{title}</h2>
        {line && <p>{line}</p>}
      </div>
      {link && (
        <Link className="link" to={link.to}>
          {link.label}
        </Link>
      )}
    </div>
  );
}
