import type { Metadata } from "next";

import { AdminPagesView } from "@/components/admin/pages-memos-views";

export const metadata: Metadata = {
  title: "页面",
};

export default function AdminPagesPage() {
  return <AdminPagesView />;
}
