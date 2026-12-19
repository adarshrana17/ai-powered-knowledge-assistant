import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import { AppLogo } from "../components/AppLogo";
import { useAuth } from "../context/auth-context";

interface Source {
  source: string;
  chunkIndex: number;
}

interface AskApiResponse {
  success: boolean;
  answer?: string;
  sources?: Source[];
  message?: string;
  conversationId?: string;
}

interface ConversationSummary {
  _id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

interface ConversationsApiResponse {
  success: boolean;
  conversations?: ConversationSummary[];
  message?: string;
}

interface StoredMessage {
  _id?: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

interface ConversationDetailApiResponse {
  success: boolean;
  conversation?: {
    _id: string;
    title: string;
    messages: StoredMessage[];
    createdAt?: string;
    updatedAt?: string;
  };
  message?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

interface ChatPageProps {
  onLogout: () => void;
  onOpenAdmin?: () => void;
}

const SUGGESTED_QUESTIONS = [
  "Which technologies are required for a frontend developer?",
  "What skills should a backend developer have?",
  "Summarize the technical requirements across roles.",
];

let nextMessageCounter = 1;

function createMessageId(): string {
  return `msg-${nextMessageCounter++}`;
}

function getDateGroup(isoDate: string): "Today" | "Yesterday" | "Earlier" {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Earlier";

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);

  if (date >= startOfToday) return "Today";
  if (date >= startOfYesterday) return "Yesterday";
  return "Earlier";
}

function groupConversations(
  items: ConversationSummary[]
): Array<{
  label: "Today" | "Yesterday" | "Earlier";
  items: ConversationSummary[];
}> {
  const buckets: Record<
    "Today" | "Yesterday" | "Earlier",
    ConversationSummary[]
  > = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  };

  for (const item of items) {
    buckets[getDateGroup(item.updatedAt)].push(item);
  }

  return (["Today", "Yesterday", "Earlier"] as const)
    .filter((label) => buckets[label].length > 0)
    .map((label) => ({ label, items: buckets[label] }));
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mb-2.5 mt-3 text-lg font-semibold text-white first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-3 text-base font-semibold text-white first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-2.5 text-sm font-semibold text-slate-100 first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="mb-2.5 last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="my-2.5 list-disc space-y-1.5 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2.5 list-decimal space-y-1.5 pl-5">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-white">{children}</strong>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2.5 border-l-2 border-indigo-400/70 pl-3.5 italic text-slate-300">
      {children}
    </blockquote>
  ),
  code: ({ className, children }) => {
    const isBlock = Boolean(className);
    if (isBlock) {
      return (
        <code className="block overflow-x-auto rounded-xl bg-[#090b1a] p-3 font-mono text-xs text-indigo-200 sm:text-sm">
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-indigo-200 sm:text-sm">
        {children}
      </code>
    );
  },
  pre: ({ children }) => <pre className="my-2.5">{children}</pre>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-indigo-300 underline underline-offset-2 hover:text-indigo-200"
    >
      {children}
    </a>
  ),
};

function AssistantAvatar() {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-indigo-400/30 bg-gradient-to-br from-indigo-500/25 to-violet-600/25 text-indigo-300 shadow-inner">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-4.5 w-4.5"
        aria-hidden="true"
      >
        <rect
          x="5"
          y="7"
          width="14"
          height="11"
          rx="4"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M12 3.5V7M9.5 12.2H9.51M14.5 12.2H14.51M9.5 15.2C10.2 15.7 13.8 15.7 14.5 15.2"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function UserAvatar({ initial }: { initial: string }) {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-400/30 bg-gradient-to-br from-violet-500/30 to-indigo-600/30 text-xs font-semibold text-indigo-100">
      {initial}
    </div>
  );
}

