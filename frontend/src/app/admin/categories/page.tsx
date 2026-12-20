import type { Metadata } from "next";

import { AdminCategoriesView } from "@/components/admin/taxonomy-views";

export const metadata: Metadata = {
  title: "分类",
};

export default function AdminCategoriesPage() {
  return <AdminCategoriesView />;
}
