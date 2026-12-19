## Project layout

- `backend/` — FastAPI backend, Python 3.14, horizontal layering (`app/api`, `app/core`, `app/models.py`, `app/crud.py`, Alembic under `app/alembic/`). Always manage Python dependencies and run Python tooling through `uv` (`uv add`, `uv sync`, `uv run`).
- `frontend/` — Next.js (App Router, TypeScript, Tailwind) frontend on Node.js 24 with npm.
- `compose.yml` / `compose.override.yml` — four-service Docker Compose stack: `db` (PostgreSQL 18), `backend`, `frontend`, `proxy` (Caddy). `Caddyfile` routes `/api/*` to the backend and everything else to the frontend.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage labels are used as-is. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
