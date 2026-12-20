import type { Metadata } from "next";

import { AdminTagsView } from "@/components/admin/taxonomy-views";

export const metadata: Metadata = {
  title: "标签",
};

export default function AdminTagsPage() {
  return <AdminTagsView />;
}
