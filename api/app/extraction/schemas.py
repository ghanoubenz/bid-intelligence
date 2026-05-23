"""Pydantic schemas for LLM extraction results."""

from typing import Optional
from pydantic import BaseModel


class PipelineInfo(BaseModel):
    name: str
    diameter_inch: Optional[float] = None
    length_km: Optional[float] = None
    wt_range_mm: Optional[str] = None
    od_mm: Optional[float] = None
    maop_bar: Optional[float] = None
    design_pressure_bar: Optional[float] = None
    medium: Optional[str] = None
    product: Optional[str] = None        # e.g. "butadiene", "crude oil"
    built_year: Optional[int] = None
    has_pig_traps: Optional[bool] = None
    launcher_location: Optional[str] = None
    receiver_location: Optional[str] = None
    previous_ili_year: Optional[int] = None
    inspection_objectives: Optional[str] = None
    notes: Optional[str] = None


class TechnicalExtraction(BaseModel):
    pipelines: list[PipelineInfo] = []
    inspection_scope: Optional[str] = None      # WP2/WP3/WP4 etc
    hse_requirements: Optional[str] = None
    standards: Optional[str] = None             # POF 2021, ASME B31G etc
    inspection_date: Optional[str] = None
    site_visit_deadline: Optional[str] = None
    reporting_language: Optional[str] = None
    inspection_type: Optional[str] = None       # baseline / in-service


class CommercialExtraction(BaseModel):
    currency: Optional[str] = None
    payment_structure: Optional[str] = None     # lump sum per WP
    payment_terms_days: Optional[int] = None
    advance_percent: Optional[float] = None
    retention_percent: Optional[float] = None
    payment_milestones: Optional[str] = None
    penalty_type: Optional[str] = None
    penalty_rate: Optional[str] = None
    penalty_cap_percent: Optional[float] = None
    standby_rate: Optional[str] = None
    rerun_policy: Optional[str] = None
    taxes: Optional[str] = None
    insurance_required: Optional[str] = None
    bid_submission_platform: Optional[str] = None
    bid_closing_date: Optional[str] = None
    proposal_validity: Optional[str] = None


class LegalExtraction(BaseModel):
    governing_law: Optional[str] = None
    arbitration: Optional[str] = None
    liability_cap: Optional[str] = None
    consequential_loss: Optional[str] = None
    warranty_terms: Optional[str] = None
    force_majeure: Optional[str] = None
    confidentiality: Optional[str] = None
    ip_ownership: Optional[str] = None
    termination: Optional[str] = None
    stuck_pig_responsibility: Optional[str] = None


class MissingField(BaseModel):
    field: str
    section: str
    reason: str


class ExtractionResult(BaseModel):
    project_id: str
    technical: TechnicalExtraction
    commercial: CommercialExtraction
    legal: LegalExtraction
    missing: list[MissingField] = []
    raw_evidence: dict = {}
