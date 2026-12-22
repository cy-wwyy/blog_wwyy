import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "https://weiyun.xin";
const ALBUM_PATH = process.env.ALBUM_PATH ?? "/albums/album-591a5f";
const MOBILE = process.env.MOBILE !== "0";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext(
  MOBILE
    ? {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        ignoreHTTPSErrors: true,
      }
    : {
        viewport: { width: 1440, height: 900 },
        ignoreHTTPSErrors: true,
      }
);
const page = await context.newPage();
const requests = new Map();
const consoleErrors = [];
const pageErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => pageErrors.push(String(err)));
page.on("request", (req) => {
  requests.set(req, { url: req.url(), type: req.resourceType(), start: Date.now(), status: null, size: null });
});
page.on("response", async (res) => {
  const entry = requests.get(res.request());
  if (!entry) return;
  entry.status = res.status();
  const len = res.headers()["content-length"];
  entry.size = len ? Number(len) : null;
  entry.end = Date.now();
  entry.contentType = res.headers()["content-type"];
});
page.on("requestfailed", (req) => {
  const entry = requests.get(req);
  if (entry) entry.failed = req.failure()?.errorText;
});

const t0 = Date.now();
const response = await page.goto(`${BASE}${ALBUM_PATH}`, { waitUntil: "domcontentloaded", timeout: 60000 });
const domContentLoaded = Date.now() - t0;
console.log("status", response?.status(), "domContentLoaded(ms)", domContentLoaded);

const snapshot = async (label) => {
  const state = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("/api/v1/media/"))
      .map((r) => ({
        name: r.name.split("/").pop(),
        kind: r.name.includes("/thumbnails/") ? "thumb" : "orig",
        start: Math.round(r.startTime),
        end: Math.round(r.responseEnd),
        duration: Math.round(r.duration),
        transfer: r.transferSize,
        decoded: r.decodedBodySize,
      }));
    const figs = Array.from(document.querySelectorAll("figure.album-photo"));
    const imgs = Array.from(document.querySelectorAll("figure.album-photo img"));
    const loadedImgs = imgs.filter((img) => img.complete && img.naturalWidth > 0);
    const columns = Array.from(document.querySelectorAll(".album-gallery__column")).map((col) =>
      col.querySelectorAll("figure.album-photo").length
    );
    const gallery = document.querySelector(".album-gallery");
    return {
      nav: nav
        ? {
            ttfb: Math.round(nav.responseStart),
            domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
            loadEvent: Math.round(nav.loadEventEnd),
            duration: Math.round(nav.duration),
            transfer: nav.transferSize,
          }
        : null,
      figureCount: figs.length,
      imgCount: imgs.length,
      loadedImgCount: loadedImgs.length,
      columnCounts: columns,
      galleryHeight: gallery ? Math.round(gallery.getBoundingClientRect().height) : null,
      scrollHeight: document.documentElement.scrollHeight,
      scrollY: Math.round(window.scrollY),
      pendingSkeleton: Boolean(document.querySelector(".album-gallery--pending")),
      mediaResources: resources,
      mediaResourceCount: resources.length,
      mediaTransferKB: Math.round(resources.reduce((s, r) => s + (r.transfer || 0), 0) / 1024),
    };
  });
  console.log(`\n=== ${label} ===`);
  console.log(JSON.stringify(state, null, 2));
};

await page.waitForTimeout(6000);
await snapshot("after 6s initial");

// Screenshot
await page.screenshot({ path: MOBILE ? "/tmp/album-mobile-initial.png" : "/tmp/album-desktop-initial.png" });

// Scroll down a bit and see what loads
await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.5));
await page.waitForTimeout(3000);
await snapshot("after scroll +1.5 viewport");

await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2));
await page.waitForTimeout(3000);
await snapshot("after scroll +2 viewport");

await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await page.waitForTimeout(4000);
await snapshot("after scroll to bottom");

const allEntries = Array.from(requests.values());
const mediaReqs = allEntries.filter((r) => r.url.includes("/api/v1/media/"));
const summary = {
  totalRequests: allEntries.length,
  mediaRequests: mediaReqs.length,
  thumbRequests: mediaReqs.filter((r) => r.url.includes("/thumbnails/")).length,
  origRequests: mediaReqs.filter((r) => r.url.includes("/files/")).length,
  failed: allEntries.filter((r) => r.failed || (r.status && r.status >= 400)).map((r) => ({ url: r.url, status: r.status, failed: r.failed })),
  mediaBytesKB: Math.round(mediaReqs.reduce((s, r) => s + (r.size || 0), 0) / 1024),
  nonMediaRequests: allEntries
    .filter((r) => !r.url.includes("/api/v1/media/"))
    .map((r) => ({ url: r.url.replace(BASE, ""), type: r.type, status: r.status, size: r.size })),
  consoleErrors,
  pageErrors,
};
console.log("\n=== request summary ===");
console.log(JSON.stringify(summary, null, 2));
await browser.close();
