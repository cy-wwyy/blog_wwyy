import { connection } from "next/server";

import { PUBLIC_API_BASE } from "@/lib/public-api";

export async function GET() {
  await connection();
  let base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_BASE_URL ||
    "http://localhost";
  try {
    const response = await fetch(`${PUBLIC_API_BASE}/api/v1/public/site`, {
      cache: "no-store",
    });
    if (response.ok) {
      const data = (await response.json()) as {
        site?: { site_url?: string | null };
      };
      if (data.site?.site_url) base = data.site.site_url;
    }
  } catch {
    // Fall back to environment defaults when the backend is unreachable.
  }
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /login",
    "Disallow: /preview",
    "",
    `Sitemap: ${base.replace(/\/+$/, "")}/sitemap.xml`,
    "",
  ].join("\n");
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
