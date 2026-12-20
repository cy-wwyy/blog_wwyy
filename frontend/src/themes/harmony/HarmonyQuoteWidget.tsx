"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";

import { dateParts } from "@/lib/format";

const QUOTES = [
  { text: "我歌君起舞，潦倒略相同。", author: "陈师道《除夜对酒赠少章》" },
  { text: "种一棵树最好的时间是十年前，其次是现在。", author: "谚语" },
  { text: "写作本身就是对抗遗忘最好的方式。", author: "述尔" },
  { text: "慢慢来，比较快。", author: "佚名" },
  { text: "保持好奇，保持记录。", author: "述尔" },
];

function greeting(hour: number): string {
  if (hour < 5) return "夜深了，早点休息";
  if (hour < 9) return "早上好，新的一天";
  if (hour < 12) return "上午好，专注当下";
  if (hour < 14) return "中午好，记得午休";
  if (hour < 18) return "下午好，喝杯茶吧";
  if (hour < 23) return "晚上好，放松一下";
  return "夜深了，早点休息";
}

export function HarmonyQuoteWidget({ image }: { image: string | null }) {
  const [now, setNow] = useState<Date | null>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const parts = dateParts(now ? now.toISOString() : null);
  const quote = QUOTES[index % QUOTES.length];

  return (
    <div>
      <div className="hm-quote__head">
        <div>
          <p className="hm-quote__greet">{now ? greeting(parts.hour) : "你好"}</p>
          <div className="hm-quote__date">
            <span className="hm-quote__day">{now ? parts.day : "--"}</span>
            <span className="hm-quote__month">/{now ? parts.month : "--"}</span>
            <span className="hm-quote__week">{parts.weekday}</span>
          </div>
        </div>
        <button
          type="button"
          className="hm-quote__refresh"
          onClick={() => setIndex((current) => (current + 1) % QUOTES.length)}
          title="换一句"
        >
          <svg
            viewBox="0 0 24 24"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
          <span>换一句</span>
        </button>
      </div>
      <div className="hm-quote__cover">
        {image ? (
          <img src={image} alt="" loading="lazy" />
        ) : (
          <div
            className="hm-card__cover-fallback"
            aria-hidden="true"
            style={{ height: "100%" }}
          >
            述
          </div>
        )}
      </div>
      <div className="hm-quote__text">
        <p>{quote.text}</p>
        <p className="hm-quote__author">—— {quote.author}</p>
      </div>
    </div>
  );
}
