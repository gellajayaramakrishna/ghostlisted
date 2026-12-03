// Usage: npm run start (port 3000), then: node scripts/screenshots.mjs [baseUrl]
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const out = "docs/screenshots";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await desktop.goto(base, { waitUntil: "networkidle" });
  await desktop.waitForTimeout(800);
  await desktop.screenshot({ path: `${out}/home-desktop.png` });

  const mobile = await browser.newPage({ viewport: { width: 375, height: 812 } });
  await mobile.goto(base, { waitUntil: "networkidle" });
  await mobile.waitForTimeout(800);
  await mobile.screenshot({ path: `${out}/home-mobile.png` });

  // Open a ghost's drawer.
  const ghost = desktop.locator('article[data-state="GHOST"] button.card-link').first();
  if ((await ghost.count()) === 0) throw new Error("No GHOST card found on the page");
  await ghost.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await ghost.dispatchEvent("click");
  await desktop.locator('[role="dialog"]').waitFor();
  await desktop.waitForTimeout(800);
  await desktop.screenshot({ path: `${out}/ghost-drawer.png` });
} finally {
  await browser.close();
}
