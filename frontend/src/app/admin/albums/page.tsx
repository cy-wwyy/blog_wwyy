import type { Metadata } from "next";

import { AdminAlbumsView } from "@/components/admin/albums-view";

export const metadata: Metadata = { title: "相册" };

export default function AdminAlbumsPage() {
  return <AdminAlbumsView />;
}
