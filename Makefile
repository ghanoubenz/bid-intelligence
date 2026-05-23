.PHONY: api dev lint test test-api test-frontend fmt install precommit setup migrate migration

# ── API (FastAPI) ───────────────────────────────────────────────
api:
	cd api && poetry run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# ── Frontend (Next.js) ──────────────────────────────────────────
dev:
	cd frontend && npm run dev

# ── Quality ─────────────────────────────────────────────────────
lint:
	cd api && poetry run ruff check . && poetry run ruff format --check . && poetry run mypy app
	cd frontend && npm run lint

fmt:
	cd api && poetry run ruff format . && poetry run ruff check --fix .
	cd frontend && npx prettier --write "src/**/*.{ts,tsx,js,jsx,json,css}"

test: test-api test-frontend

test-api:
	cd api && poetry run pytest --cov=app -v

test-frontend:
	cd frontend && npm test

# ── Migrations ──────────────────────────────────────────────────
migrate:
	cd api && poetry run alembic -c alembic.ini upgrade head

migration:
	@read -p "Migration message: " msg; \
	cd api && poetry run alembic -c alembic.ini revision --autogenerate -m "$$msg"

# ── Setup ───────────────────────────────────────────────────────
install:
	cd api && poetry install
	cd frontend && npm install

precommit:
	poetry run pre-commit install

setup: install
	@echo ""
	@echo "Setup complete. Run in separate terminals:"
	@echo "  make api   - FastAPI backend on :8000"
	@echo "  make dev   - Next.js frontend on :3000"
