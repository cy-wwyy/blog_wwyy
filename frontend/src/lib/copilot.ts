import { extractErrorMessage } from "@/lib/api/errors";

export interface CopilotBridge {
  isEnabled: () => boolean;
  request: (
    prefix: string,
    suffix: string,
    signal: AbortSignal
  ) => Promise<string>;
  setLoading?: (loading: boolean) => void;
}

export const COPILOT_DEBOUNCE_MS = 650;

const CACHE_TTL_MS = 120_000;
const CACHE_MAX_ENTRIES = 24;
const responseCache = new Map<
  string,
  { expiresAt: number; suggestion: string }
>();

function copilotCacheKey(prefix: string, suffix: string): string {
  return `${prefix.length}:${suffix.length}:${prefix}\u0000${suffix}`;
}

function cacheSuggestion(key: string, suggestion: string) {
  if (!suggestion) return;
  responseCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    suggestion,
  });
  while (responseCache.size > CACHE_MAX_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest === undefined) break;
    responseCache.delete(oldest);
  }
}

export async function requestCopilotCompletion(
  prefix: string,
  suffix: string,
  signal: AbortSignal
): Promise<string> {
  if (signal.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  const cacheKey = copilotCacheKey(prefix, suffix);
  const cached = responseCache.get(cacheKey);
  if (cached) {
    if (cached.expiresAt > Date.now()) {
      responseCache.delete(cacheKey);
      responseCache.set(cacheKey, cached);
      return cached.suggestion;
    }
    responseCache.delete(cacheKey);
  }
  const response = await fetch("/api/v1/ai/copilot/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefix, suffix }),
    signal,
  });
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new Error(extractErrorMessage(data, "AI 续写失败"));
  }
  const suggestion =
    data && typeof data === "object" && "suggestion" in data
      ? (data as { suggestion?: unknown }).suggestion
      : "";
  const text = typeof suggestion === "string" ? suggestion : "";
  cacheSuggestion(cacheKey, text);
  return text;
}
