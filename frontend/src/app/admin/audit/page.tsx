import type { Metadata } from "next";

import { AdminAuditView } from "@/components/admin/audit-view";

export const metadata: Metadata = {
  title: "审计日志",
};

export default function AdminAuditPage() {
  return <AdminAuditView />;
}
