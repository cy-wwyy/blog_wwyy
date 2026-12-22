import { Suspense, type ReactNode } from "react";

import { Providers } from "@/app/providers";
import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth-server";

export const metadata = {
  title: {
    default: "后台 · blog_wwyy",
    template: "%s · blog_wwyy",
  },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <Suspense fallback={<AdminShellFallback />}>
        <AuthenticatedAdmin>{children}</AuthenticatedAdmin>
      </Suspense>
    </Providers>
  );
}

async function AuthenticatedAdmin({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return <AdminShell user={user}>{children}</AdminShell>;
}

function AdminShellFallback() {
  return (
    <div
      data-area="admin"
      className="admin-ocean-surface flex min-h-svh text-foreground"
    >
      <div className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar md:block" />
      <div className="flex flex-1 flex-col gap-6 p-8">
        <Skeleton className="h-7 w-32 rounded-full" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
