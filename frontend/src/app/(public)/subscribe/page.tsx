import type { Metadata } from "next";

import { SubscribeForm } from "@/components/public/subscribe-form";
import { getSiteConfig } from "@/lib/public-api";

export const metadata: Metadata = { title: "邮件订阅" };

export const instant = false;

export default async function SubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const site = await getSiteConfig();
  return (
    <main className="subscribe-shell">
      {site.site.subscription_enabled ? (
        <SubscribeForm status={status} />
      ) : (
        <div className="subscribe-page">
          <div className="subscribe-header">
            <h1 className="subscribe-title">邮件订阅</h1>
            <p className="subscribe-desc">站长暂未开启邮件订阅。</p>
          </div>
        </div>
      )}
    </main>
  );
}
