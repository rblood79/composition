#!/usr/bin/env node
// Chart gauge 자유 각도 · 여러 게이지 · 아래 이름표 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 4단계 D4d, headed Chrome).
//   1. Components 패널에서 Gauge 를 넣는다
//   2. Design 패널 — Collection 에 「Category」 칸, Ring 이면 「Start Angle」 숨김 → Custom Angle 이면 보임
//   3. 모양 Custom Angle 240° → 120° · 범주 셋 (North · South · West) 행
//   4. Canvas 를 찍는다 (3-canvas.png)
//   5. Publish
//      a. 게이지 셋 (트랙 셋) · 가운데 숫자 72 · 45 · 88
//      b. 아래 이름 North · South · West 가 각 게이지 아래 (이름 y > 숫자 y), 왼쪽에서 오른쪽으로
//      c. 끝 글자 0 · 100 (Custom Angle — 한 바퀴가 아니다)
//      d. 첫 게이지를 가리키면 툴팁 제목 North
//   6. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d4d-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d4d-live";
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
  await page.keyboard.type("chart reaviz d4d live");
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
    await search.fill("gauge");
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: /^Gauge( Chart)?$/i })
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
  const gg = list.find((c) => c.props.chartType === "gauge");
  record("1. Components panel → gauge", !!gg, {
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
  const panelHas = (label) =>
    page
      .locator('.panel-wrapper[data-panel="properties"]')
      .getByText(new RegExp(`^${label.replace(/[()%]/g, "\\$&")}$`, "i"))
      .count()
      .then((n) => n > 0);

  await openDesign(gg.id);
  const p2 = {
    category: await panelHas("Category"),
    angleHiddenOnRing: !(await panelHas("Start Angle (deg)")),
  };
  await setProps(gg.sourceId, { shape: "custom" });
  await page.waitForTimeout(800);
  p2.angleShownOnCustom = await panelHas("Start Angle (deg)");
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  record(
    "2. Design panel — Category field, Start Angle only on Custom Angle",
    Object.values(p2).every(Boolean),
    p2,
  );

  await setProps(gg.sourceId, {
    startAngle: 240,
    endAngle: 120,
    data: [
      { category: "North", value: 72, goal: 80 },
      { category: "South", value: 45, goal: 60 },
      { category: "West", value: 88, goal: 75 },
    ],
  });
  const after = (await charts()).find((c) => c.id === gg.id);
  record(
    "3. record carries custom angles and three category rows",
    after.props.shape === "custom" &&
      after.props.endAngle === 120 &&
      Array.isArray(after.props.data) &&
      after.props.data.length === 3,
    { shape: after.props.shape, endAngle: after.props.endAngle },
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
    () => document.querySelector('[data-chart-family="gauge"]'),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2500);
  const dom = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="gauge"]');
    const texts = [...layer.querySelectorAll("text")].map((t) => {
      const b = t.getBoundingClientRect();
      return {
        text: t.textContent,
        x: b.x + b.width / 2,
        y: b.y + b.height / 2,
      };
    });
    const tracks = [...layer.querySelectorAll("path")].filter((p) =>
      (p.getAttribute("fill") ?? "").includes("grid"),
    ).length;
    return { texts, tracks };
  });
  const find = (t) => dom.texts.find((x) => x.text === t);
  const nums = ["72", "45", "88"].map(find);
  const labels = ["North", "South", "West"].map(find);
  record(
    "5a. three gauges with 72 · 45 · 88 in the middle",
    dom.tracks === 3 && nums.every(Boolean),
    { tracks: dom.tracks, nums },
  );
  record(
    "5b. names below each gauge, left to right",
    labels.every(Boolean) &&
      labels.every((l, i) => l.y > nums[i].y) &&
      labels[0].x < labels[1].x &&
      labels[1].x < labels[2].x,
    { labels },
  );
  record(
    "5c. end labels 0 · 100 (custom angle is not a full ring)",
    dom.texts.filter((t) => t.text === "0").length >= 3 &&
      dom.texts.filter((t) => t.text === "100").length >= 3,
    {
      zeros: dom.texts.filter((t) => t.text === "0").length,
      hundreds: dom.texts.filter((t) => t.text === "100").length,
    },
  );
  // 히트 = 값 호 — 첫 게이지 값 호 (accent 칠) 의 위 끝 바로 안쪽 (240° → 120° 호는 12 시를 지난다).
  const onArc = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="gauge"]');
    const arcs = [...layer.querySelectorAll("path")]
      .filter((p) => (p.getAttribute("fill") ?? "").includes("accent"))
      .map((p) => p.getBoundingClientRect())
      .sort((a, b) => a.x - b.x);
    const r = arcs[0];
    return { x: r.x + r.width / 2, y: r.y + 2 };
  });
  await pub.mouse.move(onArc.x, onArc.y);
  await pub.waitForTimeout(600);
  const tip = await pub.evaluate(() => document.body.innerText);
  await pub.mouse.move(2, 2);
  record(
    "5d. hovering the first gauge shows North (no repeated centre caption)",
    /North[\s\S]*Current/.test(tip) && !tip.includes("Goal reached"),
    { onArc, tip: tip.slice(0, 200) },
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
