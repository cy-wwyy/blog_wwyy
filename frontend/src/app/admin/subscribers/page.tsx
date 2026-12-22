import type { Metadata } from "next";

import { AdminSubscribersView } from "@/components/admin/subscribers-view";

export const metadata: Metadata = {
  title: "邮件订阅",
};

export default function AdminSubscribersPage() {
  return <AdminSubscribersView />;
}
