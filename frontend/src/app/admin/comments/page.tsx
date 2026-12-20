import type { Metadata } from "next";

import { AdminCommentsView } from "@/components/admin/comments-view";

export const metadata: Metadata = {
  title: "评论",
};

export default function AdminCommentsPage() {
  return <AdminCommentsView />;
}
