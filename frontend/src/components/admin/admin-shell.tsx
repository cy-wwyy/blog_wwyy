"use client";

import { useEffect, type ReactNode } from "react";

import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopbar } from "@/components/admin/admin-topbar";
import { OceanBackground } from "@/components/admin/ocean-background";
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
      <SidebarProvider className="relative z-10">
        <AdminSidebar />
        <SidebarInset className="min-w-0 bg-transparent">
          <AdminTopbar user={user} />
          <main className="admin-page-in flex-1 px-5 py-6 sm:px-8 sm:py-8 lg:px-10">
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-7">
              {children}
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
