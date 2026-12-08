# CPIS — Cempai Project Intelligence System
Independent project intelligence, persistent memory and governance for software development. Local-first; no AI provider required for core operations.

Start with [documentation](docs/README.md) and [latest checkpoint](docs/checkpoints/001-2026-12-07.md).

## Local development
Install dependencies separately in `client/` and `server/` using `npm ci`. Configure `server/.env` privately with PORT, NODE_ENV, MONGODB_URI, CPIS_OWNER_ID and CPIS_OWNER_API_KEY. Never commit real credentials. Run `npm run dev` in each directory; run `npm run build` in server to check TypeScript. Backend binds to loopback, port 3000 by default, according to the intended setup; verify actual source before exposing it.

Status: initial decision API and authorized approval implemented; governance verification incomplete. No Gemini integration.
