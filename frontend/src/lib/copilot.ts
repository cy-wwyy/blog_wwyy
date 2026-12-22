import { extractErrorMessage } from "@/lib/api/errors";

export interface CopilotBridge {
  isEnabled: () => boolean;
  request: (
    prefix: string,
    suffix: string,
    signal: AbortSignal
  ) => Promise<string>;
}

export const COPILOT_DEBOUNCE_MS = 650;

export async function requestCopilotCompletion(
  prefix: string,
  suffix: string,
  signal: AbortSignal
): Promise<string> {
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
  return typeof suggestion === "string" ? suggestion : "";
}
