"""Generates a Commercial Offer Word document from ExtractionResult."""

import io
from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, RGBColor, Cm
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

from app.extraction.schemas import ExtractionResult

OUTPUT_DIR = Path("./output")

# ── Colour palette (brand navy / orange) ────────────────────────────────────
NAVY = RGBColor(0x00, 0x2B, 0x5C)
ORANGE = RGBColor(0xE8, 0x6A, 0x00)
LIGHT_GREY = RGBColor(0xF2, 0xF2, 0xF2)


def _set_cell_bg(cell, hex_color: str) -> None:
    """Set table cell background colour via XML."""
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def _header_row(table, *texts: str) -> None:
    """Style first row as navy header with white bold text."""
    row = table.rows[0]
    for i, text in enumerate(texts):
        if i >= len(row.cells):
            break
        cell = row.cells[i]
        cell.text = text
        _set_cell_bg(cell, "002B5C")
        para = cell.paragraphs[0]
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = para.runs[0] if para.runs else para.add_run(text)
        run.text = text
        run.bold = True
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        run.font.size = Pt(9)


def _add_heading(doc: Document, text: str, level: int = 1) -> None:
    para = doc.add_heading(text, level=level)
    para.runs[0].font.color.rgb = NAVY
    para.runs[0].font.size = Pt(13 if level == 1 else 11)


def _add_info_row(table, label: str, value: str) -> None:
    row = table.add_row()
    row.cells[0].text = label
    row.cells[0].paragraphs[0].runs[0].bold = True
    row.cells[0].paragraphs[0].runs[0].font.color.rgb = NAVY
    row.cells[1].text = value or "—"


