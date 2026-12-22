import Link from "next/link";
import type { CSSProperties } from "react";

import { runningDays } from "@/lib/format";
import { translate, type TranslationKey } from "@/lib/i18n/dictionaries";
import type { ThemeShellProps } from "@/themes/types";

import { HarmonyNav } from "./HarmonyNav";

export function HarmonyShell({
  site,
  locale,
  categories,
  authenticated,
  children,
}: ThemeShellProps) {
  const year = new Date().getFullYear();
  const days = runningDays(site.site.site_started_at);
  const t = (key: TranslationKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  const tokenStyle = Object.fromEntries(
    Object.entries(site.appearance.tokens?.harmony ?? {}).filter(([key]) =>
      key.startsWith("--")
    )
  ) as CSSProperties;
  return (
    <div className="theme-harmony" style={tokenStyle}>
      <HarmonyNav site={site} categories={categories} authenticated={authenticated} />
      <div className="hm-shell-main">
        <div className="hm-header-spacer" />
        <main className="hm-container">{children}</main>
        <footer className="hm-footer">
          <div className="hm-footer__inner">
            <div className="hm-footer__copy">
              © {year} {site.site.title}. {site.site.footer_text || "All rights reserved."}{" "}
              · {t("footer.poweredBy")} <Link href="/admin">blog_wwyy</Link>
              {days ? <span> · {t("footer.runningDays", { days })}</span> : null}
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
