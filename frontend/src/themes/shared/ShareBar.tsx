"use client";

import { CheckIcon, LinkIcon, Share2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function ShareBar({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable (e.g. insecure context).
    }
  }

  async function share() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // User dismissed the share sheet or it failed; fall back to copying.
      }
    }
    await copy();
  }

  function shareWeibo() {
    const url = window.location.href;
    const shareUrl = `https://service.weibo.com/share/share.php?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="post-share" role="group" aria-label="分享文章">
      <button type="button" className="post-share__btn" onClick={() => void copy()}>
        {copied ? <CheckIcon aria-hidden="true" /> : <LinkIcon aria-hidden="true" />}
        <span>{copied ? "已复制链接" : "复制链接"}</span>
      </button>
      <button type="button" className="post-share__btn" onClick={() => void share()}>
        <Share2Icon aria-hidden="true" />
        <span>分享</span>
      </button>
      <button type="button" className="post-share__btn" onClick={shareWeibo}>
        <span aria-hidden="true" className="post-share__weibo">
          微
        </span>
        <span>微博</span>
      </button>
    </div>
  );
}
