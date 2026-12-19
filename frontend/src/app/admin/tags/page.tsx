import type { Metadata } from "next";
import { TagsIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "标签",
};

export default function AdminTagsPage() {
  return (
    <AdminPlaceholderPage
      title="标签"
      description="管理文章标签。"
      icon={TagsIcon}
      note="标签的新建、编辑与删除将在这里实现。"
    />
  );
}
