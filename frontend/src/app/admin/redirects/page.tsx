import type { Metadata } from "next";

import { AdminRedirectsView } from "@/components/admin/redirects-view";

export const metadata: Metadata = {
  title: "重定向管理",
};

export default function AdminRedirectsPage() {
  return <AdminRedirectsView />;
}