export function ChatPage({ onLogout, onOpenAdmin }: ChatPageProps) {
  const { user, authFetch, logout } = useAuth();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState("");
  const [loadingConversationId, setLoadingConversationId] = useState<
    string | null
  >(null);
  const [deletingConversationId, setDeletingConversationId] = useState<
    string | null
  >(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] =
    useState<ConversationSummary | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const askAbortRef = useRef<AbortController | null>(null);

  const refreshConversations = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setConversationsError("");
        const response = await authFetch(
          "/api/ai/conversations",
          signal ? { signal } : {}
        );

        if (response.status === 401) {
          onLogout();
          return;
        }

        const data: ConversationsApiResponse | null = await response
          .json()
          .catch(() => null);

        if (!response.ok || !data?.success) {
          throw new Error(data?.message || "Unable to fetch conversations");
        }

        setConversations(data.conversations ?? []);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setConversationsError(
          err instanceof Error ? err.message : "Unable to load history"
        );
      } finally {
        setConversationsLoading(false);
      }
    },
    [authFetch, onLogout]
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitialConversations() {
      try {
        setConversationsError("");
        const response = await authFetch("/api/ai/conversations", {
          signal: controller.signal,
        });

        if (response.status === 401) {
          onLogout();
          return;
        }

        const data: ConversationsApiResponse | null = await response
          .json()
          .catch(() => null);

        if (!response.ok || !data?.success) {
          throw new Error(data?.message || "Unable to fetch conversations");
        }

        setConversations(data.conversations ?? []);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setConversationsError(
          err instanceof Error ? err.message : "Unable to load history"
        );
      } finally {
        if (!controller.signal.aborted) {
          setConversationsLoading(false);
        }
      }
    }

    void loadInitialConversations();

    return () => {
      controller.abort();
      askAbortRef.current?.abort();
    };
  }, [authFetch, onLogout]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`;
  }, [question]);

  useEffect(() => {
    if (!confirmDeleteTarget) return;

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !deletingConversationId) {
        setConfirmDeleteTarget(null);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDeleteTarget, deletingConversationId]);

  async function handleSelectConversation(id: string) {
    if (loading || loadingConversationId === id) return;

    setLoadingConversationId(id);
    setError("");
    setFailedQuestion(null);

    try {
      const response = await authFetch(
        `/api/ai/conversations/${encodeURIComponent(id)}`
      );

      if (response.status === 401) {
        onLogout();
        return;
      }

      const data: ConversationDetailApiResponse | null = await response
        .json()
        .catch(() => null);

      if (!response.ok || !data?.success || !data.conversation) {
        throw new Error(data?.message || "Unable to load conversation");
      }

      const loadedMessages: ChatMessage[] = data.conversation.messages.map(
        (msg) => ({
          id: msg._id || createMessageId(),
          role: msg.role,
          content: msg.content,
          sources: msg.sources ?? [],
        })
      );

      setConversationId(data.conversation._id);
      setMessages(loadedMessages);
      setSidebarOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load conversation"
      );
    } finally {
      setLoadingConversationId(null);
    }
  }

  async function submitQuestion(rawText: string, appendUserMessage = true) {
    const currentQuestion = rawText.trim();
    if (!currentQuestion || loading) return;

    if (appendUserMessage) {
      const userMessage: ChatMessage = {
        id: createMessageId(),
        role: "user",
        content: currentQuestion,
      };
      setMessages((prev) => [...prev, userMessage]);
      setQuestion("");
    }

    setLoading(true);
    setError("");
    setFailedQuestion(null);

    askAbortRef.current?.abort();
    const controller = new AbortController();
    askAbortRef.current = controller;

    try {
      const response = await authFetch("/api/ai/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: currentQuestion,
          conversationId,
        }),
        signal: controller.signal,
      });

      if (response.status === 401) {
        onLogout();
        return;
      }

      const data: AskApiResponse | null = await response
        .json()
        .catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.message || `Request failed with status ${response.status}`
        );
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      const assistantMessage: ChatMessage = {
        id: createMessageId(),
        role: "assistant",
        content: data.answer || "",
        sources: data.sources ?? [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
      void refreshConversations();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setFailedQuestion(currentQuestion);
      setError(
        err instanceof Error ? err.message : "Unable to connect to the server"
      );
    } finally {
      if (askAbortRef.current === controller) {
        askAbortRef.current = null;
        setLoading(false);
        textareaRef.current?.focus();
      }
    }
  }

  function handleAskQuestion() {
    void submitQuestion(question, true);
  }

  function handleRetry() {
    if (!failedQuestion || loading) return;
    void submitQuestion(failedQuestion, false);
  }

  function resetToFreshChat() {
    askAbortRef.current?.abort();
    askAbortRef.current = null;
    setMessages([]);
    setConversationId(null);
    setError("");
    setFailedQuestion(null);
    setLoading(false);
    setSidebarOpen(false);
    textareaRef.current?.focus();
  }

  async function handleConfirmDeleteConversation() {
    if (!confirmDeleteTarget || deletingConversationId) return;

    const id = confirmDeleteTarget._id;
    setDeletingConversationId(id);
    setError("");

    try {
      const response = await authFetch(
        `/api/ai/conversations/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        }
      );

      if (response.status === 401) {
        onLogout();
        return;
      }

      const data: { success?: boolean; message?: string } | null =
        await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error(data?.message || "Unable to delete conversation");
      }

      if (conversationId === id) {
        resetToFreshChat();
      }

      setConfirmDeleteTarget(null);
      await refreshConversations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete conversation"
      );
      setConfirmDeleteTarget(null);
    } finally {
      setDeletingConversationId(null);
    }
  }

  function handleLogoutClick() {
    askAbortRef.current?.abort();
    askAbortRef.current = null;
    logout();
    onLogout();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleAskQuestion();
    }
  }

  async function handleCopy(id: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  }

  const activeConversation = conversations.find(
    (item) => item._id === conversationId
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredConversations = normalizedQuery
    ? conversations.filter((item) =>
        item.title.toLowerCase().includes(normalizedQuery)
      )
    : conversations;

  const groupedConversations = groupConversations(filteredConversations);
  const userInitial = user?.name?.trim().charAt(0).toUpperCase() || "Y";

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-[#060714] p-2.5 text-slate-100 sm:p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(99,102,241,0.14),transparent_40%),radial-gradient(circle_at_85%_85%,rgba(139,92,246,0.12),transparent_45%)]"
      />

      <header className="relative z-10 mb-3 flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0e1026]/90 px-4 py-3 shadow-lg shadow-black/30 backdrop-blur-md sm:mb-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open history sidebar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4.5 w-4.5"
              aria-hidden="true"
            >
              <path
                d="M4 7H20M4 12H20M4 17H20"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <AppLogo className="h-9 w-9 shrink-0 shadow-md shadow-indigo-950/60" />

          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
              AI-Powered Knowledge Assistant
            </h1>
            <p className="truncate text-[11px] text-slate-400">
              Powered by Gemini &amp; RAG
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

          {onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25 hover:text-white sm:text-sm"
            >
              Documents
            </button>
          )}

          <button
            type="button"
            onClick={resetToFreshChat}
            className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-3 py-2 text-xs font-medium text-white shadow-md shadow-indigo-950/50 transition hover:brightness-110 sm:px-3.5 sm:text-sm"
          >
            + New Chat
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

      <div className="relative z-10 flex min-h-0 flex-1 gap-3 sm:gap-4">
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-20 bg-black/65 backdrop-blur-xs lg:hidden"
          />
        )}

        <aside
          className={`fixed inset-y-3 left-3 z-30 flex w-76 shrink-0 flex-col rounded-2xl border border-white/[0.08] bg-[#0e1026]/95 shadow-2xl shadow-black/50 backdrop-blur-md transition-transform duration-200 lg:static lg:translate-x-0 lg:bg-[#0e1026]/85 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-[115%]"
          }`}
        >
          <div className="border-b border-white/[0.07] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">History</h2>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen((prev) => !prev);
                    setSearchQuery("");
                  }}
                  aria-label="Search conversations"
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    searchOpen
                      ? "bg-indigo-500/20 text-indigo-300"
                      : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-4 w-4"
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
                </button>

                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close sidebar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white lg:hidden"
                >
                  ✕
                </button>
              </div>
            </div>

            {searchOpen && (
              <div className="mt-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search history..."
                  autoFocus
                  className="w-full rounded-xl border border-white/10 bg-[#151835] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500 focus:border-indigo-400/50"
                />
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {conversationsLoading ? (
              <div className="space-y-2.5 p-1">
                <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
                <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
                <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
              </div>
            ) : conversationsError ? (
              <div className="rounded-xl border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-300">
                <p className="mb-2">{conversationsError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setConversationsLoading(true);
                    void refreshConversations();
                  }}
                  className="rounded-lg border border-red-400/30 bg-red-500/15 px-2.5 py-1 text-xs font-medium text-red-200 hover:bg-red-500/25"
                >
                  Retry
                </button>
              </div>
            ) : groupedConversations.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs text-slate-500">
                {normalizedQuery
                  ? "No matching conversations."
                  : "No previous conversations yet."}
              </p>
            ) : (
              <div className="space-y-4">
                {groupedConversations.map((group) => (
                  <div key={group.label}>
                    <p className="mb-2 px-1.5 text-[11px] font-medium text-slate-400">
                      {group.label}
                    </p>
                    <ul className="space-y-2">
                      {group.items.map((item) => {
                        const isActive = item._id === conversationId;
                        const isFetching = loadingConversationId === item._id;
                        const isDeleting = deletingConversationId === item._id;

                        return (
                          <li key={item._id}>
                            <div
                              className={`group flex w-full items-center gap-1.5 rounded-xl border pr-2 transition ${
                                isActive
                                  ? "border-indigo-400/50 bg-[#1a1e42] text-white shadow-md shadow-indigo-950/40"
                                  : "border-white/[0.06] bg-[#141731]/80 text-slate-300 hover:border-white/15 hover:bg-[#191d3d] hover:text-white"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSelectConversation(item._id)
                                }
                                disabled={
                                  loading ||
                                  Boolean(loadingConversationId) ||
                                  isDeleting
                                }
                                className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 text-left disabled:opacity-60"
                              >
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                    isActive
                                      ? "bg-indigo-500/30 text-indigo-300"
                                      : "bg-indigo-500/15 text-indigo-400"
                                  }`}
                                >
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  >
                                    <path
                                      d="M6 7.5H18M6 12H14M8 18.5L4.5 20V6.5C4.5 5.4 5.4 4.5 6.5 4.5H17.5C18.6 4.5 19.5 5.4 19.5 6.5V15.5C19.5 16.6 18.6 17.5 17.5 17.5H9.5L8 18.5Z"
                                      stroke="currentColor"
                                      strokeWidth="1.7"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                </span>

                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-medium sm:text-sm">
                                    {item.title || "Untitled conversation"}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-slate-500">
                                    {isDeleting
                                      ? "Deleting..."
                                      : isFetching
                                        ? "Loading..."
                                        : `${item.messageCount} ${
                                            item.messageCount === 1
                                              ? "message"
                                              : "messages"
                                          }`}
                                  </p>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTarget(item)}
                                disabled={Boolean(deletingConversationId)}
                                aria-label={`Delete ${
                                  item.title || "conversation"
                                }`}
                                title="Delete conversation"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-500/15 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40"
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
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col rounded-2xl border border-white/[0.08] bg-[#0c0e22]/90 shadow-2xl shadow-black/40 backdrop-blur-md">
          <div className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-4 py-3.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={resetToFreshChat}
                  aria-label="Back to new chat"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                >
                  ‹
                </button>
              )}
              <h2 className="truncate text-sm font-medium text-slate-200 sm:text-base">
                {activeConversation ? activeConversation.title : "New Chat"}
              </h2>
            </div>

            <button
              type="button"
              onClick={resetToFreshChat}
              disabled={messages.length === 0 && !conversationId}
              className="shrink-0 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear Chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto flex min-h-full max-w-3xl flex-col">
              {loadingConversationId ? (
                <div className="my-auto py-12 text-center text-sm text-indigo-300">
                  Loading conversation...
                </div>
              ) : messages.length === 0 ? (
                <div className="my-auto flex flex-col items-center py-6 text-center">
                  <AppLogo className="mb-4 h-12 w-12 shadow-lg shadow-indigo-950/60" />
                  <h3 className="mb-2 text-xl font-semibold text-white sm:text-2xl">
                    Ask your company documents
                  </h3>
                  <p className="mb-7 max-w-md text-xs text-slate-400 sm:text-sm">
                    Get grounded answers from your stored knowledge base or
                    pick a previous conversation from History.
                  </p>

                  <div className="flex w-full max-w-xl flex-wrap justify-center gap-2">
                    {SUGGESTED_QUESTIONS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={loading}
                        onClick={() => void submitQuestion(prompt, true)}
                        className="rounded-xl border border-white/[0.08] bg-[#151835]/80 px-3.5 py-2 text-left text-xs text-slate-300 transition hover:border-indigo-400/40 hover:bg-[#1a1e42] hover:text-white disabled:opacity-50"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6 pb-2">
                  {messages.map((message) =>
                    message.role === "user" ? (
                      <div
                        key={message.id}
                        className="flex items-start justify-end gap-3"
                      >
                        <div className="max-w-[82%] rounded-2xl border border-indigo-400/20 bg-[#141738] px-4 py-3 text-right shadow-md shadow-black/20">
                          <p className="mb-1 text-xs font-semibold text-indigo-300">
                            {user?.name || "You"}
                          </p>
                          <p className="whitespace-pre-wrap text-left text-sm leading-6 text-slate-100">
                            {message.content}
                          </p>
                        </div>
                        <UserAvatar initial={userInitial} />
                      </div>
                    ) : (
                      <div
                        key={message.id}
                        className="flex items-start justify-start gap-3"
                      >
                        <AssistantAvatar />
                        <div className="min-w-0 max-w-[85%] flex-1">
                          <div className="rounded-2xl border border-white/[0.08] bg-[#1a1d36]/90 px-5 py-4 shadow-md shadow-black/20">
                            <p className="mb-2 text-xs font-semibold text-white">
                              AI Assistant
                            </p>
                            <div className="text-sm leading-7 text-slate-200">
                              <ReactMarkdown components={markdownComponents}>
                                {message.content}
                              </ReactMarkdown>
                            </div>

                            {message.sources && message.sources.length > 0 && (
                              <div className="mt-4 border-t border-white/[0.08] pt-3">
                                <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                                  Sources
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {message.sources.map((source, index) => (
                                    <span
                                      key={`${source.source}-${source.chunkIndex}-${index}`}
                                      className="rounded-lg border border-white/10 bg-[#101329] px-2.5 py-1 text-xs text-slate-300"
                                    >
                                      📄 {source.source} · Chunk{" "}
                                      {source.chunkIndex}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="mt-1.5 flex justify-end px-1">
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(message.id, message.content)
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-200"
                            >
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              >
                                <rect
                                  x="9"
                                  y="9"
                                  width="10"
                                  height="10"
                                  rx="2"
                                  stroke="currentColor"
                                  strokeWidth="1.7"
                                />
                                <path
                                  d="M6 15H5.5C4.4 15 3.5 14.1 3.5 13V5.5C3.5 4.4 4.4 3.5 5.5 3.5H13C14.1 3.5 15 4.4 15 5.5V6"
                                  stroke="currentColor"
                                  strokeWidth="1.7"
                                  strokeLinecap="round"
                                />
                              </svg>
                              <span>
                                {copiedId === message.id ? "Copied" : "Copy"}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  )}

                  {loading && (
                    <div className="flex items-start justify-start gap-3">
                      <AssistantAvatar />
                      <div className="rounded-2xl border border-white/[0.08] bg-[#1a1d36]/90 px-5 py-4">
                        <p className="mb-1.5 text-xs font-semibold text-white">
                          AI Assistant
                        </p>
                        <div className="flex items-center gap-2.5 text-sm text-indigo-300">
                          <span className="flex gap-1">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400" />
                            <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400 [animation-delay:150ms]" />
                            <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400 [animation-delay:300ms]" />
                          </span>
                          <span>Searching documents and thinking...</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          <div className="shrink-0 px-4 pb-4 pt-2 sm:px-8 sm:pb-5">
            <div className="mx-auto max-w-3xl">
              {error && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-200 sm:text-sm">
                  <span>{error}</span>
                  <div className="flex items-center gap-2">
                    {failedQuestion && (
                      <button
                        type="button"
                        onClick={handleRetry}
                        disabled={loading}
                        className="rounded-lg border border-red-400/40 bg-red-500/20 px-2.5 py-1 text-xs font-medium text-red-100 hover:bg-red-500/30 disabled:opacity-50"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setFailedQuestion(null);
                      }}
                      className="rounded-lg px-2 py-1 text-xs text-red-300 hover:text-white"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-end gap-3 rounded-full border border-white/[0.08] bg-[#161933]/95 py-2 pl-5 pr-2 shadow-lg shadow-black/30 focus-within:border-indigo-400/50">
                <textarea
                  ref={textareaRef}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your prompt here"
                  rows={1}
                  className="max-h-36 flex-1 resize-none bg-transparent py-2 text-sm text-white outline-none placeholder:text-slate-400"
                />

                <button
                  type="button"
                  onClick={handleAskQuestion}
                  disabled={loading || !question.trim()}
                  aria-label="Send question"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-950/60 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-4.5 w-4.5 translate-x-[1px]"
                    aria-hidden="true"
                  >
                    <path
                      d="M4.5 19.5L20.5 12L4.5 4.5L7.5 10.5L14.5 12L7.5 13.5L4.5 19.5Z"
                      fill="currentColor"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {confirmDeleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={() => {
              if (!deletingConversationId) {
                setConfirmDeleteTarget(null);
              }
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
                  id="delete-dialog-title"
                  className="text-base font-semibold text-white"
                >
                  Delete conversation?
                </h3>
                <p className="text-xs text-slate-400">
                  This action cannot be undone.
                </p>
              </div>
            </div>

            <p className="mb-6 text-sm leading-6 text-slate-300">
              Are you sure you want to permanently delete{" "}
              <span className="font-medium text-white">
                &ldquo;{confirmDeleteTarget.title || "Untitled conversation"}
                &rdquo;
              </span>
              ?
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                disabled={Boolean(deletingConversationId)}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleConfirmDeleteConversation()}
                disabled={Boolean(deletingConversationId)}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-red-950/50 transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingConversationId ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
