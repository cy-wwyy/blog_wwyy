const DISPLAY_TIME_ZONE = "Asia/Shanghai";

interface DateParts {
  year: string;
  month: string;
  day: string;
  hour: number;
  minute: string;
  weekday: string;
}

function getParts(value: string | Date | null | undefined): DateParts | null {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  const formatter = new Intl.DateTimeFormat("zh-CN", {
    timeZone: DISPLAY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "long",
  });
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: Number.parseInt(map.hour ?? "0", 10),
    minute: map.minute ?? "00",
    weekday: map.weekday ?? "",
  };
}

export function formatDate(value: string | Date | null | undefined): string {
  const parts = getParts(value);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatLongDate(value: string | Date | null | undefined): string {
  const parts = getParts(value);
  if (!parts) return "";
  return `${Number(parts.year)} 年 ${Number(parts.month)} 月 ${Number(parts.day)} 日`;
}

export function formatMonthDay(value: string | Date | null | undefined): string {
  const parts = getParts(value);
  if (!parts) return "";
  return `${parts.month}-${parts.day}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const parts = getParts(value);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day} ${String(parts.hour).padStart(2, "0")}:${parts.minute}`;
}

export function relativeTime(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return formatDate(date);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function formatCount(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1).replace(/\.0$/, "")}w`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(value);
}

export function formatNumber(value: number): string {
  return value.toLocaleString("zh-CN");
}

export function readingLabel(minutes: number): string {
  return `${minutes} 分钟阅读`;
}

export function dateParts(value: string | Date | null | undefined): {
  day: string;
  month: string;
  year: string;
  weekday: string;
  hour: number;
} {
  const parts = getParts(value ?? new Date());
  if (!parts) {
    return { day: "--", month: "--", year: "----", weekday: "", hour: 0 };
  }
  return {
    day: parts.day,
    month: parts.month,
    year: parts.year,
    weekday: parts.weekday,
    hour: parts.hour,
  };
}

export function dateDay(value: string | null | undefined): string {
  const parts = getParts(value);
  return parts?.day ?? "--";
}

export function dateYearMonthDay(value: string | null | undefined): {
  year: string;
  month: string;
  day: string;
} {
  const parts = getParts(value);
  return {
    year: parts?.year ?? "----",
    month: parts?.month ?? "--",
    day: parts?.day ?? "--",
  };
}

/** Convert an ISO timestamp to a value suitable for `<input type="datetime-local">` (Asia/Shanghai). */
export function isoToShanghaiInput(value: string | null | undefined): string {
  const parts = getParts(value);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day}T${String(parts.hour).padStart(2, "0")}:${parts.minute}`;
}

/** Parse a `datetime-local` value as Asia/Shanghai time and return an ISO UTC string. */
export function shanghaiInputToIso(value: string): string | null {
  if (!value.trim()) return null;
  const date = new Date(`${value.trim()}:00+08:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/** Whole days since a YYYY-MM-DD start date (inclusive, minimum 1). */
export function runningDays(startedAt: string | null | undefined): number | null {
  if (!startedAt) return null;
  const start = new Date(`${startedAt}T00:00:00+08:00`);
  if (Number.isNaN(start.getTime())) return null;
  const today = new Date(`${formatDate(new Date())}T00:00:00+08:00`);
  return Math.max(1, Math.floor((today.getTime() - start.getTime()) / 86400000) + 1);
}
