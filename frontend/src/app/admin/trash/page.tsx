import type { Metadata } from "next";

import { AdminTrashView } from "@/components/admin/trash-view";

export const metadata: Metadata = {
  title: "回收站",
};

export default function AdminTrashPage() {
  return <AdminTrashView />;
}
