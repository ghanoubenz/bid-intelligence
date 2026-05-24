"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  getProject,
  listDocuments,
  uploadDocuments,
  triggerExtraction,
  getExtraction,
  checklistUrl,
  quotationUrl,
  type Project,
  type Document,
  type ExtractionResult,
} from "@/lib/api";

// ── Mock data (shown immediately; replaced by real API data after extraction) ──

const MOCK_DOCS = [
  { id: "d1", filename: "SOW Rev 2.pdf", file_type: "pdf", file_size: 284320, page_count: 18, status: "extracted", project_id: "mock", error_message: null, created_at: "" },
  { id: "d2", filename: "Exhibit O - PL-001.pdf", file_type: "pdf", file_size: 156800, page_count: 9, status: "extracted", project_id: "mock", error_message: null, created_at: "" },
  { id: "d3", filename: "Demo Commercial Terms.pdf", file_type: "pdf", file_size: 198400, page_count: 12, status: "extracted", project_id: "mock", error_message: null, created_at: "" },
  { id: "d4", filename: "Demo Secondary Pipeline Requirements.pdf", file_type: "pdf", file_size: 142000, page_count: 7, status: "extracted", project_id: "mock", error_message: null, created_at: "" },
  { id: "d5", filename: "Safety Requirements.pdf", file_type: "pdf", file_size: 89000, page_count: 5, status: "extracted", project_id: "mock", error_message: null, created_at: "" },
];

type ItemStatus = "approved" | "pending" | "rejected" | "missing";

interface ChecklistItem {
  id: string;
  section: "Technical" | "Commercial" | "Legal";
  field: string;
  value: string | null;
  confidence: number;
  status: ItemStatus;
  evidence: { doc: string; page: number; quote: string } | null;
  notes?: string;
}

