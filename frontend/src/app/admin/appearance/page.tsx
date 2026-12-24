import type { Metadata } from "next";

import { AdminAppearanceView } from "@/components/admin/appearance-view";

export const metadata: Metadata = {
  title: "外观主题",
};

export default function AdminAppearancePage() {
  return <AdminAppearanceView />;
}
