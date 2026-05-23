"""Extraction endpoints: trigger LLM extraction, download checklist/quotation."""

import logging
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.extraction.agent import run_extraction
from app.extraction.checklist_filler import fill_checklist
from app.extraction.schemas import ExtractionResult
from app.models import Document, ExtractionRecord, GeneratedFile, Project
from app.quotation.builder import build_quotation

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/projects", tags=["extraction"])


# ── Request / response schemas ────────────────────────────────────────────────

class ExtractionStatus(BaseModel):
    project_id: str
    status: str           # "done" | "error" | "not_run"
    missing_count: int = 0
    pipeline_count: int = 0
    error_message: str | None = None


class ExtractionOut(BaseModel):
    project_id: str
    status: str
    result: dict


class QuotationRequest(BaseModel):
    pricing: dict | None = None


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _get_project_or_404(project_id: str, db: AsyncSession) -> Project:
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


async def _get_document_texts(project_id: str, db: AsyncSession) -> list[str]:
    stmt = select(Document).where(
        Document.project_id == project_id,
        Document.parsed_text.isnot(None),
    )
    result = await db.execute(stmt)
    docs = result.scalars().all()
    if not docs:
        raise HTTPException(
            status_code=422,
            detail="No parsed documents found — upload and parse documents first.",
        )
    return [d.parsed_text for d in docs if d.parsed_text]


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/{project_id}/extract", response_model=ExtractionStatus)
async def trigger_extraction(
    project_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExtractionStatus:
    """
    Run 3-pass LLM extraction on all parsed documents for a project.
    Saves the result to the DB and pre-generates the Excel checklist.
    """
    project = await _get_project_or_404(project_id, db)
    texts = await _get_document_texts(project_id, db)

    logger.info("Starting extraction for project %s (%s)", project_id, project.name)

    try:
        extraction_result: ExtractionResult = await run_extraction(project_id, texts)
    except Exception as exc:
        logger.exception("Extraction failed for project %s", project_id)
        # Persist the error so UI can show it
        existing = await db.get(ExtractionRecord, project_id)
        if existing:
            existing.status = "error"
            existing.error_message = str(exc)
        else:
            db.add(ExtractionRecord(
                project_id=project_id,
                result_json={},
                status="error",
                error_message=str(exc),
            ))
        await db.commit()
        raise HTTPException(status_code=500, detail=f"Extraction failed: {exc}") from exc

    # Upsert extraction record
    stmt = select(ExtractionRecord).where(ExtractionRecord.project_id == project_id)
    record = (await db.execute(stmt)).scalar_one_or_none()
    if record:
        record.result_json = extraction_result.model_dump()
        record.status = "done"
        record.error_message = None
    else:
        record = ExtractionRecord(
            project_id=project_id,
            result_json=extraction_result.model_dump(),
            status="done",
        )
        db.add(record)

    # Update project status
    project.status = "extracted"

    await db.flush()

    # Pre-generate Excel checklist and persist path
    try:
        checklist_path = fill_checklist(extraction_result, project.name)
        _upsert_generated_file(db, project_id, "checklist", str(checklist_path))
    except Exception as exc:
        logger.warning("Checklist generation failed: %s", exc)

    await db.commit()

    return ExtractionStatus(
        project_id=project_id,
        status="done",
        missing_count=len(extraction_result.missing),
        pipeline_count=len(extraction_result.technical.pipelines),
    )


@router.get("/{project_id}/extraction", response_model=ExtractionOut)
async def get_extraction(
    project_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExtractionOut:
    """Return the latest extraction result JSON for a project."""
    await _get_project_or_404(project_id, db)
    stmt = select(ExtractionRecord).where(ExtractionRecord.project_id == project_id)
    record = (await db.execute(stmt)).scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="No extraction run yet for this project")
    return ExtractionOut(
        project_id=project_id,
        status=record.status,
        result=record.result_json,
    )


@router.get("/{project_id}/checklist")
async def download_checklist(
    project_id: str,
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    """Download the pre-generated Excel checklist. Regenerates if not cached."""
    project = await _get_project_or_404(project_id, db)
    extraction_result = await _load_extraction_or_404(project_id, db)

    path = await _get_or_generate_file(db, project_id, "checklist",
                                       lambda: fill_checklist(extraction_result, project.name))

    return FileResponse(
        path=str(path),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=Path(path).name,
    )


@router.get("/{project_id}/quotation")
async def download_quotation(
    project_id: str,
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    """Download the Commercial Offer Word document. Regenerates if not cached."""
    project = await _get_project_or_404(project_id, db)
    extraction_result = await _load_extraction_or_404(project_id, db)

    path = await _get_or_generate_file(db, project_id, "quotation",
                                       lambda: build_quotation(extraction_result, project.name))

    return FileResponse(
        path=str(path),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=Path(path).name,
    )


@router.post("/{project_id}/quotation")
async def generate_quotation_with_pricing(
    project_id: str,
    body: QuotationRequest,
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    """
    Generate (or regenerate) the Commercial Offer Word document with optional pricing data.

    Supply a ``pricing`` body to embed actual lump-sum prices into the schedule;
    omit it to produce a blank-price template identical to the GET endpoint.
    Each call always writes a fresh file — it is never served from cache.
    """
    project = await _get_project_or_404(project_id, db)
    extraction_result = await _load_extraction_or_404(project_id, db)

    try:
        out_path = build_quotation(extraction_result, project.name, pricing=body.pricing)
    except Exception as exc:
        logger.exception("Quotation generation failed for project %s", project_id)
        raise HTTPException(status_code=500, detail=f"Quotation generation failed: {exc}") from exc

    _upsert_generated_file(db, project_id, "quotation", str(out_path))
    await db.commit()

    return FileResponse(
        path=str(out_path),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=Path(out_path).name,
    )


# ── Private helpers ───────────────────────────────────────────────────────────

async def _load_extraction_or_404(project_id: str, db: AsyncSession) -> ExtractionResult:
    stmt = select(ExtractionRecord).where(ExtractionRecord.project_id == project_id)
    record = (await db.execute(stmt)).scalar_one_or_none()
    if not record or record.status != "done":
        raise HTTPException(
            status_code=404,
            detail="Extraction not yet run or failed — call POST /extract first",
        )
    return ExtractionResult.model_validate(record.result_json)


def _upsert_generated_file(
    db: AsyncSession, project_id: str, file_type: str, file_path: str
) -> None:
    """Schedule an upsert of GeneratedFile — caller must await db.flush/commit."""
    gf = GeneratedFile(project_id=project_id, file_type=file_type, file_path=file_path)
    db.add(gf)


async def _get_or_generate_file(
    db: AsyncSession, project_id: str, file_type: str, generator
) -> str:
    """Return cached file path or regenerate."""
    stmt = (
        select(GeneratedFile)
        .where(GeneratedFile.project_id == project_id, GeneratedFile.file_type == file_type)
        .order_by(GeneratedFile.created_at.desc())
    )
    gf = (await db.execute(stmt)).scalars().first()

    if gf and Path(gf.file_path).exists():
        return gf.file_path

    path = generator()
    new_gf = GeneratedFile(project_id=project_id, file_type=file_type, file_path=str(path))
    db.add(new_gf)
    await db.commit()
    return str(path)
