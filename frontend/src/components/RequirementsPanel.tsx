"use client";

import { useState, useMemo } from "react";
import type { Requirement, MissingField, Conflict } from "@/lib/mock-data";

type Tab = "requirements" | "commercial" | "obligations" | "missing" | "conflicts";

interface Props {
  requirements: Requirement[];
  missingFields: MissingField[];
  conflicts: Conflict[];
  selectedReqId: string | null;
  onSelectReq: (req: Requirement) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

const confidenceStyle: Record<string, string> = {
  high: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-red-100 text-red-800",
};

const statusStyle: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
  edited: "bg-blue-100 text-blue-700",
};

const tabLabels: { key: Tab; label: string }[] = [
  { key: "requirements", label: "Requirements" },
  { key: "commercial", label: "Commercial" },
  { key: "obligations", label: "Obligations" },
  { key: "missing", label: "Missing Info" },
  { key: "conflicts", label: "Conflicts" },
];

export default function RequirementsPanel({
  requirements,
  missingFields,
  conflicts,
  selectedReqId,
  onSelectReq,
  onApprove,
  onReject,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("requirements");

  const filtered = useMemo(() => {
    if (activeTab === "missing" || activeTab === "conflicts") return [];
    return requirements.filter((r) => r.pass === activeTab);
  }, [requirements, activeTab]);

  const counts = useMemo(() => {
    const byPass = { requirements: 0, commercial: 0, obligations: 0 };
    for (const r of requirements) {
      byPass[r.pass]++;
    }
    return {
      ...byPass,
      missing: missingFields.length,
      conflicts: conflicts.length,
    };
  }, [requirements, missingFields, conflicts]);

  return (
    <div className="w-[420px] flex-shrink-0 border-l border-gray-200 bg-white flex flex-col overflow-hidden">
      {/* Tabs */}
      <div className="flex border-b border-gray-200 overflow-x-auto">
        {tabLabels.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-shrink-0 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === key
                ? "border-black text-black"
                : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
          >
            {label}
            <span className="ml-1 text-[10px] text-gray-400">
              ({counts[key]})
            </span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === "missing" ? (
          <MissingInfoList items={missingFields} />
        ) : activeTab === "conflicts" ? (
          <ConflictsList items={conflicts} />
        ) : (
          <RequirementsList
            items={filtered}
            selectedId={selectedReqId}
            onSelect={onSelectReq}
            onApprove={onApprove}
            onReject={onReject}
          />
        )}
      </div>
    </div>
  );
}

/* ── Requirements list ────────────────────────────────────────── */

function RequirementsList({
  items,
  selectedId,
  onSelect,
  onApprove,
  onReject,
}: {
  items: Requirement[];
  selectedId: string | null;
  onSelect: (r: Requirement) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
      <p className="p-4 text-sm text-gray-400 text-center">
        No items in this pass.
      </p>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      {items.map((req) => (
        <div
          key={req.id}
          onClick={() => onSelect(req)}
          className={`px-4 py-3 cursor-pointer transition-colors ${
            selectedId === req.id
              ? "bg-blue-50 border-l-2 border-blue-500"
              : "hover:bg-gray-50 border-l-2 border-transparent"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-gray-400">
                  {req.requirement_id}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${confidenceStyle[req.confidence]}`}
                >
                  {req.confidence}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${statusStyle[req.status]}`}
                >
                  {req.status}
                </span>
              </div>
              <p className="text-sm font-medium text-gray-900 mt-1">
                {req.title}
              </p>
              <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                {req.description}
              </p>
              <p className="text-[10px] text-gray-400 mt-1">
                Source: {req.evidence.document_name}, p.{req.evidence.page}
              </p>
            </div>
          </div>

          {/* Actions */}
          {req.status === "pending" && (
            <div className="flex gap-2 mt-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onApprove(req.id);
                }}
                className="rounded px-2 py-1 text-[11px] font-medium bg-green-600 text-white hover:bg-green-700"
              >
                Approve
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onReject(req.id);
                }}
                className="rounded px-2 py-1 text-[11px] font-medium bg-red-100 text-red-700 hover:bg-red-200"
              >
                Reject
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Missing info list ────────────────────────────────────────── */

function MissingInfoList({ items }: { items: MissingField[] }) {
  if (items.length === 0) {
    return (
      <p className="p-4 text-sm text-gray-400 text-center">
        No missing information detected.
      </p>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      {items.map((item, i) => (
        <div key={i} className="px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-orange-400 flex-shrink-0" />
            <p className="text-sm font-medium text-gray-900">{item.field}</p>
          </div>
          <p className="text-xs text-gray-500 mt-1 ml-4">{item.reason}</p>
          <p className="text-[10px] text-gray-400 mt-0.5 ml-4">
            Schema: {item.schema_section}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ── Conflicts list ───────────────────────────────────────────── */

function ConflictsList({ items }: { items: Conflict[] }) {
  if (items.length === 0) {
    return (
      <p className="p-4 text-sm text-gray-400 text-center">
        No conflicts detected.
      </p>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      {items.map((conflict) => (
        <div key={conflict.id} className="px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-red-400 flex-shrink-0" />
            <p className="text-sm font-medium text-gray-900">{conflict.field}</p>
          </div>
          <div className="ml-4 mt-2 space-y-1.5">
            {conflict.sources.map((src, i) => (
              <div
                key={i}
                className="rounded bg-gray-50 px-3 py-2 text-xs border border-gray-100"
              >
                <span className="font-medium text-gray-700">
                  {src.document}
                </span>
                <span className="text-gray-400"> p.{src.page}</span>
                <p className="text-gray-600 mt-0.5">{src.value}</p>
              </div>
            ))}
          </div>
          <div className="ml-4 mt-2">
            {conflict.resolution ? (
              <p className="text-xs text-green-700">
                Resolved: {conflict.resolution}
              </p>
            ) : (
              <span className="text-[10px] text-orange-600 font-medium uppercase">
                Unresolved
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
