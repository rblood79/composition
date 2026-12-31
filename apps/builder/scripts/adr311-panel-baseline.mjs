// ADR-311 G0 · G6 — the Components panel's cost on a production dist: opening it and searching.
// It records the scroll size of the list, not the cost of scrolling.
// The same script runs before (G0) and after (G6) the illustration cards.
//
//   node apps/builder/scripts/adr311-panel-baseline.mjs --dist <dir> --auth <session.json> --out <json> [--port 5391] [--rounds 30]
//
// Conditions: headless Chrome · DPR 1 · 1440×900 · a new empty project · CPU ×1 and ×4 (each its own
// context). A sample is the time from the input to the second frame after it, and the long tasks in it.
import { writeFileSync } from "node:fs";
import { cpus, loadavg } from "node:os";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { serveHarnessDist } from "./perfDist.mjs";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? fallback : process.argv[at + 1];
};
const rounds = Number(arg("rounds", "30"));
const quantile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b);
  return +sorted[
    Math.min(sorted.length - 1, Math.floor(sorted.length * q))
  ].toFixed(1);
};
const summary = (samples) => ({
  n: samples.length,
  p50: quantile(
    samples.map((s) => s.ms),
    0.5,
  ),
  p95: quantile(
    samples.map((s) => s.ms),
    0.95,
  ),
  max: quantile(
    samples.map((s) => s.ms),
    1,
  ),
  longestTask: quantile(
    samples.map((s) => s.task),
    1,
  ),
});

const server = await serveHarnessDist(arg("dist"), Number(arg("port", "5391")));
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const result = {
  measuredAt: new Date().toISOString(),
  machine: { cpu: cpus()[0].model, load: loadavg()[0] },
  browser: browser.version(),
  rounds,
  arms: {},
};
try {
  for (const rate of [1, 4]) {
    const context = await browser.newContext({
      storageState: loadStorageState(arg("auth"), new URL(server.url).origin),
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(`${server.url}/dashboard`, { waitUntil: "networkidle" });
    await page.locator("button.dashboard-create-button").first().click();
    await page.locator(".project-create-input").fill("adr311-baseline");
    await page.locator(".project-create-input").press("Enter");
    await page.waitForURL(/\/builder\/[^/?]+$/, { timeout: 60_000 });
    await page.waitForSelector('[data-testid="skia-canvas-unified"]', {
      timeout: 60_000,
    });
    await page.waitForTimeout(2000);
    const toggle = page
      .locator('.panel-toggle-rail button[aria-label="Components" i]')
      .first();
    if ((await toggle.getAttribute("aria-pressed")) === "true")
      await toggle.click();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    await page.evaluate(() => {
      window.__tasks = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          window.__tasks.push(entry.duration);
      }).observe({ type: "longtask" });
      window.__timed = async (act) => {
        window.__tasks.length = 0;
        const from = performance.now();
        act();
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        );
        const ms = performance.now() - from;
        await new Promise((done) => setTimeout(done, 60));
        return { ms, task: Math.max(0, ...window.__tasks) };
      };
    });
    const press = () =>
      page.evaluate(() =>
        window.__timed(() =>
          document
            .querySelector(
              '.panel-toggle-rail button[aria-label="Components" i]',
            )
            .click(),
        ),
      );
    const open = [];
    let first;
    for (let round = 0; round <= rounds; round += 1) {
      const sample = await press();
      if (round === 0) first = sample;
      else open.push(sample);
      if (round < rounds) await press();
    }
    const panel = page.locator('[data-panel="components"]').first();
    await panel.waitFor({ timeout: 10_000 });
    const type = (text) =>
      page.evaluate(
        (value) =>
          window.__timed(() => {
            const input = document.querySelector(
              '[data-panel="components"] input',
            );
            Object.getOwnPropertyDescriptor(
              HTMLInputElement.prototype,
              "value",
            ).set.call(input, value);
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }),
        text,
      );
    const search = [];
    for (let round = 0; round < rounds; round += 1) {
      search.push(await type(round % 2 ? "bar" : "button"));
      await type("");
    }
    const shape = await panel.evaluate((element) => {
      const scroller = [element, ...element.querySelectorAll("*")].find(
        (node) =>
          node.scrollHeight > node.clientHeight + 200 &&
          getComputedStyle(node).overflowY !== "visible",
      );
      return {
        width: element.getBoundingClientRect().width,
        buttons: element.querySelectorAll("button").length,
        svgElements: element.querySelectorAll("svg *").length,
        scrollHeight: scroller?.scrollHeight,
        clientHeight: scroller?.clientHeight,
        visibility: document.visibilityState,
      };
    });
    result.arms[`cpu${rate}`] = {
      firstOpen: first,
      open: summary(open),
      search: summary(search),
      panel: shape,
      errors,
    };
    if (rate === 1)
      await page.screenshot({ path: arg("out").replace(/\.json$/, ".png") });
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(arg("out"), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 1));
