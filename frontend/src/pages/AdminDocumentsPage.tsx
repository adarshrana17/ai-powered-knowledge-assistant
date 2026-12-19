import { useCallback, useEffect, useRef, useState } from "react";
import { AppLogo } from "../components/AppLogo";
import {
  DeleteDocumentModal,
  FileTypeBadge,
  ReplaceDocumentModal,
  UploadDocumentModal,
} from "../components/DocumentModals";
import { ToastContainer } from "../components/Toast";
import type { ToastItem } from "../components/Toast";
import { useAuth } from "../context/auth-context";
import {
  ApiRequestError,
  deleteDocument,
  fetchDocuments,
  formatFileSize,
  getFileTypeLabel,
  replaceDocument,
  uploadDocument,
} from "../services/documentApi";
import type { CompanyDocument, DocumentStatus } from "../services/documentApi";

interface AdminDocumentsPageProps {
  onBackToChat: () => void;
  onLogout: () => void;
}

let nextToastCounter = 1;

function createToastId(): string {
  return `toast-${nextToastCounter++}`;
}

function formatUploadDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatUploadedBy(uploadedBy: CompanyDocument["uploadedBy"]): string {
  if (!uploadedBy) return "Unknown";
  if (typeof uploadedBy === "string") return "Admin";
  return uploadedBy.name || uploadedBy.email || "Unknown";
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  if (status === "completed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Completed
      </span>
    );
  }

  if (status === "processing") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
        Processing
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-1 text-xs font-medium text-red-300">
      <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
      Failed
    </span>
  );
}

function TruncatedFilename({
  filename,
  className,
}: {
  filename: string;
  className: string;
}) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [tooltipPos, setTooltipPos] = useState<{
    top: number;
    left: number;
  } | null>(null);

  function showIfTruncated() {
    const el = textRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const rect = el.getBoundingClientRect();
    setTooltipPos({
      top: Math.max(8, rect.top - 8),
      left: Math.min(window.innerWidth - 280, Math.max(12, rect.left)),
    });
  }

  return (
    <>
      <span
        ref={textRef}
        title={filename}
        tabIndex={0}
        onMouseEnter={showIfTruncated}
        onMouseLeave={() => setTooltipPos(null)}
        onFocus={showIfTruncated}
        onBlur={() => setTooltipPos(null)}
        className={className}
      >
        {filename}
      </span>

      {tooltipPos && (
        <div
          role="tooltip"
          style={{ top: tooltipPos.top, left: tooltipPos.left }}
          className="pointer-events-none fixed z-[70] max-w-xs -translate-y-full break-all rounded-lg border border-white/15 bg-[#161938] px-2.5 py-1.5 text-xs font-medium text-white shadow-xl shadow-black/60"
        >
          {filename}
        </div>
      )}
    </>
  );
}

