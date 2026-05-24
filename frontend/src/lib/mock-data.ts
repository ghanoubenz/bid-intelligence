/**
 * Mock data for UI prototype.
 * Replace with real API calls once the UI is validated.
 */

export interface Project {
  id: string;
  name: string;
  client_name: string;
  reference_number: string;
  status: "draft" | "processing" | "extracted" | "reviewed";
  documents: DocumentFile[];
  created_at: string;
}

export interface DocumentFile {
  id: string;
  filename: string;
  file_type: "pdf" | "docx";
  file_size: number;
  page_count: number;
  status: "uploaded" | "processing" | "extracted" | "error";
  pages: DocumentPage[];
}

export interface DocumentPage {
  page: number;
  text: string;
}

export interface Requirement {
  id: string;
  requirement_id: string;
  title: string;
  description: string;
  category: string;
  pass: "requirements" | "commercial" | "obligations";
  confidence: "high" | "medium" | "low";
  status: "pending" | "approved" | "rejected" | "edited";
  evidence: Evidence;
}

export interface Evidence {
  document_id: string;
  document_name: string;
  page: number;
  section: string;
  quote: string;
  bbox?: { x: number; y: number; w: number; h: number }; // normalized 0..1
}

export interface MissingField {
  field: string;
  schema_section: string;
  reason: string;
}

export interface Conflict {
  id: string;
  field: string;
  sources: { document: string; page: number; value: string }[];
  resolution: string | null;
}

// ── Mock pages (simulating parsed PDF text) ───────────────────

const rfqPages: DocumentPage[] = [
  {
    page: 1,
    text: `REQUEST FOR QUOTATION
RFQ Reference: TND-2026-0042
Client: Demo Industrial Company.
Project: EPC for Gas Processing Unit — Phase II

1. INTRODUCTION
Demo Industrial Company. ("the Client") invites qualified contractors
to submit proposals for the Engineering, Procurement, and Construction
of a Gas Processing Unit at the Sample Industrial Site.

The scope includes design, fabrication, delivery, installation,
pre-commissioning, and commissioning of all mechanical, electrical,
and instrumentation systems.

Submission deadline: 15 May 2026, 14:00 GST
Currency: USD
Incoterm: DDP Sample Industrial Site`,
  },
  {
    page: 2,
    text: `2. TECHNICAL REQUIREMENTS

2.1 Process Design
The gas processing unit shall have a minimum throughput capacity of
150 MMSCFD of raw natural gas. Design pressure shall be 85 barg.
Design temperature range: -29°C to +65°C.

All pressure vessels shall be designed and fabricated in accordance
with ASME Section VIII Division 1 or Division 2.

2.2 Electrical Systems
The electrical system shall comply with IEC 61131-3 for all
programmable controllers. Power supply: 11kV, 3-phase, 50Hz.
Emergency power: diesel generator with minimum 72-hour fuel capacity.

All electrical equipment in hazardous areas shall be certified
ATEX Zone 1, IIB, T3.

2.3 Instrumentation
All instruments shall be suitable for SIL 2 as minimum per IEC 61511.
Control system: DCS with redundant controllers and I/O.
HART protocol required for all field instruments.`,
  },
  {
    page: 3,
    text: `2.4 Civil & Structural
Foundations shall be designed for seismic zone 2A per ASCE 7.
Structural steel shall conform to ASTM A36 / A572 Grade 50.
All concrete shall be minimum Grade C40 with sulfate-resistant cement.

2.5 Piping
All process piping shall comply with ASME B31.3.
Material: Carbon steel ASTM A106 Grade B for temperatures above 0°C.
Stainless steel 316L for temperatures below 0°C or corrosive service.

3. DELIVERABLES

3.1 The contractor shall deliver:
- Complete detailed engineering package (P&IDs, datasheets, GA drawings)
- All equipment and bulk materials
- Construction and installation at site
- Pre-commissioning and commissioning support
- As-built documentation package
- O&M manuals in English and Arabic

3.2 Key milestones:
- Engineering completion: 6 months from NTP
- Equipment delivery: 12 months from NTP
- Mechanical completion: 18 months from NTP
- Commissioning: 20 months from NTP`,
  },
  {
    page: 4,
    text: `4. COMMERCIAL TERMS

4.1 Payment Terms
Payment shall be made within 45 days from receipt of invoice.
10% advance payment against bank guarantee.
Progress payments: monthly, based on certified progress.
5% retention, released upon final acceptance.

4.2 Liquidated Damages
Delay LD: 0.5% of contract value per week of delay,
capped at 10% of total contract value.
Performance LD: 1% of contract value per percentage point
below guaranteed throughput, capped at 15%.

4.3 Price Escalation
Fixed price for the first 12 months from NTP.
After 12 months, steel and nickel alloy prices subject to
adjustment per LME index, capped at +/- 5%.

4.4 Insurance
Contractor shall maintain:
- CAR/EAR insurance for full contract value
- Third-party liability: minimum USD 10,000,000
- Professional indemnity: minimum USD 5,000,000`,
  },
  {
    page: 5,
    text: `5. CONTRACTUAL CLAUSES

5.1 Warranty
The contractor shall provide a 24-month warranty period from
the date of provisional acceptance. Warranty shall cover all
defects in materials, workmanship, and design.

5.2 Liability
Contractor's total aggregate liability shall not exceed 100%
of the contract price. Neither party shall be liable for
consequential or indirect damages.

5.3 Intellectual Property
All engineering deliverables become the property of the Client
upon payment. Contractor retains rights to pre-existing IP.

5.4 Confidentiality
Both parties shall maintain confidentiality of all project
information for a period of 5 years after project completion.

5.5 Termination
Client may terminate for convenience with 30 days notice.
Payment for completed work plus 5% of remaining contract value.
Termination for cause: 14 days cure period after written notice.

5.6 Compliance
Contractor shall comply with all applicable local laws
and local environmental regulations. Demo Client HSE standards
shall apply to all site activities.`,
  },
];

