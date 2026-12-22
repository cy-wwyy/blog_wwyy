import { connection } from "next/server";

import { PUBLIC_API_BASE } from "@/lib/public-api";

async function proxyFeed(request: Request, path: string, contentType: string) {
  await connection();
  const search = new URL(request.url).search;
  const response = await fetch(`${PUBLIC_API_BASE}/api/v1/public${path}${search}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    return new Response("Feed unavailable", { status: response.status === 404 ? 404 : 502 });
  }
  return new Response(await response.text(), {
    headers: { "Content-Type": contentType },
  });
}

export async function GET(request: Request) {
  return proxyFeed(request, "/feed.xml", "application/rss+xml; charset=utf-8");
}
