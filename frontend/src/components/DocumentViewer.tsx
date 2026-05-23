"use client";

import { useMemo } from "react";
import type { Document } from "@/lib/api";

interface Props {
  document: Document;
  currentPage: number;
  onPageChange: (page: number) => void;
  highlightEvidence: null; // reserved for future evidence highlighting
}

/**
 * Split the flat parsed_text into pages by the page-break marker
 * that the PDF parser inserts between pages.
 */
function splitPages(text: string): string[] {
  // Support both common markers
  const pages = text.split(/\n?--- ?PAGE BREAK ?---\n?|\f/);
  return pages.length > 1 ? pages : [text];
}

export default function DocumentViewer({
  document,
  currentPage,
  onPageChange,
}: Props) {
  const pages = useMemo(
    () => splitPages(document.parsed_text ?? ""),
    [document.parsed_text],
  );
  const totalPages = Math.max(pages.length, 1);
  const pageText = pages[currentPage - 1] ?? "";

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-gray-100">
      {/* Navigation bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200 shrink-0">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider truncate max-w-xs">
          {document.filename}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
            className="rounded px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-30"
          >
            Prev
          </button>
          <span className="text-sm text-gray-700 font-medium whitespace-nowrap">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage >= totalPages}
            className="rounded px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-30"
          >
            Next
          </button>
        </div>
      </div>

      {/* Page content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          {document.status === "uploaded" || document.status === "processing" ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-sm">Document is being processed…</p>
              <p className="text-xs mt-1">Text will appear once parsing is complete.</p>
            </div>
          ) : document.parsed_text ? (
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-gray-800">
              {pageText}
            </pre>
          ) : (
            <p className="text-gray-400 text-center py-12 text-sm">
              No text extracted from this document.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
