"""LLM prompt templates for each extraction pass."""

SYSTEM_PROMPT = """You are an expert technical sales analyst specialising in pipeline \
In-Line Inspection (ILI) and intelligent pigging services for a company called ACME Pipeline Services.

You extract structured information from tender documents (RFQs, Scopes of Work, ITTs, \
Exhibit O files) to fill a Tender Review Checklist.

Rules:
- Only extract information explicitly stated in the documents. NEVER invent or guess values.
- If a field is not found anywhere in the text, return null for that field.
- Be precise with numbers (pressures, diameters, lengths, percentages).
- For pipeline details, extract one entry per pipeline.
- Respond ONLY with valid JSON matching the schema provided. No extra commentary.
"""

TECHNICAL_PROMPT = """Extract all TECHNICAL information from the tender document text below.

Focus on:
- Pipeline details: name, nominal diameter (inches), length (km), wall thickness (mm),
  outer diameter OD (mm), MAOP (bar), design pressure (bar), product/medium (e.g. butadiene),
  year constructed, pig trap availability at launcher and receiver (true/false),
  launcher site name, receiver site name, previous ILI year, inspection objectives
- Inspection type: baseline or in-service
- Inspection scope: which Work Packages (WP1 prep, WP2 cleaning/gauging, WP3 geometry,
  WP4 MFL metal loss, WP5 crack, WP6 reporting)
- Expected inspection date or week
- Site visit deadline
- HSE requirements (permits, safety procedures, certifications required)
- Industry standards referenced (POF 2021, ASME B31G, API 5L, etc.)
- Reporting language for meetings and documents
- Schedule milestones

Document text:
{document_text}

Respond with JSON matching this exact schema:
{schema}
"""

COMMERCIAL_PROMPT = """Extract all COMMERCIAL information from the tender document text below.

Focus on:
- Contract currency (USD, EUR, GBP, etc.)
- Payment structure (lump sum per WP, milestone-based, unit rates, etc.)
- Payment terms (days after invoice submission)
- Advance payment percentage and conditions
- Retention percentage and release conditions
- Payment milestones description
- Penalty / Liquidated Damages: type, rate (% per day/week), cap (% of contract value)
- Stand-by / waiting-time rates
- Re-run policy (who pays, at what rate, under what conditions)
- Tax treatment (VAT, withholding, etc.)
- Insurance requirements
- Bid submission platform / method (e-sourcing, email, etc.)
- Bid closing / submission deadline date
- Proposal validity period
- Mobilisation / demobilisation cost treatment (included in WP or separate)

Document text:
{document_text}

Respond with JSON matching this exact schema:
{schema}
"""

LEGAL_PROMPT = """Extract all LEGAL and CONTRACTUAL information from the tender document text below.

Focus on:
- Governing law and jurisdiction (country, court)
- Arbitration clause (rules e.g. ICC, seat of arbitration, language)
- Contractor's maximum aggregate liability cap (% of contract or fixed amount)
- Consequential / indirect loss exclusion clause
- Warranty terms and duration
- Force majeure definition and exclusions
- Confidentiality obligations and duration
- IP / deliverable ownership (who owns inspection data and reports)
- Termination provisions (for convenience, for cause, notice periods, compensation)
- Stuck pig / lodged pig responsibility
- Equipment damage and loss clause

Document text:
{document_text}

Respond with JSON matching this exact schema:
{schema}
"""