const tncPages: DocumentPage[] = [
  {
    page: 1,
    text: `GENERAL TERMS AND CONDITIONS
Demo Industrial Company.
Document: AGE-GTC-2024-Rev3

1. DEFINITIONS
"Contractor" means the party engaged to perform the Work.
"Work" means all activities, deliverables, and services.
"NTP" means Notice to Proceed.
"Site" means Sample Industrial Site.

2. OBLIGATIONS
2.1 The Contractor shall commence work within 14 days of NTP.
2.2 The Contractor shall maintain a project office at Site.
2.3 Weekly progress reports shall be submitted every Thursday.
2.4 The Contractor shall employ qualified HSE personnel.
2.5 All personnel must complete Client's site induction.

3. STANDARDS
All work shall comply with:
- ADNOC Engineering Standards (latest edition)
- International standards as specified in the RFQ
- local Federal Environmental Law No. 24 of 1999
- the local authority EAD environmental permits`,
  },
  {
    page: 2,
    text: `4. PENALTIES AND DEDUCTIONS
4.1 Late submission of weekly reports: USD 500 per occurrence.
4.2 HSE violation (minor): USD 1,000 per occurrence.
4.3 HSE violation (major): USD 10,000 per occurrence.
4.4 Failure to maintain qualified personnel: USD 2,000 per day.
4.5 Non-compliance with environmental permits: per local law.

5. FORCE MAJEURE
5.1 Neither party shall be liable for delays caused by:
- Natural disasters, war, terrorism
- Government actions or embargoes
- Epidemics affecting more than 25% of workforce

6. DISPUTE RESOLUTION
6.1 Disputes shall first be referred to senior management.
6.2 If unresolved within 30 days, arbitration under ICC rules.
6.3 Seat of arbitration: the local authority, local.
6.4 Language of arbitration: English.

7. GOVERNING LAW
This contract shall be governed by the laws of the local
and the local operating authority.`,
  },
];

// ── Mock documents ────────────────────────────────────────────

export const mockDocuments: DocumentFile[] = [
  {
    id: "doc-1",
    filename: "RFQ-TND-2026-0042.pdf",
    file_type: "pdf",
    file_size: 2_450_000,
    page_count: 5,
    status: "extracted",
    pages: rfqPages,
  },
  {
    id: "doc-2",
    filename: "General-Terms-Conditions-Rev3.pdf",
    file_type: "pdf",
    file_size: 890_000,
    page_count: 2,
    status: "extracted",
    pages: tncPages,
  },
];

// ── Mock requirements (extraction results) ────────────────────

