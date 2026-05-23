"""Maps ExtractionResult → fills the Tender Review Checklist Excel template."""

import shutil
import tempfile
from datetime import date
from pathlib import Path

import openpyxl
from openpyxl.styles import Font, PatternFill

from app.extraction.schemas import ExtractionResult

# Template — fallback to output copy if original not on this machine
_TEMPLATE_CANDIDATES = [
    Path(r"C:/Users/mohamed.abdelghani/Downloads/Tender Review Checklist rev.0 10.xls"),
]
OUTPUT_DIR = Path("./output")

fill_green = PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
font_green = Font(color="006100")
fill_yellow = PatternFill(start_color="FFEB9C", end_color="FFEB9C", fill_type="solid")
font_yellow = Font(color="9C5700", bold=True)


def _get_template() -> Path:
    for p in _TEMPLATE_CANDIDATES:
        if p.exists():
            return p
    raise FileNotFoundError(
        "Checklist template not found. Place the file at: "
        + str(_TEMPLATE_CANDIDATES[0])
    )


def _set(ws, row: int, col: int, value, warn: bool = False) -> None:
    """Write value to cell, unmerging if needed. Green = extracted, yellow = missing/risk."""
    from openpyxl.utils.cell import get_column_letter
    coord = f"{get_column_letter(col)}{row}"
    for mr in list(ws.merged_cells.ranges):
        if coord in mr:
            ws.unmerge_cells(str(mr))
            break
    cell = ws.cell(row=row, column=col)
    cell.value = str(value) if value is not None else None
    if value is not None:
        if warn:
            cell.fill = fill_yellow
            cell.font = font_yellow
        else:
            cell.fill = fill_green
            cell.font = font_green


