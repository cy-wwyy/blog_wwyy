import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { CurrentUser } from "@/lib/types";

const INTERNAL_API_URL =
  process.env.INTERNAL_API_URL ?? "http://localhost:8000";
const SESSION_COOKIE_NAME = "blog_session";

export async function getOptionalCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  if (!cookieStore.has(SESSION_COOKIE_NAME)) return null;

  try {
    const response = await fetch(`${INTERNAL_API_URL}/api/v1/auth/me`, {
      headers: { cookie: cookieStore.toString() },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as CurrentUser;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<CurrentUser> {
  const cookieStore = await cookies();
  const response = await fetch(`${INTERNAL_API_URL}/api/v1/auth/me`, {
    headers: { cookie: cookieStore.toString() },
    cache: "no-store",
  });

  if (response.status === 401) {
    redirect("/login");
  }
  if (!response.ok) {
    throw new Error(`Failed to load current user (${response.status})`);
  }

  return (await response.json()) as CurrentUser;
}
