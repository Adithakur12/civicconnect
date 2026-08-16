# CivicConnect

Hackathon-ready civic complaint platform: **Live Scan** (TensorFlow.js), realtime officer desk (Socket.io), Leaflet hotspot map, PWA offline drafts, gamification, and a public transparency page.

## Stack

| Layer | Tech |
|--------|------|
| Frontend | React + Vite, Tailwind CSS v4, Framer Motion, Leaflet, TF.js COCO-SSD, PWA |
| Backend | Node.js + Express, Socket.io |
| DB | PostgreSQL + PostGIS |
| Media | Cloudinary (optional) or inline data URLs |

## Quick start

```bash
cd backend && npm install && npm run migrate && npm run seed && npm run dev
# other terminal
cd frontend && npm install && npm run dev
```

Open http://localhost:5173

**No Postgres installed?** The API auto-falls back to **embedded PGlite** (Postgres-compatible, free, local files under `backend/data/`). Same features via lat/lng + Haversine. When you later install PostgreSQL (+ optional PostGIS), set `DATABASE_URL` and restart — no code changes needed.

### Optional: real PostgreSQL + PostGIS

```bash
docker compose up -d   # or local Postgres
# then update backend/.env DATABASE_URL and re-run migrate/seed
```

**Demo login**
- OTP: `123456` (from `DEMO_OTP` in `.env`)
- Officer: `9999999999`
- Citizen: `9000000001` … `9000000005`

OTP is also printed in the backend console (no paid SMS required).

## Features shipped

1. **Live Scan** — in-browser COCO-SSD, bounding boxes, confidence meter, category override, auto-fill form  
2. **Realtime** — Socket.io updates on officer dashboard + citizen status notifications (Notification API)  
3. **Live map** — Leaflet clusters + heatmap (OSM tiles, no Mapbox key)  
4. **Landing ticker** — active / resolved-this-week counters  
5. **UI** — Tailwind, motion transitions, dark mode, skeletons, mobile-first PWA  
6. **Gamification** — civic score, badges, ward leaderboard  
7. **AR pin drop** — camera + draggable pin overlay  
8. **Voice-to-complaint** — Web Speech API + keyword triage  
9. **Before/After slider** — when officer uploads after-photo on resolve  
10. **+1 upvote** — duplicate nearby flow boosts priority  
11. **Route optimize** — nearest-neighbor order for today’s assignments  
12. **Transparency** — `/transparency` public stats (no login)

## Free-tier trade-offs (intentional)

| Choice | Why |
|--------|-----|
| **Leaflet + OSM** vs Mapbox | No API key / billing |
| **COCO-SSD** vs custom model | Works offline in-browser; no “pothole” class — maps litter/lights/road context; override always available. Plug a Teachable Machine model URL later |
| **Console / DEMO_OTP** vs Twilio | Zero SMS cost for hackathons |
| **Inline photos** if Cloudinary unset | App still demos without Cloudinary keys |
| **TF.js on client** | Larger frontend bundle (~few MB) — acceptable for the Live Scan differentiator; backend stays light |

## Optional Cloudinary

Set in `backend/.env`:

```
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

## API sketch

- `POST /api/auth/otp/request` · `POST /api/auth/otp/verify` · `GET /api/auth/me`
- `POST /api/complaints` · `GET /api/complaints` · `PATCH /api/complaints/:id/status`
- `POST /api/complaints/:id/upvote` · `GET /api/complaints/map`
- `GET /api/complaints/route/optimize` · `GET /api/complaints/stats/*`
- `POST /api/upload`
- Socket events: `complaint:created` · `complaint:new` · `complaint:updated` · `complaint:status`

Existing OTP auth, complaint lifecycle, and hourly SLA cron are preserved and extended (not replaced).
