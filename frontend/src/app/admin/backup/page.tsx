import type { Metadata } from "next";

import { AdminBackupView } from "@/components/admin/backup-view";

export const metadata: Metadata = {
  title: "备份恢复",
};

export default function AdminBackupPage() {
  return <AdminBackupView />;
}
