import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import {
  formatFileSize,
  getFileTypeLabel,
  validateDocumentFile,
} from "../services/documentApi";
import type { CompanyDocument } from "../services/documentApi";

const ACCEPT_ATTR =
  ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

export function FileTypeBadge({
  mimeType,
  originalName,
}: {
  mimeType: string;
  originalName: string;
}) {
  const label = getFileTypeLabel(mimeType, originalName);
  const colorClasses =
    label === "PDF"
      ? "border-rose-500/30 bg-rose-500/15 text-rose-300"
      : label === "DOCX"
        ? "border-sky-500/30 bg-sky-500/15 text-sky-300"
        : label === "TXT"
          ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
          : "border-slate-500/30 bg-slate-500/15 text-slate-300";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${colorClasses}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-3.5 w-3.5"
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
      {label}
    </span>
  );
}

interface UploadDocumentModalProps {
  open: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (file: File) => Promise<void>;
}

export function UploadDocumentModal({
  open,
  submitting,
  onClose,
  onSubmit,
}: UploadDocumentModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  function pickFile(file: File | undefined) {
    if (!file) return;
    const validationError = validateDocumentFile(file);
    if (validationError) {
      setSelectedFile(null);
      setFileError(validationError);
      return;
    }
    setFileError("");
    setSelectedFile(file);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    pickFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    if (submitting) return;
    pickFile(event.dataTransfer.files?.[0]);
  }

  async function handleUploadClick() {
    if (!selectedFile || submitting) return;
    await onSubmit(selectedFile);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-doc-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => {
          if (!submitting) onClose();
        }}
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#0e1026] p-6 shadow-2xl shadow-black/70">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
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
            </div>
            <div>
              <h3
                id="upload-doc-title"
                className="text-base font-semibold text-white"
              >
                Upload Company Document
              </h3>
              <p className="text-xs text-slate-400">
                Supported formats: PDF, DOCX, TXT (max 10 MB)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close upload dialog"
            className="rounded-lg px-2 py-1 text-sm text-slate-400 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          onChange={handleFileChange}
          disabled={submitting}
          className="hidden"
        />

        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!submitting) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!submitting) inputRef.current?.click();
          }}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
            dragActive
              ? "border-indigo-400 bg-indigo-500/10"
              : "border-white/15 bg-[#141735]/70 hover:border-indigo-400/50 hover:bg-[#171b3d]"
          } ${submitting ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <p className="text-sm font-medium text-slate-200">
            Click to browse or drag and drop a file here
          </p>
          <p className="mt-1 text-xs text-slate-400">
            PDF, DOCX, or TXT up to 10 MB
          </p>
        </div>

        {fileError && (
          <div className="mt-3 rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
            {fileError}
          </div>
        )}

        {selectedFile && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#151835] px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <FileTypeBadge
                  mimeType={selectedFile.type}
                  originalName={selectedFile.name}
                />
                <p className="truncate text-sm font-medium text-white">
                  {selectedFile.name}
                </p>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Size: {formatFileSize(selectedFile.size)}
              </p>
            </div>

            {!submitting && (
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                Remove
              </button>
            )}
          </div>
        )}

        {submitting && (
          <div className="mt-4 rounded-xl border border-indigo-400/30 bg-indigo-950/40 px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs font-medium text-indigo-200">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-300 border-t-transparent" />
              <span>
                Uploading document, chunking text, and generating embeddings...
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => void handleUploadClick()}
            disabled={!selectedFile || submitting}
            className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-indigo-950/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Uploading..." : "Upload Document"}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ReplaceDocumentModalProps {
  target: CompanyDocument | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (id: string, file: File) => Promise<void>;
}

