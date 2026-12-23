import { useEffect, useState } from 'react';

/**
 * The public website's design system (tasteskill kit, copied to /public/ts as
 * plain files). It is loaded only while a public page is mounted and removed
 * when the visitor moves to the admin or member workspaces, whose Tailwind UI
 * uses class names the kit styles too (.grid, .card, .btn).
 *
 * Deal (plan line 2): kind service · hero split · brand palette from the
 * brief (#F8FAFC ground, #0F172A ink, #2563EB accent) · Red Hat Display /
 * Red Hat Text · nav-centre · footer-dark · close-type · rhythm space ·
 * buttons block · moment word-highlight · no effect, grounds or scene.
 */
const FONTS =
  'https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@400..700&family=Red+Hat+Text:wght@400..600&display=swap';

const SHEETS = [
  '/ts/system.css',
  '/ts/motion/motion.css',
  '/ts/layout/layout.css',
  '/ts/moments/word-highlight/moment.css',
  '/ts/diagrams/diagram.css',
  '/ts/page.css',
];

/** Printed by `start.mjs brand` from the brief's colours; keep as printed. */
const BRAND_TOKENS = `:root {
  --p-bg: #f8fafc; --p-surface: #eef2f7; --p-ink: #0f172a; --p-muted: #5c6c83;
  --p-accent: #2563eb; --p-accent-ink: #f8fafc; --p-action: #2563eb; --p-action-ink: #f8fafc;
  --p-inv-bg: #0f172a; --p-inv-surface: #1c2437; --p-inv-ink: #f8fafc; --p-inv-muted: #969ba6;
  --p-inv-accent: #f8fafc; --p-inv-accent-ink: #0f172a; --p-inv-action: #f8fafc; --p-inv-action-ink: #0f172a;
  --font-display: "Red Hat Display", system-ui, sans-serif;
  --font-text: "Red Hat Text", system-ui, sans-serif;
  --display-weight: 400;
  --display-tracking: -0.025em;
  --display-tracking-xl: -0.035em;
}`;

const HTML_ATTRS: Record<string, string> = {
  'data-type': 'service',
  'data-radius': 'soft',
  'data-buttons': 'block',
  'data-motion': '',
};

const METAS: Record<string, string> = {
  'page-type': 'service',
  'site-kind': 'other',
};

const MARK = 'data-ts-kit';

/** Resolves when every stylesheet has loaded (or failed), so nothing paints unstyled. */
function loadSheet(href: string): Promise<HTMLLinkElement> {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute(MARK, '');
    link.onload = () => resolve(link);
    link.onerror = () => resolve(link);
    document.head.append(link);
  });
}

export function useTasteKit(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const added: Element[] = [];

    for (const href of ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']) {
      const pre = document.createElement('link');
      pre.rel = 'preconnect';
      pre.href = href;
      if (href.includes('gstatic')) pre.crossOrigin = '';
      pre.setAttribute(MARK, '');
      document.head.append(pre);
      added.push(pre);
    }

    for (const [name, content] of Object.entries(METAS)) {
      const meta = document.createElement('meta');
      meta.name = name;
      meta.content = content;
      meta.setAttribute(MARK, '');
      document.head.append(meta);
      added.push(meta);
    }

    const previous = Object.fromEntries(Object.keys(HTML_ATTRS).map((name) => [name, html.getAttribute(name)]));
    for (const [name, value] of Object.entries(HTML_ATTRS)) html.setAttribute(name, value);
    // The head line of starter.html: the hero's words wait for motion.js, with a 700ms safety mark.
    html.classList.add('m-enter');
    const safety = window.setTimeout(() => html.classList.add('m-enter-done'), 700);

    let cancelled = false;
    Promise.all([loadSheet(FONTS), ...SHEETS.map(loadSheet)]).then((links) => {
      added.push(...links);
      // After the links: layout.css resets --ly-scale (start.mjs note).
      const style = document.createElement('style');
      style.textContent = BRAND_TOKENS;
      style.setAttribute(MARK, '');
      document.head.append(style);
      added.push(style);
      if (!cancelled) setReady(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(safety);
      document.head.querySelectorAll(`[${MARK}]`).forEach((node) => node.remove());
      added.forEach((node) => node.remove());
      for (const [name, value] of Object.entries(previous)) {
        if (value === null) html.removeAttribute(name);
        else html.setAttribute(name, value);
      }
      html.classList.remove('m-enter', 'm-enter-done');
    };
  }, []);

  return ready;
}

const modules = new Map<string, Promise<unknown>>();

/**
 * Imports one of the kit's ES modules from /public/ts. Vite's dev server
 * refuses to serve public files as module imports, so the file is fetched
 * and imported from a blob URL; the kit's modules import nothing themselves.
 * Cached, so a module (and its document listeners) is evaluated once.
 */
export function loadKitModule<T>(url: string): Promise<T> {
  let pending = modules.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        return response.text();
      })
      .then((code) => {
        // A blob has no location of its own: a module that finds its sibling files
        // from import.meta.url (diagram.js) gets the file's real address instead.
        const real = JSON.stringify(new URL(url, window.location.origin).href);
        const blob = URL.createObjectURL(
          new Blob([code.replaceAll('import.meta.url', real)], { type: 'text/javascript' }),
        );
        return import(/* @vite-ignore */ blob);
      })
      .catch((error: unknown) => {
        modules.delete(url);
        console.warn(`Could not load ${url}`, error);
        throw error;
      });
    modules.set(url, pending);
  }
  return pending as Promise<T>;
}

/**
 * Runs the kit's motion layer (the hero's entrance, the nav's current word)
 * once a page's markup is in the DOM. motion.js documents `refresh()` for
 * markup added after load.
 */
export async function refreshMotion(): Promise<void> {
  try {
    const motion = await loadKitModule<{ refresh?: () => void }>('/ts/motion/motion.js');
    motion.refresh?.();
  } catch {
    // Motion only adds to a page that is already whole.
  }
}

/**
 * Mounts a dealt moment from the kit (`/ts/moments/<id>/moment.js`) on its
 * section, with the kit's helper library; returns its destroy function.
 */
export async function mountMoment(
  id: string,
  root: HTMLElement,
  opts: Record<string, unknown> = {},
): Promise<() => void> {
  try {
    const [lib, moment] = await Promise.all([
      loadKitModule<Record<string, unknown> & { default?: unknown }>('/ts/moments/lib.js'),
      loadKitModule<{ default: (root: HTMLElement, opts: unknown, lib: unknown) => { destroy?: () => void } }>(
        `/ts/moments/${id}/moment.js`,
      ),
    ]);
    // The marks moments.js leaves (its header): the moment is mounted, the page is ready.
    document.documentElement.classList.add('mo-js');
    const api = moment.default(root, opts, lib.default ?? lib);
    root.dataset.momentMounted = '1';
    document.documentElement.dataset.momentsReady = String(document.querySelectorAll('[data-moment-mounted]').length);
    return () => {
      api?.destroy?.();
      delete root.dataset.momentMounted;
    };
  } catch {
    return () => undefined;
  }
}
