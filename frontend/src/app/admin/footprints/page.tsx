import type { Metadata } from "next";

import { AdminFootprintsView } from "@/components/admin/footprints-view";

export const metadata: Metadata = { title: "足迹" };

export default function AdminFootprintsPage() {
  return <AdminFootprintsView />;
}
