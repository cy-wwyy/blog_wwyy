import type { Metadata } from "next";

import { AdminMediaView } from "@/components/admin/media-view";

export const metadata: Metadata = {
  title: "媒体",
};

export default function AdminMediaPage() {
  return <AdminMediaView />;
}
