import { connection } from "next/server";

import { PUBLIC_API_BASE } from "@/lib/public-api";

export async function GET(request: Request) {
  await connection();
  const search = new URL(request.url).search;
  const response = await fetch(`${PUBLIC_API_BASE}/api/v1/public/atom.xml${search}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    return new Response("Feed unavailable", {
      status: response.status === 404 ? 404 : 502,
    });
  }
  return new Response(await response.text(), {
    headers: { "Content-Type": "application/atom+xml; charset=utf-8" },
  });
}