export const mockRequirements: Requirement[] = [
  // Pass 1: Requirements
  {
    id: "r1",
    requirement_id: "REQ-001",
    title: "Gas throughput capacity",
    description:
      "Minimum throughput capacity of 150 MMSCFD of raw natural gas.",
    category: "technical",
    pass: "requirements",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 2,
      section: "2.1 Process Design",
      quote:
        "The gas processing unit shall have a minimum throughput capacity of 150 MMSCFD of raw natural gas.",
      bbox: { x: 0.05, y: 0.12, w: 0.9, h: 0.06 },
    },
  },
  {
    id: "r2",
    requirement_id: "REQ-002",
    title: "Design pressure",
    description: "Design pressure shall be 85 barg.",
    category: "technical",
    pass: "requirements",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 2,
      section: "2.1 Process Design",
      quote: "Design pressure shall be 85 barg.",
      bbox: { x: 0.05, y: 0.17, w: 0.5, h: 0.04 },
    },
  },
  {
    id: "r3",
    requirement_id: "REQ-003",
    title: "Pressure vessel standard",
    description:
      "All pressure vessels designed per ASME Section VIII Division 1 or 2.",
    category: "standard",
    pass: "requirements",
    confidence: "high",
    status: "approved",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 2,
      section: "2.1 Process Design",
      quote:
        "All pressure vessels shall be designed and fabricated in accordance with ASME Section VIII Division 1 or Division 2.",
      bbox: { x: 0.05, y: 0.24, w: 0.9, h: 0.06 },
    },
  },
  {
    id: "r4",
    requirement_id: "REQ-004",
    title: "Electrical standard IEC 61131-3",
    description:
      "Programmable controllers shall comply with IEC 61131-3.",
    category: "standard",
    pass: "requirements",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 2,
      section: "2.2 Electrical Systems",
      quote:
        "The electrical system shall comply with IEC 61131-3 for all programmable controllers.",
      bbox: { x: 0.05, y: 0.38, w: 0.9, h: 0.05 },
    },
  },
  {
    id: "r5",
    requirement_id: "REQ-005",
    title: "ATEX certification",
    description:
      "Electrical equipment in hazardous areas: ATEX Zone 1, IIB, T3.",
    category: "technical",
    pass: "requirements",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 2,
      section: "2.2 Electrical Systems",
      quote:
        "All electrical equipment in hazardous areas shall be certified ATEX Zone 1, IIB, T3.",
      bbox: { x: 0.05, y: 0.48, w: 0.9, h: 0.05 },
    },
  },
  {
    id: "r6",
    requirement_id: "REQ-006",
    title: "SIL 2 instrumentation",
    description:
      "All instruments suitable for SIL 2 minimum per IEC 61511.",
    category: "standard",
    pass: "requirements",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 2,
      section: "2.3 Instrumentation",
      quote:
        "All instruments shall be suitable for SIL 2 as minimum per IEC 61511.",
      bbox: { x: 0.05, y: 0.56, w: 0.9, h: 0.05 },
    },
  },
  {
    id: "r7",
    requirement_id: "REQ-007",
    title: "Piping standard ASME B31.3",
    description: "All process piping shall comply with ASME B31.3.",
    category: "standard",
    pass: "requirements",
    confidence: "high",
    status: "approved",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 3,
      section: "2.5 Piping",
      quote: "All process piping shall comply with ASME B31.3.",
      bbox: { x: 0.05, y: 0.08, w: 0.7, h: 0.04 },
    },
  },
  {
    id: "r8",
    requirement_id: "REQ-008",
    title: "Engineering completion milestone",
    description: "Engineering completion: 6 months from NTP.",
    category: "deliverable",
    pass: "requirements",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 3,
      section: "3.2 Key milestones",
      quote: "Engineering completion: 6 months from NTP",
      bbox: { x: 0.05, y: 0.62, w: 0.6, h: 0.04 },
    },
  },
  // Pass 2: Commercial
  {
    id: "r9",
    requirement_id: "COM-001",
    title: "Payment terms — 45 days",
    description: "Payment within 45 days from receipt of invoice.",
    category: "commercial",
    pass: "commercial",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 4,
      section: "4.1 Payment Terms",
      quote:
        "Payment shall be made within 45 days from receipt of invoice.",
      bbox: { x: 0.05, y: 0.08, w: 0.85, h: 0.04 },
    },
  },
  {
    id: "r10",
    requirement_id: "COM-002",
    title: "Advance payment — 10%",
    description: "10% advance payment against bank guarantee.",
    category: "commercial",
    pass: "commercial",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 4,
      section: "4.1 Payment Terms",
      quote: "10% advance payment against bank guarantee.",
      bbox: { x: 0.05, y: 0.12, w: 0.65, h: 0.04 },
    },
  },
  {
    id: "r11",
    requirement_id: "COM-003",
    title: "Delay liquidated damages",
    description:
      "0.5% per week, capped at 10% of contract value.",
    category: "commercial",
    pass: "commercial",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 4,
      section: "4.2 Liquidated Damages",
      quote:
        "Delay LD: 0.5% of contract value per week of delay, capped at 10% of total contract value.",
      bbox: { x: 0.05, y: 0.26, w: 0.9, h: 0.06 },
    },
  },
  {
    id: "r12",
    requirement_id: "COM-004",
    title: "Performance liquidated damages",
    description:
      "1% per percentage point below throughput, capped at 15%.",
    category: "commercial",
    pass: "commercial",
    confidence: "medium",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 4,
      section: "4.2 Liquidated Damages",
      quote:
        "Performance LD: 1% of contract value per percentage point below guaranteed throughput, capped at 15%.",
      bbox: { x: 0.05, y: 0.32, w: 0.9, h: 0.06 },
    },
  },
  {
    id: "r13",
    requirement_id: "COM-005",
    title: "Third-party liability insurance",
    description: "Minimum USD 10,000,000 third-party liability.",
    category: "commercial",
    pass: "commercial",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 4,
      section: "4.4 Insurance",
      quote: "Third-party liability: minimum USD 10,000,000",
      bbox: { x: 0.05, y: 0.58, w: 0.7, h: 0.04 },
    },
  },
  // Pass 3: Obligations
  {
    id: "r14",
    requirement_id: "OBL-001",
    title: "24-month warranty period",
    description:
      "Warranty of 24 months from provisional acceptance covering materials, workmanship, and design.",
    category: "obligation",
    pass: "obligations",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 5,
      section: "5.1 Warranty",
      quote:
        "The contractor shall provide a 24-month warranty period from the date of provisional acceptance.",
      bbox: { x: 0.05, y: 0.08, w: 0.9, h: 0.06 },
    },
  },
  {
    id: "r15",
    requirement_id: "OBL-002",
    title: "Liability cap at 100%",
    description:
      "Total aggregate liability shall not exceed 100% of contract price.",
    category: "obligation",
    pass: "obligations",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-1",
      document_name: "RFQ-TND-2026-0042.pdf",
      page: 5,
      section: "5.2 Liability",
      quote:
        "Contractor's total aggregate liability shall not exceed 100% of the contract price.",
      bbox: { x: 0.05, y: 0.22, w: 0.9, h: 0.05 },
    },
  },
  {
    id: "r16",
    requirement_id: "OBL-003",
    title: "Commence work within 14 days",
    description: "Contractor shall commence work within 14 days of NTP.",
    category: "responsibility",
    pass: "obligations",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-2",
      document_name: "General-Terms-Conditions-Rev3.pdf",
      page: 1,
      section: "2.1 Obligations",
      quote:
        "The Contractor shall commence work within 14 days of NTP.",
      bbox: { x: 0.05, y: 0.42, w: 0.8, h: 0.04 },
    },
  },
  {
    id: "r17",
    requirement_id: "OBL-004",
    title: "Weekly progress reports",
    description: "Weekly progress reports submitted every Thursday.",
    category: "responsibility",
    pass: "obligations",
    confidence: "medium",
    status: "pending",
    evidence: {
      document_id: "doc-2",
      document_name: "General-Terms-Conditions-Rev3.pdf",
      page: 1,
      section: "2.3 Obligations",
      quote:
        "Weekly progress reports shall be submitted every Thursday.",
      bbox: { x: 0.05, y: 0.50, w: 0.8, h: 0.04 },
    },
  },
  {
    id: "r18",
    requirement_id: "OBL-005",
    title: "HSE violation penalty — major",
    description: "USD 10,000 per major HSE violation.",
    category: "obligation",
    pass: "obligations",
    confidence: "high",
    status: "pending",
    evidence: {
      document_id: "doc-2",
      document_name: "General-Terms-Conditions-Rev3.pdf",
      page: 2,
      section: "4.3 Penalties",
      quote: "HSE violation (major): USD 10,000 per occurrence.",
      bbox: { x: 0.05, y: 0.14, w: 0.7, h: 0.04 },
    },
  },
];

