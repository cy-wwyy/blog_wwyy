import type { Metadata } from "next";

import { AdminAlbumDetailView } from "@/components/admin/album-detail-view";

export const metadata: Metadata = { title: "管理相册" };

export const instant = false;

export default async function AdminAlbumPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminAlbumDetailView albumId={id} />;
}
