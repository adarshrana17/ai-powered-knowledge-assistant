export type DocumentStatus = "processing" | "completed" | "failed";

export interface DocumentUploader {
  _id?: string;
  name?: string;
  email?: string;
}

export interface CompanyDocument {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  totalChunks: number;
  status: DocumentStatus;
  uploadedBy: DocumentUploader | string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FetchDocumentsResponse {
  success: boolean;
  totalDocuments?: number;
  documents?: CompanyDocument[];
  message?: string;
}

export interface DocumentMutationResponse {
  success: boolean;
  message?: string;
  document?: {
    id: string;
    originalName: string;
    mimeType?: string;
    size?: number;
    totalChunks: number;
    status: DocumentStatus;
  };
}

export class ApiRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

export type AuthFetchFn = (
  path: string,
  options?: RequestInit
) => Promise<Response>;

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt"];

export function validateDocumentFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasAllowedMime = file.type ? ALLOWED_MIME_TYPES.has(file.type) : false;

  if (!hasAllowedExt && !hasAllowedMime) {
    return "Only PDF, DOCX, and TXT files are allowed.";
  }

  if (file.size === 0) {
    return "The selected file is empty.";
  }

  if (file.size > MAX_DOCUMENT_BYTES) {
    return "File size exceeds the 10 MB limit.";
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileTypeLabel(
  mimeType: string,
  originalName: string
): "PDF" | "DOCX" | "TXT" | "FILE" {
  const lower = originalName.toLowerCase();
  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) return "PDF";
  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".docx")
  ) {
    return "DOCX";
  }
  if (mimeType === "text/plain" || lower.endsWith(".txt")) return "TXT";
  return "FILE";
}

async function parseErrorOrData<T extends { success?: boolean; message?: string }>(
  response: Response,
  fallbackMessage: string
): Promise<T> {
  const data = (await response.json().catch(() => null)) as T | null;

  if (!response.ok || !data?.success) {
    const defaultByStatus =
      response.status === 401
        ? "Your session has expired. Please sign in again."
        : response.status === 403
          ? "Access denied. Admin privileges required."
          : fallbackMessage;

    throw new ApiRequestError(
      data?.message || defaultByStatus,
      response.status
    );
  }

  return data;
}

export async function fetchDocuments(
  authFetch: AuthFetchFn,
  signal?: AbortSignal
): Promise<CompanyDocument[]> {
  const response = await authFetch(
    "/api/documents",
    signal ? { signal } : undefined
  );
  const data = await parseErrorOrData<FetchDocumentsResponse>(
    response,
    "Unable to fetch documents"
  );
  return data.documents ?? [];
}

export async function uploadDocument(
  authFetch: AuthFetchFn,
  file: File
): Promise<DocumentMutationResponse> {
  const formData = new FormData();
  formData.append("document", file);

  const response = await authFetch("/api/documents/upload", {
    method: "POST",
    body: formData,
  });

  return parseErrorOrData<DocumentMutationResponse>(
    response,
    "Unable to upload and process document"
  );
}

export async function replaceDocument(
  authFetch: AuthFetchFn,
  id: string,
  file: File
): Promise<DocumentMutationResponse> {
  const formData = new FormData();
  formData.append("document", file);

  const response = await authFetch(
    `/api/documents/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: formData,
    }
  );

  return parseErrorOrData<DocumentMutationResponse>(
    response,
    "Unable to replace document"
  );
}

export async function deleteDocument(
  authFetch: AuthFetchFn,
  id: string
): Promise<{ success: boolean; message?: string }> {
  const response = await authFetch(
    `/api/documents/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );

  return parseErrorOrData<{ success: boolean; message?: string }>(
    response,
    "Unable to delete document"
  );
}
