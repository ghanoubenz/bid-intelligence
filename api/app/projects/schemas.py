"""Pydantic schemas for project endpoints."""

from datetime import datetime

from pydantic import BaseModel


class ProjectCreate(BaseModel):
    name: str
    client_name: str = ""
    project_name: str | None = None
    reference_number: str | None = None


class ProjectUpdate(BaseModel):
    name: str | None = None
    client_name: str | None = None
    project_name: str | None = None
    reference_number: str | None = None


class ProjectOut(BaseModel):
    id: str
    name: str
    client_name: str
    project_name: str | None
    reference_number: str | None
    status: str
    created_at: datetime
    updated_at: datetime
    document_count: int = 0

    model_config = {"from_attributes": True}
