"use client";

import { useCallback, useState } from "react";

interface FileUploadProps {
  onUpload: (files: File[]) => Promise<void>;
  disabled?: boolean;
}

export default function FileUpload({ onUpload, disabled }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const ACCEPTED = ".pdf,.docx";

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;

      const valid: File[] = [];
      for (const file of Array.from(files)) {
        const ext = file.name.toLowerCase().split(".").pop();
        if (ext === "pdf" || ext === "docx") {
          if (file.size > 50 * 1024 * 1024) {
            alert(`${file.name} exceeds 50MB limit.`);
            continue;
          }
          valid.push(file);
        } else {
          alert(`${file.name}: only PDF and DOCX files are supported.`);
        }
      }

      if (valid.length === 0) return;

      try {
        setUploading(true);
        await onUpload(valid);
      } finally {
        setUploading(false);
      }
    },
    [onUpload]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`relative rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
        isDragging
          ? "border-black bg-gray-50"
          : "border-gray-300 hover:border-gray-400"
      } ${disabled || uploading ? "opacity-50 pointer-events-none" : ""}`}
    >
      {uploading ? (
        <div>
          <div className="text-2xl mb-2">��</div>
          <p className="text-sm text-gray-600">Uploading and parsing...</p>
        </div>
      ) : (
        <>
          <div className="text-3xl mb-2">📄</div>
          <p className="text-sm font-medium text-gray-700">
            Drag &amp; drop files here, or{" "}
            <label className="cursor-pointer text-black underline hover:text-gray-700">
              browse
              <input
                type="file"
                accept={ACCEPTED}
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
            </label>
          </p>
          <p className="text-xs text-gray-500 mt-1">
            PDF and DOCX only. Max 50MB per file.
          </p>
        </>
      )}
    </div>
  );
}
