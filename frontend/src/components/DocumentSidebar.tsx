"use client";

import type { Document } from "@/lib/api";

interface Props {
  documents: Document[];
  selectedDocId: string | null;
  onSelectDoc: (docId: string) => void;
}

const statusIcon: Record<string, string> = {
  uploaded: "...",
  processing: "...",
  extracted: "OK",
  error: "!!",
};

const statusStyle: Record<string, string> = {
  uploaded: "bg-gray-100 text-gray-500",
  processing: "bg-yellow-100 text-yellow-700",
  extracted: "bg-green-100 text-green-700",
  error: "bg-red-100 text-red-700",
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentSidebar({
  documents,
  selectedDocId,
  onSelectDoc,
}: Props) {
  return (
    <div className="w-full h-full bg-white overflow-y-auto">
      <div className="p-4 border-b border-gray-100">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
          Documents ({documents.length})
        </h3>
      </div>

      <div className="divide-y divide-gray-100">
        {documents.map((doc) => (
          <button
            key={doc.id}
            onClick={() => onSelectDoc(doc.id)}
            className={`w-full text-left px-4 py-3 transition-colors ${
              selectedDocId === doc.id
                ? "bg-blue-50 border-l-2 border-blue-500"
                : "hover:bg-gray-50 border-l-2 border-transparent"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {doc.filename}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {doc.page_count} pages &middot; {formatSize(doc.file_size)}
                </p>
              </div>
              <span
                className={`flex-shrink-0 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${statusStyle[doc.status]}`}
              >
                {statusIcon[doc.status]}
              </span>
            </div>
          </button>
        ))}
      </div>

    </div>
  );
}