export function ReplaceDocumentModal({
  target,
  submitting,
  onClose,
  onSubmit,
}: ReplaceDocumentModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!target) return;

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, submitting, onClose]);

  if (!target) return null;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationError = validateDocumentFile(file);
    if (validationError) {
      setSelectedFile(null);
      setFileError(validationError);
      setConfirming(false);
      return;
    }

    setFileError("");
    setSelectedFile(file);
    setConfirming(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-doc-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => {
          if (!submitting) onClose();
        }}
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#0e1026] p-6 shadow-2xl shadow-black/70">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path
                  d="M4 12A8 8 0 0 1 17.5 6.2L20 8.5M20 4V8.5H15.5M20 12A8 8 0 0 1 6.5 17.8L4 15.5M4 20V15.5H8.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <h3
                id="replace-doc-title"
                className="text-base font-semibold text-white"
              >
                Replace Document
              </h3>
              <p className="text-xs text-slate-400">
                Retains the existing record while updating content and embeddings
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close replace dialog"
            className="rounded-lg px-2 py-1 text-sm text-slate-400 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        <div className="mb-4 rounded-xl border border-white/[0.08] bg-[#141731] p-3.5">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Replacing Existing Document
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <FileTypeBadge
              mimeType={target.mimeType}
              originalName={target.originalName}
            />
            <span className="truncate text-sm font-medium text-white">
              {target.originalName}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Current size: {formatFileSize(target.size)} · {target.totalChunks}{" "}
            {target.totalChunks === 1 ? "chunk" : "chunks"}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          onChange={handleFileChange}
          disabled={submitting}
          className="hidden"
        />

        {!confirming ? (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={submitting}
              className="w-full rounded-xl border border-dashed border-white/20 bg-[#151835]/70 px-4 py-4 text-center text-sm font-medium text-slate-200 transition hover:border-indigo-400/60 hover:bg-[#1a1e42] disabled:opacity-50"
            >
              {selectedFile
                ? "Choose a different replacement file"
                : "Select replacement file (PDF, DOCX, or TXT)"}
            </button>

            {fileError && (
              <div className="mt-3 rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
                {fileError}
              </div>
            )}

            {selectedFile && (
              <div className="mt-4 rounded-xl border border-indigo-400/30 bg-indigo-950/30 px-4 py-3">
                <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-indigo-300">
                  Selected Replacement File
                </p>
                <div className="flex items-center gap-2">
                  <FileTypeBadge
                    mimeType={selectedFile.type}
                    originalName={selectedFile.name}
                  />
                  <p className="truncate text-sm font-medium text-white">
                    {selectedFile.name}
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Size: {formatFileSize(selectedFile.size)}
                </p>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={!selectedFile}
                className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-amber-950/50 transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-4 text-sm leading-6 text-amber-100">
              <p className="font-medium text-amber-200">
                Confirm document replacement
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-100/85">
                This will remove all existing embeddings for{" "}
                <span className="font-semibold text-white">
                  &ldquo;{target.originalName}&rdquo;
                </span>{" "}
                from ChromaDB and re-index it with{" "}
                <span className="font-semibold text-white">
                  &ldquo;{selectedFile?.name}&rdquo;
                </span>{" "}
                ({selectedFile ? formatFileSize(selectedFile.size) : ""}).
              </p>
            </div>

            {submitting && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-indigo-400/30 bg-indigo-950/40 px-4 py-3 text-xs font-medium text-indigo-200">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-300 border-t-transparent" />
                <span>Replacing document and regenerating embeddings...</span>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={submitting}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Back
              </button>

              <button
                type="button"
                onClick={() => {
                  if (selectedFile) {
                    void onSubmit(target._id, selectedFile);
                  }
                }}
                disabled={!selectedFile || submitting}
                className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-amber-950/50 transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Replacing..." : "Confirm & Replace"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface DeleteDocumentModalProps {
  target: CompanyDocument | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (id: string) => Promise<void>;
}

export function DeleteDocumentModal({
  target,
  submitting,
  onClose,
  onConfirm,
}: DeleteDocumentModalProps) {
  useEffect(() => {
    if (!target) return;

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, submitting, onClose]);

  if (!target) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-doc-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => {
          if (!submitting) onClose();
        }}
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#0e1026] p-6 shadow-2xl shadow-black/70">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/15 text-red-400">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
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
          </div>
          <div>
            <h3
              id="delete-doc-title"
              className="text-base font-semibold text-white"
            >
              Delete document?
            </h3>
            <p className="text-xs text-slate-400">
              This action cannot be undone.
            </p>
          </div>
        </div>

        <p className="mb-6 text-sm leading-6 text-slate-300">
          Are you sure you want to delete{" "}
          <span className="font-medium text-white">
            &ldquo;{target.originalName}&rdquo;
          </span>
          ? Deleting this document will also permanently remove all of its
          associated knowledge-base embeddings from ChromaDB.
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => void onConfirm(target._id)}
            disabled={submitting}
            className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-red-950/50 transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Deleting..." : "Delete Document"}
          </button>
        </div>
      </div>
    </div>
  );
}
