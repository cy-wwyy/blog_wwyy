"use client";

import Link from "next/link";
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
    reportClientError(error, "error-boundary");
  }, [error]);

  return (
    <main className="site-error-page">
      <div className="site-error-card">
        <p className="site-error-code">500</p>
        <h1 className="site-error-title">页面出了点问题</h1>
        <p className="site-error-desc">
          {error.message || "加载页面时发生了未知错误，请稍后重试。"}
        </p>
        <div className="site-error-actions">
          <button type="button" className="site-error-link" onClick={() => reset()}>
            重试
          </button>
          <Link href="/" className="site-error-link site-error-link--ghost">
            返回首页
          </Link>
        </div>
      </div>
    </main>
  );
}
