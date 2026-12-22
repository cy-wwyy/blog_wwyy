"use client";

import { useEffect } from "react";

import { reportClientError } from "@/lib/report-error";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error, "global-error-boundary");
  }, [error]);

  return (
    <html lang="zh-CN">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#f6f4ef",
          color: "#1d1b18",
        }}
      >
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <p style={{ fontSize: 64, margin: 0, fontWeight: 700 }}>500</p>
          <h1 style={{ fontSize: 22, margin: "12px 0" }}>页面出了点问题</h1>
          <p style={{ color: "#6b665e", lineHeight: 1.6 }}>
            {error.message || "加载页面时发生了未知错误，请稍后重试。"}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 12,
              padding: "10px 18px",
              borderRadius: 999,
              border: "none",
              background: "#1d1b18",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            重试
          </button>
        </main>
      </body>
    </html>
  );
}
