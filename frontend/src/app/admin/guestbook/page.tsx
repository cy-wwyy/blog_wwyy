import type { Metadata } from "next";

import { AdminGuestbookView } from "@/components/admin/guestbook-view";

export const metadata: Metadata = { title: "留言板" };

export default function AdminGuestbookPage() {
  return <AdminGuestbookView />;
}
