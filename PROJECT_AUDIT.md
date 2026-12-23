# Project audit

Audit of the HEAVENLY PATH SUNSARI DISTRICT platform against the end-to-end
implementation brief, taken on 2026-12-23 before the changes listed in
`IMPLEMENTATION_STATUS.md`.

## Summary

The repository was already a working platform, not a starting point: an
Express + Mongoose API with 23 modules, a React 19 client with a public site,
three admin panels and a member portal, 155 passing integration tests, and
Netlify/Render deployment manifests. The work therefore was to close gaps,
not to rebuild.

## What already existed (verified)

| Area | State |
| --- | --- |
| Backend layering | Route → middleware → controller → service → repository → model, with `ScopedCrudService` / `BaseRepository` shared by every organizational module |
| Auth | JWT access + rotating refresh tokens, bcrypt, lockout, forgot/reset password, no public registration, env-seeded Super Admin with `forcePasswordChange` |
| RBAC | 8 roles, permission catalog, role → permission matrix, `requirePermission` on every protected route, scope filter applied in MongoDB |
| Modules | Organization, districts, units, communities, committees, members (IDs `HPS-SUN-00001`), events, attendance, content (review workflow), announcements, media, documents, notifications, reports (PDF/Excel/CSV), audit logs, administrators, roles, permissions, settings, search, contact messages |
| Frontend | Redux Toolkit + Axios with refresh, React Router 7, Tailwind 4 tokens matching the brief's palette (admin and portal), Recharts dashboards |
| Public site | Rebuilt in round 5 on the taste-skill kit: homepage (hero with the LOVISM logo, mission statement, units and diagram, latest posts, events and notices), About, District, Structure, Activities, Notices, Videos, Gallery, Contact, post and event details |
| Member portal | Dashboard, profile, communities, committees, events, attendance, content, announcements, documents, notifications |

## Gaps found

| # | Gap | Severity | Outcome |
| --- | --- | --- | --- |
| 1 | District Committee Member, Unit Committee Member, Community Coordinator and Committee Member had **no workspace**. Sign-in sends every non-member to `/admin`, but only Super/District/Unit Admin route tables existed, so these four roles landed on the public 404 page. | High | Fixed |
| 2 | Scope on the entity collections themselves was **too broad**. The scope filter uses `unit` / `community` / `committee`, which those collections do not have; `strictQuery: true` silently dropped the key. A Unit Admin listed every unit of the district, a Coordinator every community, a Committee Member every committee. | High | Fixed |
| 3 | `GET /api/events/public/:id` returned **any** event by id, including drafts and cancelled events, while the public list correctly showed only scheduled/ongoing/completed. | Medium | Fixed |
| 4 | No PWA: no manifest, icons, service worker, install flow or offline handling. Favicon was the default Vite logo; page title misspelled. | Medium | Fixed |
| 5 | Private API responses carried no `Cache-Control`, so browsers could keep them in the HTTP cache. | Medium | Fixed |
| 6 | No public event details page; event cards linked to `/activities`. | Low | Fixed |
| 7 | Uploaded files (including restricted **documents**) are served by `express.static` without authentication. File names carry a 64-bit random suffix, so URLs are not guessable, but anyone holding a link can download. | Medium | Fixed (approved) |
| 8 | No realtime notifications; unread counts load on page load only. | Low | Fixed |
| 9 | Hero depth is CSS perspective + pointer parallax; Three.js / React Three Fiber are not used. | Low | Fixed in round 4; the 3D hero was removed again in the round 5 redesign at the owner's choice |
| 10 | Frontend folder layout differs from the brief (`src/fetaures/{Public,Auth,Admin,Members}` vs `src/features/{PublicSite,AdminSite,MemberSite}`). | — | Kept: renaming is a major restructure that needs approval |

## Found in round 2

| # | Gap | Severity | Outcome |
| --- | --- | --- | --- |
| 11 | Member portal Announcements, Events, Content, Attendance and Documents were **always empty** for member accounts: the member scope `{ _id: <member id> }` was applied to every collection. | High | Fixed |
| 12 | Selected-member and committee announcements notified the **whole district**, including an excerpt of the text. | High | Fixed |
| 13 | Contact-form enquiries (sender name and email) notified **every active account in the organization**; the configured district was never set. | High | Fixed |
| 14 | Any signed-in user could **delete another user's notification** by id. | Medium | Fixed |
| 15 | Notification audiences were capped at 200 recipients (pagination limit) and ignored communities. | Medium | Fixed |
| 16 | Future-dated announcements notified immediately and showed in the portal before their date; expired ones stayed visible. | Medium | Fixed |
| 17 | Committee-targeted announcements, content and documents never reached committee members. | Medium | Fixed |
| 18 | Notification links pointed at routes that do not exist (`/announcements/:id`, `/admin/content/:id`). | Low | Fixed (role-aware destinations) |
| 19 | The session user carries `id`, while the frontend type declared only `_id`. | Low | Fixed (type) |

## Found in round 3

| # | Gap | Severity | Outcome |
| --- | --- | --- | --- |
| 20 | Every aggregated dashboard chart was **empty for all scoped roles** (only the Super Admin saw data): aggregation does not cast the string ids in scope filters. | High | Fixed in `BaseRepository.aggregate` |
| 21 | The user role breakdown bypassed the repository with the same casting problem. | Low | Fixed |
| 22 | Membership status and event participation were computed but never shown; no heatmap or hierarchy view. | Low | Added |

## Found in round 4

| # | Gap | Severity | Outcome |
| --- | --- | --- | --- |
| 23 | Uploads trusted the client-declared MIME type; **SVG** (script-capable) was accepted and served from the API origin. | High | Fixed: magic-byte checks, SVG removed, sandboxed `/uploads` |
| 24 | No guard against `$operator` keys in query strings / bodies. | Medium | Fixed |
| 25 | Committee Members could list every member of the district. | Medium | Fixed |
| 26 | Reloading any member portal page (or a push link) bounced to the dashboard: guards ran before the session was restored. | Medium | Fixed |
| 27 | Password reset only worked in development (no email delivery). | Medium | Fixed (SMTP) |
| 28 | No event registration, calendar view or report printing. | Medium | Added |
| 29 | Corrupted characters in 29 source files, some visible in the UI. | Low | Fixed |

## Items that need the owner's approval

0. **Dependency upgrades** – done: Mongoose 9, Zod 4, Vitest 5, patched
   ExcelJS dependencies. Only build-time `glob` / `minimatch` remain.

1. **Authorized document downloads (gap 7).** Proposed: serve
   `/uploads/documents/*` only through an authenticated
   `GET /api/documents/:id/file` that checks visibility and scope, and switch
   the admin and member document pages to blob downloads. Impact: every
   existing document link stops working; a breaking API change.
2. **Folder rename (gap 10).** Renaming `fetaures` (and the sub-folders) to the
   brief's names touches several hundred imports and the tooling under
   `tools/`. No behavior change.
