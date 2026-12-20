"use client";

import { useEffect, type ReactNode } from "react";

import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopbar } from "@/components/admin/admin-topbar";
import { OceanBackground } from "@/components/admin/ocean-background";
import { AdminPageActionsProvider } from "@/components/admin/page-actions";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import type { CurrentUser } from "@/lib/types";

export function AdminShell({
  user,
  children,
}: {
  user: CurrentUser;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.dataset.area = "admin";
    return () => {
      delete document.documentElement.dataset.area;
    };
  }, []);

  return (
    <div
      data-area="admin"
      className="admin-ocean-surface relative min-h-svh text-foreground"
    >
      <OceanBackground />
      <AdminPageActionsProvider>
        <SidebarProvider className="relative z-10">
          <AdminSidebar user={user} />
          <SidebarInset className="min-w-0 bg-transparent">
            <AdminTopbar />
            <main className="admin-page-in flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
              <div className="flex w-full flex-col gap-5">
                {children}
              </div>
            </main>
          </SidebarInset>
        </SidebarProvider>
      </AdminPageActionsProvider>
    </div>
  );
}
