# Smart Face Attendance System — PRD

## Original Problem Statement
Build a production-ready Face Recognition Attendance Web App that works in any browser (Android, iOS, Windows). Employees tap a single "ATTENDANCE" button → GPS check → camera → face detect → liveness → face match → check-in / check-out. Admin panel for employee management, attendance reports (CSV/Excel), GPS geofence settings, and dark mode.

## Tech Stack (as implemented)
- Frontend: React + Tailwind CSS + shadcn/ui (instead of MUI — same Material design principles, Swiss/Brutalist theme), face-api.js for in-browser face detection/recognition/descriptors, sonner for toasts, react-router.
- Backend: FastAPI + Motor (async MongoDB) + bcrypt + PyJWT + openpyxl/csv.
- DB: MongoDB (replaces PostgreSQL per platform standard).
- Auth: JWT bearer, default admin seeded on startup.

## User Personas
1. **Employee (Kiosk user)** — taps ATTENDANCE button; no login required.
2. **Admin** — manages employees, registers faces (5 poses), configures geofence, views reports, exports CSV/XLSX.

## Core Requirements — Status
| Requirement | Status |
|---|---|
| Kiosk single ATTENDANCE button | ✅ |
| GPS permission + geofence (Haversine, configurable lat/lng/radius) | ✅ |
| Camera open → close automatically | ✅ |
| Face detect + descriptor (face-api.js, 128-d) | ✅ |
| Liveness check (multi-frame temporal gap) | ✅ basic |
| Match against registered employees (euclidean ≤ threshold) | ✅ |
| 1st scan = Check In, 2nd = Check Out, 3rd = Already Checked Out | ✅ |
| Toast feedback (Welcome / Outside / Not recognized) | ✅ |
| Admin login (JWT) + change password | ✅ |
| Employee CRUD (search, edit, delete) | ✅ |
| Face registration wizard (5 poses) | ✅ |
| Dashboard KPIs (total / present / absent / checked out) | ✅ |
| Attendance reports (filter by date / employee) | ✅ |
| Export CSV + Excel (xlsx) | ✅ |
| Settings: company lat/lng/radius, match threshold, Google Sheet ID field | ✅ |
| Dark mode toggle (kiosk + admin) | ✅ |
| Mobile-first responsive | ✅ |
| Public `/settings/public` for kiosk to know radius | ✅ |

## Architecture Tasks Done
- MongoDB collections: `admins`, `employees`, `attendance`, `settings`.
- Auto-seed admin (`admin/admin123`) and default geofence settings on startup.
- `/api` prefix on every backend route; CORS open.
- Face descriptors stored as List[float] on Employee.face_samples[].
- Reports streamed via `StreamingResponse`.

## Implementation Log
- **2026-06-10**: MVP shipped. Backend tested via 26 pytest cases (100% pass). Kiosk + Admin (Dashboard, Employees, Employee form with 5-pose wizard, Attendance, Settings) all routed and rendering.

## Prioritized Backlog
**P0 — not implemented**
- Google Sheets live sync (service account upload UI + sync job). Field exists in settings; sync is deferred.

**P1**
- Anti-spoofing depth: blink/mouth-open challenge (currently temporal gap only).
- Server-side rate limiting on `/api/attendance/check`.
- Timezone-aware "today" calculation using `settings.timezone`.

**P2**
- Per-shift late detection (mark `status=late` if check_in > shift start).
- Bulk employee CSV import.
- Audit log of admin actions.
- Docker compose file + deployment guide (Vercel/Render/Neon).

## Test Credentials
See `/app/memory/test_credentials.md`. Default admin: `admin / admin123`.

## Backend Endpoints (cheat-sheet)
- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`
- `GET/POST/PATCH/DELETE /api/employees[/:id]`
- `GET /api/settings`, `GET /api/settings/public`, `PUT /api/settings`
- `POST /api/attendance/check` (kiosk, public)
- `GET /api/attendance`, `GET /api/attendance/today`
- `GET /api/dashboard/stats`
- `GET /api/reports/export?format=csv|xlsx`
