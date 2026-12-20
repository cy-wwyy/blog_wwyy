import type { Metadata } from "next";

import { AdminMemosView } from "@/components/admin/pages-memos-views";

export const metadata: Metadata = {
  title: "闪念",
};

export default function AdminMemosPage() {
  return <AdminMemosView />;
}
