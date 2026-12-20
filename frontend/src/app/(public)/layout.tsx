import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { ClawdCrab } from "@/components/public/clawd-crab";
import { getCategories, getSiteConfig, getTags } from "@/lib/public-api";
import { resolveTheme } from "@/themes/registry";

import "@/themes/flavor/flavor.css";
import "@/themes/harmony/harmony.css";

export const instant = false;

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PublicFallback />}>
      <PublicChrome>{children}</PublicChrome>
    </Suspense>
  );
}

async function PublicChrome({ children }: { children: ReactNode }) {
  await connection();
  const [site, categories, tags] = await Promise.all([
    getSiteConfig(),
    getCategories(),
    getTags(),
  ]);
  const theme = resolveTheme(site.appearance.theme);
  const Shell = theme.Shell;
  return (
    <>
      <Shell
        site={site}
        categoryCount={categories.length}
        tagCount={tags.length}
        categories={categories}
      >
        {children}
      </Shell>
      <ClawdCrab sign="微云" />
    </>
  );
}

function PublicFallback() {
  return <div style={{ minHeight: "100svh", background: "#000" }} />;
}
