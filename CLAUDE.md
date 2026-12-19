## Project layout

- `backend/` — FastAPI backend, Python 3.14. Always manage Python dependencies and run Python tooling through `uv` (`uv add`, `uv sync`, `uv run`).
- `frontend/` — Node.js 24 frontend (npm), framework not chosen yet.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage labels are used as-is. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
