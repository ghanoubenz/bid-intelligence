"use client";
/**
 * Bid Intelligence — Technical Sales Control Centre
 * Single-page app. No routing. Everything in one screen.
 *
 * Workflow: Create Project → Upload Docs → AI Extract → Review → Price → Generate Offer
 */

import { useState, useEffect, useRef, useCallback } from "react";
import {
  createProject, listProjects, uploadDocuments,
  triggerExtraction, getExtraction, checklistUrl,
  type Project, type Document,
} from "@/lib/api";

// ─────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────

type ItemStatus = "approved" | "pending" | "rejected" | "missing";
type Section    = "Technical" | "Commercial" | "Legal";
type Tab        = "checklist" | "missing" | "pricing";

interface Evidence { doc: string; page: number; quote: string }
interface ChecklistItem {
  id: string; section: Section; field: string;
  value: string | null; confidence: number;
  status: ItemStatus; evidence: Evidence | null; risk?: string;
}
interface PipelinePricing {
  name: string;
  wp1: string; wp2: string; wp3: string;
  wp4: string; wp5: string; wp6: string;
  includeWp5: boolean;
}

// ─────────────────────────────────────────────────────────
// MOCK DATA  (shown immediately for demo project)
// ─────────────────────────────────────────────────────────

const DEMO_ID = "__demo__";

const DEMO_PROJECT: Project = {
  id: DEMO_ID, name: "Sample Pipeline Project",
  client_name: "Demo Client", project_name: null,
  reference_number: "RFQ-TEN-2026-0341", status: "extracted",
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  document_count: 5,
};

const DEMO_DOCS: Document[] = [
  { id:"d1", project_id:DEMO_ID, filename:"Demo Scope of Work.pdf",      file_type:"pdf", file_size:284320, page_count:18, status:"extracted", error_message:null, created_at:"", parsed_text:null },
  { id:"d2", project_id:DEMO_ID, filename:"Demo Pipeline Data Sheet.pdf",       file_type:"pdf", file_size:156800, page_count:9,  status:"extracted", error_message:null, created_at:"", parsed_text:null },
  { id:"d3", project_id:DEMO_ID, filename:"Demo Commercial Terms.pdf",      file_type:"pdf", file_size:198400, page_count:12, status:"extracted", error_message:null, created_at:"", parsed_text:null },
  { id:"d4", project_id:DEMO_ID, filename:"Demo Secondary Pipeline Requirements.pdf",file_type:"pdf", file_size:142000, page_count:7, status:"extracted", error_message:null, created_at:"", parsed_text:null },
  { id:"d5", project_id:DEMO_ID, filename:"Demo HSE Requirements.pdf", file_type:"pdf", file_size:89000,  page_count:5,  status:"extracted", error_message:null, created_at:"", parsed_text:null },
];

