import { connection } from "next/server";

import { PUBLIC_API_BASE } from "@/lib/public-api";

export async function GET() {
  await connection();
  const response = await fetch(`${PUBLIC_API_BASE}/api/v1/public/feed.xml`, {
    cache: "no-store",
  });
  if (!response.ok) {
    return new Response("Feed unavailable", { status: 502 });
  }
  return new Response(await response.text(), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
