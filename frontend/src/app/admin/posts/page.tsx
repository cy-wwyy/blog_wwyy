import type { Metadata } from "next";
import { FileTextIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "文章",
};

export default function AdminPostsPage() {
  return (
    <AdminPlaceholderPage
      title="文章"
      description="管理草稿与已发布文章。"
      icon={FileTextIcon}
      note="文章列表、筛选与编辑入口将在下一步实现。"
    />
  );
}
