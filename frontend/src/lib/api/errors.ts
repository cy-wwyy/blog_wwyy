export function extractErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object" && "detail" in error) {
    const detail = (error as { detail?: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) => {
          if (item && typeof item === "object" && "msg" in item) {
            return String((item as { msg?: unknown }).msg ?? "");
          }
          return "";
        })
        .filter(Boolean);
      if (messages.length > 0) return messages.join("；");
    }
  }
  return fallback;
}

export function ensureOk<T>(
  response: Response,
  data: T | undefined,
  error: unknown,
  fallback: string
): T {
  if (!response.ok) {
    throw new Error(extractErrorMessage(error, fallback));
  }
  return data as T;
}
