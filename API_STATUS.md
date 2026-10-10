# API status

Base path `/api` (configurable with `API_PREFIX`). Every module below is
implemented with Zod validation, permission guards and scope filtering, and is
used by the web client. `npm run smoke` checks the endpoints the client calls
against a running API; `npm test` runs the integration suites.

| Mount | Public (no auth) | Authenticated |
| --- | --- | --- |
| `/auth` | `POST login`, `refresh`, `forgot-password`, `reset-password` (token in body) | `GET me`, `POST logout`, `POST change-password` |
| `/organization` | `GET public`, `GET branding` | profile, update, logo |
| `/districts` | `GET public` | CRUD |
| `/units` | `GET public`, `public/:id` | CRUD, options |
| `/communities` | `GET public`, `public/:id` | CRUD, options |
| `/committees` | – | CRUD, positions, `mine`, breakdown |
| `/members` | – | CRUD, `me`, `summary`, `breakdowns`, member accounts (`accounts`, `:id/account`), registration `requests` with approve / reject |
| `/events` | `GET public`, `public/:id` | CRUD, upcoming, monthly, `mine` |
| `/attendance` | – | marking, bulk, summaries, trends, `mine` |
| `/content` | `GET public`, `public/gallery`, `public/videos`, `public/:slug` | CRUD, workflow transitions, `mine` |
| `/announcements` | `GET public`, `public/:id` | CRUD, publish, `mine` |
| `/media` | `GET public` | upload, CRUD |
| `/documents` | `GET public`, `GET :id/file` (public documents) | upload, CRUD, stats, `mine`, `GET :id/file` (authorized download), `POST :id/download` (legacy counter) |
| `/notifications` | – | list, `unread-count`, `stream` (Server-Sent Events), `push/config`, `push/subscriptions` (POST / DELETE), `:id/read`, `read-all`, delete (own only) |
| `/reports` | – | dashboard, summaries, trends, previews, PDF/Excel/CSV export, history |
| `/audit-logs` | – | list |
| `/administrators` | – | CRUD, status, password reset, `me` (administrators only) |
| `/roles`, `/permissions` | – | list, update role permissions |
| `/users` | – | member and staff accounts |
| `/settings` | – | system settings |
| `/search` | – | global search |
| `/contact-messages` | `POST /` | list, detail, update status, delete |

`GET /health` (outside `/api`) reports process and database status.

## Changes in this pass

| Endpoint | Change | Breaking? |
| --- | --- | --- |
| `GET /units`, `/units/:id` | Unit-scoped roles see only their own unit | No – narrows to the documented scope |
| `GET /communities`, `/communities/:id` | Community Coordinators see only their own community | No – narrows to the documented scope |
| `GET /committees`, `/committees/:id`, `/reports/dashboard` | Committee Members see / count only their own committee | No – narrows to the documented scope |
| `GET /events/public/:id` | 404 for draft and cancelled events | No – matches the public list |
| All `/api` except `GET /<module>/public…` | `Cache-Control: no-store` | No |

### Round 4

| Endpoint | Change | Breaking? |
| --- | --- | --- |
| `POST` / `DELETE /events/:id/registration` | New: member registration (member accounts) | – |
| `GET /events/:id/registrations` | New: registrants, `event.view` inside scope | – |
| `GET /events/mine?upcoming=true` | New filter: scheduled / ongoing from today | – |
| Events | New fields `registrationRequired`, `registrationDeadline`, `registeredCount` | No |
| `POST /auth/forgot-password` | Emails the reset link when SMTP is configured | No |
| All uploads | 400 when the file's bytes do not match its type; SVG no longer accepted | **Yes** – SVG uploads rejected |
| All requests | `$`-prefixed / dotted keys stripped | No |
| Committee Member reads | Narrowed to their unit / community | No – narrows to the documented scope |

### Round 3

| Endpoint | Change | Breaking? |
| --- | --- | --- |
| `GET /reports/dashboard` | Charts now populated for scoped roles; new `charts.activityCalendar` | No – fix / addition |
| `GET /notifications/push/config`, `POST` / `DELETE /notifications/push/subscriptions` | New: Web Push | – |

### Round 2

| Endpoint | Change | Breaking? |
| --- | --- | --- |
| `GET /documents/:id/file` | New: authorized, counted document download | – |
| `/uploads/documents/*`, `/uploads/tmp/*` | Now 404 | **Yes (approved)** – use `/documents/:id/file` |
| `GET /announcements/mine`, `/events/mine`, `/content/mine`, `/attendance/mine`, `/documents/mine` | Return the member's items (were empty); include committee-targeted items; announcements exclude future-dated and expired | No – fixes |
| `DELETE /notifications/:id` | 404 unless the notification is the caller's | No – fixes |
| `GET /notifications/stream` | New: realtime notifications (SSE, bearer auth) | – |
| `GET /content/public/videos` | New: paginated public video stories | – |
| Notifications from announcements, contact messages, content, events | Sent to the exact audience; events notify on schedule / cancel | No |
