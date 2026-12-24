import type { Metadata } from "next";

import { AdminJourneyDetailView } from "@/components/admin/journey-detail-view";

export const metadata: Metadata = { title: "管理行程" };

export const instant = false;

export default async function AdminJourneyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminJourneyDetailView journeyId={id} />;
}
