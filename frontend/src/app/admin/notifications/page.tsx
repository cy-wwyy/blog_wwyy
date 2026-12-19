import type { Metadata } from "next";

import { NotificationsView } from "@/components/admin/notifications/notifications-view";

export const metadata: Metadata = {
  title: "通知",
};

export default function NotificationsPage() {
  return <NotificationsView />;
}
