"""Document upload and management endpoints."""

from pathlib import Path

import structlog
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import get_db
from app.documents.parser import parse_document, parsed_to_json
from app.documents.schemas import DocumentDetailOut, DocumentOut
from app.models import Document, Project

logger = structlog.get_logger()

router = APIRouter(prefix="/api/v1", tags=["documents"])

ALLOWED_TYPES = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
}

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


@router.post(
    "/projects/{project_id}/documents",
    response_model=list[DocumentOut],
    status_code=201,
)
async def upload_documents(
    project_id: str,
    files: list[UploadFile],
    db: AsyncSession = Depends(get_db),
) -> list[DocumentOut]:
    """Upload one or more documents to a project."""
    # Verify project exists
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    uploaded = []
    for file in files:
        # Validate file type
        content_type = file.content_type or ""
        file_type = ALLOWED_TYPES.get(content_type)
        if not file_type:
            # Try to infer from extension
            ext = Path(file.filename or "").suffix.lower()
            if ext == ".pdf":
                file_type = "pdf"
            elif ext == ".docx":
                file_type = "docx"
            else:
                raise HTTPException(
                    status_code=400,
                    detail=f"Unsupported file type: {content_type or ext}. "
                    "Only PDF and DOCX are supported.",
                )

        # Read file content
        content = await file.read()
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail=f"File {file.filename} exceeds 50MB limit.")

        # Save to filesystem
        project_dir = settings.upload_dir / project_id
        project_dir.mkdir(parents=True, exist_ok=True)
        file_path = project_dir / (file.filename or "unnamed")
        file_path.write_bytes(content)

        # Create DB record
        doc = Document(
            project_id=project_id,
            filename=file.filename or "unnamed",
            file_path=str(file_path),
            file_type=file_type,
            file_size=len(content),
            status="uploaded",
        )
        db.add(doc)
        await db.commit()
        await db.refresh(doc)

        # Parse the document
        try:
            doc.status = "parsing"
            await db.commit()

            parsed = parse_document(file_path, file_type)
            doc.parsed_text = parsed_to_json(parsed)
            doc.page_count = parsed["page_count"]
            doc.status = "parsed"
            logger.info(
                "document_parsed",
                doc_id=doc.id,
                filename=doc.filename,
                pages=doc.page_count,
            )
        except Exception as e:
            doc.status = "error"
            doc.error_message = str(e)
            logger.error(
                "document_parse_failed",
                doc_id=doc.id,
                filename=doc.filename,
                error=str(e),
            )

        await db.commit()
        await db.refresh(doc)
        uploaded.append(DocumentOut.model_validate(doc))

    return uploaded


@router.get(
    "/projects/{project_id}/documents",
    response_model=list[DocumentOut],
)
async def list_documents(project_id: str, db: AsyncSession = Depends(get_db)) -> list[DocumentOut]:
    """List all documents in a project."""
    stmt = (
        select(Document)
        .where(Document.project_id == project_id)
        .order_by(Document.created_at.desc())
    )
    result = await db.execute(stmt)
    return [DocumentOut.model_validate(doc) for doc in result.scalars().all()]


@router.get("/documents/{document_id}", response_model=DocumentDetailOut)
async def get_document(document_id: str, db: AsyncSession = Depends(get_db)) -> DocumentDetailOut:
    """Get document details including parsed text."""
    doc = await db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return DocumentDetailOut.model_validate(doc)


@router.delete("/documents/{document_id}", status_code=204)
async def delete_document(document_id: str, db: AsyncSession = Depends(get_db)) -> None:
    """Delete a document."""
    doc = await db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Delete file from disk
    file_path = Path(doc.file_path)
    if file_path.exists():
        file_path.unlink()

    await db.delete(doc)
    await db.commit()