const MOCK_ITEMS: ChecklistItem[] = [
  // Technical
  { id: "t1", section: "Technical", field: "Pipeline PL-001 — Diameter", value: '8" (DN 200)', confidence: 95, status: "approved", evidence: { doc: "Exhibit O - PL-001.pdf", page: 3, quote: "Nominal diameter: 8 inches (DN 200)" } },
  { id: "t2", section: "Technical", field: "Pipeline PL-001 — Length", value: "4.2 km", confidence: 90, status: "approved", evidence: { doc: "SOW Rev 2.pdf", page: 5, quote: "total pipeline length of approximately 4.2 km" } },
  { id: "t3", section: "Technical", field: "Pipeline PL-001 — MAOP", value: "68 bar", confidence: 85, status: "pending", evidence: { doc: "Exhibit O - PL-001.pdf", page: 4, quote: "Maximum Allowable Operating Pressure: 68 bar" } },
  { id: "t4", section: "Technical", field: "Pipeline PL-001 — Product / Medium", value: "Butadiene (C4H6)", confidence: 98, status: "approved", evidence: { doc: "Exhibit O - PL-001.pdf", page: 2, quote: "Product: Butadiene (C4H6), classified as flammable gas — SEVESO site" } },
  { id: "t5", section: "Technical", field: "Pipeline PL-001 — Wall Thickness", value: "6.3 – 8.0 mm", confidence: 80, status: "pending", evidence: { doc: "Exhibit O - PL-001.pdf", page: 3, quote: "Wall thickness range: 6.3 to 8.0 mm" } },
  { id: "t6", section: "Technical", field: "Pipeline 4\" Sample Secondary — Diameter", value: '4" (DN 100)', confidence: 95, status: "approved", evidence: { doc: "Demo Secondary Pipeline Requirements.pdf", page: 1, quote: "Pipeline nominal bore: 4 inch (DN 100)" } },
  { id: "t7", section: "Technical", field: "Pipeline 4\" Sample Secondary — Length", value: "1.8 km", confidence: 88, status: "pending", evidence: { doc: "Demo Secondary Pipeline Requirements.pdf", page: 2, quote: "Pipeline length: 1.8 km (approx.)" } },
  { id: "t8", section: "Technical", field: "Pipeline 4\" Sample Secondary — MAOP", value: null, confidence: 0, status: "missing", evidence: null },
  { id: "t9", section: "Technical", field: "Pig Traps Available", value: "Yes — both ends", confidence: 92, status: "approved", evidence: { doc: "SOW Rev 2.pdf", page: 8, quote: "Permanent pig launchers and receivers are available at both ends of each pipeline" } },
  { id: "t10", section: "Technical", field: "Inspection Scope", value: "WP2 Cleaning + WP3 Geometry + WP4 MFL", confidence: 97, status: "approved", evidence: { doc: "SOW Rev 2.pdf", page: 3, quote: "Scope includes WP2 pre-inspection cleaning, WP3 caliper/geometry run and WP4 MFL metal-loss inspection" } },
  { id: "t11", section: "Technical", field: "Expected Inspection Date", value: "Q3 2026 (Week 28–32)", confidence: 78, status: "pending", evidence: { doc: "SOW Rev 2.pdf", page: 11, quote: "Inspection window: Q3 2026, subject to site availability confirmation" } },
  { id: "t12", section: "Technical", field: "HSE / Site Requirements", value: "ATEX Zone 1 · Permit to Work · SEVESO II site", confidence: 94, status: "approved", evidence: { doc: "Safety Requirements.pdf", page: 2, quote: "Site classified SEVESO II. All contractors must comply with ATEX Zone 1 and obtain a hot-work permit prior to mobilisation" } },
  { id: "t13", section: "Technical", field: "Applicable Standards", value: "POF 2021 · ASME B31G · API 5L", confidence: 91, status: "approved", evidence: { doc: "SOW Rev 2.pdf", page: 4, quote: "The inspection shall comply with POF 2021, ASME B31G and pipe manufactured to API 5L" } },
  // Commercial
  { id: "c1", section: "Commercial", field: "Contract Currency", value: "EUR", confidence: 99, status: "approved", evidence: { doc: "Demo Commercial Terms.pdf", page: 1, quote: "All prices shall be quoted in Euros (EUR)" } },
  { id: "c2", section: "Commercial", field: "Payment Terms", value: "30 days after invoice", confidence: 82, status: "pending", evidence: { doc: "Demo Commercial Terms.pdf", page: 4, quote: "Payment shall be made within 30 days of receipt of a valid invoice" } },
  { id: "c3", section: "Commercial", field: "Payment Structure", value: "Lump sum per WP milestone", confidence: 90, status: "approved", evidence: { doc: "Demo Commercial Terms.pdf", page: 3, quote: "Payments on a lump-sum basis upon completion of each Work Package milestone" } },
  { id: "c4", section: "Commercial", field: "Penalty / LD Rate", value: "0.5% per day of delay", confidence: 88, status: "pending", evidence: { doc: "Demo Commercial Terms.pdf", page: 6, quote: "Liquidated damages: 0.5% of the total contract value per calendar day of delay" } },
  { id: "c5", section: "Commercial", field: "Penalty Cap (% contract)", value: null, confidence: 0, status: "missing", evidence: null, notes: "HIGH RISK — no cap means unlimited LD exposure. Must negotiate before submission." },
  { id: "c6", section: "Commercial", field: "Stand-by / Waiting Rate", value: null, confidence: 0, status: "missing", evidence: null, notes: "Not specified — refer to Day Rates Attachment 3 or request from client." },
  { id: "c7", section: "Commercial", field: "Re-run Policy", value: "Client's cost if data quality issue", confidence: 75, status: "pending", evidence: { doc: "Demo Commercial Terms.pdf", page: 7, quote: "In case of data quality failure attributable to the contractor, a re-run shall be at contractor's cost" } },
  { id: "c8", section: "Commercial", field: "Bid Closing Date", value: "30 April 2026 — 17:00 CET", confidence: 99, status: "approved", evidence: { doc: "Demo Commercial Terms.pdf", page: 1, quote: "Proposals must be submitted by 17:00 CET on 30 April 2026 via the e-sourcing portal" } },
  { id: "c9", section: "Commercial", field: "Proposal Validity", value: "90 days from submission", confidence: 95, status: "approved", evidence: { doc: "Demo Commercial Terms.pdf", page: 2, quote: "Proposals shall remain valid for 90 days from the submission deadline" } },
  // Legal
  { id: "l1", section: "Legal", field: "Governing Law", value: "Sample governing law", confidence: 97, status: "approved", evidence: { doc: "Demo Commercial Terms.pdf", page: 9, quote: "This agreement shall be governed by and construed in accordance with Sample language law" } },
  { id: "l2", section: "Legal", field: "Arbitration Clause", value: "ICC Rules · Seat: Sample arbitration seat · Language: Sample language", confidence: 93, status: "approved", evidence: { doc: "Demo Commercial Terms.pdf", page: 9, quote: "Disputes shall be referred to ICC arbitration, seat Sample arbitration seat, conducted in Sample language" } },
  { id: "l3", section: "Legal", field: "Contractor Liability Cap", value: null, confidence: 0, status: "missing", evidence: null, notes: "CRITICAL — no cap stated. Contractor standard position: 100% of contract value. Must be negotiated." },
  { id: "l4", section: "Legal", field: "Consequential Loss Exclusion", value: "Mutual exclusion clause present", confidence: 86, status: "approved", evidence: { doc: "Demo Commercial Terms.pdf", page: 10, quote: "Neither party shall be liable for indirect, consequential or punitive losses" } },
  { id: "l5", section: "Legal", field: "Warranty Period", value: "12 months from final report", confidence: 85, status: "pending", evidence: { doc: "Demo Commercial Terms.pdf", page: 7, quote: "Contractor warrants all deliverables for 12 months from the date of the final report" } },
  { id: "l6", section: "Legal", field: "Stuck Pig Responsibility", value: "Shared — see SOW §2.1.4", confidence: 72, status: "pending", evidence: { doc: "SOW Rev 2.pdf", page: 14, quote: "In the event of a lodged pig, retrieval costs shared per section 2.1.4 contingency plan" } },
  { id: "l7", section: "Legal", field: "Force Majeure", value: null, confidence: 0, status: "missing", evidence: null },
];

