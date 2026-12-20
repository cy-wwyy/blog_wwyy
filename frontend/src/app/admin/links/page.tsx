import type { Metadata } from "next";

import { AdminLinksView } from "@/components/admin/shelf-links-views";

export const metadata: Metadata = {
  title: "友链",
};

export default function AdminLinksPage() {
  return <AdminLinksView />;
}
