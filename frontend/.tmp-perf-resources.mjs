import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "https://weiyun.xin";
const PATH = process.env.ALBUM_PATH ?? "/albums/album-591a5f";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  ignoreHTTPSErrors: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
});
const page = await context.newPage();
const t0 = Date.now();
await page.goto(`${BASE}${PATH}`, { waitUntil: "commit", timeout: 60000 });
console.log("commit ms", Date.now() - t0);
for (const ms of [2000, 5000, 10000, 15000, 20000]) {
  await page.waitForTimeout(ms - (Date.now() - t0));
  const info = await page.evaluate(() => ({
    readyState: document.readyState,
    figs: document.querySelectorAll("figure.album-photo").length,
    pending: Boolean(document.querySelector(".album-gallery--pending")),
    bodyTextLen: document.body?.innerText?.length ?? 0,
  }));
  console.log(`t=${ms}ms`, JSON.stringify(info));
  if (ms === 10000) {
    await page.screenshot({ path: "/tmp/album-mobile-10s.png" });
  }
}
await page.waitForTimeout(3000);
const timings = await page.evaluate(() => {
  const nav = performance.getEntriesByType("navigation")[0];
  const resources = performance.getEntriesByType("resource");
  const summarize = (r) => ({
    name: r.name.replace(location.origin, ""),
    kind: r.initiatorType,
    start: Math.round(r.startTime),
    end: Math.round(r.responseEnd),
    duration: Math.round(r.duration),
    transfer: r.transferSize,
    decoded: r.decodedBodySize,
    wait: Math.round(r.requestStart - r.startTime),
    ttfb: Math.round(r.responseStart - r.requestStart),
    download: Math.round(r.responseEnd - r.responseStart),
  });
  const scripts = resources.filter((r) => r.initiatorType === "script" || r.name.endsWith(".js")).map(summarize);
  const css = resources.filter((r) => r.name.endsWith(".css")).map(summarize);
  const images = resources.filter((r) => r.name.includes("/api/v1/media/")).map(summarize);
  return {
    nav: nav
      ? {
          dns: Math.round(nav.domainLookupEnd - nav.domainLookupStart),
          tcp: Math.round(nav.connectEnd - nav.connectStart),
          tls: Math.round(nav.secureConnectionStart ? nav.connectEnd - nav.secureConnectionStart : 0),
          requestStart: Math.round(nav.requestStart),
          responseStart: Math.round(nav.responseStart),
          responseEnd: Math.round(nav.responseEnd),
          domInteractive: Math.round(nav.domInteractive),
          domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
          loadEvent: Math.round(nav.loadEventEnd),
          transfer: nav.transferSize,
        }
      : null,
    scripts: scripts.sort((a, b) => a.end - b.end),
    css: css.sort((a, b) => a.end - b.end),
    images: images.sort((a, b) => a.end - b.end),
    scriptCount: scripts.length,
    scriptTransferKB: Math.round(scripts.reduce((s, r) => s + (r.transfer || 0), 0) / 1024),
    imageCount: images.length,
    imageTransferKB: Math.round(images.reduce((s, r) => s + (r.transfer || 0), 0) / 1024),
  };
});
console.log(JSON.stringify(timings, null, 2));
await page.screenshot({ path: "/tmp/album-mobile-after23s.png" });
await browser.close();
