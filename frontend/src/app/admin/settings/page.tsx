import type { Metadata } from "next";
import { SettingsIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "站点设置",
};

export default function AdminSettingsPage() {
  return (
    <AdminPlaceholderPage
      title="站点设置"
      description="设置站点名称、描述与 SEO 信息。"
      icon={SettingsIcon}
      note="站点信息的编辑与保存将在这里实现。"
    />
  );
}
