import type { Metadata } from "next";

import { AdminOverview } from "@/components/admin/overview";

export const metadata: Metadata = {
  title: "概览",
};

export default function AdminOverviewPage() {
  return <AdminOverview />;
}