def build_quotation(result: ExtractionResult, project_name: str, pricing: dict | None = None) -> Path:
    """
    Build a Commercial Offer .docx from the extraction result.
    Returns the saved file path in output/.

    Optional ``pricing`` dict shape::

        {
            "pipelines": [
                {"name": "PL-001", "wp1": 15000.0, "wp2": 8000.0, ..., "wp6": 10000.0,
                 "include_wp5": false}
            ],
            "notes": "Optional notes"
        }
    """
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    doc = Document()

    # ── Page margins ──────────────────────────────────────────────────────────
    for section in doc.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    # ── Cover header ──────────────────────────────────────────────────────────
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("Demo Pipeline Services")
    run.bold = True
    run.font.size = Pt(20)
    run.font.color.rgb = NAVY

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run2 = sub.add_run("In-Line Inspection Services  |  Commercial Offer")
    run2.font.size = Pt(12)
    run2.font.color.rgb = ORANGE

    doc.add_paragraph()  # spacer

    # ── Project reference table ───────────────────────────────────────────────
    ref_table = doc.add_table(rows=1, cols=2)
    ref_table.style = "Table Grid"
    ref_table.autofit = True
    _header_row(ref_table, "Field", "Details")

    comm = result.commercial
    tech = result.technical

    _add_info_row(ref_table, "Project / Tender Name", project_name)
    _add_info_row(ref_table, "Client", "Demo Client")
    _add_info_row(ref_table, "Date of Offer", date.today().strftime("%d %B %Y"))
    _add_info_row(ref_table, "Currency", comm.currency or "EUR")
    _add_info_row(ref_table, "Bid Closing Date", comm.bid_closing_date or "—")
    _add_info_row(ref_table, "Proposal Validity", comm.proposal_validity or "90 days")
    _add_info_row(ref_table, "Inspection Scope", tech.inspection_scope or "—")
    _add_info_row(ref_table, "Expected Inspection Date", tech.inspection_date or "—")

    doc.add_paragraph()

    # ── Pipeline scope summary ────────────────────────────────────────────────
    _add_heading(doc, "1. Pipeline Scope of Work")

    if tech.pipelines:
        pipe_table = doc.add_table(rows=1, cols=7)
        pipe_table.style = "Table Grid"
        _header_row(
            pipe_table,
            "#",
            "Pipeline Name",
            "Ø (inch)",
            "Length (km)",
            "WT (mm)",
            "Medium",
            "MAOP (bar)",
        )
        for idx, pipe in enumerate(tech.pipelines, 1):
            row = pipe_table.add_row()
            cells = row.cells
            cells[0].text = str(idx)
            cells[1].text = pipe.name or "—"
            cells[2].text = str(pipe.diameter_inch) if pipe.diameter_inch else "—"
            cells[3].text = str(pipe.length_km) if pipe.length_km else "—"
            cells[4].text = pipe.wt_range_mm or "—"
            cells[5].text = pipe.medium or pipe.product or "—"
            cells[6].text = str(pipe.maop_bar) if pipe.maop_bar else "—"
            if idx % 2 == 0:
                for c in cells:
                    _set_cell_bg(c, "F2F2F2")
        for cell in pipe_table.rows[0].cells:
            for para in cell.paragraphs:
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    else:
        doc.add_paragraph("No pipelines extracted — please complete manually.")

    doc.add_paragraph()

    # ── Work Package pricing schedule ─────────────────────────────────────────
    _add_heading(doc, "2. Pricing Schedule")

    note = doc.add_paragraph()
    note_run = note.add_run(
        "NOTE: Unit prices below are to be completed by the commercial team before submission."
    )
    note_run.italic = True
    note_run.font.color.rgb = ORANGE
    note_run.font.size = Pt(9)

    wp_descriptions = {
        "WP1": "Preparatory Work & Mobilisation",
        "WP2": "Pre-Inspection Cleaning & Gauging Run",
        "WP3": "Geometry / Caliper Inspection Run",
        "WP4": "MFL Metal-Loss Inspection Run",
        "WP5": "Crack / SCC Inspection Run (if applicable)",
        "WP6": "Data Analysis, Reporting & Demobilisation",
    }

    # Build a quick lookup: pipeline name -> pricing entry
    pricing_by_name: dict[str, dict] = {}
    if pricing and isinstance(pricing.get("pipelines"), list):
        for pe in pricing["pipelines"]:
            if isinstance(pe, dict) and pe.get("name"):
                pricing_by_name[pe["name"]] = pe

    grand_total: float = 0.0

    for pipe in tech.pipelines or [{"name": "Pipeline 1"}]:
        pipe_name = pipe.name if hasattr(pipe, "name") else pipe.get("name", "Pipeline")
        _add_heading(doc, f"Pipeline: {pipe_name}", level=2)

        price_table = doc.add_table(rows=1, cols=5)
        price_table.style = "Table Grid"
        _header_row(
            price_table,
            "WP",
            "Description",
            f"Lump Sum ({comm.currency or 'EUR'})",
            "Notes",
            "Included (Y/N)",
        )

        # Find pricing entry for this pipeline (case-insensitive name match)
        pipe_pricing: dict | None = None
        if pricing_by_name:
            for pname, pentry in pricing_by_name.items():
                if pname.strip().lower() == pipe_name.strip().lower():
                    pipe_pricing = pentry
                    break

        pipe_total: float = 0.0

        for wp_code, wp_desc in wp_descriptions.items():
            row = price_table.add_row()
            row.cells[0].text = wp_code
            row.cells[1].text = wp_desc

            if pipe_pricing is not None:
                wp_key = wp_code.lower()  # e.g. "wp1"
                val = pipe_pricing.get(wp_key)
                # For WP5, respect include_wp5 flag
                include_wp5 = pipe_pricing.get("include_wp5", True)
                if wp_code == "WP5" and not include_wp5:
                    row.cells[2].text = ""
                    row.cells[4].text = "N"
                elif val is not None:
                    row.cells[2].text = f"{val:,.0f}"
                    pipe_total += float(val)
                    row.cells[4].text = "Y"
                else:
                    row.cells[2].text = ""
                    row.cells[4].text = "Y"
            else:
                row.cells[2].text = ""  # blank for team to fill
                row.cells[4].text = "Y"

            row.cells[3].text = ""

        grand_total += pipe_total

        # Per-pipeline totals row
        total_row = price_table.add_row()
        total_row.cells[0].text = ""
        total_row.cells[1].text = "TOTAL OFFER PRICE"
        total_row.cells[1].paragraphs[0].runs[0].bold = True
        total_row.cells[2].text = f"{pipe_total:,.0f}" if pipe_pricing is not None else ""
        _set_cell_bg(total_row.cells[1], "002B5C")
        run = total_row.cells[1].paragraphs[0].runs[0]
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        run.bold = True

        doc.add_paragraph()

    # ── Grand Total row (across all pipelines) ────────────────────────────────
    _add_heading(doc, "Grand Total", level=2)
    grand_table = doc.add_table(rows=1, cols=3)
    grand_table.style = "Table Grid"
    _header_row(grand_table, "Description", f"Total ({comm.currency or 'EUR'})", "Notes")
    gt_row = grand_table.add_row()
    gt_row.cells[0].text = "GRAND TOTAL — ALL PIPELINES"
    gt_row.cells[0].paragraphs[0].runs[0].bold = True
    gt_row.cells[1].text = f"{grand_total:,.0f}" if pricing else ""
    gt_row.cells[2].text = pricing.get("notes", "") if pricing else ""
    _set_cell_bg(gt_row.cells[0], "002B5C")
    run = gt_row.cells[0].paragraphs[0].runs[0]
    run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
    run.bold = True

    doc.add_paragraph()

    # ── Commercial terms ──────────────────────────────────────────────────────
    _add_heading(doc, "3. Commercial Terms")

    terms_table = doc.add_table(rows=1, cols=2)
    terms_table.style = "Table Grid"
    _header_row(terms_table, "Term", "Our Offer / Confirmed")

    def _term(label: str, value: str) -> None:
        row = terms_table.add_row()
        row.cells[0].text = label
        row.cells[0].paragraphs[0].runs[0].bold = True
        row.cells[1].text = value or "Per Master Agreement"

    _term("Payment Terms", f"{comm.payment_terms_days} days after invoice" if comm.payment_terms_days else "30 days after invoice (Contractor standard)")
    _term("Payment Structure", comm.payment_structure or "Lump sum per Work Package")
    _term("Advance Payment", f"{comm.advance_percent}%" if comm.advance_percent else "None")
    _term("Retention", f"{comm.retention_percent}%" if comm.retention_percent else "None")
    _term("Penalties / LDs", f"{comm.penalty_type or '—'} — {comm.penalty_rate or '—'}, cap {comm.penalty_cap_percent}% of contract value" if comm.penalty_cap_percent else (comm.penalty_type or "To be negotiated — cap required"))
    _term("Stand-by Rate", comm.standby_rate or "Per Day Rates (Attachment 3)")
    _term("Re-run Policy", comm.rerun_policy or "Free first re-run within 30 days if data quality issue")
    _term("Taxes / VAT", comm.taxes or "All taxes included in lump sum")
    _term("Insurance", comm.insurance_required or "Per Contractor standard insurance schedule")

    doc.add_paragraph()

    # ── Legal / contractual highlights ───────────────────────────────────────
    _add_heading(doc, "4. Contractual Highlights")

    legal = result.legal
    legal_table = doc.add_table(rows=1, cols=2)
    legal_table.style = "Table Grid"
    _header_row(legal_table, "Clause", "Position")

    def _legal(label: str, value: str) -> None:
        row = legal_table.add_row()
        row.cells[0].text = label
        row.cells[0].paragraphs[0].runs[0].bold = True
        row.cells[1].text = value or "To be confirmed"

    _legal("Governing Law", legal.governing_law or "To be confirmed")
    _legal("Arbitration", legal.arbitration or "ICC Rules — standard")
    _legal("Liability Cap", legal.liability_cap or "100% of contract value (Contractor position)")
    _legal("Consequential Loss", legal.consequential_loss or "Mutual exclusion of consequential / indirect loss")
    _legal("Warranty", legal.warranty_terms or "12 months from delivery of final report")
    _legal("Force Majeure", legal.force_majeure or "Standard force majeure — per Master Agreement")
    _legal("Stuck Pig Responsibility", legal.stuck_pig_responsibility or "Contractor responsible for retrieval plan; cost shared 50/50 if fault undetermined")

    doc.add_paragraph()

    # ── Open items / bid queries ──────────────────────────────────────────────
    if result.missing:
        _add_heading(doc, "5. Open Items & Clarification Requests")

        queries_table = doc.add_table(rows=1, cols=3)
        queries_table.style = "Table Grid"
        _header_row(queries_table, "#", "Section", "Clarification Required")

        for i, mf in enumerate(result.missing, 1):
            row = queries_table.add_row()
            row.cells[0].text = str(i)
            row.cells[1].text = mf.section
            row.cells[2].text = mf.reason
            if i % 2 == 0:
                _set_cell_bg(row.cells[2], "FFF2CC")

        doc.add_paragraph()

    # ── Signature block ───────────────────────────────────────────────────────
    _add_heading(doc, "6. Authorisation")

    sig = doc.add_paragraph(
        "This offer has been prepared by Demo Pipeline Services and is subject to final review "
        "and sign-off by the Commercial Director before submission."
    )
    sig.runs[0].font.size = Pt(9)
    sig.runs[0].italic = True

    doc.add_paragraph()
    sig_table = doc.add_table(rows=3, cols=2)
    sig_table.style = "Table Grid"
    sig_table.rows[0].cells[0].text = "Prepared by:"
    sig_table.rows[0].cells[1].text = "Reviewed / Approved by:"
    sig_table.rows[1].cells[0].text = ""
    sig_table.rows[1].cells[1].text = ""
    sig_table.rows[2].cells[0].text = "Date: " + date.today().strftime("%d %B %Y")
    sig_table.rows[2].cells[1].text = "Date:"

    # ── Save ──────────────────────────────────────────────────────────────────
    today = date.today().strftime("%Y%m%d")
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in project_name)[:40]
    out_path = OUTPUT_DIR / f"Offer_{safe}_{today}.docx"
    doc.save(str(out_path))
    return out_path
