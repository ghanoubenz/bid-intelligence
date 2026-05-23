"""Document parsing: extract text from PDF and DOCX files."""

import json
from pathlib import Path

import structlog

logger = structlog.get_logger()


def parse_pdf(file_path: Path) -> dict:
    """Extract text and tables from a PDF file using pdfplumber.

    Returns {"pages": [{"page": 1, "text": "..."}, ...], "page_count": N}
    """
    import pdfplumber

    pages = []
    with pdfplumber.open(file_path) as pdf:
        for i, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""

            # Extract tables and append as markdown
            tables = page.extract_tables()
            if tables:
                for table in tables:
                    if table:
                        text += "\n\n[TABLE]\n"
                        for row in table:
                            cleaned = [cell or "" for cell in row]
                            text += " | ".join(cleaned) + "\n"
                        text += "[/TABLE]\n"

            pages.append({"page": i, "text": text.strip()})
            logger.debug("parsed_page", page=i, chars=len(text))

    return {"pages": pages, "page_count": len(pages)}


def parse_docx(file_path: Path) -> dict:
    """Extract text from a DOCX file using python-docx.

    Returns {"pages": [{"page": 1, "text": "..."}, ...], "page_count": 1}
    DOCX doesn't have real pages, so we treat the whole doc as sections.
    """
    from docx import Document

    doc = Document(file_path)
    paragraphs = []

    for para in doc.paragraphs:
        if para.text.strip():
            paragraphs.append(para.text)

    # Extract tables
    for table in doc.tables:
        table_text = "[TABLE]\n"
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells]
            table_text += " | ".join(cells) + "\n"
        table_text += "[/TABLE]"
        paragraphs.append(table_text)

    full_text = "\n\n".join(paragraphs)

    # Split into rough "pages" of ~3000 chars for evidence referencing
    chunk_size = 3000
    pages = []
    for i in range(0, max(len(full_text), 1), chunk_size):
        chunk = full_text[i : i + chunk_size].strip()
        if chunk:
            pages.append({"page": len(pages) + 1, "text": chunk})

    return {"pages": pages, "page_count": len(pages)}


def parse_document(file_path: Path, file_type: str) -> dict:
    """Parse a document and return structured text with page references."""
    if file_type == "pdf":
        return parse_pdf(file_path)
    elif file_type == "docx":
        return parse_docx(file_path)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")


def parsed_to_json(parsed: dict) -> str:
    """Serialize parsed text to JSON for storage."""
    return json.dumps(parsed, ensure_ascii=False)
