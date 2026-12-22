type ErrorWithDigest = Error & { digest?: string };

export function reportClientError(
  error: ErrorWithDigest,
  source = "error-boundary"
) {
  if (typeof window === "undefined") return;
  const payload = {
    message: (error.message || "Unknown error").slice(0, 1000),
    digest: error.digest ? String(error.digest).slice(0, 100) : null,
    stack: error.stack ? error.stack.slice(0, 5000) : null,
    url: window.location.href.slice(0, 500),
    source,
  };
  try {
    void fetch("/api/v1/public/client-errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Error reporting must never break the error page itself.
  }
}