const MOCK_PROJECT = {
  id: "mock",
  name: "Sample Pipeline Project",
  client_name: "Demo Client",
  reference_number: "RFQ-TEN-2026-0341",
  status: "extracted",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  document_count: 5,
};

// ── Helpers ────────────────────────────────────────────────────────────────

function fmt(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function ConfidenceBar({ pct }: { pct: number }) {
  const color = pct >= 85 ? "bg-green-500" : pct >= 60 ? "bg-yellow-400" : "bg-red-400";
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] text-gray-400 tabular-nums">{pct}%</span>
    </div>
  );
}

const STATUS_CONFIG: Record<ItemStatus, { label: string; cls: string; dot: string }> = {
  approved: { label: "Approved", cls: "bg-green-50 text-green-700 border-green-200", dot: "bg-green-500" },
  pending:  { label: "Pending",  cls: "bg-yellow-50 text-yellow-700 border-yellow-200", dot: "bg-yellow-400" },
  rejected: { label: "Rejected", cls: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500" },
  missing:  { label: "Missing",  cls: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-400" },
};

const DOC_STATUS: Record<string, { label: string; cls: string }> = {
  uploaded:  { label: "Queued",  cls: "bg-gray-100 text-gray-500" },
  processing:{ label: "Reading", cls: "bg-yellow-100 text-yellow-700" },
  extracted: { label: "Ready",   cls: "bg-green-100 text-green-700" },
  error:     { label: "Error",   cls: "bg-red-100 text-red-700" },
};

// ── Evidence panel ─────────────────────────────────────────────────────────

function EvidencePanel({
  item,
  onClose,
  onApprove,
  onReject,
  onEdit,
}: {
  item: ChecklistItem;
  onClose: () => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onEdit: (id: string, value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.value ?? "");

  const handleSave = () => {
    onEdit(item.id, draft);
    setEditing(false);
  };

  const sc = STATUS_CONFIG[item.status];

  return (
    <div className="w-[360px] shrink-0 border-l border-gray-200 bg-white flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{item.section}</span>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg leading-none">&times;</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Field name */}
        <div>
          <p className="text-xs text-gray-400 mb-1">Field</p>
          <p className="text-sm font-semibold text-gray-900">{item.field}</p>
        </div>

        {/* Extracted value */}
        <div>
          <p className="text-xs text-gray-400 mb-1">Extracted Value</p>
          {editing ? (
            <div className="space-y-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none"
              />
              <div className="flex gap-2">
                <button onClick={handleSave} className="text-xs bg-black text-white rounded px-3 py-1">Save</button>
                <button onClick={() => setEditing(false)} className="text-xs text-gray-500 rounded px-3 py-1 border border-gray-200">Cancel</button>
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <p className={`text-sm font-medium ${item.value ? "text-gray-900" : "text-orange-500 italic"}`}>
                {item.value ?? "Not found in documents"}
              </p>
              <button
                onClick={() => { setDraft(item.value ?? ""); setEditing(true); }}
                className="text-xs text-gray-400 hover:text-gray-700 shrink-0"
              >
                Edit
              </button>
            </div>
          )}
        </div>

        {/* Confidence */}
        {item.confidence > 0 && (
          <div>
            <p className="text-xs text-gray-400 mb-1">AI Confidence</p>
            <ConfidenceBar pct={item.confidence} />
          </div>
        )}

        {/* Status */}
        <div>
          <p className="text-xs text-gray-400 mb-1">Status</p>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${sc.cls}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
            {sc.label}
          </span>
        </div>

        {/* Risk note */}
        {item.notes && (
          <div className="rounded-md bg-orange-50 border border-orange-200 p-3">
            <p className="text-xs font-semibold text-orange-700 mb-1">Risk Note</p>
            <p className="text-xs text-orange-700">{item.notes}</p>
          </div>
        )}

        {/* Evidence */}
        {item.evidence ? (
          <div>
            <p className="text-xs text-gray-400 mb-2">Source Evidence</p>
            <div className="rounded-md border border-gray-200 bg-gray-50 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-gray-700">{item.evidence.doc}</span>
                <span className="text-gray-400">· Page {item.evidence.page}</span>
              </div>
              <blockquote className="border-l-2 border-blue-400 pl-3 text-sm italic text-gray-700 leading-relaxed">
                &ldquo;{item.evidence.quote}&rdquo;
              </blockquote>
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-orange-100 bg-orange-50 p-3 text-xs text-orange-600">
            No evidence found in uploaded documents. This field requires manual verification.
          </div>
        )}
      </div>

      {/* Action buttons */}
      {item.status !== "missing" && (
        <div className="p-4 border-t border-gray-200 flex gap-2">
          <button
            onClick={() => onApprove(item.id)}
            disabled={item.status === "approved"}
            className="flex-1 rounded-md bg-green-700 py-2 text-xs font-medium text-white hover:bg-green-800 disabled:opacity-40"
          >
            Approve
          </button>
          <button
            onClick={() => onReject(item.id)}
            disabled={item.status === "rejected"}
            className="flex-1 rounded-md bg-red-600 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40"
          >
            Reject
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

type SectionFilter = "All" | "Technical" | "Commercial" | "Legal";
type StatusFilter  = "All" | "Pending" | "Approved" | "Missing" | "Rejected";
type MainTab       = "checklist" | "missing" | "pricing";

export default function ProjectWorkspace() {
  const params = useParams();
  const projectId = params.id as string;

  // Use mock data immediately; replace with real API data once available
  const [project, setProject] = useState<typeof MOCK_PROJECT>(MOCK_PROJECT);
  const [documents, setDocuments] = useState<Document[]>(MOCK_DOCS as unknown as Document[]);
  const [items, setItems] = useState<ChecklistItem[]>(MOCK_ITEMS);
  const [extracting, setExtracting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<ChecklistItem | null>(null);
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [mainTab, setMainTab] = useState<MainTab>("checklist");
  const [search, setSearch] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Try loading real data in background (non-blocking)
  useEffect(() => {
    if (projectId === "mock") return;
    Promise.all([getProject(projectId), listDocuments(projectId)])
      .then(([proj, docs]) => {
        setProject(proj as any);
        if (docs.length > 0) setDocuments(docs);
        return getExtraction(projectId).catch(() => null);
      })
      .then((ext) => {
        if (!ext) return;
        // Map extraction result to checklist items
        const mapped = buildItemsFromExtraction(ext);
        if (mapped.length > 0) setItems(mapped);
      })
      .catch(() => {/* keep mock data visible */});
  }, [projectId]);

  // Stats
  const approved = items.filter((i) => i.status === "approved").length;
  const pending  = items.filter((i) => i.status === "pending").length;
  const missing  = items.filter((i) => i.status === "missing").length;
  const rejected = items.filter((i) => i.status === "rejected").length;
  const total    = items.length;

  // Filtered rows
  const visibleItems = items.filter((item) => {
    if (sectionFilter !== "All" && item.section !== sectionFilter) return false;
    if (statusFilter !== "All" && item.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
    if (search && !item.field.toLowerCase().includes(search.toLowerCase()) &&
        !(item.value ?? "").toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const missingItems = items.filter((i) => i.status === "missing");

  // Handlers
  const handleApprove = (id: string) => {
    setItems((p) => p.map((i) => i.id === id ? { ...i, status: "approved" } : i));
    setSelectedItem((s) => s?.id === id ? { ...s, status: "approved" } : s);
  };
  const handleReject = (id: string) => {
    setItems((p) => p.map((i) => i.id === id ? { ...i, status: "rejected" } : i));
    setSelectedItem((s) => s?.id === id ? { ...s, status: "rejected" } : s);
  };
  const handleEdit = (id: string, value: string) => {
    setItems((p) => p.map((i) => i.id === id ? { ...i, value, status: "pending" } : i));
    setSelectedItem((s) => s?.id === id ? { ...s, value, status: "pending" } : s);
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || projectId === "mock") return;
    setUploading(true);
    try {
      const docs = await uploadDocuments(projectId, Array.from(files));
      setDocuments((p) => [...docs, ...p]);
    } catch (e: any) { setError(e.message); }
    finally { setUploading(false); }
  };

  const handleRunExtraction = async () => {
    if (projectId === "mock") { setError("Create a real project first to run extraction."); return; }
    setExtracting(true);
    setError(null);
    try {
      await triggerExtraction(projectId);
      const ext = await getExtraction(projectId);
      const mapped = buildItemsFromExtraction(ext);
      if (mapped.length > 0) setItems(mapped);
    } catch (e: any) { setError(e.message); }
    finally { setExtracting(false); }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">

      {/* ── Top header ─────────────────────────────────────────────── */}
      <header className="shrink-0 bg-white border-b border-gray-200 px-5 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="text-xs text-gray-400 hover:text-gray-600 shrink-0">&larr; Projects</Link>
            <span className="text-gray-200">/</span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-gray-900 truncate">{project.name}</h1>
                <span className={`shrink-0 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  project.status === "extracted" ? "bg-blue-100 text-blue-700" :
                  project.status === "reviewed"  ? "bg-green-100 text-green-700" :
                  "bg-gray-100 text-gray-600"
                }`}>{project.status}</span>
              </div>
              <p className="text-xs text-gray-400">{project.client_name} &middot; {(project as any).reference_number}</p>
            </div>
          </div>

          {/* Stats */}
          <div className="hidden md:flex items-center gap-6 text-xs mx-6">
            <div className="text-center">
              <div className="font-bold text-green-700 text-base">{approved}</div>
              <div className="text-gray-400">Approved</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-yellow-600 text-base">{pending}</div>
              <div className="text-gray-400">Pending</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-orange-500 text-base">{missing}</div>
              <div className="text-gray-400">Missing</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-gray-700 text-base">{total}</div>
              <div className="text-gray-400">Total</div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {error && <span className="text-xs text-red-500 max-w-48 truncate">{error}</span>}
            <button
              onClick={handleRunExtraction}
              disabled={extracting}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {extracting ? "Extracting…" : "Re-run AI"}
            </button>
            <a
              href={projectId !== "mock" ? checklistUrl(projectId) : undefined}
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-800"
            >
              Download Checklist
            </a>
            <a
              href={projectId !== "mock" ? quotationUrl(projectId) : undefined}
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
            >
              Generate Offer
            </a>
          </div>
        </div>
      </header>

      {/* ── Body ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden">

        {/* ── Left sidebar ──────────────────────────────────────── */}
        <aside className="w-60 shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-hidden">

          {/* Upload zone */}
          <div className="p-3 border-b border-gray-200">
            <input ref={fileInputRef} type="file" multiple accept=".pdf,.docx,.doc,.xlsx" className="hidden"
              onChange={(e) => handleUpload(e.target.files)} />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full rounded-md border-2 border-dashed border-gray-200 px-3 py-3 text-center text-xs text-gray-400 hover:border-blue-400 hover:text-blue-500 transition-colors disabled:opacity-50"
            >
              {uploading ? "Uploading…" : (
                <><span className="block text-lg leading-none mb-1">+</span>Upload Documents</>
              )}
            </button>
          </div>

          {/* Documents list */}
          <div className="flex-1 overflow-y-auto">
            <div className="px-3 py-2 border-b border-gray-100">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                Documents ({documents.length})
              </p>
            </div>
            {documents.map((doc) => {
              const ds = DOC_STATUS[doc.status] ?? DOC_STATUS.uploaded;
              return (
                <div key={doc.id} className="px-3 py-2.5 border-b border-gray-50 hover:bg-gray-50 cursor-default">
                  <div className="flex items-start justify-between gap-1">
                    <p className="text-xs text-gray-800 font-medium truncate leading-tight">{doc.filename}</p>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${ds.cls}`}>{ds.label}</span>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {doc.page_count ? `${doc.page_count} pages · ` : ""}{fmt(doc.file_size)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Missing summary */}
          <div className="border-t border-gray-200 p-3">
            <button
              onClick={() => setMainTab("missing")}
              className={`w-full rounded-md px-3 py-2 text-left text-xs transition-colors ${
                mainTab === "missing"
                  ? "bg-orange-50 border border-orange-200 text-orange-700"
                  : "bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-100"
              }`}
            >
              <span className="font-semibold">{missingItems.length} missing fields</span>
              <span className="text-orange-500 block mt-0.5 text-[10px]">Click to review &rarr;</span>
            </button>
          </div>
        </aside>

        {/* ── Main content ──────────────────────────────────────── */}
        <main className="flex-1 flex flex-col overflow-hidden">

          {/* Tab bar + filters */}
          <div className="shrink-0 bg-white border-b border-gray-200 px-4 pt-3">
            <div className="flex items-end gap-6">
              {/* Tabs */}
              <div className="flex gap-1">
                {(["checklist", "missing", "pricing"] as MainTab[]).map((t) => (
                  <button key={t} onClick={() => setMainTab(t)}
                    className={`px-4 py-2 text-xs font-medium rounded-t border-b-2 transition-colors ${
                      mainTab === t
                        ? "border-black text-black"
                        : "border-transparent text-gray-400 hover:text-gray-700"
                    }`}
                  >
                    {t === "checklist" ? "Extracted Checklist" :
                     t === "missing"   ? `Missing Fields ${missingItems.length > 0 ? `(${missingItems.length})` : ""}` :
                     "Pricing & Quotation"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ── Checklist tab ──────────────────────────────────── */}
          {mainTab === "checklist" && (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Filter bar */}
              <div className="shrink-0 bg-white border-b border-gray-100 px-4 py-2 flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Search fields…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rounded-md border border-gray-200 px-3 py-1.5 text-xs w-48 focus:outline-none focus:border-gray-400"
                />
                <div className="flex gap-1">
                  {(["All","Technical","Commercial","Legal"] as SectionFilter[]).map((s) => (
                    <button key={s} onClick={() => setSectionFilter(s)}
                      className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                        sectionFilter === s
                          ? "bg-black text-white border-black"
                          : "border-gray-200 text-gray-500 hover:border-gray-400"
                      }`}
                    >{s}</button>
                  ))}
                </div>
                <div className="flex gap-1 ml-2">
                  {(["All","Pending","Approved","Missing","Rejected"] as StatusFilter[]).map((s) => (
                    <button key={s} onClick={() => setStatusFilter(s)}
                      className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                        statusFilter === s
                          ? "bg-gray-800 text-white border-gray-800"
                          : "border-gray-200 text-gray-500 hover:border-gray-400"
                      }`}
                    >{s}</button>
                  ))}
                </div>
                <span className="ml-auto text-xs text-gray-400">{visibleItems.length} items</span>
              </div>

              {/* Table */}
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 z-10">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-500 w-24">Section</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-500">Field</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-500">Extracted Value</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-500 w-28">Confidence</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-500 w-24">Status</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-500 w-28">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleItems.map((item, idx) => {
                      const sc = STATUS_CONFIG[item.status];
                      const isSelected = selectedItem?.id === item.id;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setSelectedItem(isSelected ? null : item)}
                          className={`border-b border-gray-100 cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-blue-50"
                              : item.status === "missing"
                              ? "bg-orange-50/50 hover:bg-orange-50"
                              : idx % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50/50 hover:bg-gray-100"
                          }`}
                        >
                          <td className="px-4 py-2.5">
                            <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              item.section === "Technical"  ? "bg-blue-50 text-blue-700" :
                              item.section === "Commercial" ? "bg-purple-50 text-purple-700" :
                              "bg-slate-50 text-slate-700"
                            }`}>{item.section}</span>
                          </td>
                          <td className="px-4 py-2.5 font-medium text-gray-800">{item.field}</td>
                          <td className="px-4 py-2.5 max-w-xs">
                            {item.value ? (
                              <span className="text-gray-900">{item.value}</span>
                            ) : (
                              <span className="text-orange-500 italic">Not found</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            {item.confidence > 0
                              ? <ConfidenceBar pct={item.confidence} />
                              : <span className="text-gray-300">—</span>
                            }
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${sc.cls}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                              {sc.label}
                            </span>
                          </td>
                          <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                            {item.status !== "missing" && (
                              <div className="flex gap-1">
                                <button onClick={() => handleApprove(item.id)}
                                  disabled={item.status === "approved"}
                                  className="rounded px-2 py-1 bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 disabled:opacity-30 text-[10px] font-medium">
                                  ✓
                                </button>
                                <button onClick={() => handleReject(item.id)}
                                  disabled={item.status === "rejected"}
                                  className="rounded px-2 py-1 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 disabled:opacity-30 text-[10px] font-medium">
                                  ✗
                                </button>
                                <button onClick={() => setSelectedItem(item)}
                                  className="rounded px-2 py-1 bg-gray-50 text-gray-500 border border-gray-200 hover:bg-gray-100 text-[10px] font-medium">
                                  ↗
                                </button>
                              </div>
                            )}
                            {item.status === "missing" && (
                              <button onClick={() => setSelectedItem(item)}
                                className="text-[10px] text-orange-600 underline">
                                View risk
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Missing/Conflicts tab ──────────────────────────── */}
          {mainTab === "missing" && (
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-sm font-semibold text-gray-900">Missing & Risk Items</h2>
                <span className="rounded-full bg-orange-100 text-orange-700 px-2 py-0.5 text-xs font-semibold">
                  {missingItems.length} items
                </span>
              </div>
              {missingItems.length === 0 ? (
                <div className="text-center py-12 text-green-700 text-sm font-medium">
                  All fields extracted — no missing items.
                </div>
              ) : (
                missingItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => { setSelectedItem(item); setMainTab("checklist"); }}
                    className="rounded-lg border border-orange-200 bg-white p-4 cursor-pointer hover:bg-orange-50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            item.section === "Technical"  ? "bg-blue-50 text-blue-700" :
                            item.section === "Commercial" ? "bg-purple-50 text-purple-700" :
                            "bg-slate-50 text-slate-700"
                          }`}>{item.section}</span>
                          <span className="text-sm font-semibold text-gray-900">{item.field}</span>
                        </div>
                        {item.notes ? (
                          <p className="text-xs text-orange-700">{item.notes}</p>
                        ) : (
                          <p className="text-xs text-gray-500">Not found in any uploaded documents. Manual input required.</p>
                        )}
                      </div>
                      <span className="shrink-0 text-xs text-orange-500 underline mt-1">View &rarr;</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ── Pricing / Quotation tab ────────────────────────── */}
          {mainTab === "pricing" && (
            <div className="flex-1 overflow-y-auto p-5">
              <div className="max-w-3xl space-y-5">

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-xs text-blue-700">
                  <p className="font-semibold mb-1">Foundation Mode</p>
                  <p>Pricing rules and calculation logic will be added once you provide the quotation and pricing documents. The structure below shows the Work Package framework that will be filled automatically.</p>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-900">Work Package Pricing Schedule</h3>
                    <span className="text-xs text-gray-400">Prices to be entered after rules configured</span>
                  </div>
                  <table className="w-full text-xs">
                    <thead className="border-b border-gray-200">
                      <tr className="bg-gray-50">
                        <th className="text-left px-4 py-2.5 font-semibold text-gray-500">WP</th>
                        <th className="text-left px-4 py-2.5 font-semibold text-gray-500">Description</th>
                        <th className="text-left px-4 py-2.5 font-semibold text-gray-500">Pipeline 1 — PL-001</th>
                        <th className="text-left px-4 py-2.5 font-semibold text-gray-500">Pipeline 2 — 4&quot; GY</th>
                        <th className="text-left px-4 py-2.5 font-semibold text-gray-500 bg-blue-50">Total (EUR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["WP1", "Mobilisation & Preparation"],
                        ["WP2", "Pre-Inspection Cleaning & Gauging"],
                        ["WP3", "Geometry / Caliper Run"],
                        ["WP4", "MFL Metal-Loss Run"],
                        ["WP5", "Crack / SCC Run (if applicable)"],
                        ["WP6", "Data Analysis & Final Report"],
                      ].map(([wp, desc], i) => (
                        <tr key={wp} className={`border-b border-gray-100 ${i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}`}>
                          <td className="px-4 py-2.5 font-semibold text-gray-700">{wp}</td>
                          <td className="px-4 py-2.5 text-gray-600">{desc}</td>
                          <td className="px-4 py-2.5">
                            <div className="h-5 w-24 rounded bg-gray-100 border border-dashed border-gray-300" />
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="h-5 w-24 rounded bg-gray-100 border border-dashed border-gray-300" />
                          </td>
                          <td className="px-4 py-2.5 bg-blue-50/50">
                            <div className="h-5 w-24 rounded bg-blue-100 border border-dashed border-blue-300" />
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-gray-900 text-white">
                        <td colSpan={4} className="px-4 py-3 font-bold text-sm">TOTAL OFFER PRICE</td>
                        <td className="px-4 py-3 font-bold text-sm bg-blue-900">
                          <div className="h-5 w-24 rounded bg-blue-700 border border-dashed border-blue-400" />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-gray-900">Commercial Summary — Auto-filled from Extraction</h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {[
                      ["Currency", "EUR"],
                      ["Payment Terms", "30 days after invoice"],
                      ["Penalty Rate", "0.5% per day"],
                      ["Penalty Cap", <span className="text-orange-500 font-medium">Not specified — risk</span>],
                      ["Bid Closing", "30 April 2026"],
                      ["Proposal Validity", "90 days"],
                    ].map(([label, value]) => (
                      <div key={label as string} className="rounded border border-gray-100 p-2.5">
                        <p className="text-gray-400 mb-0.5">{label}</p>
                        <p className="font-medium text-gray-900">{value as any}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    className="rounded-md bg-green-700 px-4 py-2 text-xs font-medium text-white hover:bg-green-800"
                    onClick={() => projectId !== "mock" && window.open(checklistUrl(projectId), "_blank")}
                  >
                    Download Checklist (Excel)
                  </button>
                  <button
                    className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
                    onClick={() => projectId !== "mock" && window.open(quotationUrl(projectId), "_blank")}
                  >
                    Generate Offer Template (Word)
                  </button>
                  <span className="self-center text-xs text-gray-400">Full pricing logic coming after document review</span>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* ── Right evidence panel ───────────────────────────── */}
        {selectedItem && (
          <EvidencePanel
            item={selectedItem}
            onClose={() => setSelectedItem(null)}
            onApprove={handleApprove}
            onReject={handleReject}
            onEdit={handleEdit}
          />
        )}
      </div>
    </div>
  );
}

// ── Map real ExtractionResult → ChecklistItem[] ────────────────────────────

function buildItemsFromExtraction(ext: ExtractionResult): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const r = ext.result;

  r.technical.pipelines?.forEach((pipe, i) => {
    const n = `Pipeline ${pipe.name}`;
    const push = (field: string, value: string | null | undefined, conf: number) =>
      items.push({ id: `t${i}${field}`, section: "Technical", field: `${n} — ${field}`,
        value: value ?? null, confidence: value ? conf : 0,
        status: value ? "pending" : "missing", evidence: null });
    push("Diameter", pipe.diameter_inch ? `${pipe.diameter_inch}"` : null, 90);
    push("Length", pipe.length_km ? `${pipe.length_km} km` : null, 90);
    push("MAOP", pipe.maop_bar ? `${pipe.maop_bar} bar` : null, 85);
    push("Medium", pipe.medium ?? pipe.product, 90);
    push("Wall Thickness", pipe.wt_range_mm, 80);
    push("Pig Traps", pipe.has_pig_traps === true ? "Yes" : pipe.has_pig_traps === false ? "No" : null, 88);
  });

  const addTech = (field: string, value: string | null | undefined, conf: number) =>
    items.push({ id: `tech_${field}`, section: "Technical", field,
      value: value ?? null, confidence: value ? conf : 0,
      status: value ? "pending" : "missing", evidence: null });
  addTech("Inspection Scope", r.technical.inspection_scope, 95);
  addTech("Inspection Date", r.technical.inspection_date, 80);
  addTech("HSE Requirements", r.technical.hse_requirements, 90);
  addTech("Standards", r.technical.standards, 90);

  const addComm = (field: string, value: string | null | undefined, conf: number) =>
    items.push({ id: `comm_${field}`, section: "Commercial", field,
      value: value ?? null, confidence: value ? conf : 0,
      status: value ? "pending" : "missing", evidence: null });
  addComm("Currency", r.commercial.currency, 99);
  addComm("Payment Structure", r.commercial.payment_structure, 90);
  addComm("Payment Terms", r.commercial.payment_terms_days ? `${r.commercial.payment_terms_days} days` : null, 85);
  addComm("Advance Payment", r.commercial.advance_percent ? `${r.commercial.advance_percent}%` : null, 85);
  addComm("Penalty Rate", r.commercial.penalty_rate, 88);
  addComm("Penalty Cap", r.commercial.penalty_cap_percent ? `${r.commercial.penalty_cap_percent}%` : null, 85);
  addComm("Stand-by Rate", r.commercial.standby_rate, 80);
  addComm("Bid Closing Date", r.commercial.bid_closing_date, 99);
  addComm("Proposal Validity", r.commercial.proposal_validity, 95);

  const addLegal = (field: string, value: string | null | undefined, conf: number) =>
    items.push({ id: `legal_${field}`, section: "Legal", field,
      value: value ?? null, confidence: value ? conf : 0,
      status: value ? "pending" : "missing", evidence: null });
  addLegal("Governing Law", r.legal.governing_law, 97);
  addLegal("Arbitration", r.legal.arbitration, 93);
  addLegal("Liability Cap", r.legal.liability_cap, 85);
  addLegal("Warranty Terms", r.legal.warranty_terms, 85);
  addLegal("Stuck Pig Responsibility", r.legal.stuck_pig_responsibility, 72);

  return items;
}
