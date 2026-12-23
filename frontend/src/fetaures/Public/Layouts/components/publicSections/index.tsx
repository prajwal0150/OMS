import type { ReactNode } from 'react';
import { resolveAssetUrl } from '../../../../../services/api/httpClient';

/*
  Shared blocks of the public subpages, on the tasteskill kit's classes
  (system.css, page.css). Subpages hold lists of any length, so they sit in
  .flow (a div under main), outside the homepage's one-section-per-screen grid,
  with the same .wrap edges, type, rows, cards and buttons.
*/

const YOUTUBE = new RegExp('(?:youtube\\.com/watch\\?v=|youtu\\.be/)([\\w-]{6,})');
const VIMEO = new RegExp('vimeo\\.com/(\\d+)');

/** Converts a YouTube/Vimeo watch URL into its embeddable player URL. */
export const toEmbedUrl = (url: string): string | null => {
  const youtube = YOUTUBE.exec(url);
  if (youtube?.[1]) return `https://www.youtube.com/embed/${youtube[1]}`;
  const vimeo = VIMEO.exec(url);
  if (vimeo?.[1]) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
};

export interface VideoEmbedProps {
  url: string;
  /** Names the player for screen readers; never printed under it (no captions). */
  caption?: string;
}

/** An embedded YouTube/Vimeo player, or a native `<video>` for an uploaded file. */
export function VideoEmbed({ url, caption }: VideoEmbedProps) {
  const src = toEmbedUrl(url);
  return (
    <div className="post-card__media" style={{ aspectRatio: '16 / 9' }}>
      {src ? (
        <iframe
          src={src}
          title={caption ?? 'Video'}
          style={{ width: '100%', height: '100%', border: 0 }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      ) : (
        <video
          src={resolveAssetUrl(url)}
          controls
          preload="metadata"
          aria-label={caption ?? 'Video'}
          style={{ width: '100%', height: '100%', background: '#000' }}
        />
      )}
    </div>
  );
}

/** A subpage: the flowing container on the page's one .wrap. */
export function FlowPage({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="flow">
      <div className="wrap">{narrow ? <div className="flow__article">{children}</div> : children}</div>
    </div>
  );
}

export interface PublicPageHeaderProps {
  title: string;
  description?: string;
  /** Kept for callers; sentence-case labels only (system.md), so it is shown as a 13px label. */
  eyebrow?: string;
  actions?: ReactNode;
}

/** The subpage's head: its one h1 on the left line and one line under it. */
export function PublicPageHeader({ title, description, eyebrow, actions }: PublicPageHeaderProps) {
  return (
    <header className="flow__head">
      {eyebrow && <p className="t-label">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p className="t-lead">{description}</p>}
      {actions && <div className="btn-row">{actions}</div>}
    </header>
  );
}

export interface PublicSectionHeadingProps {
  /** Kept for callers; the kit's headings carry no icon tile. */
  icon?: ReactNode;
  title: string;
  /** Optional total from the server, said in words after the title. */
  total?: number;
}

/** The heading of one block of a merged subpage (Activities, Structure). */
export function PublicSectionHeading({ title, total }: PublicSectionHeadingProps) {
  return (
    <div className="section-head" style={{ marginBottom: 'var(--s-6)' }}>
      <h2>{title}</h2>
      {typeof total === 'number' && <p className="muted">{total === 1 ? '1 in all' : `${total} in all`}</p>}
    </div>
  );
}

export interface PublicToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  children?: ReactNode;
}

/** A search field (with its visible label) and any filters, in the kit's field style. */
export function PublicToolbar({ search, onSearchChange, searchPlaceholder, children }: PublicToolbarProps) {
  const label = searchPlaceholder?.replace(/…|\.\.\./g, '') ?? 'Search';
  return (
    <div className="grid" style={{ marginBottom: 'var(--s-7)', alignItems: 'end' }}>
      <div className="field span-5">
        <label htmlFor="flow-search">{label}</label>
        <input id="flow-search" type="search" value={search} onChange={(event) => onSearchChange(event.target.value)} />
      </div>
      {children && <div className="span-6 start-7 btn-row">{children}</div>}
    </div>
  );
}

export interface PublicFilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  label: string;
  allLabel?: string;
}

/** A filter as a kit field with its visible label. */
export function PublicFilterSelect({ value, onChange, options, label, allLabel }: PublicFilterSelectProps) {
  const id = `flow-filter-${label.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel ?? `All ${label.toLowerCase()}`}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export interface PublicStateProps {
  loading: boolean;
  error: string | null;
  isEmpty: boolean;
  onRetry: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Kept for callers; lists show one plain loading line, never a skeleton fade. */
  skeletonCount?: number;
  children: ReactNode;
}

/** Loading, error and empty states for every public list, said plainly. */
export function PublicState({
  loading,
  error,
  isEmpty,
  onRetry,
  emptyTitle = 'Nothing to show yet',
  emptyDescription,
  children,
}: PublicStateProps) {
  if (error) {
    return (
      <div className="flow__empty" role="alert">
        <p>{error}</p>
        <div className="btn-row" style={{ marginTop: 'var(--s-4)' }}>
          <button type="button" className="btn btn--secondary" onClick={onRetry}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (loading) return <p className="flow__empty">Loading…</p>;
  if (isEmpty) {
    return (
      <div className="flow__empty">
        <p style={{ color: 'var(--ink)', fontWeight: 500 }}>{emptyTitle}</p>
        {emptyDescription && <p>{emptyDescription}</p>}
      </div>
    );
  }
  return <>{children}</>;
}

interface PaginationMetaLike {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/** Previous / next with the position in words; hidden for a single page. */
export function PublicPagination({
  meta,
  onPageChange,
  itemLabel = 'items',
}: {
  meta?: { pagination?: PaginationMetaLike };
  onPageChange: (page: number) => void;
  itemLabel?: string;
}) {
  const p = meta?.pagination;
  if (!p || p.totalPages <= 1) return null;
  return (
    <nav className="flow__pager" aria-label={`Pages of ${itemLabel}`}>
      <button type="button" className="btn btn--secondary" disabled={!p.hasPrevPage} onClick={() => onPageChange(p.page - 1)}>
        Previous page
      </button>
      <span className="muted">
        Page {p.page} of {p.totalPages} · {p.total} {itemLabel}
      </span>
      <button type="button" className="btn btn--secondary" disabled={!p.hasNextPage} onClick={() => onPageChange(p.page + 1)}>
        Next page
      </button>
    </nav>
  );
}
