import Link from "next/link";

import { runningDays } from "@/lib/format";
import type { ThemeShellProps } from "@/themes/types";

import { HarmonyNav } from "./HarmonyNav";

export function HarmonyShell({
  site,
  categories,
  authenticated,
  children,
}: ThemeShellProps) {
  const year = new Date().getFullYear();
  const days = runningDays(site.site.site_started_at);
  return (
    <div className="theme-harmony">
      <HarmonyNav site={site} categories={categories} authenticated={authenticated} />
      <div className="hm-shell-main">
        <div className="hm-header-spacer" />
        <main className="hm-container">{children}</main>
        <footer className="hm-footer">
          <div className="hm-footer__inner">
            <div className="hm-footer__copy">
              © {year} {site.site.title}. {site.site.footer_text || "All rights reserved."}{" "}
              · Powered by <Link href="/admin">blog_wwyy</Link>
              {days ? <span> · 已运行 {days} 天</span> : null}
              {site.site.icp_number ? (
                <span>
                  {" "}
                  ·{" "}
                  <a
                    href="https://beian.miit.gov.cn/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {site.site.icp_number}
                  </a>
                </span>
              ) : null}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