const DEMO_ITEMS: ChecklistItem[] = [
  { id:"t1",  section:"Technical",  field:"Pipeline PL-001 — Diameter",        value:'8" (DN 200)',                     confidence:95, status:"approved", evidence:{ doc:"Demo Pipeline Data Sheet.pdf",   page:3, quote:"Nominal diameter: 8 inches (DN 200)" } },
  { id:"t2",  section:"Technical",  field:"Pipeline PL-001 — Length",           value:"4.2 km",                          confidence:90, status:"approved", evidence:{ doc:"Demo Scope of Work.pdf",    page:5, quote:"total pipeline length of approximately 4.2 km" } },
  { id:"t3",  section:"Technical",  field:"Pipeline PL-001 — MAOP",             value:"68 bar",                          confidence:85, status:"pending",  evidence:{ doc:"Demo Pipeline Data Sheet.pdf",   page:4, quote:"Maximum Allowable Operating Pressure: 68 bar" } },
  { id:"t4",  section:"Technical",  field:"Pipeline PL-001 — Product",          value:"Butadiene (C4H6)",                confidence:98, status:"approved", evidence:{ doc:"Demo Pipeline Data Sheet.pdf",   page:2, quote:"Product: Butadiene (C4H6) — flammable gas, SEVESO site" } },
  { id:"t5",  section:"Technical",  field:"Pipeline PL-001 — Wall Thickness",   value:"6.3 – 8.0 mm",                   confidence:80, status:"pending",  evidence:{ doc:"Demo Pipeline Data Sheet.pdf",   page:3, quote:"Wall thickness range: 6.3 to 8.0 mm" } },
  { id:"t6",  section:"Technical",  field:'Pipeline 4" Sample Secondary — Diameter',     value:'4" (DN 100)',                     confidence:95, status:"approved", evidence:{ doc:"Demo Secondary Pipeline Requirements.pdf", page:1, quote:"Pipeline nominal bore: 4 inch (DN 100)" } },
  { id:"t7",  section:"Technical",  field:'Pipeline 4" Sample Secondary — Length',       value:"1.8 km",                          confidence:88, status:"pending",  evidence:{ doc:"Demo Secondary Pipeline Requirements.pdf", page:2, quote:"Pipeline length: 1.8 km (approx.)" } },
  { id:"t8",  section:"Technical",  field:'Pipeline 4" Sample Secondary — MAOP',         value:null,                              confidence:0,  status:"missing",  evidence:null, risk:"Not found in any document. Request from client before submission." },
  { id:"t9",  section:"Technical",  field:"Pig Traps Available",                 value:"Yes — both ends",                 confidence:92, status:"approved", evidence:{ doc:"Demo Scope of Work.pdf",    page:8, quote:"Permanent pig launchers and receivers are available at both ends" } },
  { id:"t10", section:"Technical",  field:"Inspection Scope",                    value:"WP2 Cleaning + WP3 Geometry + WP4 MFL", confidence:97, status:"approved", evidence:{ doc:"Demo Scope of Work.pdf", page:3, quote:"Scope: WP2 pre-inspection cleaning, WP3 caliper/geometry, WP4 MFL metal-loss" } },
  { id:"t11", section:"Technical",  field:"Inspection Date",                     value:"Q3 2026 — Week 28–32",            confidence:78, status:"pending",  evidence:{ doc:"Demo Scope of Work.pdf",    page:11,quote:"Inspection window: Q3 2026, subject to site availability" } },
  { id:"t12", section:"Technical",  field:"HSE Requirements",                    value:"ATEX Zone 1 · Permit to Work · SEVESO II", confidence:94, status:"approved", evidence:{ doc:"Demo HSE Requirements.pdf", page:2, quote:"Site classified SEVESO II. All contractors must comply with ATEX Zone 1 requirements" } },
  { id:"t13", section:"Technical",  field:"Applicable Standards",                value:"POF 2021 · ASME B31G · API 5L",   confidence:91, status:"approved", evidence:{ doc:"Demo Scope of Work.pdf",    page:4, quote:"Inspection shall comply with POF 2021, ASME B31G, pipe to API 5L" } },
  { id:"c1",  section:"Commercial", field:"Contract Currency",                   value:"EUR",                             confidence:99, status:"approved", evidence:{ doc:"Demo Commercial Terms.pdf",    page:1, quote:"All prices shall be quoted in Euros (EUR)" } },
  { id:"c2",  section:"Commercial", field:"Payment Terms",                       value:"30 days after invoice",           confidence:82, status:"pending",  evidence:{ doc:"Demo Commercial Terms.pdf",    page:4, quote:"Payment within 30 days of receipt of a valid invoice" } },
  { id:"c3",  section:"Commercial", field:"Payment Structure",                   value:"Lump sum per WP milestone",       confidence:90, status:"approved", evidence:{ doc:"Demo Commercial Terms.pdf",    page:3, quote:"Payments on a lump-sum basis upon completion of each Work Package milestone" } },
  { id:"c4",  section:"Commercial", field:"Penalty / LD Rate",                   value:"0.5% per calendar day",           confidence:88, status:"pending",  evidence:{ doc:"Demo Commercial Terms.pdf",    page:6, quote:"Liquidated damages: 0.5% of total contract value per calendar day of delay" } },
  { id:"c5",  section:"Commercial", field:"Penalty Cap",                         value:null,                              confidence:0,  status:"missing",  evidence:null, risk:"HIGH RISK — No cap stated. Unlimited LD exposure. Negotiate before submission." },
  { id:"c6",  section:"Commercial", field:"Stand-by / Waiting Rate",             value:null,                              confidence:0,  status:"missing",  evidence:null, risk:"Not specified. Add to bid queries or reference Day Rates Attachment 3." },
  { id:"c7",  section:"Commercial", field:"Re-run Policy",                       value:"At contractor's cost if data failure", confidence:75, status:"pending", evidence:{ doc:"Demo Commercial Terms.pdf", page:7, quote:"Re-run at contractor's cost in case of data quality failure attributable to contractor" } },
  { id:"c8",  section:"Commercial", field:"Bid Closing Date",                    value:"30 April 2026 — 17:00 CET",       confidence:99, status:"approved", evidence:{ doc:"Demo Commercial Terms.pdf",    page:1, quote:"Proposals must be submitted by 17:00 CET on 30 April 2026" } },
  { id:"c9",  section:"Commercial", field:"Proposal Validity",                   value:"90 days from submission",         confidence:95, status:"approved", evidence:{ doc:"Demo Commercial Terms.pdf",    page:2, quote:"Proposals shall remain valid for 90 days from the submission deadline" } },
  { id:"l1",  section:"Legal",      field:"Governing Law",                       value:"Sample governing law",                      confidence:97, status:"approved", evidence:{ doc:"Demo Commercial Terms.pdf",    page:9, quote:"This agreement shall be governed by Sample language law" } },
  { id:"l2",  section:"Legal",      field:"Arbitration",                         value:"ICC Rules · Sample arbitration seat · Sample language",      confidence:93, status:"approved", evidence:{ doc:"Demo Commercial Terms.pdf",    page:9, quote:"Disputes referred to ICC arbitration, seat Sample arbitration seat, language Sample language" } },
  { id:"l3",  section:"Legal",      field:"Contractor Liability Cap",            value:null,                              confidence:0,  status:"missing",  evidence:null, risk:"CRITICAL — No cap. Contractor standard: 100% of contract value. Must negotiate." },
  { id:"l4",  section:"Legal",      field:"Consequential Loss Exclusion",        value:"Mutual exclusion present",        confidence:86, status:"approved", evidence:{ doc:"Demo Commercial Terms.pdf",    page:10,quote:"Neither party shall be liable for indirect or consequential losses" } },
  { id:"l5",  section:"Legal",      field:"Warranty Period",                     value:"12 months from final report",     confidence:85, status:"pending",  evidence:{ doc:"Demo Commercial Terms.pdf",    page:7, quote:"Contractor warrants all deliverables for 12 months from the final report" } },
  { id:"l6",  section:"Legal",      field:"Stuck Pig Responsibility",            value:"Shared — see SOW §2.1.4",         confidence:72, status:"pending",  evidence:{ doc:"Demo Scope of Work.pdf",    page:14,quote:"Lodged pig retrieval costs shared per section 2.1.4 contingency plan" } },
  { id:"l7",  section:"Legal",      field:"Force Majeure",                       value:null,                              confidence:0,  status:"missing",  evidence:null },
];

const DEMO_PRICING: PipelinePricing[] = [
  { name:'PL-001 (8")', wp1:"", wp2:"", wp3:"", wp4:"", wp5:"", wp6:"", includeWp5:false },
  { name:'4" Sample Secondary',  wp1:"", wp2:"", wp3:"", wp4:"", wp5:"", wp6:"", includeWp5:false },
];

// ─────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────

const WPS = [
  { key:"wp1" as const, label:"WP1 — Mobilisation & Preparation" },
  { key:"wp2" as const, label:"WP2 — Pre-Inspection Cleaning & Gauging" },
  { key:"wp3" as const, label:"WP3 — Geometry / Caliper Run" },
  { key:"wp4" as const, label:"WP4 — MFL Metal-Loss Inspection" },
  { key:"wp5" as const, label:"WP5 — Crack / SCC Run" },
  { key:"wp6" as const, label:"WP6 — Reporting & Demobilisation" },
];

function fmtEur(val: string): string {
  const n = parseFloat(val.replace(/,/g,""));
  if (isNaN(n)) return "";
  return n.toLocaleString("en-US", { minimumFractionDigits:0, maximumFractionDigits:0 });
}

function pipeTotal(p: PipelinePricing): number {
  return WPS.reduce((sum, w) => {
    if (w.key === "wp5" && !p.includeWp5) return sum;
    const n = parseFloat((p[w.key] as string).replace(/,/g,""));
    return sum + (isNaN(n) ? 0 : n);
  }, 0);
}

