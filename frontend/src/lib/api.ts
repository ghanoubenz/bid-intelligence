/**
 * API client for the Bid Intelligence backend.
 * All API calls go through this module.
 */

const API_BASE = "http://localhost:8000/api/v1";

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(error.detail || `API error: ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Types ──────────────────────────────────────────────────────

export interface Project {
  id: string;
  name: string;
  client_name: string;
  project_name: string | null;
  reference_number: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  document_count: number;
}

export interface Document {
  id: string;
  project_id: string;
  filename: string;
  file_type: string;
  file_size: number;
  page_count: number | null;
  status: string;
  error_message: string | null;
  created_at: string;
  parsed_text?: string | null;
}

// ── Projects ───────────────────────────────────────────────────

export async function listProjects(): Promise<Project[]> {
  return request<Project[]>("/projects");
}

export async function createProject(data: {
  name: string;
  client_name?: string;
  project_name?: string;
  reference_number?: string;
}): Promise<Project> {
  return request<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getProject(id: string): Promise<Project> {
  return request<Project>(`/projects/${id}`);
}

export async function deleteProject(id: string): Promise<void> {
  return request<void>(`/projects/${id}`, { method: "DELETE" });
}

// ── Documents ──────────────────────────────────────────────────

export async function listDocuments(projectId: string): Promise<Document[]> {
  return request<Document[]>(`/projects/${projectId}/documents`);
}

export async function uploadDocuments(
  projectId: string,
  files: File[]
): Promise<Document[]> {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));

  const res = await fetch(`${API_BASE}/projects/${projectId}/documents`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(error.detail || `Upload failed: ${res.status}`);
  }
  return res.json();
}

export async function getDocument(id: string): Promise<Document> {
  return request<Document>(`/documents/${id}`);
}

export async function deleteDocument(id: string): Promise<void> {
  return request<void>(`/documents/${id}`, { method: "DELETE" });
}

// ── Extraction ─────────────────────────────────────────────────

export interface ExtractionStatus {
  project_id: string;
  status: string;
  missing_count: number;
  pipeline_count: number;
  error_message?: string | null;
}

export interface ExtractionResult {
  project_id: string;
  status: string;
  result: {
    technical: {
      pipelines: Array<{
        name: string;
        diameter_inch?: number | null;
        length_km?: number | null;
        wt_range_mm?: string | null;
        maop_bar?: number | null;
        medium?: string | null;
        product?: string | null;
        has_pig_traps?: boolean | null;
        launcher_location?: string | null;
        previous_ili_year?: number | null;
      }>;
      inspection_scope?: string | null;
      hse_requirements?: string | null;
      standards?: string | null;
      inspection_date?: string | null;
      inspection_type?: string | null;
    };
    commercial: {
      currency?: string | null;
      payment_structure?: string | null;
      payment_terms_days?: number | null;
      advance_percent?: number | null;
      penalty_type?: string | null;
      penalty_rate?: string | null;
      penalty_cap_percent?: number | null;
      standby_rate?: string | null;
      bid_closing_date?: string | null;
      proposal_validity?: string | null;
    };
    legal: {
      governing_law?: string | null;
      arbitration?: string | null;
      liability_cap?: string | null;
      warranty_terms?: string | null;
      stuck_pig_responsibility?: string | null;
    };
    missing: Array<{
      field: string;
      section: string;
      reason: string;
    }>;
  };
}

export async function triggerExtraction(projectId: string): Promise<ExtractionStatus> {
  return request<ExtractionStatus>(`/projects/${projectId}/extract`, { method: "POST" });
}

export async function getExtraction(projectId: string): Promise<ExtractionResult> {
  return request<ExtractionResult>(`/projects/${projectId}/extraction`);
}

export function checklistUrl(projectId: string): string {
  return `${API_BASE}/projects/${projectId}/checklist`;
}

export function quotationUrl(projectId: string): string {
  return `${API_BASE}/projects/${projectId}/quotation`;
}
