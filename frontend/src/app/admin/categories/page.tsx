import type { Metadata } from "next";
import { FolderTreeIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "分类",
};

export default function AdminCategoriesPage() {
  return (
    <AdminPlaceholderPage
      title="分类"
      description="管理分类树、层级与排序。"
      icon={FolderTreeIcon}
      note="分类的新建、编辑、删除与排序将在这里实现。"
    />
  );
}
