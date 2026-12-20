import Link from "next/link";

import type { ThemeShellProps } from "@/themes/types";

import { HarmonyNav } from "./HarmonyNav";

export function HarmonyShell({
  site,
  categories,
  children,
}: ThemeShellProps) {
  const year = new Date().getFullYear();
  return (
    <div className="theme-harmony">
      <HarmonyNav site={site} categories={categories} />
      <div className="hm-shell-main">
        <div className="hm-header-spacer" />
        <main className="hm-container">{children}</main>
        <footer className="hm-footer">
          <div className="hm-footer__inner">
            <div className="hm-footer__copy">
              © {year} {site.site.title}. {site.site.footer_text || "All rights reserved."}{" "}
              · Powered by <Link href="/admin">blog_wwyy</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
