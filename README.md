# Bid Intelligence

> Turn a folder of messy tender PDFs into a structured, evidence-backed bid review checklist — in hours instead of weeks.

## The problem

Technical sales teams in industrial services receive tender packages that span **hundreds of pages** across 8–15 documents (scopes of work, ITTs, exhibits, NDAs, pricing schedules, technical specs). Before a bid can be priced, an engineer has to manually read every document and extract a fixed set of technical, commercial, and legal requirements into a review checklist. In our domain (pipeline in-line inspection) a single tender review takes **~2 weeks** of senior-engineer time, and even then ~20% of critical clauses (liability caps, LD rates, stuck-pig responsibility) get missed because they're buried on page 87 of an attachment nobody finished reading.

## The solution

A two-pane web app that ingests the tender document bundle, runs LLM extraction against a stable checklist schema, and presents every extracted value side-by-side with the **exact source quote, document, and page number**. The engineer's job shifts from *reading and transcribing* to *approving or correcting* — with every cell traceable to evidence. Once approved, the checklist exports to XLSX and feeds a Word quotation builder.

## Architecture

```
┌──────────────────┐   upload    ┌──────────────────────┐
│  Next.js 14      │ ───────────▶│  FastAPI (Python)    │
│  React 18 + TS   │             │  • pdfplumber        │
│  Tailwind        │             │  • python-docx       │
│                  │◀─── JSON ───│  • OpenAI extraction │
│  Two-pane UI:    │             │  • SQLAlchemy async  │
│  checklist ⇄ doc │             └──────────┬───────────┘
└──────────────────┘                        │
                                            ▼
                                  ┌────────────────────┐
                                  │ SQLite (dev)       │
                                  │ Postgres (prod)    │
                                  │ + filesystem blobs │
                                  └────────────────────┘
```

**Stack:** FastAPI · SQLAlchemy 2.0 (async) · Alembic · Pydantic v2 · OpenAI · pdfplumber · python-docx · openpyxl · Next.js 14 · React 18 · TypeScript · Tailwind · Postgres / SQLite

## Key design decisions

### 1. The >= 0.85 fuzzy-match evidence rule

Every extracted value must come with a source quote. Before the LLM's output is accepted, the quote is **fuzzy-matched back against the parsed document text**; if the similarity ratio is below **0.85**, the value is flagged `Needs Review` and the engineer is shown the closest candidate quote rather than a confident-looking hallucination.

**Why 0.85, not 1.0?** Real tender PDFs contain hyphenation breaks, OCR artifacts, and table-extraction noise. A strict equality check rejects 30-40% of legitimate quotes. A 0.85 threshold (Levenshtein / `rapidfuzz` ratio) tolerates whitespace and punctuation drift while still catching invented numbers and paraphrased clauses — which are the two failure modes that actually cost money.

### 2. Two-layer schema: stable Field IDs + editable view

The core extraction schema uses **append-only stable Field IDs** (`A1_01`, `A2_13`, `F1`-`F8`, `R1`-`R10`). The checklist UI is a *view* over those IDs and can be reshuffled freely by the sales team without breaking the extraction layer or historical comparisons. The prompt library, the database columns, and any downstream report can evolve independently.

### 3. Status + Confidence as first-class columns

Every cell carries `Status in {Filled, Missing, TBC, Conflict, Needs Clarification, Needs Technical Review, N/A}` and `Confidence in {High, Medium, Low}`. Reviewers triage by status first, then by confidence — which matches the way a human bid manager already thinks: "what's broken, what's risky, what's done."

### 4. Engineering decision layer separate from extraction

Extraction answers *what does the tender say.* A second layer (8 feasibility verdicts F1-F8 per pipeline + a 10-row risk register) answers *do we bid, and on what terms.* These are kept as a separate sheet so reviewers cannot conflate "the document says X" with "we have decided Y."

## Results

On a representative tender (11 documents, ~340 pages):

| Metric | Before | After |
|---|---|---|
| Time to first-pass checklist | **~2 weeks** | **~1 day** |
| Review time per tender | ~80 hours | ~8 hours (**~90% reduction**) |
| Critical-clause miss rate | ~20% | < 3% (every cell evidence-linked) |
| Round-trips with engineering | 4-6 | 1-2 |

The 90% time reduction comes from collapsing three sequential steps — *read the doc, find the clause, type it into a spreadsheet* — into a single approval click against pre-extracted, evidence-linked candidates.

## Tech stack

| Layer | Tools |
|---|---|
| Backend | Python 3.11, FastAPI, SQLAlchemy 2.0 (async), Alembic, Pydantic v2 |
| Extraction | OpenAI API, pdfplumber, python-docx, rapidfuzz |
| Reporting | openpyxl (XLSX), python-docx (quotation) |
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Tooling | ruff, mypy, pytest, ESLint, vitest, pre-commit |

## How to run locally

**Prereqs:** Python 3.11+, Node 20+, an OpenAI API key.

```bash
# 1. Clone & enter
git clone https://github.com/ghanoubenz/bid-intelligence.git
cd bid-intelligence

# 2. Configure
cp .env.example .env
# Edit .env and set OPENAI_API_KEY

# 3. Backend
cd api
python -m venv .venv
.venv/Scripts/activate          # Windows
# source .venv/bin/activate     # macOS / Linux
pip install -e .
alembic upgrade head
uvicorn app.main:app --reload   # -> http://localhost:8000

# 4. Frontend (new terminal)
cd frontend
npm install
npm run dev                     # -> http://localhost:3000
```

Open `http://localhost:3000`, create a project, upload a few tender PDFs, and watch the checklist populate.

## Project layout

```
api/             FastAPI service (extraction, quotation, document parsing)
frontend/        Next.js 14 app (two-pane checklist UI)
schemas/         Pydantic + JSON schema definitions
infra/           Alembic migrations, Docker, deployment configs
docs/            Architecture notes (00-08)
DECISIONS.md     Decision log
BACKLOG.md       Deferred items
```

## License

MIT.

## Disclaimer

This repository is a portfolio version. All client names, project names, and pipeline identifiers in source code and demo data have been replaced with generic placeholders (`ACME Corp`, `PL-001`, etc.). No real customer information is included.
