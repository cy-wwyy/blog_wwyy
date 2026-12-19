import type { Metadata } from "next";
import { ImageIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "媒体",
};

export default function AdminMediaPage() {
  return (
    <AdminPlaceholderPage
      title="媒体"
      description="上传和管理图片与封面。"
      icon={ImageIcon}
      note="媒体库、图片上传与引用将在这里实现。"
    />
  );
}
