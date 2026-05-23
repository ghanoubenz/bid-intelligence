# Decisions Log

Architectural and design decisions for Bid Intelligence — Phase 1.

Format: `### YYYY-MM-DD — Title` / `status: final | provisional`

---

### 2026-04-16 — Zero external dependencies (except OpenAI)

**Status:** final
**Context:** Phase 1 runs entirely on one laptop. No Docker, no cloud, no services to install.
**Decision:** SQLite for database (file on disk), local filesystem for uploads, asyncio background tasks instead of Celery+Redis. The only external dependency is the OpenAI API.
**Rationale:** Absolute minimum setup. `pip install` + `npm install` and you're running. Cloud migration (Postgres, Redis, S3) happens after Phase 1 is validated.

---

### 2026-04-16 — Git hosting: local-only for now

**Status:** final
**Context:** Repo is on the developer's laptop. No GitHub/GitLab remote yet.
**Decision:** Git repo is local. `.github/workflows/ci.yml` is written and committed but inactive until the repo is pushed to GitHub.
**Rationale:** CI config is ready for when we need it. Until then, `make lint` and `make test` are the pre-commit gate.

---

### 2026-04-16 — Database: SQLite (not Postgres)

**Status:** provisional
**Context:** Need a database but no Docker and no services to install.
**Decision:** SQLite via aiosqlite + SQLAlchemy async. Database is a single file (`bid_intelligence.db`). Behind SQLAlchemy's abstraction so switching to Postgres later requires only a connection string change.
**Rationale:** Built into Python. Zero install. Good enough for single-user Phase 1. JSONB columns become JSON columns (SQLite supports JSON).

---

### 2026-04-16 — Background tasks: asyncio (not Celery)

**Status:** provisional
**Context:** Extraction takes 30–120s. Celery needs Redis. No Docker = no Redis.
**Decision:** Use `asyncio.create_task()` in FastAPI for background extraction. Frontend polls a status endpoint. Simple in-memory task registry.
**Rationale:** Single user, single process. No broker needed. Extraction runs as a background coroutine. Upgrade to Celery+Redis when moving to multi-user/cloud.

---

### 2026-04-16 — Auth: local email/password + JWT

**Status:** final
**Context:** Need auth but no external identity providers (no Auth0, no Azure AD).
**Decision:** Local user registration with bcrypt-hashed passwords, JWT access tokens. `users` table in SQLite.
**Rationale:** Zero external dependencies.

---

### 2026-04-16 — File storage: local filesystem

**Status:** final
**Context:** Need to store uploaded documents and page PNGs.
**Decision:** `./uploads/` directory, organized by project ID. Behind a storage interface so we can swap to S3 later.
**Rationale:** Simplest possible. Just pathlib.

---

### 2026-04-16 — Observability: structlog only

**Status:** provisional
**Context:** Need logging but no external services.
**Decision:** structlog with console output in development, JSON output in production.
**Rationale:** Logs are enough for local single-user development.

---

### 2026-04-16 — Task runner: Makefile

**Status:** provisional
**Context:** Need a consistent way to run dev commands.
**Decision:** GNU Make. Targets: api, dev, lint, test, fmt, setup, migrate.
**Rationale:** Universal, no extra dependency.

---

### 2026-04-16 — Drop Camelot, use pdfplumber for table extraction

**Status:** provisional
**Context:** Camelot's dependency `pdftopng` has no Windows wheels for Python 3.13.
**Decision:** Use pdfplumber's `extract_tables()` for tables, PyMuPDF for page PNG rendering.
**Rationale:** pdfplumber's table extraction is robust. Can revisit Camelot if insufficient.

---

### 2026-04-16 — Python 3.13 (not 3.12)

**Status:** final
**Context:** Developer's machine has Python 3.13.3.
**Decision:** Target Python 3.13. All tooling configured for 3.13.
**Rationale:** Using what's available. Backwards-compatible with 3.12 code.

---

## Deferred

- Postgres (when moving to cloud/multi-user)
- Redis + Celery (when moving to cloud/multi-user)
- S3/MinIO file storage (after Phase 1)
- Docker Compose (after Phase 1)
- Sentry error tracking (cloud move)
- OpenTelemetry tracing (if needed)
- SSO (if multi-user is added)