const SEC_CHIP: Record<Section,string> = {
  Technical:  "bg-blue-50 text-blue-700 border-blue-100",
  Commercial: "bg-violet-50 text-violet-700 border-violet-100",
  Legal:      "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS: Record<ItemStatus,{dot:string;badge:string;label:string}> = {
  approved:{ dot:"bg-emerald-500", badge:"bg-emerald-50 text-emerald-700 border-emerald-200", label:"Approved" },
  pending: { dot:"bg-amber-400",   badge:"bg-amber-50  text-amber-700  border-amber-200",    label:"Pending"  },
  rejected:{ dot:"bg-red-500",     badge:"bg-red-50    text-red-700    border-red-200",       label:"Rejected" },
  missing: { dot:"bg-orange-400",  badge:"bg-orange-50 text-orange-700 border-orange-200",   label:"Missing"  },
};

function ConfBar({ pct }: { pct: number }) {
  const c = pct>=85?"bg-emerald-400":pct>=65?"bg-amber-400":"bg-red-400";
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${c}`} style={{width:`${pct}%`}} />
      </div>
      <span className="text-[11px] text-gray-400 tabular-nums">{pct}%</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// EVIDENCE DRAWER
// ─────────────────────────────────────────────────────────

function EvidenceDrawer({ item, onClose, onApprove, onReject, onSave }: {
  item: ChecklistItem;
  onClose: () => void;
  onApprove:(id:string)=>void;
  onReject:(id:string)=>void;
  onSave:(id:string,v:string)=>void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.value ?? "");
  const sm = STATUS[item.status];

  useEffect(() => {
    const h = (e:KeyboardEvent) => { if(e.key==="Escape") onClose(); };
    window.addEventListener("keydown", h);
    return ()=>window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1" />
      <div className="w-[400px] bg-white h-full shadow-2xl flex flex-col" onClick={e=>e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <span className={`text-[10px] font-bold uppercase tracking-widest border rounded px-1.5 py-0.5 ${SEC_CHIP[item.section]}`}>{item.section}</span>
            <p className="text-[15px] font-bold text-gray-900 mt-2 leading-snug pr-4">{item.field}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-800 text-2xl leading-none mt-0.5">×</button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Value */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Extracted Value</span>
              {!editing && item.status !== "missing" && (
                <button onClick={()=>{setDraft(item.value??"");setEditing(true);}}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800">Edit</button>
              )}
            </div>
            {editing ? (
              <div className="space-y-2">
                <textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={3} autoFocus
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black resize-none" />
                <div className="flex gap-2">
                  <button onClick={()=>{onSave(item.id,draft);setEditing(false);}}
                    className="flex-1 rounded-lg bg-black text-white py-2 text-xs font-bold hover:bg-gray-800">Save</button>
                  <button onClick={()=>setEditing(false)}
                    className="flex-1 rounded-lg border border-gray-200 py-2 text-xs text-gray-600 hover:bg-gray-50">Cancel</button>
                </div>
              </div>
            ) : (
              <div className={`rounded-lg px-4 py-3 text-sm font-medium border ${
                item.value ? "bg-gray-50 border-gray-200 text-gray-900" : "bg-orange-50 border-orange-200 text-orange-700 italic"}`}>
                {item.value ?? "Not found in uploaded documents"}
              </div>
            )}
          </div>

          {/* Confidence */}
          {item.confidence>0 && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">AI Confidence</p>
              <ConfBar pct={item.confidence} />
            </div>
          )}

          {/* Status */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">Status</p>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${sm.badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} /> {sm.label}
            </span>
          </div>

          {/* Risk note */}
          {item.risk && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3">
              <p className="text-xs font-bold text-red-700 mb-1">⚠ Risk Note</p>
              <p className="text-xs text-red-700 leading-relaxed">{item.risk}</p>
            </div>
          )}

          {/* Evidence */}
          {item.evidence ? (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">Source Evidence</p>
              <div className="rounded-lg border border-blue-200 bg-blue-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 bg-blue-100 border-b border-blue-200">
                  <span className="text-xs font-bold text-blue-800">{item.evidence.doc}</span>
                  <span className="text-[10px] bg-white border border-blue-200 rounded-full px-2 py-0.5 text-blue-600 font-medium">Page {item.evidence.page}</span>
                </div>
                <blockquote className="px-4 py-3 text-sm italic text-blue-900 leading-relaxed">
                  &ldquo;{item.evidence.quote}&rdquo;
                </blockquote>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-orange-50 border border-orange-200 px-4 py-3 text-xs text-orange-700 leading-relaxed">
              No evidence found. This field must be manually verified or requested from the client.
            </div>
          )}
        </div>

        {/* Approve / Reject */}
        {item.status !== "missing" && (
          <div className="px-5 py-4 border-t border-gray-100 grid grid-cols-2 gap-3">
            <button onClick={()=>onApprove(item.id)} disabled={item.status==="approved"}
              className="rounded-lg bg-emerald-600 text-white py-2.5 text-sm font-bold hover:bg-emerald-700 disabled:opacity-30 transition-colors">
              ✓ Approve
            </button>
            <button onClick={()=>onReject(item.id)} disabled={item.status==="rejected"}
              className="rounded-lg bg-red-500 text-white py-2.5 text-sm font-bold hover:bg-red-600 disabled:opacity-30 transition-colors">
              ✗ Reject
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// PRICING TABLE
// ─────────────────────────────────────────────────────────

function PricingTable({ pipelines, onChange }: {
  pipelines: PipelinePricing[];
  onChange: (p: PipelinePricing[]) => void;
}) {
  const update = (i:number, field: keyof PipelinePricing, val: string|boolean) => {
    const next = pipelines.map((p,idx) => idx===i ? {...p,[field]:val} : p);
    onChange(next);
  };

  const grandTotal = pipelines.reduce((s,p)=>s+pipeTotal(p), 0);
  const allFilled  = pipelines.every(p =>
    WPS.filter(w=>w.key!=="wp5"||p.includeWp5).every(w=>(p[w.key] as string).trim()!=="")
  );

  return (
    <div className="space-y-6">
      {pipelines.map((pipe, pi) => {
        const sub = pipeTotal(pipe);
        return (
          <div key={pi} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-3">
              <span className="text-sm font-bold text-gray-900">{pipe.name}</span>
              {sub > 0 && (
                <span className="ml-auto text-sm font-bold text-emerald-700">
                  Sub-total: EUR {sub.toLocaleString("en-US", {minimumFractionDigits:0})}
                </span>
              )}
            </div>
            <table className="w-full text-sm">
              <thead className="border-b border-gray-100">
                <tr className="bg-gray-50">
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 w-64">Work Package</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 w-48">Lump Sum (EUR)</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-gray-500 w-24 text-center">Include?</th>
                </tr>
              </thead>
              <tbody>
                {WPS.map((wp) => {
                  const isWp5 = wp.key === "wp5";
                  const excluded = isWp5 && !pipe.includeWp5;
                  return (
                    <tr key={wp.key} className={`border-b border-gray-100 ${excluded?"opacity-40":""}`}>
                      <td className="px-4 py-2.5 text-gray-700 font-medium">{wp.label}</td>
                      <td className="px-4 py-2.5">
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-medium">€</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={excluded}
                            value={(pipe[wp.key] as string)}
                            onChange={e => update(pi, wp.key, e.target.value)}
                            onBlur={e => { const f=fmtEur(e.target.value); if(f) update(pi,wp.key,f); }}
                            placeholder="0"
                            className="w-full rounded-lg border border-gray-200 pl-7 pr-3 py-2 text-sm text-right font-mono focus:border-black focus:outline-none focus:ring-1 focus:ring-black disabled:bg-gray-50 disabled:cursor-not-allowed"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {isWp5 ? (
                          <button onClick={()=>update(pi,"includeWp5",!pipe.includeWp5)}
                            className={`w-10 h-6 rounded-full transition-colors ${pipe.includeWp5?"bg-black":"bg-gray-200"} relative`}>
                            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${pipe.includeWp5?"translate-x-4":"translate-x-0.5"}`} />
                          </button>
                        ) : (
                          <span className="text-emerald-600 text-sm font-bold">Y</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {/* Sub-total */}
                <tr className="bg-gray-50">
                  <td className="px-4 py-3 font-bold text-gray-900">Sub-total</td>
                  <td className="px-4 py-3 text-right font-bold font-mono text-gray-900">
                    {sub > 0 ? `${sub.toLocaleString("en-US", {minimumFractionDigits:0})}` : "—"}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        );
      })}

      {/* Grand total */}
      <div className="bg-[#002B5C] rounded-xl px-6 py-4 flex items-center justify-between">
        <span className="text-white font-bold text-sm">TOTAL OFFER PRICE — ALL PIPELINES</span>
        <span className="text-white font-bold text-xl font-mono">
          {grandTotal > 0 ? `EUR ${grandTotal.toLocaleString("en-US",{minimumFractionDigits:0})}` : "EUR —"}
        </span>
      </div>

      {!allFilled && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
          Fill in all Work Package prices to enable offer generation.
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// WORKFLOW STEPS BAR
// ─────────────────────────────────────────────────────────

function WorkflowBar({ step }: { step: 1|2|3|4|5 }) {
  const steps = [
    { n:1, label:"Upload Docs" },
    { n:2, label:"AI Extraction" },
    { n:3, label:"Review Checklist" },
    { n:4, label:"Set Pricing" },
    { n:5, label:"Generate Offer" },
  ];
  return (
    <div className="shrink-0 bg-white border-b border-gray-200 px-6 py-3">
      <div className="flex items-center gap-0 max-w-2xl">
        {steps.map((s,i) => {
          const done   = s.n < step;
          const active = s.n === step;
          return (
            <div key={s.n} className="flex items-center">
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                  done   ? "bg-emerald-500 text-white" :
                  active ? "bg-black text-white" :
                  "bg-gray-200 text-gray-400"
                }`}>
                  {done ? "✓" : s.n}
                </div>
                <span className={`text-xs font-semibold whitespace-nowrap ${active?"text-gray-900":done?"text-emerald-600":"text-gray-400"}`}>
                  {s.label}
                </span>
              </div>
              {i < steps.length-1 && (
                <div className={`w-8 h-px mx-2 ${done?"bg-emerald-400":"bg-gray-200"}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// EMPTY STATE
// ─────────────────────────────────────────────────────────

function EmptyWorkspace({ onNew }: { onNew:()=>void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-8 p-8">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#002B5C] flex items-center justify-center mx-auto mb-4">
          <span className="text-white text-2xl font-black">PC</span>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Bid Intelligence</h2>
        <p className="text-gray-500 text-sm max-w-sm mx-auto">
          Upload tender documents, AI extracts everything, you review and price, then generate the Commercial Offer — all in one place.
        </p>
      </div>
      <div className="grid grid-cols-5 gap-3 max-w-2xl w-full">
        {[
          { n:"1", title:"Create", sub:"New project for each tender" },
          { n:"2", title:"Upload", sub:"All ITT, SOW, Exhibit O files" },
          { n:"3", title:"Extract", sub:"AI reads every document" },
          { n:"4", title:"Review", sub:"Approve or correct fields" },
          { n:"5", title:"Generate", sub:"Checklist + Commercial Offer" },
        ].map(s=>(
          <div key={s.n} className="text-center p-3 rounded-xl bg-gray-50 border border-gray-200">
            <div className="w-8 h-8 rounded-full bg-black text-white text-sm font-bold flex items-center justify-center mx-auto mb-2">{s.n}</div>
            <p className="text-xs font-bold text-gray-800">{s.title}</p>
            <p className="text-[11px] text-gray-400 mt-0.5 leading-tight">{s.sub}</p>
          </div>
        ))}
      </div>
      <button onClick={onNew}
        className="rounded-xl bg-black text-white px-8 py-3 text-sm font-bold hover:bg-gray-800 transition-colors">
        + Create New Project
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// NEW PROJECT MODAL
// ─────────────────────────────────────────────────────────

function NewProjectModal({ onClose, onCreate }: {
  onClose:()=>void;
  onCreate:(p:Project)=>void;
}) {
  const [form, setForm] = useState({ name:"", client_name:"", reference_number:"" });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(()=>{
    const h=(e:KeyboardEvent)=>{ if(e.key==="Escape") onClose(); };
    window.addEventListener("keydown",h);
    return ()=>window.removeEventListener("keydown",h);
  },[onClose]);

  const submit = async (e:React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setErr("");
    try {
      const p = await createProject({ name:form.name, client_name:form.client_name||undefined, reference_number:form.reference_number||undefined });
      onCreate(p);
    } catch(ex:any) { setErr(ex.message||"Could not connect to API. Make sure the backend is running."); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-900">Create New Project</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 text-2xl">×</button>
        </div>
        <form onSubmit={submit} className="px-6 py-5 space-y-4">
          {err && <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">{err}</div>}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">Tender / Project Name *</label>
            <input type="text" required autoFocus value={form.name}
              onChange={e=>setForm(p=>({...p,name:e.target.value}))}
              placeholder="e.g. Sample Pipeline Project"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-gray-100" />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">Client Name</label>
            <input type="text" value={form.client_name}
              onChange={e=>setForm(p=>({...p,client_name:e.target.value}))}
              placeholder="e.g. Demo Client"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-gray-100" />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">Reference Number</label>
            <input type="text" value={form.reference_number}
              onChange={e=>setForm(p=>({...p,reference_number:e.target.value}))}
              placeholder="e.g. RFQ-TEN-2026-0341"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-gray-100" />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 rounded-lg border border-gray-200 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={!form.name.trim()||saving}
              className="flex-1 rounded-lg bg-black text-white py-2.5 text-sm font-bold hover:bg-gray-800 disabled:opacity-40 transition-colors">
              {saving ? "Creating…" : "Create Project →"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────────────────

type AppProject = Project & { _isDemo?: boolean };

export default function App() {
  // Projects
  const [projects,       setProjects]       = useState<AppProject[]>([{ ...DEMO_PROJECT, _isDemo:true }]);
  const [activeId,       setActiveId]       = useState<string>(DEMO_ID);
  const [showNewProject, setShowNewProject] = useState(false);

  // Current project data
  const [documents, setDocuments] = useState<Document[]>(DEMO_DOCS);
  const [items,     setItems]     = useState<ChecklistItem[]>(DEMO_ITEMS);
  const [pricing,   setPricing]   = useState<PipelinePricing[]>(DEMO_PRICING);

  // UI
  const [activeTab,     setActiveTab]     = useState<Tab>("checklist");
  const [tabSection,    setTabSection]    = useState<Section|"all">("all");
  const [search,        setSearch]        = useState("");
  const [selectedItem,  setSelectedItem]  = useState<ChecklistItem|null>(null);

  // API state
  const [uploading,     setUploading]     = useState(false);
  const [extracting,    setExtracting]    = useState(false);
  const [generating,    setGenerating]    = useState(false);
  const [apiError,      setApiError]      = useState("");

  const fileRef = useRef<HTMLInputElement>(null);

  const activeProject = projects.find(p=>p.id===activeId) ?? projects[0];
  const isDemo = !!activeProject?._isDemo;

  // Load real projects in background (keep demo always first)
  useEffect(()=>{
    listProjects().then(real=>{
      if(real.length>0) setProjects([{...DEMO_PROJECT,_isDemo:true}, ...real]);
    }).catch(()=>{});
  },[]);

  // Stats
  const approved = items.filter(i=>i.status==="approved").length;
  const pending  = items.filter(i=>i.status==="pending").length;
  const missing  = items.filter(i=>i.status==="missing").length;
  const total    = items.length;

  // Workflow step
  const step: 1|2|3|4|5 = (() => {
    if (documents.length===0)  return 1;
    if (items.length===0)      return 2;
    if (pending>0||missing>0)  return 3;
    const grandTotal = pricing.reduce((s,p)=>s+pipeTotal(p),0);
    if (grandTotal===0)        return 4;
    return 5;
  })();

  // Filtered checklist rows
  const visibleItems = items.filter(item=>{
    if (activeTab==="missing")  return item.status==="missing";
    if (tabSection!=="all" && item.section!==tabSection) return false;
    if (search && !item.field.toLowerCase().includes(search.toLowerCase()) &&
        !(item.value??"").toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  // Handlers
  const approve = useCallback((id:string)=>{
    setItems(p=>p.map(i=>i.id===id?{...i,status:"approved" as const}:i));
    setSelectedItem(s=>s?.id===id?{...s,status:"approved" as const}:s);
  },[]);
  const reject = useCallback((id:string)=>{
    setItems(p=>p.map(i=>i.id===id?{...i,status:"rejected" as const}:i));
    setSelectedItem(s=>s?.id===id?{...s,status:"rejected" as const}:s);
  },[]);
  const saveEdit = useCallback((id:string,val:string)=>{
    setItems(p=>p.map(i=>i.id===id?{...i,value:val,status:"pending" as const}:i));
    setSelectedItem(s=>s?.id===id?{...s,value:val,status:"pending" as const}:s);
  },[]);
  const approvePending = ()=>setItems(p=>p.map(i=>
    (i.status==="pending" && (tabSection==="all"||i.section===tabSection)) ? {...i,status:"approved" as const} : i
  ));

  const switchProject = (id: string) => {
    const p = projects.find(x=>x.id===id);
    if (!p) return;
    setActiveId(id);
    setApiError("");
    if (p._isDemo) {
      setDocuments(DEMO_DOCS);
      setItems(DEMO_ITEMS);
      setPricing(DEMO_PRICING);
    } else {
      setDocuments([]);
      setItems([]);
      setPricing(DEMO_PRICING);
    }
    setActiveTab("checklist");
    setTabSection("all");
    setSearch("");
    setSelectedItem(null);
  };

  const handleCreateProject = (p: Project) => {
    const ap: AppProject = { ...p };
    setProjects(prev=>[ap, ...prev]);
    setActiveId(p.id);
    setDocuments([]);
    setItems([]);
    setPricing(DEMO_PRICING);
    setActiveTab("checklist");
    setTabSection("all");
    setSearch("");
    setSelectedItem(null);
    setShowNewProject(false);
  };

  const handleUpload = async (files: FileList|null) => {
    if (!files||files.length===0) return;
    if (isDemo) {
      const mocks: Document[] = Array.from(files).map((f,i)=>({
        id:`u${Date.now()}${i}`, project_id:DEMO_ID, filename:f.name,
        file_type:f.name.split(".").pop()??"file", file_size:f.size,
        page_count:null, status:"processing" as const,
        error_message:null, created_at:new Date().toISOString(), parsed_text:null,
      }));
      setDocuments(p=>[...mocks,...p]);
      return;
    }
    setUploading(true); setApiError("");
    try {
      const docs = await uploadDocuments(activeId, Array.from(files));
      setDocuments(p=>[...docs,...p]);
    } catch(e:any) { setApiError(e.message); }
    finally { setUploading(false); }
  };

  const handleExtract = async () => {
    if (isDemo) { setApiError("Demo project — create a real project to run AI extraction."); return; }
    if (documents.length===0) { setApiError("Upload documents first."); return; }
    setExtracting(true); setApiError("");
    try {
      await triggerExtraction(activeId);
      const ext = await getExtraction(activeId);
      const mapped: ChecklistItem[] = [];
      const add = (s:Section,field:string,val:string|null|undefined,conf:number,risk?:string)=>
        mapped.push({id:`${s}_${field}`,section:s,field,value:val??null,confidence:val?conf:0,status:val?"pending":"missing",evidence:null,risk});
      ext.result.technical.pipelines?.forEach((p,i)=>{
        const n=p.name;
        add("Technical",`${n} — Diameter`,     p.diameter_inch?`${p.diameter_inch}"`:null,    90);
        add("Technical",`${n} — Length`,       p.length_km?`${p.length_km} km`:null,          90);
        add("Technical",`${n} — MAOP`,         p.maop_bar?`${p.maop_bar} bar`:null,           85,"Request from client if missing");
        add("Technical",`${n} — Medium`,       p.medium??p.product,                           90);
        add("Technical",`${n} — Pig Traps`,    p.has_pig_traps===true?"Yes":p.has_pig_traps===false?"No":null, 88);
      });
      add("Technical","Inspection Scope",  ext.result.technical.inspection_scope,  95);
      add("Technical","Inspection Date",   ext.result.technical.inspection_date,   80);
      add("Commercial","Currency",         ext.result.commercial.currency,         99);
      add("Commercial","Payment Terms",    ext.result.commercial.payment_terms_days?`${ext.result.commercial.payment_terms_days} days`:null, 85);
      add("Commercial","Penalty Rate",     ext.result.commercial.penalty_rate,     88);
      add("Commercial","Penalty Cap",      ext.result.commercial.penalty_cap_percent?`${ext.result.commercial.penalty_cap_percent}%`:null, 85,"HIGH RISK if missing");
      add("Commercial","Bid Closing Date", ext.result.commercial.bid_closing_date, 99);
      add("Legal","Governing Law",         ext.result.legal.governing_law,         97);
      add("Legal","Liability Cap",         ext.result.legal.liability_cap,         85,"CRITICAL if missing");
      if(mapped.length>0) setItems(mapped);
      // Build pricing rows from extracted pipelines
      if(ext.result.technical.pipelines?.length>0){
        setPricing(ext.result.technical.pipelines.map(p=>({
          name:p.name, wp1:"",wp2:"",wp3:"",wp4:"",wp5:"",wp6:"",includeWp5:false,
        })));
      }
      setProjects(prev=>prev.map(x=>x.id===activeId?{...x,status:"extracted"}:x));
    } catch(e:any) { setApiError(e.message); }
    finally { setExtracting(false); }
  };

  const handleGenerateOffer = async () => {
    if (isDemo) { setApiError("Demo project — create a real project to generate documents."); return; }
    setGenerating(true); setApiError("");
    try {
      const body = {
        pricing: {
          pipelines: pricing.map(p=>({
            name: p.name,
            wp1:  parseFloat(p.wp1.replace(/,/g,""))||null,
            wp2:  parseFloat(p.wp2.replace(/,/g,""))||null,
            wp3:  parseFloat(p.wp3.replace(/,/g,""))||null,
            wp4:  parseFloat(p.wp4.replace(/,/g,""))||null,
            wp5:  p.includeWp5 ? (parseFloat(p.wp5.replace(/,/g,""))||null) : null,
            wp6:  parseFloat(p.wp6.replace(/,/g,""))||null,
            include_wp5: p.includeWp5,
          })),
          notes: "",
        }
      };
      const res = await fetch(`http://localhost:8000/api/v1/projects/${activeId}/quotation`, {
        method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json().catch(()=>({detail:res.statusText}))).detail);
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `Offer_${activeProject?.name?.replace(/[^a-z0-9]/gi,"_")}_${new Date().toISOString().slice(0,10)}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch(e:any) { setApiError(e.message); }
    finally { setGenerating(false); }
  };

  const handleDownloadChecklist = () => {
    if (isDemo) { setApiError("Demo project — create a real project to download the checklist."); return; }
    window.open(checklistUrl(activeId),"_blank");
  };

  // Tab counts
  const counts = {
    technical:  items.filter(i=>i.section==="Technical").length,
    commercial: items.filter(i=>i.section==="Commercial").length,
    legal:      items.filter(i=>i.section==="Legal").length,
    missing:    missing,
  };

  // ─────────────────────────────────────────────────────────
  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-gray-50">

      {/* ══════════════════════ HEADER ══════════════════════ */}
      <header className="shrink-0 h-12 bg-white border-b border-gray-200 flex items-center px-4 gap-3 z-20">
        <div className="flex items-center gap-2 shrink-0 mr-1">
          <div className="w-7 h-7 rounded-lg bg-[#002B5C] flex items-center justify-center">
            <span className="text-white text-[10px] font-black tracking-tight">PC</span>
          </div>
          <span className="text-sm font-black text-gray-900 hidden sm:block tracking-tight">Bid Intelligence</span>
        </div>

        <div className="w-px h-5 bg-gray-200 shrink-0" />

        {activeProject && (
          <>
            <span className="text-sm font-semibold text-gray-700 truncate max-w-xs">{activeProject.name}</span>
            {isDemo && <span className="shrink-0 text-[10px] bg-amber-100 text-amber-700 border border-amber-200 rounded-full px-2 py-0.5 font-bold">DEMO</span>}
          </>
        )}

        <div className="flex-1" />

        {/* Progress */}
        {total>0 && (
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <span className="font-bold text-emerald-600">{approved}</span>/<span>{total}</span>
            </div>
            <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{width:`${Math.round(approved/total*100)}%`}} />
            </div>
          </div>
        )}

        {/* Header actions */}
        <button onClick={handleExtract} disabled={extracting||isDemo&&false}
          className={`h-8 px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
            extracting ? "border-gray-200 text-gray-400 cursor-wait" :
            "border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300"
          }`}>
          {extracting
            ? <><span className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin inline-block"/>Extracting…</>
            : "⚡ Run AI Extraction"}
        </button>
        <button onClick={handleDownloadChecklist}
          className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shrink-0">
          ↓ Checklist
        </button>
        <button onClick={handleGenerateOffer} disabled={generating}
          className="h-8 px-3 rounded-lg bg-[#002B5C] text-white text-xs font-bold hover:bg-blue-900 disabled:opacity-50 transition-colors shrink-0">
          {generating ? "Generating…" : "↓ Generate Offer"}
        </button>
      </header>

      {/* ══════════════════════ BODY ══════════════════════ */}
      <div className="flex-1 flex overflow-hidden">

        {/* ── SIDEBAR ──────────────────────────────────── */}
        <aside className="w-56 shrink-0 bg-white border-r border-gray-200 flex flex-col">
          <div className="px-3 py-3 border-b border-gray-100 flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-400">My Projects</span>
            <button onClick={()=>setShowNewProject(true)}
              className="w-7 h-7 rounded-lg bg-black text-white text-xl flex items-center justify-center hover:bg-gray-800 transition-colors font-light leading-none">
              +
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {projects.map(p=>{
              const isActive = p.id===activeId;
              const dot = p.status==="extracted"?"bg-blue-500":p.status==="reviewed"?"bg-emerald-500":"bg-gray-300";
              return (
                <button key={p.id} onClick={()=>switchProject(p.id)}
                  className={`w-full text-left px-3 py-3 border-l-2 transition-colors ${
                    isActive ? "border-black bg-gray-50" : "border-transparent hover:bg-gray-50"
                  }`}>
                  <div className="flex items-start gap-2">
                    <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${dot}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 leading-tight truncate">{p.name}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5 truncate">{p.client_name||"No client"}</p>
                      {p._isDemo && <span className="text-[9px] text-amber-600 font-semibold">Demo data</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Stats */}
          {total>0 && (
            <div className="border-t border-gray-100 px-3 py-3 grid grid-cols-2 gap-1.5">
              {[
                {n:approved, label:"Approved", c:"text-emerald-600"},
                {n:pending,  label:"Pending",  c:"text-amber-600"},
                {n:missing,  label:"Missing",  c:"text-orange-500"},
                {n:total,    label:"Total",    c:"text-gray-600"},
              ].map(s=>(
                <div key={s.label} className="text-center bg-gray-50 rounded-lg py-1.5">
                  <div className={`text-sm font-black ${s.c}`}>{s.n}</div>
                  <div className="text-[9px] text-gray-400 font-medium">{s.label}</div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* ── MAIN WORKSPACE ──────────────────────────── */}
        <main className="flex-1 flex flex-col overflow-hidden">

          {/* No project selected */}
          {!activeProject && <EmptyWorkspace onNew={()=>setShowNewProject(true)} />}

          {activeProject && (
            <>
              {/* Workflow steps */}
              <WorkflowBar step={step} />

              {/* Error banner */}
              {apiError && (
                <div className="shrink-0 bg-red-50 border-b border-red-200 px-4 py-2.5 flex items-center justify-between">
                  <span className="text-xs text-red-700 font-medium">{apiError}</span>
                  <button onClick={()=>setApiError("")} className="text-red-400 hover:text-red-700 ml-4 text-lg">×</button>
                </div>
              )}

              {/* Documents strip */}
              <div className="shrink-0 bg-white border-b border-gray-200 px-4 py-2 flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 mr-1">Documents</span>
                {documents.length===0 && (
                  <span className="text-xs text-gray-400 italic">No documents yet — upload to get started</span>
                )}
                {documents.map(doc=>{
                  const ready=doc.status==="extracted";
                  const proc =doc.status==="processing";
                  return (
                    <div key={doc.id} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs border font-medium ${
                      ready ? "bg-emerald-50 border-emerald-200 text-emerald-700" :
                      proc  ? "bg-amber-50 border-amber-200 text-amber-700 animate-pulse" :
                      doc.status==="error" ? "bg-red-50 border-red-200 text-red-700" :
                      "bg-gray-50 border-gray-200 text-gray-600"}`}>
                      <span>{ready?"✓":proc?"…":"•"}</span>
                      <span className="truncate max-w-[180px]">{doc.filename}</span>
                    </div>
                  );
                })}
                <input ref={fileRef} type="file" multiple accept=".pdf,.docx,.doc,.xlsx,.xls" className="hidden"
                  onChange={e=>handleUpload(e.target.files)} />
                <button onClick={()=>fileRef.current?.click()} disabled={uploading}
                  className="flex items-center gap-1 rounded-full px-3 py-1 text-xs border-2 border-dashed border-gray-300 text-gray-500 hover:border-black hover:text-black transition-colors disabled:opacity-50 font-medium ml-1">
                  {uploading?"Uploading…":"+ Upload Files"}
                </button>
              </div>

              {/* Tabs */}
              <div className="shrink-0 bg-white border-b border-gray-200 px-4 flex items-center">
                {/* Checklist tab with section sub-filters */}
                <button onClick={()=>{setActiveTab("checklist");setTabSection("all");}}
                  className={`px-4 py-3 text-xs font-black border-b-2 transition-colors ${
                    activeTab==="checklist"&&tabSection==="all" ? "border-black text-black" : "border-transparent text-gray-400 hover:text-gray-700"
                  }`}>
                  All Fields
                  {total>0 && <span className="ml-1.5 text-[10px] bg-gray-100 text-gray-500 rounded-full px-1.5 py-0.5">{total}</span>}
                </button>
                {(["Technical","Commercial","Legal"] as Section[]).map(s=>(
                  <button key={s} onClick={()=>{setActiveTab("checklist");setTabSection(s);}}
                    className={`px-4 py-3 text-xs font-black border-b-2 transition-colors ${
                      activeTab==="checklist"&&tabSection===s ? "border-black text-black" : "border-transparent text-gray-400 hover:text-gray-700"
                    }`}>
                    {s}
                    {counts[s.toLowerCase() as "technical"|"commercial"|"legal"]>0 && (
                      <span className={`ml-1.5 text-[10px] rounded-full px-1.5 py-0.5 ${
                        activeTab==="checklist"&&tabSection===s ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-500"
                      }`}>{counts[s.toLowerCase() as keyof typeof counts]}</span>
                    )}
                  </button>
                ))}
                <button onClick={()=>setActiveTab("missing")}
                  className={`px-4 py-3 text-xs font-black border-b-2 transition-colors ${
                    activeTab==="missing" ? "border-orange-500 text-orange-600" : "border-transparent text-gray-400 hover:text-gray-700"
                  }`}>
                  ⚠ Missing
                  {missing>0 && <span className="ml-1.5 text-[10px] bg-orange-100 text-orange-600 rounded-full px-1.5 py-0.5">{missing}</span>}
                </button>
                <button onClick={()=>setActiveTab("pricing")}
                  className={`px-4 py-3 text-xs font-black border-b-2 transition-colors ${
                    activeTab==="pricing" ? "border-[#002B5C] text-[#002B5C]" : "border-transparent text-gray-400 hover:text-gray-700"
                  }`}>
                  Pricing
                </button>

                {/* Right-side controls */}
                {activeTab!=="pricing" && (
                  <div className="ml-auto flex items-center gap-2">
                    <input value={search} onChange={e=>setSearch(e.target.value)}
                      placeholder="Search fields…"
                      className="h-7 rounded-lg border border-gray-200 px-3 text-xs focus:outline-none focus:border-gray-400 w-36" />
                    {activeTab==="checklist" && (
                      <button onClick={approvePending}
                        className="h-7 px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 hover:bg-emerald-100 whitespace-nowrap transition-colors">
                        ✓ Approve all pending
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* ── CHECKLIST / MISSING TABLE ──────────── */}
              {(activeTab==="checklist"||activeTab==="missing") && (
                <div className="flex-1 overflow-y-auto">
                  {items.length===0 ? (
                    <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-8">
                      <div className="text-4xl">📄</div>
                      <p className="text-sm font-bold text-gray-700">No data extracted yet</p>
                      <p className="text-xs text-gray-400 max-w-xs">
                        {documents.length===0
                          ? "Upload your tender documents first, then click Run AI Extraction."
                          : "Click ⚡ Run AI Extraction to extract all fields from your documents."}
                      </p>
                      <button onClick={handleExtract} disabled={extracting||documents.length===0}
                        className="rounded-lg bg-black text-white px-5 py-2.5 text-sm font-bold hover:bg-gray-800 disabled:opacity-50 transition-colors">
                        {extracting?"Extracting…":"⚡ Run AI Extraction"}
                      </button>
                    </div>
                  ) : visibleItems.length===0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400">
                      <div className="text-3xl mb-3">{activeTab==="missing"?"✅":"🔍"}</div>
                      <p className="text-sm font-bold">{activeTab==="missing"?"No missing fields — great!":"No items match your search."}</p>
                    </div>
                  ) : (
                    <table className="w-full text-xs border-collapse">
                      <thead className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="text-left px-4 py-2.5 font-black text-gray-500 text-[11px] w-28 uppercase tracking-wide">Section</th>
                          <th className="text-left px-4 py-2.5 font-black text-gray-500 text-[11px] uppercase tracking-wide">Field</th>
                          <th className="text-left px-4 py-2.5 font-black text-gray-500 text-[11px] w-64 uppercase tracking-wide">Extracted Value</th>
                          <th className="text-left px-4 py-2.5 font-black text-gray-500 text-[11px] w-32 uppercase tracking-wide">Confidence</th>
                          <th className="text-left px-4 py-2.5 font-black text-gray-500 text-[11px] w-28 uppercase tracking-wide">Status</th>
                          <th className="text-left px-4 py-2.5 font-black text-gray-500 text-[11px] w-32 uppercase tracking-wide">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleItems.map((item,idx)=>{
                          const sm=STATUS[item.status];
                          return (
                            <tr key={item.id} onClick={()=>setSelectedItem(item)}
                              className={`border-b border-gray-100 cursor-pointer transition-colors ${
                                item.status==="missing" ? "bg-orange-50/60 hover:bg-orange-50" :
                                idx%2===0 ? "bg-white hover:bg-blue-50/20" : "bg-gray-50/30 hover:bg-blue-50/20"
                              }`}>
                              <td className="px-4 py-3">
                                <span className={`text-[10px] font-bold border rounded px-1.5 py-0.5 ${SEC_CHIP[item.section]}`}>{item.section}</span>
                              </td>
                              <td className="px-4 py-3 font-semibold text-gray-800 max-w-xs">
                                {item.field}
                                {item.risk && <span className="ml-1.5 text-orange-400">⚠</span>}
                              </td>
                              <td className="px-4 py-3 max-w-[16rem]">
                                {item.value
                                  ? <span className="text-gray-900">{item.value}</span>
                                  : <span className="italic text-orange-500 font-semibold">Not found</span>}
                              </td>
                              <td className="px-4 py-3">
                                {item.confidence>0 ? <ConfBar pct={item.confidence}/> : <span className="text-gray-300">—</span>}
                              </td>
                              <td className="px-4 py-3">
                                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${sm.badge}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`}/>{sm.label}
                                </span>
                              </td>
                              <td className="px-4 py-3" onClick={e=>e.stopPropagation()}>
                                {item.status!=="missing" ? (
                                  <div className="flex items-center gap-1">
                                    <button onClick={()=>approve(item.id)} disabled={item.status==="approved"} title="Approve"
                                      className="w-7 h-7 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 disabled:opacity-30 flex items-center justify-center font-bold transition-colors">✓</button>
                                    <button onClick={()=>reject(item.id)} disabled={item.status==="rejected"} title="Reject"
                                      className="w-7 h-7 rounded-md bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 disabled:opacity-30 flex items-center justify-center font-bold transition-colors">✗</button>
                                    <button onClick={()=>setSelectedItem(item)} title="View evidence"
                                      className="w-7 h-7 rounded-md bg-gray-50 border border-gray-200 text-gray-500 hover:bg-gray-100 flex items-center justify-center transition-colors">↗</button>
                                  </div>
                                ) : (
                                  <button onClick={()=>setSelectedItem(item)}
                                    className="text-[11px] font-bold text-orange-600 hover:underline">View risk →</button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* ── PRICING TAB ──────────────────────── */}
              {activeTab==="pricing" && (
                <div className="flex-1 overflow-y-auto p-6">
                  <div className="max-w-2xl space-y-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-black text-gray-900">Pricing Table</h2>
                        <p className="text-xs text-gray-500 mt-0.5">Enter lump sum prices per Work Package. Grand total is calculated automatically.</p>
                      </div>
                      <button onClick={handleGenerateOffer} disabled={generating}
                        className="rounded-xl bg-[#002B5C] text-white px-5 py-2.5 text-sm font-bold hover:bg-blue-900 disabled:opacity-50 transition-colors flex items-center gap-2">
                        {generating
                          ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"/>Generating…</>
                          : "↓ Generate Commercial Offer"}
                      </button>
                    </div>
                    <PricingTable pipelines={pricing} onChange={setPricing} />
                    <div className="flex gap-3">
                      <button onClick={handleDownloadChecklist}
                        className="rounded-xl bg-emerald-600 text-white px-5 py-2.5 text-sm font-bold hover:bg-emerald-700 transition-colors">
                        ↓ Download Checklist (Excel)
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ══════════════════════ OVERLAYS ══════════════════════ */}
      {selectedItem && (
        <EvidenceDrawer item={selectedItem} onClose={()=>setSelectedItem(null)}
          onApprove={approve} onReject={reject} onSave={saveEdit} />
      )}
      {showNewProject && (
        <NewProjectModal onClose={()=>setShowNewProject(false)} onCreate={handleCreateProject} />
      )}
    </div>
  );
}
