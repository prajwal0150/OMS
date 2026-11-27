# PWA implementation

The web client is an installable Progressive Web App built with
`vite-plugin-pwa` 2 (Workbox `generateSW`).

## Manifest (`frontend/vite.config.ts`)

| Field | Value |
| --- | --- |
| name | HEAVENLY PATH SUNSARI DISTRICT |
| short_name | Heavenly Path |
| display / orientation | standalone / portrait |
| theme / background | `#0F172A` / `#F8FAFC` |
| icons | 64, 192, 512 and maskable 512 PNG, plus 180 apple-touch icon |

Icons are generated from `frontend/public/logo.svg` (the organization emblem,
the same artwork as `OrganizationLogo.tsx`):

```bash
npm --prefix frontend run generate:pwa-assets
```

## Service worker caching

| What | Strategy | Cache |
| --- | --- | --- |
| Built app shell (JS, CSS, HTML, icons, fonts) | Precache, replaced per build, old caches cleaned | Workbox precache |
| SPA navigations | Cached `index.html` | precache |
| `GET /api/<module>/public…` | Network first, 6 s timeout, 7 days, 120 entries | `hps-public-api-v1` |
| Images in `/uploads/media/` and `/uploads/organization/` | Cache first, 30 days, 200 entries | `hps-uploaded-images-v1` |
| `HeroScene3D-*.js` (Three.js hero, desktop only) | Not precached; cache first on first use | `hps-optional-chunks-v1` |
| **Everything else** | Network only – never cached | – |

Never cached: `/api/auth/*`, tokens, admin and member API responses, reports,
the notification stream, and documents (served only by the authorized
`/api/documents/:id/file`, which answers `no-store`). The API also marks every
non-public response `Cache-Control: no-store`, so the browser HTTP cache does
not keep them either.

Ending a session (sign-out, failed token refresh) runs
`tokenStorage.clear()`, which deletes `hps-uploaded-images-v1`; some uploaded
images belong to members-only posts.

## Install experience

- `hooks/useInstallPrompt.ts` captures `beforeinstallprompt` at module load and
  reports `installed`, `available`, `ios` or `unsupported`. Installed is
  detected via `display-mode: standalone` and iOS `navigator.standalone`.
- `components/pwa/InstallAppButton.tsx` renders nothing when installed or
  unsupported; on iPhone / iPad Safari it opens Add to Home Screen steps.
- Placement: public mobile menu, admin and member sidebars, and a dismissible
  banner on the public site (`InstallBanner`, snoozed 30 days).

## Push notifications

Optional Web Push, switched on by `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`
on the API (`npx web-push generate-vapid-keys`; keep the pair stable).

- `public/push-sw.js` is imported into the generated worker
  (`workbox.importScripts`): it shows each push and, on click, focuses an
  open window or opens `/notifications` (routed to the role's inbox).
- The Notifications page toggle subscribes this device - the permission
  prompt only appears after that click. Without push (no keys, or an
  unsupported browser) it falls back to alerts while a tab is open.
- Signing out unsubscribes the device before the session ends, so a shared
  device stops receiving the previous account's notifications.
- Payloads carry only the notification title and message.
- Service workers only run in production builds: test with `npm run preview`.

## Updates

`registerType: 'prompt'`. `PwaUpdatePrompt` shows "A new version is
available" with **Reload** / **Later**, so an open form is never reloaded
underneath the user. Open tabs check for a new build hourly. Netlify serves
`sw.js` and `manifest.webmanifest` with `no-cache`.

## Offline

- `NetworkStatusBanner`: app-wide notice while offline, stating that changes
  cannot be saved.
- `/offline`: branding, live connection status, explanation, a **Try again**
  that makes a real request to the API, and links to the saved public pages.
- Server actions are never faked offline: requests fail and the page's normal
  error state with retry is shown.

## Testing it

The service worker is disabled in `npm run dev`. To test:

```bash
npm --prefix frontend run build
npm --prefix frontend run preview   # http://localhost:4173
```

Then use DevTools → Application (Manifest, Service workers, Cache storage)
and the Network panel's Offline toggle.
