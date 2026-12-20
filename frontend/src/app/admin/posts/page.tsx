import type { Metadata } from "next";

import { AdminPostsView } from "@/components/admin/posts-view";

export const metadata: Metadata = {
  title: "文章",
};

export default function AdminPostsPage() {
  return <AdminPostsView />;
}
