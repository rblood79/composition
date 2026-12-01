#!/usr/bin/env node
// Chart Venn 영역 글자 · 전체 표시 · 빗금 · hover 흐리기 · 고정 모양 배치 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」
//   4단계 D4b, headed Chrome).
//   1. Components 패널에서 Venn 을 넣는다
//   2. Design 패널 — 「Venn Layout」 · 「Area Label」 · 「All Labels」 · 「Fill Pattern」 · 「Glow」 칸
//   3. Venn Layout Fixed Shapes · Area Label Set Names · Fill Pattern Stripes · All Labels (교집합 글자)
//   4. Canvas 를 찍는다 (3-canvas.png)
//   5. Publish
//      a. 집합 모양 3 개 (같은 크기 원 — 크기와 무관한 틀)
//      b. 영역 글자에 집합 이름 (「Email」 · 「Chat」 · 「Phone」 · 「|」 가 든 교집합 줄)
//      c. 모양 칠이 빗금 (pattern url)
//      d. 「Chat」 영역을 가리키면 흐린 요소가 생기고 (opacity 0.3), 벗어나면 돌아온다
//   6. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d4b-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d4b-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1800)}\n`,
  );
};

const state = loadStorageState(
  `${REPO}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz d4b live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit2");
    await page.waitForTimeout(500);
  }
  const charts = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()]
        .filter((r) => ws.root.typeOf(r) === "Chart")
        .map((r) => ({ id: r.id, sourceId: r.sourceId, props: r.props }));
    });
  {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill("venn");
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: /^Venn Diagram( Chart)?$/i })
      .first()
      .click();
    await page.waitForFunction(
      (n) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        return (
          [...ws.root.domInputs.values()].filter(
            (r) => ws.root.typeOf(r) === "Chart",
          ).length > n
        );
      },
      before,
      { timeout: 20000 },
    );
  }
  const list = await charts();
  const vn = list.find((c) => c.props.chartType === "venn");
  record("1. Components panel → venn", !!vn, {
    types: list.map((c) => c.props.chartType),
  });

  const setProps = (sourceId, values) =>
    page.evaluate(
      ([id, v]) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(v).map(([k, val]) => [
                k,
                { kind: "set", value: val },
              ]),
            ),
          }),
        );
      },
      [sourceId, values],
    );

  const openDesign = async (id) => {
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      id,
    );
    const chartTypeShown = () =>
      page
        .getByText(/^Chart type$/i)
        .first()
        .isVisible()
        .catch(() => false);
    if (!(await chartTypeShown())) {
      await page.evaluate(() => document.activeElement?.blur());
      await page.keyboard.press("Alt+Digit5");
      await page.waitForTimeout(1200);
    }
    await page.waitForTimeout(600);
  };
  const shown = async (label) =>
    page
      .getByText(new RegExp(`^${label.replace(/[()%]/g, "\\$&")}$`))
      .first()
      .isVisible()
      .catch(() => false);

  await openDesign(vn.id);
  const p2 = {};
  for (const label of [
    "Venn Layout",
    "Area Label",
    "All Labels",
    "Fill Pattern",
    "Glow",
  ])
    p2[label] = await shown(label);
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  record(
    "2. Design panel — Venn Layout · Area Label · All Labels · Fill Pattern · Glow",
    Object.values(p2).every(Boolean),
    p2,
  );

  await setProps(vn.sourceId, {
    vennLayout: "fixed",
    vennLabel: "sets",
    fillPattern: "stripes",
    // 고정 틀의 교집합 영역은 큰 호가 없어 (reaviz `VennLabel`) 전체 표시를 켜야 글자가 난다.
    displayAllLabels: true,
  });
  const after = (await charts()).find((c) => c.props.chartType === "venn");
  record(
    "3. record carries vennLayout fixed · vennLabel sets · stripes",
    after.props.vennLayout === "fixed" &&
      after.props.vennLabel === "sets" &&
      after.props.fillPattern === "stripes",
    {
      vennLayout: after.props.vennLayout,
      vennLabel: after.props.vennLabel,
      fillPattern: after.props.fillPattern,
    },
  );

  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.bringToFront();
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForFunction(
    () => document.querySelector('[data-chart-family="venn"]'),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="venn"]');
    const shapes = [...layer.querySelectorAll("path[data-chart-focus]")]
      .filter((p) => (p.getAttribute("fill") ?? "").startsWith("url("))
      .map((p) => {
        const b = p.getBBox();
        return {
          w: Math.round(b.width * 10) / 10,
          fill: p.getAttribute("fill"),
        };
      });
    const texts = [...layer.querySelectorAll("text")].map((t) => t.textContent);
    return { shapes, texts };
  });
  record(
    "5a. three set shapes of the same size (fixed template)",
    dom.shapes.length === 3 && new Set(dom.shapes.map((s) => s.w)).size === 1,
    { shapes: dom.shapes },
  );
  record(
    "5b. area labels are set names",
    ["Email", "Chat", "Phone"].every((n) => dom.texts.includes(n)) &&
      dom.texts.some((t) => t.includes("|")),
    { texts: dom.texts },
  );
  const patterned = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="venn"]');
    return [...layer.querySelectorAll("pattern")].length;
  });
  record("5c. set shapes are striped (pattern defs)", patterned > 0, {
    patterned,
  });
  const at = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="venn"]');
    const t = [...layer.querySelectorAll("text")].filter(
      (x) => x.textContent === "Chat",
    );
    // 영역 글자 (값 글자 role) 와 집합 이름 글자가 같은 글자 — 둘 다 「Chat」 만의 영역 쪽이다. 마지막 것 = 영역 글자.
    const r = t[t.length - 1].getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await pub.mouse.move(at.x, at.y);
  await pub.waitForTimeout(600);
  const dimmed = await pub.evaluate(() =>
    [...document.querySelectorAll("[data-chart-dim]")].map((e) =>
      Number(getComputedStyle(e).opacity),
    ),
  );
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(600);
  const restored = await pub.evaluate(
    () => document.querySelectorAll("[data-chart-dim]").length,
  );
  record(
    "5d. hovering Chat dims the others (0.3), leaving restores",
    dimmed.length > 0 &&
      dimmed.every((o) => Math.abs(o - 0.3) < 0.02) &&
      restored === 0,
    { dimmed, restored },
  );

  // 6. Publish 차트를 잘라 둔다.
  const cdp = await context.newCDPSession(pub);
  const els = pub.locator(".react-aria-Chart");
  for (let n = 0; n < (await els.count()); n++) {
    const el = els.nth(n);
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...b, scale: 1 },
    });
    writeFileSync(
      `${OUT}/4-publish-${n}.png`,
      Buffer.from(shot.data, "base64"),
    );
  }
  record("7. page errors 0", errors.length === 0, { errors });
} catch (e) {
  record("harness", false, { error: String(e?.stack ?? e) });
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}