def fill_checklist(result: ExtractionResult, project_name: str) -> Path:
    """Fill template and save to output/. Returns the saved file path."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    template = _get_template()

    tmp = tempfile.mktemp(suffix=".xlsx")
    shutil.copy2(template, tmp)
    wb = openpyxl.load_workbook(tmp)

    _fill_sales_stage(wb["Sales Stage"], result, project_name)
    _fill_pipeline_info(wb["Pipeline(s) info"], result)
    _fill_bid_queries(wb["Bid Queries"], result)

    today = date.today().strftime("%Y%m%d")
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in project_name)[:40]
    out_path = OUTPUT_DIR / f"Checklist_{safe}_{today}.xlsx"
    wb.save(str(out_path))
    return out_path


# ── Sheet fillers ──────────────────────────────────────────────────────────

def _fill_sales_stage(ws, result: ExtractionResult, project_name: str) -> None:
    tech = result.technical
    comm = result.commercial
    legal = result.legal

    # Bidding details
    _set(ws, 14, 3, project_name)

    # Run date / inspection date
    _set(ws, 23, 3, tech.inspection_date)

    # Pipeline table (header row 26, data rows 27-35)
    for i, pipe in enumerate(tech.pipelines[:9]):
        r = 27 + i
        _set(ws, r, 2, pipe.diameter_inch)
        _set(ws, r, 3, pipe.name)
        _set(ws, r, 4, pipe.length_km)
        _set(ws, r, 5, pipe.wt_range_mm)
        _set(ws, r, 6, pipe.medium or pipe.product)
        notes = _pipe_notes(pipe)
        _set(ws, r, 7, notes)
        _set(ws, r, 8, f"ILI {pipe.previous_ili_year}" if pipe.previous_ili_year else "No record")

    # Scope of work
    _set(ws, 39, 4, tech.inspection_scope)
    _set(ws, 44, 4, tech.hse_requirements)
    _set(ws, 45, 4, tech.hse_requirements)
    _set(ws, 57, 4, tech.standards)

    # Reporting
    _set(ws, 50, 4, "Per Exhibit M reporting requirements")
    _set(ws, 51, 4, "Per Exhibit M reporting requirements")
    _set(ws, 52, 4, "Per Exhibit M — draft final presented at CUSTOMER offices")

    # Financial
    _set(ws, 80, 3, comm.currency)
    _set(ws, 81, 3, comm.payment_structure)
    _set(ws, 82, 3,
         f"{comm.payment_terms_days} days after invoice" if comm.payment_terms_days else "NOT SPECIFIED — check Master Agreement",
         warn=comm.payment_terms_days is None)
    _set(ws, 83, 3, comm.payment_milestones)
    _set(ws, 85, 3, f"{comm.advance_percent}%" if comm.advance_percent else None)
    _set(ws, 87, 3, comm.penalty_type)
    _set(ws, 87, 5, comm.penalty_rate)
    _set(ws, 88, 3,
         f"{comm.penalty_cap_percent}% of contract value" if comm.penalty_cap_percent else "NOT SPECIFIED — HIGH RISK",
         warn=comm.penalty_cap_percent is None)
    _set(ws, 91, 3, comm.payment_structure)
    _set(ws, 92, 3, comm.rerun_policy)
    _set(ws, 93, 3,
         comm.standby_rate or "NOT SPECIFIED — refer to Day Rates Attachment 3",
         warn=comm.standby_rate is None)
    _set(ws, 94, 3, comm.taxes)
    _set(ws, 89, 3, comm.insurance_required)
    _set(ws, 19, 3, comm.proposal_validity)
    _set(ws, 18, 3, comm.bid_closing_date)

    # Legal
    _set(ws, 107, 3, legal.arbitration)
    _set(ws, 107, 5, legal.governing_law)
    _set(ws, 103, 3,
         legal.liability_cap or "NOT SPECIFIED — negotiate",
         warn=legal.liability_cap is None)
    _set(ws, 104, 3, "Butadiene pipeline — SEVESO site. Environmental liability applies.")
    _set(ws, 105, 3,
         legal.consequential_loss or "NOT SPECIFIED — check Master Agreement",
         warn=legal.consequential_loss is None)
    _set(ws, 106, 3,
         legal.stuck_pig_responsibility or "Contingency plan required per SOW 2.1.4",
         warn=legal.stuck_pig_responsibility is None)
    _set(ws, 108, 3,
         legal.warranty_terms or "NOT SPECIFIED — check Master Agreement",
         warn=legal.warranty_terms is None)
    _set(ws, 109, 3,
         legal.force_majeure or "NOT SPECIFIED — check Master Agreement",
         warn=legal.force_majeure is None)


def _pipe_notes(pipe) -> str:
    parts = []
    if pipe.product:
        parts.append(f"Product: {pipe.product}")
    if pipe.maop_bar:
        parts.append(f"MAOP {pipe.maop_bar} bar")
    if pipe.design_pressure_bar:
        parts.append(f"Design P {pipe.design_pressure_bar} bar")
    if pipe.has_pig_traps is False:
        parts.append("NO pig traps — temp needed")
    elif pipe.has_pig_traps is True:
        parts.append("Pig traps available")
    if pipe.built_year:
        parts.append(f"Built {pipe.built_year}")
    if pipe.od_mm:
        parts.append(f"OD {pipe.od_mm}mm")
    return ". ".join(parts) if parts else ""


def _fill_pipeline_info(ws, result: ExtractionResult) -> None:
    # Headers in rows 5-6, data starts at row 7
    for i, pipe in enumerate(result.technical.pipelines[:9]):
        r = 7 + i
        _set(ws, r, 2, i + 1)
        _set(ws, r, 3, pipe.diameter_inch)
        _set(ws, r, 4, pipe.name)
        _set(ws, r, 5, pipe.length_km)
        _set(ws, r, 6, pipe.wt_range_mm)
        _set(ws, r, 7, "YES" if pipe.diameter_inch and pipe.wt_range_mm else "CHECK")
        _set(ws, r, 9, pipe.launcher_location)
        _set(ws, r, 12, pipe.medium or pipe.product)
        _set(ws, r, 14, "0")  # H2S — butadiene
        _set(ws, r, 19, pipe.maop_bar)
        trap_val = (
            "NO TRAP — temp by SUPPLIER" if pipe.has_pig_traps is False
            else ("YES" if pipe.has_pig_traps else "TBC")
        )
        _set(ws, r, 22, trap_val, warn=pipe.has_pig_traps is False)
        _set(ws, r, 23, trap_val, warn=pipe.has_pig_traps is False)
        _set(ws, r, 24, "Unknown — ask client", warn=True)
        _set(ws, r, 25, f"ILI {pipe.previous_ili_year}" if pipe.previous_ili_year else "None on record")
        _set(ws, r, 26, _pipe_notes(pipe))


def _fill_bid_queries(ws, result: ExtractionResult) -> None:
    row = 3
    for mf in result.missing:
        _set(ws, row, 2, f"[{mf.section}] {mf.field}: {mf.reason}", warn=True)
        row += 1
        if row > 27:
            break
