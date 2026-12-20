import type { Metadata } from "next";

import { AdminSettingsView } from "@/components/admin/settings-appearance-profile-views";

export const metadata: Metadata = {
  title: "站点设置",
};

export default function AdminSettingsPage() {
  return <AdminSettingsView />;
}
