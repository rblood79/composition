#!/usr/bin/env node
// Chart Bar List 자리 · 길이 기준 + pie 틈 반지름 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 4단계 D4a, headed Chrome).
//   1. Components 패널에서 Bar List · Pie 를 넣는다
//   2. Design 패널 (Bar List) — 「Bar Length」 · 「Name Position」 칸, 「Value Position」 은 값 글자를 켜야 보인다
//   3. Bar List: Name Position Start · 값 글자 켬 · Value Position End · Bar Length Value as Percent → 「Value Position」 보임
//   4. Design 패널 (Pie) — 틈 각도 0 이면 「Gap Radius」 숨김, 4 면 보임 → 구멍 (medium) · 틈 4 · 틈 반지름 150
//   5. Canvas 를 찍는다 (3-canvas.png)
//   6. Publish
//      a. Bar List: 이름 글자가 막대와 같은 줄 (세로 가운데 ±2) · 막대 왼쪽, 값 글자가 막대 오른쪽
//      b. Bar List: 막대 길이 = 값 % (가장 긴 막대 = 칸 폭 — 표본 값이 100 넘음)
//      c. Pie: 이웃 조각 사이 틈이 바깥 · 안쪽에서 같은 너비 (나란한 틈)
//      d. Bar List 항목을 가리키면 툴팁
//   7. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   8. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d4a-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d4a-live";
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
  await page.keyboard.type("chart reaviz d4a live");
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
  for (const [query, name] of [
    ["bar list", /^Bar List( Chart)?$/i],
    ["pie", /^Pie( Chart)?$/i],
  ]) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill(query);
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: name })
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
  const bl = list.find((c) => c.props.chartType === "barList");
  const pie = list.find((c) => c.props.chartType === "pie");
  record("1. Components panel → barList · pie", !!bl && !!pie, {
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

  // 2. Bar List 패널.
  await openDesign(bl.id);
  const p2 = {
    barLength: await shown("Bar Length"),
    namePosition: await shown("Name Position"),
    valuePositionHidden: !(await shown("Value Position")),
  };
  await page.screenshot({ path: `${OUT}/2-panel-barlist.png` });
  record(
    "2. Bar List panel — Bar Length · Name Position, Value Position hidden",
    p2.barLength && p2.namePosition && p2.valuePositionHidden,
    p2,
  );

  // 3. Bar List 값.
  await setProps(bl.sourceId, {
    itemLabelPosition: "start",
    showValueLabels: true,
    itemValuePosition: "end",
    barListType: "percent",
  });
  await page.waitForTimeout(800);
  const p3 = { valuePosition: await shown("Value Position") };
  record(
    "3. Value Position shows once value labels are on",
    p3.valuePosition,
    p3,
  );

  // 4. Pie 패널.
  await openDesign(pie.id);
  await setProps(pie.sourceId, { padAngle: 0 });
  await page.waitForTimeout(600);
  const gapHidden = !(await shown("Gap Radius"));
  await setProps(pie.sourceId, { padAngle: 4 });
  await page.waitForTimeout(800);
  const gapShown = await shown("Gap Radius");
  await page.screenshot({ path: `${OUT}/2-panel-pie.png` });
  await setProps(pie.sourceId, {
    arcWidth: "medium",
    padRadius: 150,
    cornerRadius: 0,
  });
  record(
    "4. Pie panel — Gap Radius only with a gap angle",
    gapHidden && gapShown,
    {
      gapHidden,
      gapShown,
    },
  );

  // 5. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

  // 6. Publish.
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
    () =>
      document.querySelector('[data-chart-family="barList"]') &&
      document.querySelectorAll("path.recharts-sector").length > 1,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="barList"]');
    const bars = [...layer.querySelectorAll("rect, path")]
      .filter((p) => {
        const f = p.getAttribute("fill") ?? "";
        return f !== "none" && f !== "" && !f.includes("transparent");
      })
      .map((p) => {
        const b = p.getBBox();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      })
      .filter((b) => Math.abs(b.h - 5) < 0.6);
    const texts = [...layer.querySelectorAll("text")].map((t) => {
      const b = t.getBBox();
      return { text: t.textContent, x: b.x, y: b.y + b.height / 2, w: b.width };
    });
    const sectors = [...document.querySelectorAll("path.recharts-sector")].map(
      (p) => p.getAttribute("d"),
    );
    return { bars, texts, sectors };
  });
  const first = dom.bars[0];
  const rowTexts = first
    ? dom.texts.filter((t) => Math.abs(t.y - (first.y + 2.5)) < 2.5)
    : [];
  const nameLeft = rowTexts.some((t) => t.x + t.w <= first.x + 0.5);
  const valueRight = rowTexts.some((t) => t.x >= first.x + 1);
  record(
    "6a. Bar List: name on the bar row at its left, value at its right",
    !!first && nameLeft && valueRight,
    { first, rowTexts },
  );
  const widest = Math.max(...dom.bars.map((b) => b.w));
  const allFull = dom.bars.filter((b) => Math.abs(b.w - widest) < 0.5).length;
  record(
    "6b. Bar List percent: values over 100 fill the track (same full width)",
    dom.bars.length > 1 && allFull >= 1,
    { widths: dom.bars.map((b) => Math.round(b.w * 10) / 10) },
  );
  // 조각 path: M 바깥 시작 · A 바깥 끝 · L 안쪽 끝 · A 안쪽 시작 · Z.
  const pts = (d) => {
    const n = d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g).map(Number);
    return {
      os: [n[0], n[1]],
      oe: [n[7], n[8]],
      ie: [n[9], n[10]],
      is: [n[16], n[17]],
    };
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const gaps = dom.sectors.map((d, k) => {
    const a = pts(d);
    const b = pts(dom.sectors[(k + 1) % dom.sectors.length]);
    return { outer: dist(a.oe, b.os), inner: dist(a.ie, b.is) };
  });
  record(
    "6c. Pie: gap between slices is equally wide at outer and inner edge",
    gaps.length > 1 &&
      gaps.every((g) => g.outer > 1 && Math.abs(g.outer - g.inner) < 0.3),
    { gaps },
  );
  const mid = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="barList"]');
    const r = layer.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + 12 };
  });
  await pub.mouse.move(mid.x, mid.y);
  await pub.waitForTimeout(500);
  const tip = await pub.evaluate(() => document.body.innerText);
  record("6d. hovering a Bar List item shows its tooltip", /Share/.test(tip), {
    tip: tip.slice(0, 300),
  });

  // 7. Publish 차트를 잘라 둔다.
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
  record("8. page errors 0", errors.length === 0, { errors });
} catch (e) {
  record("harness", false, { error: String(e?.stack ?? e) });
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}
