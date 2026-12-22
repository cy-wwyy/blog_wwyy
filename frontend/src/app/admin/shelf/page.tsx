import type { Metadata } from "next";

import { AdminShelfView } from "@/components/admin/shelf-view";

export const metadata: Metadata = {
  title: "书影",
};

export default function AdminShelfPage() {
  return <AdminShelfView />;
}
