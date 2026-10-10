# Architecture

Setup, scripts and deployment are in `README.md`. This file describes how the
code is organised and where a change belongs.

## Request flow

```
React page → Redux thunk / feature service → apiClient (Axios, token refresh)
  → Express route → authenticate → requirePermission → validate (Zod)
    → controller → service (rules, scope checks) → repository (scope filter)
      → Mongoose model → MongoDB
```

Responses always use `{ success, message, data, meta? }`; errors use
`{ success: false, message, errors: [{ field?, message, code? }] }`.

## Backend (`backend/src`)

| Folder | Holds |
| --- | --- |
| `config/` | env validation, database connection (`strictQuery: true`) |
| `constants/` | roles, permission catalog, role → permission matrix, enums |
| `middleware/` | `authenticate`, `authorize`, `validate`, rate limits, upload, errors |
| `modules/<domain>/` | model · repository · service · controller · routes · validation |
| `shared/` | `BaseRepository`, `ScopedCrudService`, CRUD controller/router factories, `scope.ts` |
| `services/storage/` | local / cloud storage providers |
| `utils/` | responders, pagination, tokens, passwords, PDF/Excel/CSV builders |

### Organizational scope

`shared/scope.ts#buildScopeFilter` turns the signed-in user into a Mongo
filter (`district`, `unit`, `community`, `committee`, or `member`).
`BaseRepository` applies it to every scoped read, and `assertWithinScope`
guards writes.

A member account's scope is `{ district, member: <member id> }`. Records
that point at a member (attendance, accounts) narrow on it; other collections
ignore it, and member-facing lists add their own audience rules built from
`members/memberAudience.ts` (district, unit, communities, committees).

A collection that *is* one of those entities overrides
`BaseRepository.translateScope` to map its own key to `_id` (units →
`unit`, communities → `community`, committees → `committee`, members →
`member`). Without it
`strictQuery` drops the unknown key and the scope silently widens.

### Notifications

Every notification goes through `NotificationService.notifyUsers`, which
stores it and publishes it on the in-process `notificationBus`.
`GET /api/notifications/stream` relays the caller's events as Server-Sent
Events. Audiences are resolved by `resolveRecipients` (selected members,
committee holders, community / unit / district, or a permission). The bus is
per process: use Redis pub/sub before running more than one API instance.

Scheduled announcements are sent by a one-minute dispatcher started in
`server.ts` (`announcementService.dispatchDueNotifications`).

### Files

Public media and branding are served from `/uploads`. Documents never are:
`GET /api/documents/:id/file` checks access and streams them through
`StorageProvider.open`.

### Caching

API responses are `Cache-Control: no-store` except `GET /<module>/public…`
(`app.ts#isPublicApiRead`), which the public website and its service worker
may cache.

## Frontend (`frontend/src`)

The established layout differs from the brief's naming but follows the same
feature-based idea:

| Brief | This repository |
| --- | --- |
| `features/PublicSite/*` | `fetaures/Public/*` |
| `features/AdminSite/*` | `fetaures/Admin/*` |
| `features/MemberSite/*` | `fetaures/Members/*` |
| `routes/*Routes.tsx` | `routes/AppRoutes.tsx` + each panel's `routes.tsx` |
| `store/store.ts` | `store/store.ts` |
| `services/api/apiClient.ts` | `services/api/apiClient.ts` |

Each feature folder holds `pages/`, `components/`, `services/`, `redux/`
(`*Slice`, `*Selector`, `*Thunk`), `hooks/` and `types/`.

### Admin workspaces

Only the signed-in role's route table is mounted under `/admin`
(`AppRoutes.tsx#adminRoutesForRole`), so a role's router never contains pages
it cannot use.

- **Super Admin, District Admin, Unit Admin** each own a full copy of their
  features (`Admin/SuperAdmin`, `Admin/DistrictAdmin`, `Admin/UnitAdmin`).
- **District Committee, Unit Committee, Community Coordinator, Committee
  Member** own a `config/navigation.ts` and a `routes.tsx` built with
  `Admin/Workspaces/buildWorkspaceRoutes.tsx`, reusing the pages of the panel
  whose scope they share. Pages gate their actions by permission and the API
  filters data by scope, so reuse does not widen access.
- `Admin/Layouts/config/panelNavigation.ts` maps role → workspace → sidebar;
  `panelDashboard.ts` maps role → dashboard loader.

Frontend guards are a convenience; the API re-checks permission and scope on
every request.

### PWA

`vite.config.ts` (manifest, Workbox rules), `components/pwa/`,
`hooks/useInstallPrompt.ts`, `hooks/useOnlineStatus.ts`,
`services/pwa/privateCache.ts`. See `PWA_IMPLEMENTATION.md`.
