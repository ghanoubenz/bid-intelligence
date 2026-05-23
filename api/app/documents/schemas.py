"""Pydantic schemas for document endpoints."""

from datetime import datetime

from pydantic import BaseModel


class DocumentOut(BaseModel):
    id: str
    project_id: str
    filename: str
    file_type: str
    file_size: int
    page_count: int | None
    status: str
    error_message: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class DocumentDetailOut(DocumentOut):
    parsed_text: str | None
