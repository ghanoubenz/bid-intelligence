# Local Development Guide

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Python | 3.13+ | [python.org](https://www.python.org/downloads/) |
| Poetry | 1.8+ | `pip install poetry` |
| Node.js | 22 LTS | [nodejs.org](https://nodejs.org/) |

That's it. No Docker, no database server, no Redis.

## First-time setup

```bash
# 1. Navigate to the project
cd C:\Tendring

# 2. Create your .env file
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY

# 3. Install dependencies
make install
```

## Running the application

Open two terminals:

```bash
# Terminal 1 — API (FastAPI on port 8000)
make api

# Terminal 2 — Frontend (Next.js on port 3000)
make dev
```

Verify:
- API health: http://localhost:8000/api/v1/health
- API docs: http://localhost:8000/docs
- Frontend: http://localhost:3000

The SQLite database file (`bid_intelligence.db`) is created automatically
on first run. No setup needed.

## Common commands

| Command | What it does |
|---------|-------------|
| `make api` | Run FastAPI with live reload |
| `make dev` | Run Next.js dev server |
| `make lint` | Run all linters (ruff, mypy, eslint) |
| `make fmt` | Auto-format all code |
| `make test` | Run all tests (pytest + vitest) |
| `make test-api` | Run Python tests only |
| `make test-frontend` | Run frontend tests only |
| `make migrate` | Run Alembic migrations |
| `make migration` | Generate a new Alembic migration |

## Project structure

```
C:\Tendring\
├── api/                 Python backend (FastAPI + Poetry)
│   ├── app/
│   │   ├── main.py      Entry point + /health endpoint
│   │   ├── core/        Config, DB, logging, background tasks, llm_service (M3+)
│   │   ├── auth/        Authentication (M1+)
│   │   ├── projects/    Project CRUD (M1+)
│   │   ├── documents/   Upload + parsing (M2+)
│   │   ├── extraction/  LLM pipeline (M3+)
│   │   ├── offer_mapping/  Schema mapping (M6+)
│   │   └── audit/       Audit log (M1+)
│   └── tests/
├── frontend/            Next.js + TypeScript + Tailwind
├── infra/migrations/    Alembic migrations
├── schemas/             JSON schemas for LLM pass outputs
├── test-fixtures/       Anonymized test bids
├── docs/                Specification (read-only)
├── DECISIONS.md         Architecture decision log
└── BACKLOG.md           Deferred items
```

## Environment variables

All config is in `.env` (never committed). See `.env.example` for the full list.

| Variable | Required | Default | Notes |
|----------|----------|---------|-------|
| `DATABASE_URL` | no | `sqlite+aiosqlite:///./bid_intelligence.db` | SQLite file path |
| `OPENAI_API_KEY` | yes | — | The only external service |
| `UPLOAD_DIR` | no | `./uploads` | Where uploaded files are stored |
| `SECRET_KEY` | yes | — | JWT signing key |
| `APP_ENV` | no | `development` | `development` or `production` |
| `LOG_LEVEL` | no | `DEBUG` | Python log level |

## Before committing

```bash
make lint   # must pass
make test   # must pass
```

Pre-commit hooks enforce this automatically after `make precommit`.

## Troubleshooting

**Port already in use:**
```bash
# Find what's using the port
netstat -ano | findstr :8000
# Kill the process or change the port
```

**Poetry can't find Python:**
```bash
cd api && poetry env use "C:/Users/.../Python313/python.exe"
```

**Reset the database:**
```bash
# Just delete the file and re-run migrations
del api\bid_intelligence.db
make migrate
```
