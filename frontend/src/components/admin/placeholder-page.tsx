import type { LucideIcon } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export function AdminPlaceholderPage({
  title,
  description,
  icon: Icon,
  note,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  note: string;
}) {
  return (
    <>
      <AdminPageHeader title={title} description={description} />
      <section className="admin-glass-card rounded-2xl p-5 sm:p-6">
        <Empty className="border-0 py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon />
            </EmptyMedia>
            <EmptyTitle>功能开发中</EmptyTitle>
            <EmptyDescription>{note}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </section>
    </>
  );
}
