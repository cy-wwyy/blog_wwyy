## Project layout

- `backend/` — FastAPI backend, Python 3.14, horizontal layering (`app/api`, `app/core`, `app/models.py`, `app/crud.py`, Alembic under `app/alembic/`). Always manage Python dependencies and run Python tooling through `uv` (`uv add`, `uv sync`, `uv run`).
- `frontend/` — Next.js (App Router, TypeScript, Tailwind) frontend on Node.js 24 with npm.
- `compose.yml` / `compose.override.yml` — four-service Docker Compose stack: `db` (PostgreSQL 18), `backend`, `frontend`, `proxy` (Caddy). `Caddyfile` routes `/api/*` to the backend and everything else to the frontend.

## Testing

- Backend: `cd backend && uv run pytest`. Integration tests use a temporary `blog_test` database on the local Postgres container (created, migrated and dropped by `tests/conftest.py`); `uv run pytest -m "not integration"` runs the DB-free tests.
- Frontend E2E: `cd frontend && npm run test:e2e` (Playwright headless Chromium; requires the Docker stack running and `npx playwright install chromium`). Targets `http://localhost` by default (`PLAYWRIGHT_BASE_URL` to override); login uses `E2E_USERNAME`/`E2E_PASSWORD` (default `arya`/`123456`).

## Development workflow

- Docker images are delivery/deployment artifacts, not a development hot-reload mechanism. During development never rebuild images or run production/container verification: keep `db` running, stop `frontend backend proxy` containers, run `cd backend && uv run fastapi dev` (port 8000) and `cd frontend && npm run dev` (port 3000, `/api` rewrites to `localhost:8000`), and verify against `http://localhost:3000` (e.g. `PLAYWRIGHT_BASE_URL=http://localhost:3000`). Apply migrations to the dev DB as usual.
- Build Docker images only once at phase end / delivery (or when the user explicitly asks for a deployment build), and only for changed services: `docker compose up -d --build --wait backend` / `frontend`. Then restore the full stack and run backend pytest and frontend E2E against `http://localhost`.
- On this VM Docker uses the `vfs` storage driver (the root filesystem is overlay), so every build step full-copies large layers (e.g. `node_modules` with ~44k files) and an image build can take several minutes; therefore keep image rebuilds strictly to phase end.
- On this VM the shell is outside the `docker` group: wrap Docker commands in `sg docker -c "..."`. Compose/Buildx plugins live in `~/.docker/cli-plugins`; keep `build.network: host` in `compose.yml` (local DNS proxy breaks container build DNS).
- If a user instruction conflicts with best practices or established project conventions, surface the concern and confirm once before executing rather than blindly following it.
- Current progress, roadmap and project-specific gotchas: see `STATUS.md`.

## Tech stack decisions

- Backend: SQLModel (SQLAlchemy 2 + Pydantic), Alembic, psycopg 3, pydantic-settings, uv, Ruff, ty, pytest. Auth is httpOnly cookie + DB session table (hash opaque tokens, `pwdlib[argon2]` password hashing, `SameSite=Lax` + Origin check for CSRF). Posts store Markdown source; render with markdown-it-py + mdit-py-plugins + nh3.
- Frontend: shadcn/ui on **Base UI** (not Radix), Tailwind 4 + typography, lucide-react, RSC for public pages + TanStack Query for admin, react-hook-form + zod, openapi-typescript + openapi-fetch generated from the backend OpenAPI schema, Prettier. Admin article editor uses **MDXEditor** (`@mdxeditor/editor`, built on Lexical 0.48 — loaded client-only via `next/dynamic` with `ssr: false`) with Markdown round-trip, WYSIWYG GFM tables, CodeMirror code blocks, diff/source modes, admonitions/frontmatter; media-library images are inserted via a custom toolbar button. Do not add direct `lexical` 0.54 deps (duplicate Lexical copies crash at runtime); MDXEditor owns the Lexical 0.48 stack.
- Public site themes: built-in theme registry where each theme combines a layout variant (public page components) with its own CSS design tokens (colors, fonts, radius, spacing). Switched from admin via `site_settings` key `appearance` (`{"theme": "<id>"}`); unknown ids fall back to the default theme. The `/admin` UI keeps its own shadcn theme.

## UI conventions

- Use the `shadcn` skill for UI work and run its CLI as `npx shadcn@latest`. The component base is **Base UI**: use `render` props instead of `asChild`, and Base UI toast (`toast.add()`).
- Before writing any UI element (button, input, form field, dialog, badge, etc.), check `frontend/src/components/ui` for an existing shadcn component and compose with it; if missing, add it with `npx shadcn@latest add <component>`. Never hand-roll a lookalike — style must stay consistent across the app.
- Follow the shadcn skill rules: semantic color tokens, `gap-*` (not `space-y-*`), `size-*`, `FieldGroup`/`Field` for forms, `data-invalid`/`aria-invalid`, `data-icon` on button icons, every Dialog/Sheet/Drawer needs a Title.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage labels are used as-is. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
