import type { Metadata } from "next";
import { FilePenLineIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "新建文章",
};

export default function AdminNewPostPage() {
  return (
    <AdminPlaceholderPage
      title="新建文章"
      description="撰写 Markdown 正文并设置文章信息。"
      icon={FilePenLineIcon}
      note="Markdown 编辑器、预览与发布设置将在下一步实现。"
    />
  );
}
