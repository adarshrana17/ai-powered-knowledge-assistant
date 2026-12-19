export interface ToastItem {
  id: string;
  type: "success" | "error";
  message: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === "success";
        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl shadow-black/60 backdrop-blur-md ${
              isSuccess
                ? "border-emerald-500/35 bg-[#0d1c1d]/95 text-emerald-200"
                : "border-red-500/35 bg-[#1e0f18]/95 text-red-200"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isSuccess
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-red-500/20 text-red-300"
                }`}
              >
                {isSuccess ? "✓" : "!"}
              </span>
              <p className="leading-5">{toast.message}</p>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-md px-1.5 py-0.5 text-xs text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
