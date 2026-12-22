'use client';

import * as React from 'react';
import {
  Bot,
  Send,
  Sparkles,
  Loader2,
  Database,
  User,
  Trash2,
  AlertCircle,
  Copy,
  Check,
  RotateCcw,
  X,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed?: string[];
  model?: string;
}

interface ChatApiResponse {
  success?: boolean;
  message?: string;
  data?: {
    reply?: string;
    toolsUsed?: string[];
    model?: string;
  };
}

function getAiAuthHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (typeof window !== 'undefined') {
    const token =
      localStorage.getItem('token') || localStorage.getItem('authToken') || '';
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const schoolId =
      localStorage.getItem('activeSchoolId') ||
      localStorage.getItem('nk_active_school_id') ||
      '';
    if (schoolId) headers['X-School-Id'] = schoolId;
  }
  return headers;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const SUGGESTED_PROMPTS = [
  'How many students do we have and how many have allergies?',
  'Which ingredients are expiring soon or low on stock?',
  'Give me a quick overview of upcoming weekly menus.',
  'Summarize our current nutrition guidelines.',
];

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hi! I am the NutriKitchen AI Assistant. Ask me anything about your live inventory, expiring batches, student allergy counts, upcoming menus, or nutrition guidelines.',
  toolsUsed: [],
};

async function parseJsonSafe(res: Response): Promise<ChatApiResponse | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as ChatApiResponse;
  } catch {
    return null;
  }
}

export default function AIAssistantPage() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = React.useState<string | null>(
    null
  );
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const bottomRef = React.useRef<HTMLDivElement | null>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);
  const copyTimerRef = React.useRef<number | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    bottomRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [messages, isLoading]);

  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function sendMessage(text: string, isRetry = false) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    setError(null);
    setLastFailedPrompt(null);

    const nextMessages = isRetry
      ? messages
      : [
          ...messages,
          {
            id: `u-${Date.now()}`,
            role: 'user' as const,
            content: trimmed,
          },
        ];

    if (!isRetry) {
      setMessages(nextMessages);
      setInput('');
    }
    setIsLoading(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const historyPayload = nextMessages
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch(`${API_BASE}/api/ai/chat`, {
        method: 'POST',
        headers: getAiAuthHeaders(true),
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
        }),
      });

      const json = await parseJsonSafe(res);
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.message || `Failed to get response from AI Assistant (${res.status})`
        );
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: json.data?.reply || 'No response returned.',
        toolsUsed: Array.isArray(json.data?.toolsUsed)
          ? json.data.toolsUsed
          : [],
        model: json.data?.model,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setLastFailedPrompt(trimmed);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsLoading(false);
        inputRef.current?.focus();
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  function clearChat() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setError(null);
    setLastFailedPrompt(null);
    setCopiedId(null);
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content:
          'Chat cleared. Ask me about inventory, student counts, upcoming menus, expiring stock, or nutrition guidelines.',
        toolsUsed: [],
      },
    ]);
    inputRef.current?.focus();
  }

  async function handleCopy(msg: ChatMessage) {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } catch {
      // Clipboard API may be blocked in non-secure contexts
    }
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-col gap-5 sm:gap-6">
      {/* Unified Dark Emerald-Slate Hero Banner */}
      <div className="relative shrink-0 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>NutriKitchen AI • Read-Only MCP Copilot</span>
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              NutriKitchen AI Assistant
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Ask plain-English questions backed directly by live MongoDB data.
            </p>
          </div>

          <button
            type="button"
            onClick={clearChat}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 sm:text-sm"
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Clear Chat</span>
          </button>
        </div>
      </div>

      {/* Chat Container */}
      <div className="flex h-[clamp(26rem,62dvh,46rem)] min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-sm backdrop-blur-sm">
        {/* Messages */}
        <div
          role="log"
          aria-live="polite"
          aria-busy={isLoading}
          aria-label="Chat messages"
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-700 text-white shadow-sm">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
              )}

              <div
                className={`min-w-0 max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                  msg.role === 'user'
                    ? 'rounded-tr-sm bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-sm'
                    : 'rounded-tl-sm border border-slate-200/90 bg-slate-50/90 text-slate-800 shadow-sm'
                }`}
              >
                <div>{msg.content}</div>

                {msg.role === 'assistant' && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-500">
                    {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <>
                        <Database
                          className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                        {msg.toolsUsed.map((tool) => (
                          <span
                            key={tool}
                            className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800"
                          >
                            {tool}
                          </span>
                        ))}
                      </>
                    )}

                    <div className="ml-auto flex items-center gap-2">
                      {msg.model && (
                        <span className="break-all font-mono text-[11px] text-slate-400">
                          {msg.model}
                        </span>
                      )}
                      {msg.id !== 'welcome' && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg)}
                          aria-label={
                            copiedId === msg.id
                              ? 'Copied response'
                              : 'Copy assistant response'
                          }
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check
                                className="h-3 w-3 shrink-0 text-emerald-700"
                                aria-hidden="true"
                              />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-start justify-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-700 text-white shadow-sm">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200/90 bg-slate-50/90 px-4 py-3 text-sm text-slate-600 shadow-sm">
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-emerald-700"
                  aria-hidden="true"
                />
                <span>Querying MCP tools &amp; generating answer...</span>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm"
            >
              <div className="flex min-w-0 items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span className="break-words">{error}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => sendMessage(lastFailedPrompt, true)}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setLastFailedPrompt(null);
                  }}
                  aria-label="Dismiss error message"
                  className="rounded-lg p-1 text-rose-600 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Suggested Prompts */}
        {messages.length <= 1 && (
          <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/40 px-4 py-3 sm:px-6">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isLoading}
                onClick={() => sendMessage(prompt)}
                className="rounded-full border border-emerald-200/90 bg-emerald-50 px-3.5 py-1.5 text-left text-xs font-medium text-emerald-900 transition hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {/* Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="flex shrink-0 flex-wrap items-center gap-2.5 border-t border-slate-200/80 bg-slate-50/70 p-3 sm:flex-nowrap sm:p-4"
        >
          <input
            ref={inputRef}
            type="text"
            aria-label="Ask NutriKitchen AI"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about students, allergies, low stock, menus, or nutrition..."
            disabled={isLoading}
            className="min-w-[10rem] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus-visible:border-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-800 hover:to-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
