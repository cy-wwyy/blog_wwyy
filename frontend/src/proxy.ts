import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "blog_session";
const API_BASE =
  process.env.INTERNAL_API_URL ?? process.env.API_URL ?? "http://localhost:8000";

type RedirectResolve = {
  found: boolean;
  target_url?: string | null;
  status_code?: number;
};

const redirectCache = new Map<
  string,
  { result: RedirectResolve; expires: number }
>();

const SKIP_PREFIXES = ["/_next/", "/api/", "/admin", "/login"];
const FILE_EXTENSION_RE = /\.[a-zA-Z0-9]+$/;

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isAdminPath(pathname)) {
    if (!request.cookies.has(SESSION_COOKIE_NAME)) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }
  if (
    SKIP_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    FILE_EXTENSION_RE.test(pathname)
  ) {
    return NextResponse.next();
  }
  try {
    const now = Date.now();
    let entry = redirectCache.get(pathname);
    if (!entry || entry.expires < now) {
      const response = await fetch(
        `${API_BASE}/api/v1/public/redirects/resolve?path=${encodeURIComponent(pathname)}`,
        { cache: "no-store" }
      );
      if (!response.ok) return NextResponse.next();
      const data = (await response.json()) as RedirectResolve;
      entry = { result: data, expires: now + (data.found ? 15000 : 5000) };
      redirectCache.set(pathname, entry);
    }
    if (entry.result.found && entry.result.target_url) {
      const target = new URL(entry.result.target_url, request.url);
      if (target.pathname === pathname && !target.search && !search) {
        return NextResponse.next();
      }
      if (!entry.result.target_url.includes("?") && search) {
        target.search = search;
      }
      const code = entry.result.status_code;
      const status = code === 302 || code === 307 || code === 308 ? code : 301;
      return NextResponse.redirect(target, status);
    }
  } catch {
    // Backend unavailable: let the normal route handle the request.
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