// ── Missing information ───────────────────────────────────────

export const mockMissingFields: MissingField[] = [
  {
    field: "Mobilization / Demobilization costs",
    schema_section: "Commercial Terms",
    reason: "No mob/demob terms found in any document.",
  },
  {
    field: "Standby rates",
    schema_section: "Commercial Terms",
    reason: "No standby or waiting-time rates specified.",
  },
  {
    field: "Invoicing currency for subcontractors",
    schema_section: "Commercial Terms",
    reason: "Main currency is USD but sub-supplier currency not addressed.",
  },
  {
    field: "Spare parts requirements",
    schema_section: "Deliverables",
    reason: "O&M manuals required but no spare parts list or 2-year spares specified.",
  },
];

// ── Conflicts ─────────────────────────────────────────────────

export const mockConflicts: Conflict[] = [
  {
    id: "c1",
    field: "Termination notice period",
    sources: [
      { document: "RFQ-TND-2026-0042.pdf", page: 5, value: "30 days notice" },
      {
        document: "General-Terms-Conditions-Rev3.pdf",
        page: 2,
        value: "Not explicitly stated — refers to RFQ terms",
      },
    ],
    resolution: null,
  },
];

// ── Mock project ──────────────────────────────────────────────

export const mockProject: Project = {
  id: "proj-1",
  name: "Ruwais Gas Processing Unit — Phase II",
  client_name: "Demo Industrial Company.",
  reference_number: "TND-2026-0042",
  status: "extracted",
  documents: mockDocuments,
  created_at: "2026-04-15T10:30:00Z",
};
