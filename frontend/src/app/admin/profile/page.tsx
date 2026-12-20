import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminProfileView } from "@/components/admin/settings-appearance-profile-views";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "个人资料",
};

export default function AdminProfilePage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 rounded-2xl" />}>
      <ProfileLoader />
    </Suspense>
  );
}

async function ProfileLoader() {
  const user = await getCurrentUser();
  return <AdminProfileView user={user} />;
}
