import type { Metadata } from "next";

import { AdminAiSettingsView } from "@/components/admin/ai-settings-view";

export const metadata: Metadata = {
  title: "AI 配置",
};

export default function AdminAiPage() {
  return <AdminAiSettingsView />;
}