export function AdminDocumentsPage({
  onBackToChat,
  onLogout,
}: AdminDocumentsPageProps) {
  const { user, isAdmin, authFetch, logout } = useAuth();
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [replaceTarget, setReplaceTarget] = useState<CompanyDocument | null>(
    null
  );
  const [replacing, setReplacing] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CompanyDocument | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState<
    "ALL" | "PDF" | "DOCX" | "TXT"
  >("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | DocumentStatus>(
    "ALL"
  );

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastItem["type"], message: string) => {
      const id = createToastId();
      setToasts((prev) => [...prev, { id, type, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const loadDocuments = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      setForbidden(false);

      try {
        const docs = await fetchDocuments(authFetch, signal);
        setDocuments(docs);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof ApiRequestError) {
          if (err.status === 401) {
            onLogout();
            return;
          }
          if (err.status === 403) {
            setForbidden(true);
            return;
          }
        }
        setError(
          err instanceof Error ? err.message : "Unable to fetch documents"
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [authFetch, onLogout]
  );

  useEffect(() => {
    if (isAdmin === false) {
      return;
    }

    const controller = new AbortController();

    async function loadInitialDocuments() {
      try {
        const docs = await fetchDocuments(authFetch, controller.signal);
        setDocuments(docs);
        setError("");
        setForbidden(false);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof ApiRequestError) {
          if (err.status === 401) {
            onLogout();
            return;
          }
          if (err.status === 403) {
            setForbidden(true);
            return;
          }
        }
        setError(
          err instanceof Error ? err.message : "Unable to fetch documents"
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadInitialDocuments();

    return () => {
      controller.abort();
    };
  }, [isAdmin, authFetch, onLogout]);

  async function handleUploadSubmit(file: File) {
    setUploading(true);
    try {
      const result = await uploadDocument(authFetch, file);
      setUploadOpen(false);
      pushToast(
        "success",
        result.message || `"${file.name}" uploaded and processed successfully.`
      );
      await loadDocuments();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          onLogout();
          return;
        }
        if (err.status === 403) {
          setUploadOpen(false);
          setForbidden(true);
        }
      }
      pushToast(
        "error",
        err instanceof Error ? err.message : "Unable to upload document."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleReplaceSubmit(id: string, file: File) {
    setReplacing(true);
    try {
      const result = await replaceDocument(authFetch, id, file);
      setReplaceTarget(null);
      pushToast(
        "success",
        result.message || `"${file.name}" replaced and processed successfully.`
      );
      await loadDocuments();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          onLogout();
          return;
        }
        if (err.status === 403) {
          setReplaceTarget(null);
          setForbidden(true);
        }
      }
      pushToast(
        "error",
        err instanceof Error ? err.message : "Unable to replace document."
      );
    } finally {
      setReplacing(false);
    }
  }

  async function handleDeleteConfirm(id: string) {
    setDeleting(true);
    try {
      const result = await deleteDocument(authFetch, id);
      setDeleteTarget(null);
      pushToast(
        "success",
        result.message || "Document and its embeddings deleted successfully."
      );
      await loadDocuments();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          onLogout();
          return;
        }
        if (err.status === 403) {
          setDeleteTarget(null);
          setForbidden(true);
        }
      }
      pushToast(
        "error",
        err instanceof Error ? err.message : "Unable to delete document."
      );
    } finally {
      setDeleting(false);
    }
  }

  function handleLogoutClick() {
    logout();
    onLogout();
  }

  const isForbidden = forbidden || isAdmin === false;
  const totalCount = documents.length;
  const completedCount = documents.filter(
    (doc) => doc.status === "completed"
  ).length;
  const processingCount = documents.filter(
    (doc) => doc.status === "processing"
  ).length;
  const failedCount = documents.filter((doc) => doc.status === "failed").length;
  const userInitial = user?.name?.trim().charAt(0).toUpperCase() || "A";

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const hasActiveFilters =
    Boolean(normalizedSearch) ||
    fileTypeFilter !== "ALL" ||
    statusFilter !== "ALL";

  const filteredDocuments = documents.filter((doc) => {
    if (
      normalizedSearch &&
      !doc.originalName.toLowerCase().includes(normalizedSearch)
    ) {
      return false;
    }

    if (
      fileTypeFilter !== "ALL" &&
      getFileTypeLabel(doc.mimeType, doc.originalName) !== fileTypeFilter
    ) {
      return false;
    }

    if (statusFilter !== "ALL" && doc.status !== statusFilter) {
      return false;
    }

    return true;
  });

  function handleResetFilters() {
    setSearchQuery("");
    setFileTypeFilter("ALL");
    setStatusFilter("ALL");
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#060714] p-2.5 text-slate-100 sm:p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(99,102,241,0.14),transparent_40%),radial-gradient(circle_at_85%_85%,rgba(139,92,246,0.12),transparent_45%)]"
      />

      <header className="relative z-10 mb-4 flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0e1026]/90 px-4 py-3 shadow-lg shadow-black/30 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <AppLogo className="h-9 w-9 shrink-0 shadow-md shadow-indigo-950/60" />

          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
              AI-Powered Knowledge Assistant
            </h1>
            <p className="truncate text-[11px] text-slate-400">
              Admin Console · Document Management
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {user && (
            <div className="hidden items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 sm:flex">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500/25 text-xs font-semibold text-indigo-200">
                {userInitial}
              </span>
              <span className="max-w-36 truncate text-xs font-medium text-slate-200">
                {user.name}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onBackToChat}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white sm:text-sm"
          >
            ← Back to Chat
          </button>

          <button
            type="button"
            onClick={handleLogoutClick}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-200 sm:text-sm"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1">
        {isForbidden ? (
          <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-red-500/30 bg-[#0e1026]/90 p-8 text-center shadow-2xl shadow-black/50 backdrop-blur-md">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/15 text-red-300">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <path
                  d="M12 9V13M12 17H12.01M5 19H19C20.1 19 20.8 17.8 20.2 16.8L13.2 4.8C12.7 3.8 11.3 3.8 10.8 4.8L3.8 16.8C3.2 17.8 3.9 19 5 19Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-white">
              Access Denied (403)
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Admin privileges are required to view and manage company
              knowledge-base documents.
            </p>
            <button
              type="button"
              onClick={onBackToChat}
              className="mt-6 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-950/50 transition hover:brightness-110"
            >
              Return to Chat
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0e1026]/85 p-5 shadow-xl shadow-black/30 backdrop-blur-md sm:flex-row sm:items-center sm:p-6">
              <div>
                <h2 className="text-xl font-semibold text-white sm:text-2xl">
                  Document Management
                </h2>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                  Administrators can upload, review, replace, and remove the
                  company&apos;s knowledge-base documents and vector embeddings.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void loadDocuments()}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white disabled:opacity-50 sm:text-sm"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  >
                    <path
                      d="M4 12A8 8 0 0 1 17.5 6.2L20 8.5M20 4V8.5H15.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Refresh
                </button>

                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-medium text-white shadow-md shadow-indigo-950/60 transition hover:brightness-110 sm:text-sm"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 16V4M12 4L7.5 8.5M12 4L16.5 8.5M4 16.5V18.5C4 19.6 4.9 20.5 6 20.5H18C19.1 20.5 20 19.6 20 18.5V16.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Upload Document
                </button>
              </div>
            </section>

            <section
              aria-label="Document statistics"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4"
            >
              <div className="rounded-2xl border border-white/[0.08] bg-[#0e1026]/85 p-5 shadow-lg shadow-black/25">
                <p className="text-xs font-medium text-slate-400">
                  Total Documents
                </p>
                <p className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                  {loading ? "—" : totalCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Stored in knowledge base
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-500/20 bg-[#0e1026]/85 p-5 shadow-lg shadow-black/25">
                <p className="text-xs font-medium text-emerald-300/90">
                  Successfully Processed
                </p>
                <p className="mt-2 text-2xl font-bold text-emerald-300 sm:text-3xl">
                  {loading ? "—" : completedCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Indexed &amp; ready for RAG
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/20 bg-[#0e1026]/85 p-5 shadow-lg shadow-black/25">
                <p className="text-xs font-medium text-amber-300/90">
                  Currently Processing
                </p>
                <p className="mt-2 text-2xl font-bold text-amber-300 sm:text-3xl">
                  {loading ? "—" : processingCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Chunking &amp; embedding
                </p>
              </div>

              <div className="rounded-2xl border border-red-500/20 bg-[#0e1026]/85 p-5 shadow-lg shadow-black/25">
                <p className="text-xs font-medium text-red-300/90">
                  Failed Documents
                </p>
                <p className="mt-2 text-2xl font-bold text-red-300 sm:text-3xl">
                  {loading ? "—" : failedCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Need replacement or retry
                </p>
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0e22]/90 shadow-2xl shadow-black/40 backdrop-blur-md">
              {loading ? (
                <div className="space-y-3 p-6">
                  <div className="h-10 animate-pulse rounded-xl bg-white/[0.05]" />
                  <div className="h-14 animate-pulse rounded-xl bg-white/[0.04]" />
                  <div className="h-14 animate-pulse rounded-xl bg-white/[0.04]" />
                  <div className="h-14 animate-pulse rounded-xl bg-white/[0.04]" />
                </div>
              ) : error ? (
                <div className="p-8 text-center">
                  <div className="mx-auto max-w-md rounded-2xl border border-red-500/30 bg-red-950/35 p-5">
                    <p className="text-sm font-medium text-red-200">{error}</p>
                    <button
                      type="button"
                      onClick={() => void loadDocuments()}
                      className="mt-4 rounded-xl border border-red-400/40 bg-red-500/20 px-4 py-2 text-xs font-medium text-red-100 transition hover:bg-red-500/30"
                    >
                      Try Again
                    </button>
                  </div>
                </div>
              ) : documents.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      className="h-6 w-6"
                      aria-hidden="true"
                    >
                      <path
                        d="M7 3.5H14.5L19 8V19.5C19 20.3 18.3 21 17.5 21H7C6.2 21 5.5 20.3 5.5 19.5V5C5.5 4.2 6.2 3.5 7 3.5Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M14 3.5V8.5H19"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <h3 className="text-base font-semibold text-white">
                    No documents uploaded yet
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400 sm:text-sm">
                    Upload PDF, DOCX, or TXT files so your AI-Powered Knowledge
                    Assistant can answer questions from them.
                  </p>
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    className="mt-5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-950/60 transition hover:brightness-110"
                  >
                    + Upload First Document
                  </button>
                </div>
              ) : (
                <>
                  {/* Search and Filter Bar */}
                  <div className="flex flex-col gap-3 border-b border-white/[0.08] bg-[#10132a]/70 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
                    <div className="relative min-w-0 flex-1 sm:max-w-sm">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      >
                        <circle
                          cx="11"
                          cy="11"
                          r="6.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        />
                        <path
                          d="M16 16L20 20"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by filename..."
                        aria-label="Search documents by filename"
                        className="w-full rounded-xl border border-white/10 bg-[#151835] py-2 pl-9 pr-8 text-xs text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400/60 sm:text-sm"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          aria-label="Clear filename search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={fileTypeFilter}
                        onChange={(e) =>
                          setFileTypeFilter(
                            e.target.value as "ALL" | "PDF" | "DOCX" | "TXT"
                          )
                        }
                        aria-label="Filter by file type"
                        className="rounded-xl border border-white/10 bg-[#151835] px-3 py-2 text-xs text-slate-200 outline-none transition focus:border-indigo-400/60 sm:text-sm"
                      >
                        <option value="ALL">All Types</option>
                        <option value="PDF">PDF</option>
                        <option value="DOCX">DOCX</option>
                        <option value="TXT">TXT</option>
                      </select>

                      <select
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(
                            e.target.value as "ALL" | DocumentStatus
                          )
                        }
                        aria-label="Filter by processing status"
                        className="rounded-xl border border-white/10 bg-[#151835] px-3 py-2 text-xs text-slate-200 outline-none transition focus:border-indigo-400/60 sm:text-sm"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="completed">Completed</option>
                        <option value="processing">Processing</option>
                        <option value="failed">Failed</option>
                      </select>

                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  {hasActiveFilters && (
                    <div className="border-b border-white/[0.06] bg-[#0e1126]/60 px-5 py-2 text-xs text-slate-400">
                      Showing {filteredDocuments.length} of {documents.length}{" "}
                      {documents.length === 1 ? "document" : "documents"}
                    </div>
                  )}

                  {filteredDocuments.length === 0 ? (
                    <div className="px-6 py-12 text-center">
                      <p className="text-sm font-medium text-slate-200">
                        No documents match your search or selected filters.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                      >
                        Clear Filters
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Desktop / Tablet Table */}
                      <div className="hidden overflow-x-auto md:block">
                        <table className="w-full min-w-[820px] border-collapse text-left">
                          <thead>
                            <tr className="border-b border-white/[0.08] bg-[#121530]/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              <th className="px-5 py-3.5">Document Name</th>
                              <th className="px-4 py-3.5">File Type</th>
                              <th className="px-4 py-3.5">File Size</th>
                              <th className="px-4 py-3.5">Total Chunks</th>
                              <th className="px-4 py-3.5">Upload Date</th>
                              <th className="px-4 py-3.5">Uploaded By</th>
                              <th className="px-4 py-3.5">Status</th>
                              <th className="px-5 py-3.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06] text-sm">
                            {filteredDocuments.map((doc) => (
                              <tr
                                key={doc._id}
                                className="transition hover:bg-white/[0.025]"
                              >
                                <td className="max-w-[240px] px-5 py-4">
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                                      <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M7 3.5H14.5L19 8V19.5C19 20.3 18.3 21 17.5 21H7C6.2 21 5.5 20.3 5.5 19.5V5C5.5 4.2 6.2 3.5 7 3.5Z"
                                          stroke="currentColor"
                                          strokeWidth="1.7"
                                          strokeLinejoin="round"
                                        />
                                        <path
                                          d="M14 3.5V8.5H19"
                                          stroke="currentColor"
                                          strokeWidth="1.7"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    </span>
                                    <TruncatedFilename
                                      filename={doc.originalName}
                                      className="block min-w-0 flex-1 truncate font-medium text-white outline-none"
                                    />
                                  </div>
                                </td>
                                <td className="px-4 py-4">
                                  <FileTypeBadge
                                    mimeType={doc.mimeType}
                                    originalName={doc.originalName}
                                  />
                                </td>
                                <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                                  {formatFileSize(doc.size)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                                  {doc.totalChunks}
                                </td>
                                <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-400">
                                  {formatUploadDate(doc.createdAt)}
                                </td>
                                <td className="max-w-[160px] truncate px-4 py-4 text-slate-300">
                                  {formatUploadedBy(doc.uploadedBy)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-4">
                                  <StatusBadge status={doc.status} />
                                </td>
                                <td className="whitespace-nowrap px-5 py-4 text-right">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setReplaceTarget(doc)}
                                      title="Replace document"
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
                                    >
                                      <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M4 12A8 8 0 0 1 17.5 6.2L20 8.5M20 4V8.5H15.5M20 12A8 8 0 0 1 6.5 17.8L4 15.5M4 20V15.5H8.5"
                                          stroke="currentColor"
                                          strokeWidth="1.7"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                      Replace
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(doc)}
                                      title="Delete document"
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-200 transition hover:bg-red-500/20"
                                    >
                                      <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M4 7H20M9.5 3.5H14.5M18 7L17.2 18.6C17.1 19.7 16.2 20.5 15.1 20.5H8.9C7.8 20.5 6.9 19.7 6.8 18.6L6 7M10 11V16.5M14 11V16.5"
                                          stroke="currentColor"
                                          strokeWidth="1.7"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Card List */}
                      <div className="divide-y divide-white/[0.08] md:hidden">
                        {filteredDocuments.map((doc) => (
                          <div key={doc._id} className="space-y-3 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <TruncatedFilename
                                  filename={doc.originalName}
                                  className="block truncate text-sm font-medium text-white outline-none"
                                />
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                  <FileTypeBadge
                                    mimeType={doc.mimeType}
                                    originalName={doc.originalName}
                                  />
                                  <StatusBadge status={doc.status} />
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.06] bg-[#121530]/70 p-3 text-xs">
                              <div>
                                <span className="text-slate-500">Type: </span>
                                <span className="text-slate-200">
                                  {getFileTypeLabel(
                                    doc.mimeType,
                                    doc.originalName
                                  )}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500">Size: </span>
                                <span className="text-slate-200">
                                  {formatFileSize(doc.size)}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500">Chunks: </span>
                                <span className="text-slate-200">
                                  {doc.totalChunks}
                                </span>
                              </div>
                              <div className="truncate">
                                <span className="text-slate-500">By: </span>
                                <span className="text-slate-200">
                                  {formatUploadedBy(doc.uploadedBy)}
                                </span>
                              </div>
                              <div className="col-span-2">
                                <span className="text-slate-500">
                                  Uploaded:{" "}
                                </span>
                                <span className="text-slate-300">
                                  {formatUploadDate(doc.createdAt)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setReplaceTarget(doc)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
                              >
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(doc)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 py-2 text-xs font-medium text-red-200 transition hover:bg-red-500/20"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </main>

      {uploadOpen && (
        <UploadDocumentModal
          open={uploadOpen}
          submitting={uploading}
          onClose={() => setUploadOpen(false)}
          onSubmit={handleUploadSubmit}
        />
      )}

      {replaceTarget && (
        <ReplaceDocumentModal
          key={replaceTarget._id}
          target={replaceTarget}
          submitting={replacing}
          onClose={() => setReplaceTarget(null)}
          onSubmit={handleReplaceSubmit}
        />
      )}

      {deleteTarget && (
        <DeleteDocumentModal
          target={deleteTarget}
          submitting={deleting}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDeleteConfirm}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
