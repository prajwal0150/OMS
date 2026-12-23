# Implementation status

Last updated 2026-12-23. See `PROJECT_AUDIT.md` for how each gap was found.

## Round 4

### Security
- **Operator-key sanitizer** (`middleware/sanitizeInput.ts`): `$`-prefixed and
  dotted keys are stripped from body, query and params (NoSQL injection).
- **Upload content checks** (`middleware/fileSignature.ts`): each file's
  leading bytes must match its declared type (PNG, JPEG, GIF, WebP, PDF,
  ZIP / Office, legacy Office, MP4 / MOV, WebM / MKV, UTF-8 text / CSV).
  Disguised files are rejected and their temporary copies deleted.
- **SVG uploads removed** (script-capable, served from the API origin);
  `/uploads` is served with `nosniff` and a sandboxing CSP.
- **Committee Member reads** now follow the same unit / community scope as
  their writes (previously the whole district's members were listable).

### Features
- **Password reset email** over SMTP (`services/mail/mailService.ts`,
  `SMTP_*` settings). Without SMTP nothing is sent and production logs a
  warning; administrators can still reset passwords.
- **Event registration**: events can require registration with a deadline;
  `capacity` limits seats with an atomic counter (no overbooking under
  concurrent requests). Members register / cancel in the portal; staff see
  registrants from the events list; the public event page explains how to
  register.
- **Calendar view** (`components/events/EventCalendar.tsx`) on the admin and
  member events pages (list / calendar switch, agenda for the chosen day).
- **Print-friendly reports**: Print button (with `report.export`), a printed
  letterhead (emblem, organization, title, date, author, scope, filters),
  page numbers, layout chrome hidden on paper.
- Member dashboard lists the next events in date order and counts all
  upcoming ones.

### Fixes found by the browser run
- **Deep links bounced to the dashboard**: guards treated the first render
  (before the stored session was checked) as signed out, so reloading any
  portal page, or opening a push notification's link, landed elsewhere.
  Sign-in redirects now also return to the requested page.
- Corrupted characters (`â€”`, `⬦`, `â†’`, control characters) in 29 files,
  several visible in the UI ("Showing 1-␜4", empty-value placeholders).

### Dependencies
Zod 4 (both apps), Vitest 5, ExcelJS's `unzipper` / `uuid` overridden to
patched versions (the exported workbook is now read back in the tests).
Backend `npm audit`: 0 vulnerabilities. Frontend: 4 moderate in `glob` /
`minimatch`, build-time only (PWA tooling); no patched `glob` is published yet.

### Browser QA
Headless Chrome, signed in as each of the eight roles against a throwaway
database: every workspace page (87 in total) loads at its own URL with no
404, error state, console error or failed API call. Member registration,
the calendar, the registrants count and the printed report were exercised.

### Tests added
`sanitizeInput`, `uploadValidation`, `passwordResetEmail`,
`eventRegistration` (including a concurrent last-seat race), committee
member read scope. Full suite: 213 tests, 26 files.

## Round 3

### Mongoose 9 (approved)
- Mongoose 9.13 / MongoDB driver 7.9: clears the driver's critical advisories.
- `FilterQuery` → `QueryFilter`; `new: true` → `returnDocument: 'after'`;
  stricter filter typing handled at the repository boundary; `id` declared on
  `UserDocument`. No schema hooks or update pipelines needed changes.
- Node ≥ 20.19 required: engines updated, Render and Netlify pinned to Node 22.
- Test code now typechecks cleanly too (fixed older `binaryParser` /
  `set-cookie` typing along the way).

### Dashboards were empty for every scoped role – fixed
Aggregation pipelines do not cast string ids, so `{ district: "<id>" }` never
matched and every dashboard chart (members by unit / community, growth,
attendance trend, participation, member attendance summary, user role
breakdown) was empty for everyone except the Super Admin.
`BaseRepository.aggregate` now casts a leading `$match` to the schema.

### Visualizations
Shared `components/charts/DashboardInsights.tsx`, on every admin and staff
dashboard: membership status (active / pending / inactive / suspended),
event participation rates, a 26-week activity calendar heatmap (new
`charts.activityCalendar` series) with a table view, and the organizational
structure (district → units → communities with member counts). The member
dashboard gains a personal attendance breakdown. Colours were validated with
the dataviz palette script; rendered and checked at desktop and 375 px widths.

### Web Push
- Optional: set `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` (`npx web-push
  generate-vapid-keys`). Without them push is off and the UI falls back to
  in-tab alerts.
- `GET /notifications/push/config`, `POST` / `DELETE /notifications/push/subscriptions`;
  every stored notification is also pushed to the recipient's devices; expired
  devices are forgotten; a device moves to whoever signs in on it; signing
  out unsubscribes the device.
- `public/push-sw.js` (imported into the service worker) shows pushes and
  opens `/notifications`, which routes each role to its inbox.

### Tests added
`dashboardCharts`, `pushNotifications`. Full suite: 199 tests, 22 files.

## Round 2

### Authorized document downloads (approved)
- `GET /api/documents/:id/file` streams a document after checking access:
  public documents for anyone; staff with `document.view` inside their scope;
  member accounts by the member visibility rules (district, unit, community
  and committee documents). Others get 404; anonymous requests for private
  documents get 401 so the client can refresh its token.
- `/uploads/documents` and `/uploads/tmp` are no longer served statically.
- Downloads are counted by the file endpoint itself.
- Frontend: `downloadFile` / `downloadDocument` (authenticated blob download
  with server error messages), `useDocumentDownload`; the member Documents
  page and the three admin content feeds download through it.

### Member portal lists were empty – fixed
A member account's scope was `{ _id: <member id> }`, applied to every
collection, so Announcements, Events, Content, Attendance and Documents in
the portal always returned nothing. The scope key is now `member`
(`MemberRepository` maps it to `_id`). `members/memberAudience.ts` resolves a
member's district, unit, communities and committees once; announcements,
content, documents and events use it, and committee-targeted items now reach
committee members. The portal also hides future-dated and expired
announcements.

### Notifications
- **Targeting** (`NotificationService.resolveRecipients`): selected members,
  committee position holders, community, unit and district audiences resolve
  exactly; no 200-recipient cap; permission-based audiences.
- **Fixed leaks:** selected-member and committee announcements notified the
  whole district with an excerpt; contact-form enquiries (sender name and
  email) notified every active account in the organization. Enquiries now go
  only to accounts holding `settings.manage`.
- **Fixed:** any user could delete anyone's notification by id.
- **Scheduled announcements** notify on their publish date (`notificationPending`
  + a one-minute dispatcher in `server.ts`); existing records are never re-sent.
- **Events** notify their audience when scheduled and when cancelled.
- **Realtime:** `GET /api/notifications/stream` (Server-Sent Events over
  authenticated `fetch`), heartbeat, 10-minute reconnect, offline pause and
  token refresh. Bell count, list and toasts update live in every workspace.
- **Desktop alerts:** opt-in from the Notifications page (permission asked
  only on click), shown while the tab is in the background.
- Notification "Open" goes to the right place for the viewer (portal for
  members, workspace for staff).

### Public site
- `/videos` video stories page backed by `GET /api/content/public/videos`
  (paginated, published public content only); linked from the header and the
  homepage video section, whose player now closes on Escape.
- Three.js / React Three Fiber hero depth (`HeroDepth`, `HeroScene3D`):
  added in round 4, **removed in round 5** (see below).

### Dependencies
`npm audit fix` (non-breaking) applied to both apps; remaining advisories need
major upgrades – see `PROJECT_AUDIT.md`.

### Tests added
`documentDownload`, `memberPortalLists`, `notificationTargeting` (includes
the live stream), `publicVideos`.

## Round 5: public website redesign (taste-skill 2.5.1)

The whole public site was rebuilt on the taste-skill kit, at the owner's
request: the kit's rules apply, the Three.js hero is removed, and only real
CMS photographs are shown (no stock stand-ins).

- **Kit:** plain CSS/JS files in `frontend/public/ts/` (`system.css`, motion,
  layout, the word-highlight moment, the still diagram) plus `page.css` for
  the site's own page CSS. `Layouts/kit/useTasteKit.ts` loads them only while
  `PublicLayout` is mounted, so the admin console and member portal keep
  Tailwind untouched. Vendored kit files are excluded from oxlint and never
  edited.
- **Look (dealt):** kind *service*; split hero with the LOVISM logo; brand
  palette from the brief (#F8FAFC / #0F172A / #2563EB); Red Hat Display and
  Red Hat Text; centred nav; dark footer with a type close; one main action,
  "Send a message" → `/contact`.
- **Homepage:** hero, a mission statement (word-highlight moment, drawn
  from the organization's own description), units beside a still tree
  diagram, and the latest posts, events and notices. One section per screen.
- **Subpages:** About, District, Structure, Activities, Notices, Videos,
  Gallery, Contact, post details, event details and the 404 page share
  `FlowPage` and the `publicSections` helpers (`.flow`, ruled rows, post
  cards, plain loading/empty/error states). Scroll reveals, page transitions
  and the old story components were removed.
- **Content rules:** no invented contacts, figures, pillars or reply
  promises. Contact details, socials and addresses appear only when the
  organization or district record holds them.
- **Bugs fixed on the way:** `usePublicDetail` re-fetched in a loop (an
  inline loader changed every render) until the API rate limit answered 429;
  `usePublicList` ignored page changes, so pagination did nothing.
- **Removed:** `three`, `@react-three/fiber`, `@types/three`; the
  `HeroScene3D` precache exclusion and runtime cache rule in `vite.config.ts`.
- **Still to supply:** photographs for posts and events (cover and gallery
  images, published through the CMS), and the production domain for the
  canonical link and share tags (`frontend/index.html`).

## Round 1

- Workspaces for District Committee Member, Unit Committee Member, Community
  Coordinator and Committee Member (`Admin/Workspaces/buildWorkspaceRoutes.tsx`).
- Entity scope fixes for units, communities and committees (`translateScope`).
- Public event detail limited to scheduled / ongoing / completed events.
- `Cache-Control: no-store` on private API responses.
- Installable PWA (see `PWA_IMPLEMENTATION.md`), `/offline`, `/events/:id`.

## Module status

| Module | Backend | Admin UI | Member UI | Public UI |
| --- | --- | --- | --- | --- |
| Organization / district / units / communities | Done | Done | – | Done |
| Members (IDs, history, photos, filters) | Done | Done | Profile | – |
| Committees and positions | Done | Done | My committees | – |
| Events | Done | Done | My events | Homepage, details |
| Attendance | Done | Done | My attendance | – |
| Content (review workflow) | Done | Done | Content | Activities, articles |
| Announcements (targeting, scheduling, expiry) | Done | Done | Announcements | Announcements |
| Media / gallery / videos | Done | Done (content feed) | – | Gallery, Videos, homepage |
| Documents (authorized downloads) | Done | Done | Documents | – |
| Notifications (targeted, realtime) | Done | Done | Done | – |
| Reports (PDF / Excel / CSV) | Done | Done | – | – |
| Users, administrators, roles, permissions, audit logs, settings | Done | Super Admin | – | – |
| PWA | – | Install / update / offline | Install / update / offline | Install banner, offline |

## Open

| Item | Notes |
| --- | --- |
| Push notifications in production | Implemented; needs VAPID keys set on Render to switch on. |
| Realtime across several API instances | The notification bus is in-process; use Redis pub/sub before scaling out (Render runs one instance). |
| Frontend build-tool advisories | `glob` / `minimatch` under `vite-plugin-pwa` (moderate, build-time only); waiting for a patched `glob` release. |
| Folder rename to the brief's layout | Not approved; not done. |
| Configuration on Render | Set `VAPID_*` (push) and `SMTP_*` (reset email) to switch those features on. |
