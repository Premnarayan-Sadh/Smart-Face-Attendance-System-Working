# Smart Face Attendance System

Production-ready browser-based face-recognition attendance app. Works on Android, iOS, Windows — no install required.

## Stack
- **Frontend**: React + Tailwind + shadcn/ui + face-api.js + sonner
- **Backend**: FastAPI + MongoDB (Motor) + JWT + bcrypt
- **Face recognition**: face-api.js (128-d descriptors) — runs entirely in the browser, server stores only the descriptor vector
- **Liveness**: temporal multi-frame check
- **Geofence**: Haversine distance vs admin-configured lat/lng/radius

## Quick Start
```bash
# Frontend
cd frontend && yarn && yarn start

# Backend
cd backend && pip install -r requirements.txt
# .env: MONGO_URL, DB_NAME, JWT_SECRET, ADMIN_DEFAULT_USERNAME, ADMIN_DEFAULT_PASSWORD
uvicorn server:app --host 0.0.0.0 --port 8001
```

## Default Admin
`admin / admin123` — change immediately from **Admin → Settings**.

## Flows
1. **Employee** opens `/` → taps `ATTENDANCE` → grants GPS + camera → liveness + face match → toast with Check In / Check Out / Already Checked Out / Outside Premises / Not Recognized.
2. **Admin** opens `/admin/login` → manages employees, registers 5 face poses (Front/Left/Right/Up/Down), sets geofence (lat/lng/radius), views reports, exports CSV/Excel.

## API Routes (all under `/api`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/login` | — | Admin login → JWT |
| GET | `/auth/me` | Bearer | Current admin |
| POST | `/auth/change-password` | Bearer | Update password |
| GET/POST | `/employees` | Bearer | List/create employees |
| GET/PATCH/DELETE | `/employees/{id}` | Bearer | Get/edit/delete |
| GET | `/settings` | Bearer | Geofence config |
| PUT | `/settings` | Bearer | Update geofence |
| GET | `/settings/public` | — | Kiosk-safe radius info |
| POST | `/attendance/check` | — | Public kiosk endpoint (descriptor + lat/lng) |
| GET | `/attendance` | Bearer | List w/ `date_from/date_to/employee_id` |
| GET | `/attendance/today` | Bearer | Today's records |
| GET | `/dashboard/stats` | Bearer | KPIs |
| GET | `/reports/export?format=csv\|xlsx` | Bearer | Export |

## Deployment
- **Frontend**: Vercel — set `REACT_APP_BACKEND_URL` env var.
- **Backend**: Render / Koyeb / Fly.io — set `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `ADMIN_DEFAULT_USERNAME`, `ADMIN_DEFAULT_PASSWORD`, `CORS_ORIGINS`.
- **Database**: Any MongoDB (Atlas free tier works). (Original spec mentioned PostgreSQL/Neon; we use MongoDB to match the platform stack — identical product, simpler schema.)

## Roadmap
See `/app/memory/PRD.md`.
