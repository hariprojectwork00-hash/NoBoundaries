# QR P2P File Share (Stage 1-8 core, lean build)

## Run locally
Backend (Python 3.11+):
  cd backend && python -m venv .venv && source .venv/bin/activate
  pip install -r requirements.txt
  cp .env.example .env   # optional
  python manage.py runserver 8000      # daphne serves ASGI/WebSockets
Frontend (Node 18+):
  cd frontend && npm install && npm run dev
Open http://localhost:5173 on the sender. Phones must reach it over HTTPS
(use `npx localtunnel --port 5173` or deploy), since camera/WebRTC/crypto need a secure context.

## Production
- Frontend: Vercel/Netlify (set VITE_API_BASE / VITE_WS_BASE to the backend URL).
- Backend: Render (daphne config.asgi:application), set REDIS_URL, SECRET_KEY, ALLOWED_HOSTS, CORS_ORIGINS.
- TURN: run coturn with `use-auth-secret`, set TURN_URL + TURN_SECRET on the backend. Without TURN, strict networks will fail (no cloud fallback by design).

## Security design
- Session id + sender token on server (Redis/cache, 10 min TTL). Receiver must be approved by the sender before the sender sends an offer.
- A 256-bit secret lives only in the QR URL #fragment (never sent to the server). AES-256-GCM key = HKDF(secret).
  Every chunk is encrypted+authenticated end to end, so a malicious signaling server cannot read or alter data, on top of DTLS.
- Server relays SDP/ICE only. No file bytes, no file names.

## Not done yet (honest list)
In-app QR camera scanner (phone camera opens the link; add html5-qrcode), PWA, whole-file SHA-256 (per-chunk GCM auth used instead),
pause/resume/recovery, rate limiting, single-use join tokens, Django REST Framework/Postgres/history, landing page sections, Tailwind styling.
Nothing here has been tested on real devices.
