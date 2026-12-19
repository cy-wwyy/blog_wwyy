import type { Metadata } from "next";
import { PaletteIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "外观主题",
};

export default function AdminAppearancePage() {
  return (
    <AdminPlaceholderPage
      title="外观主题"
      description="选择前台博客的布局与配色主题。"
      icon={PaletteIcon}
      note="内置主题的选择与切换将在这里实现。"
    />
  );
}
