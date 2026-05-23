"""Project CRUD endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.models import Document, Project
from app.projects.schemas import ProjectCreate, ProjectOut, ProjectUpdate

router = APIRouter(prefix="/api/v1/projects", tags=["projects"])


@router.post("", response_model=ProjectOut, status_code=201)
async def create_project(data: ProjectCreate, db: AsyncSession = Depends(get_db)) -> ProjectOut:
    """Create a new project."""
    project = Project(**data.model_dump())
    db.add(project)
    await db.commit()
    await db.refresh(project)
    return ProjectOut.model_validate({**project.__dict__, "document_count": 0})


@router.get("", response_model=list[ProjectOut])
async def list_projects(db: AsyncSession = Depends(get_db)) -> list[ProjectOut]:
    """List all projects with document counts."""
    stmt = (
        select(Project, func.count(Document.id).label("document_count"))
        .outerjoin(Document)
        .group_by(Project.id)
        .order_by(Project.created_at.desc())
    )
    result = await db.execute(stmt)
    projects = []
    for project, doc_count in result.all():
        projects.append(
            ProjectOut.model_validate({**project.__dict__, "document_count": doc_count})
        )
    return projects


@router.get("/{project_id}", response_model=ProjectOut)
async def get_project(project_id: str, db: AsyncSession = Depends(get_db)) -> ProjectOut:
    """Get a single project."""
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    count_stmt = select(func.count(Document.id)).where(Document.project_id == project_id)
    doc_count = (await db.execute(count_stmt)).scalar() or 0
    return ProjectOut.model_validate({**project.__dict__, "document_count": doc_count})


@router.patch("/{project_id}", response_model=ProjectOut)
async def update_project(
    project_id: str, data: ProjectUpdate, db: AsyncSession = Depends(get_db)
) -> ProjectOut:
    """Update a project."""
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(project, key, value)
    await db.commit()
    await db.refresh(project)
    count_stmt = select(func.count(Document.id)).where(Document.project_id == project_id)
    doc_count = (await db.execute(count_stmt)).scalar() or 0
    return ProjectOut.model_validate({**project.__dict__, "document_count": doc_count})


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: str, db: AsyncSession = Depends(get_db)) -> None:
    """Delete a project and all its documents."""
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    await db.delete(project)
    await db.commit()
