"use client";

import { CheckIcon, LinkIcon, QrCodeIcon, Share2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useTranslations } from "@/lib/i18n/client";

import { FontSizeToggle } from "./FontSizeToggle";
import { ReadLaterButton } from "./ReadLaterButton";

export function ShareBar({
  title,
  slug,
  showReadLater = false,
}: {
  title: string;
  slug?: string;
  showReadLater?: boolean;
}) {
  const t = useTranslations();
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  const [qrOpen, setQrOpen] = useState(false);
  const [qrData, setQrData] = useState("");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setUrl(window.location.href);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!qrOpen || !url) return;
    let cancelled = false;
    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(url, {
          width: 220,
          margin: 1,
          errorCorrectionLevel: "M",
        })
      )
      .then((data) => {
        if (!cancelled) setQrData(data);
      })
      .catch(() => {
        if (!cancelled) setQrData("");
      });
    return () => {
      cancelled = true;
    };
  }, [qrOpen, url]);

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
    const currentUrl = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url: currentUrl });
        return;
      } catch {
        // User dismissed the share sheet or it failed; fall back to copying.
      }
    }
    await copy();
  }

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const shareLinks = [
    {
      label: "X",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
    },
    {
      label: "Telegram",
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
    },
    {
      label: "QQ",
      href: `https://connect.qq.com/widget/shareqq/index.html?url=${encodedUrl}&title=${encodedTitle}`,
    },
    {
      label: t("share.douban"),
      href: `https://www.douban.com/share/service?href=${encodedUrl}&name=${encodedTitle}`,
    },
  ];

  return (
    <div className="post-share-wrap">
      <div className="post-share" role="group" aria-label={t("share.group")}>
        <button type="button" className="post-share__btn" onClick={() => void copy()}>
          {copied ? <CheckIcon aria-hidden="true" /> : <LinkIcon aria-hidden="true" />}
          <span>{copied ? t("share.copied") : t("share.copy")}</span>
        </button>
        <button type="button" className="post-share__btn" onClick={() => void share()}>
          <Share2Icon aria-hidden="true" />
          <span>{t("share.share")}</span>
        </button>
        <button
          type="button"
          className="post-share__btn"
          onClick={() => {
            const shareUrl = `https://service.weibo.com/share/share.php?url=${encodedUrl}&title=${encodedTitle}`;
            window.open(shareUrl, "_blank", "noopener,noreferrer");
          }}
        >
          <span aria-hidden="true" className="post-share__weibo">
            微
          </span>
          <span>{t("share.weibo")}</span>
        </button>
        {shareLinks.map((item) => (
          <a
            key={item.label}
            className="post-share__btn"
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{item.label}</span>
          </a>
        ))}
        <Popover open={qrOpen} onOpenChange={setQrOpen}>
          <PopoverTrigger render={<button type="button" className="post-share__btn" />}>
            <QrCodeIcon aria-hidden="true" />
            <span>{t("share.qr")}</span>
          </PopoverTrigger>
          <PopoverContent align="start" className="items-center text-center">
            <PopoverTitle>{t("share.qrTitle")}</PopoverTitle>
            {qrData ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="share-qr"
                src={qrData}
                alt={t("share.qrAlt")}
                width={200}
                height={200}
              />
            ) : (
              <span className="share-qr-placeholder">{t("share.qrGenerating")}</span>
            )}
            <span className="share-qr-url">{url}</span>
          </PopoverContent>
        </Popover>
        {showReadLater && slug ? <ReadLaterButton slug={slug} title={title} /> : null}
        <FontSizeToggle />
      </div>
    </div>
  );
}
