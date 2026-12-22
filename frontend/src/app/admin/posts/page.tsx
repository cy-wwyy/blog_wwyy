import type { Metadata } from "next";

import { AdminPostsView } from "@/components/admin/posts-view";

export const metadata: Metadata = {
  title: "文章",
};

export const instant = false;

const STATUS_FILTERS = ["all", "draft", "published", "scheduled"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

function parseStatus(value: string | undefined): StatusFilter {
  return STATUS_FILTERS.includes(value as StatusFilter)
    ? (value as StatusFilter)
    : "all";
}

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  return <AdminPostsView initialStatus={parseStatus(status)} />;
}
