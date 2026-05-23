"""Extraction agent: 3-pass LLM extraction over uploaded document texts."""

import json
import logging

from openai import AsyncOpenAI

from app.core.config import settings
from app.extraction.prompts import (
    COMMERCIAL_PROMPT,
    LEGAL_PROMPT,
    SYSTEM_PROMPT,
    TECHNICAL_PROMPT,
)
from app.extraction.schemas import (
    CommercialExtraction,
    ExtractionResult,
    LegalExtraction,
    MissingField,
    TechnicalExtraction,
)

logger = logging.getLogger(__name__)

# Max characters sent to LLM per call (~12k fits well within gpt-4o context)
MAX_CHARS = 24_000


def _prepare_text(document_texts: list[str]) -> str:
    """Combine document pages and truncate if needed."""
    combined = "\n\n--- DOCUMENT BREAK ---\n\n".join(document_texts)
    if len(combined) > MAX_CHARS:
        logger.warning("Document text truncated from %d to %d chars", len(combined), MAX_CHARS)
        combined = combined[:MAX_CHARS]
    return combined


def _detect_missing(
    tech: TechnicalExtraction,
    comm: CommercialExtraction,
    legal: LegalExtraction,
) -> list[MissingField]:
    """Flag expected ILI tender fields that came back null."""
    missing: list[MissingField] = []

    # --- Technical ---
    for i, pipe in enumerate(tech.pipelines):
        n = i + 1
        if not pipe.diameter_inch:
            missing.append(MissingField(field=f"pipeline_{n}_diameter", section="Technical",
                                        reason=f"Pipeline {n} diameter (inches) not found"))
        if not pipe.length_km:
            missing.append(MissingField(field=f"pipeline_{n}_length", section="Technical",
                                        reason=f"Pipeline {n} length (km) not found"))
        if not pipe.maop_bar:
            missing.append(MissingField(field=f"pipeline_{n}_maop", section="Technical",
                                        reason=f"Pipeline {n} MAOP not found"))
        if pipe.has_pig_traps is None:
            missing.append(MissingField(field=f"pipeline_{n}_pig_traps", section="Technical",
                                        reason=f"Pipeline {n} pig trap availability not stated"))

    if not tech.inspection_date:
        missing.append(MissingField(field="inspection_date", section="Technical",
                                    reason="Expected inspection date not specified"))

    # --- Commercial ---
    if not comm.payment_terms_days:
        missing.append(MissingField(field="payment_terms_days", section="Commercial",
                                    reason="Payment terms (days after invoice) not found — check Master Agreement"))
    if comm.penalty_cap_percent is None:
        missing.append(MissingField(field="penalty_cap_percent", section="Commercial",
                                    reason="Penalty cap % of contract value not stated — financial risk"))
    if not comm.standby_rate:
        missing.append(MissingField(field="standby_rate", section="Commercial",
                                    reason="Stand-by / waiting-time rate not specified"))

    # --- Legal ---
    if not legal.liability_cap:
        missing.append(MissingField(field="liability_cap", section="Legal",
                                    reason="Contractor maximum liability cap not found — negotiate"))
    if not legal.governing_law:
        missing.append(MissingField(field="governing_law", section="Legal",
                                    reason="Governing law not stated"))
    if not legal.warranty_terms:
        missing.append(MissingField(field="warranty_terms", section="Legal",
                                    reason="Warranty terms not found — check Master Agreement"))
    if not legal.stuck_pig_responsibility:
        missing.append(MissingField(field="stuck_pig_responsibility", section="Legal",
                                    reason="Stuck pig responsibility not addressed — verify SOW contingency plan clause"))

    return missing


async def run_extraction(project_id: str, document_texts: list[str]) -> ExtractionResult:
    """
    Run 3-pass LLM extraction on combined document text.

    Pass 1: Technical (pipeline details, scope, schedule, HSE)
    Pass 2: Commercial (payment, penalties, rates, insurance)
    Pass 3: Legal (liability, arbitration, warranty, force majeure)
    """
    client = AsyncOpenAI(api_key=settings.openai_api_key)
    text = _prepare_text(document_texts)

    async def llm_call(prompt_template: str, schema_cls) -> dict:
        schema_json = json.dumps(schema_cls.model_json_schema(), indent=2)
        user_prompt = prompt_template.format(document_text=text, schema=schema_json)
        logger.info("Running LLM pass: %s for project %s", schema_cls.__name__, project_id)

        response = await client.chat.completions.create(
            model="gpt-4o",
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0,
        )
        raw = response.choices[0].message.content or "{}"
        logger.debug("LLM response (%s): %s...", schema_cls.__name__, raw[:300])
        return json.loads(raw)

    tech_raw = await llm_call(TECHNICAL_PROMPT, TechnicalExtraction)
    technical = TechnicalExtraction.model_validate(tech_raw)

    comm_raw = await llm_call(COMMERCIAL_PROMPT, CommercialExtraction)
    commercial = CommercialExtraction.model_validate(comm_raw)

    legal_raw = await llm_call(LEGAL_PROMPT, LegalExtraction)
    legal = LegalExtraction.model_validate(legal_raw)

    missing = _detect_missing(technical, commercial, legal)

    logger.info(
        "Extraction complete for project %s — %d pipelines, %d missing fields",
        project_id, len(technical.pipelines), len(missing),
    )

    return ExtractionResult(
        project_id=project_id,
        technical=technical,
        commercial=commercial,
        legal=legal,
        missing=missing,
        raw_evidence={},
    )
