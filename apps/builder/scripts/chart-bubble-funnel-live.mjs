#!/usr/bin/env node
// Chart bubble · funnel live — reaviz BubbleChart · FunnelChart 로 옮김 (사용자 2026-12-01, headed Chrome).
//   1. Components 패널에서 「Bubble」 · 「Funnel」 을 눌러 넣는다 — 새 차트가 bubble (정렬 none) · funnel (모양 area) 이고
//      Canvas 에 그려진다 (capture 1-canvas.png)
//   2. Publish bubble — 원 10 개 (항목마다 하나) · 원끼리 겹치지 않음 · 원 안 이름
//   3. Publish bubble — 가장 큰 원을 가리키면 그 원만 밝아지고 포인터 아래 맨 위 그림이 그 원, 원 밖 모서리는 대상 없음
//   4. Publish funnel — 가로 깔때기: 열 조각 4 · 같은 가로 gradient · 경계 세로선 3 (2px) · 값 글자 두 배
//   5. Publish funnel — 둘째 열을 가리키면 그 조각만 밝아지고, 마지막 열 위 (칠 없는 자리) 는 대상 없음
//   6. Publish funnel — 첫 열 글자색 = 칠 위 검정 · 흰색 중 하나 (그 자리 칠과 대비 4.5 이상)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-bubble-funnel-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-bubble-funnel-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1400)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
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
  await page.keyboard.type("chart bubble funnel live");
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
        .map((r) => ({
          id: r.id,
          chartType: r.props.chartType,
          sort: r.props.sort,
          shape: r.props.shape,
          rows: Array.isArray(r.props.data) ? r.props.data.length : 0,
        }));
    });
  const add = async (query, name) => {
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
  };
  await add("bubble", /Bubble|버블/);
  await add("funnel", /Funnel|퍼널/);
  await add("funnel", /Funnel|퍼널/);
  // 셋째 funnel — reaviz `variant: "layered"` · `interpolation: "step"` · `position: "top"` 에 대응하는 prop.
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const funnels = [...ws.root.domInputs.values()].filter(
      (r) => ws.root.typeOf(r) === "Chart" && r.props.chartType === "funnel",
    );
    const set = (value) => ({ kind: "set", value });
    ws.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id: funnels.at(-1).sourceId }],
        props: {
          shape: set("layered"),
          curve: set("step"),
          stageLabelPosition: set("top"),
        },
      }),
    );
    // bubble · 셋째 funnel 에 glow (reaviz `glow`) — Publish 에서 선 없는 칠에도 번짐이 걸리는지 (Codex 판독 2026-12-01).
    const bubble = [...ws.root.domInputs.values()].find(
      (r) => ws.root.typeOf(r) === "Chart" && r.props.chartType === "bubble",
    );
    ws.execute(
      h.commands.setFields({
        targets: [
          { kind: "node", id: bubble.sourceId },
          { kind: "node", id: funnels.at(-1).sourceId },
        ],
        props: { glow: set(true) },
      }),
    );
  });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  // 둘째 차트 (funnel) 는 첫 차트 아래 — Canvas 를 휠로 내려 찍는다 (builder 휠 350 ≈ 화면 700 px, 66 %).
  await page.mouse.move(800, 500);
  await page.mouse.wheel(0, 360);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/1b-canvas-funnel.png` });
  const made = await charts();
  const geometry = await page.evaluate(
    (ids) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return ids.map((id) => ws.root.getGeometry([id]).get(id));
    },
    made.map((c) => c.id),
  );
  record(
    "1. Components panel → Bubble · Funnel insert as bubble (sort none) · funnel (shape area) with sample rows and draw on Canvas (1-canvas.png)",
    made.length === 3 &&
      made[0].chartType === "bubble" &&
      made[0].sort === "none" &&
      made[0].rows > 0 &&
      made[1].chartType === "funnel" &&
      made[1].shape === "area" &&
      geometry.every((g) => g?.width > 0) &&
      errors.length === 0,
    { made, geometry },
  );

  // 1c. Properties 패널 — reaviz 프로퍼티에 대응하는 칸이 그 종류에 보인다.
  const panelText = async (id) => {
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      id,
    );
    await page.waitForTimeout(800);
    // Design 패널이 닫혀 있으면 연다 — 판정은 모든 Chart 에 있는 「Chart type」 칸 (모양에 따라 숨는 칸으로 보면 열린
    //   패널을 닫는다).
    if (
      !(await page
        .getByText(/^Chart type$/i)
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      await page.keyboard.press("Alt+Digit5");
      await page.waitForTimeout(800);
    }
    return page.evaluate(() => document.body.innerText);
  };
  const funnelPanel = await panelText(made[1].id);
  writeFileSync(`${OUT}/1c-panel-funnel.txt`, funnelPanel);
  await page.screenshot({ path: `${OUT}/1c-panel-funnel.png` });
  // Bar 모양으로 바꾸면 깔때기 전용 칸 (Label position · Curve · Value labels) 이 숨고 Glow 는 남는다 — 확인 뒤 되돌린다.
  const setShape = (id, shape) =>
    page.evaluate(
      ([rid, value]) => {
        const h = window.__COMPOSITION_CATALOG__;
        const ws = h.workspace;
        const record = ws.root.domInputs.get(rid);
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: record.sourceId }],
            props: { shape: { kind: "set", value } },
          }),
        );
      },
      [id, shape],
    );
  await setShape(made[1].id, "bar");
  const barPanel = await panelText(made[1].id);
  await page.screenshot({ path: `${OUT}/1e-panel-funnel-bar.png` });
  await setShape(made[1].id, "area");
  // 칸 이름은 대소문자 그대로 — Overrides 목록이 prop 이름 (`curve` · `showValueLabels`) 을 소문자로 싣는다.
  const barShown = ["Label position", "Curve", "Value labels"].filter((l) =>
    barPanel.split("\n").some((line) => line.trim() === l),
  );
  const barGlow = barPanel.toLowerCase().includes("glow");
  const bubblePanel = await panelText(made[0].id);
  await page.screenshot({ path: `${OUT}/1d-panel-bubble.png` });
  // 패널 문구는 i18n 표를 거친다 (「Grid Lines」 → 「Grid lines」) — 대소문자를 보지 않는다.
  const has = (text, labels) =>
    labels.filter((l) => !text.toLowerCase().includes(l.toLowerCase()));
  // 화면 문구 — 「Show」 묶음 아래 「Value labels」, 격자선 칸 「Grid lines」 (i18n `chart.showValueLabels` · `chart.gridLine`).
  const funnelMissing = has(funnelPanel, [
    "Label position",
    "Curve",
    "Grid",
    "Value labels",
    "Glow",
  ]);
  const bubbleMissing = has(bubblePanel, ["Fill Pattern", "Glow", "Sort"]);
  record(
    "1c. Properties — funnel shows Label position · Curve · Grid · Value labels · Glow (Bar shape hides the funnel-only ones, keeps Glow); bubble shows Fill Pattern · Glow · Sort (1c · 1d · 1e png)",
    funnelMissing.length === 0 &&
      bubbleMissing.length === 0 &&
      barShown.length === 0 &&
      barGlow,
    { funnelMissing, bubbleMissing, barShown, barGlow },
  );
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );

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
  const cdp = await context.newCDPSession(pub);
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForFunction(
    () =>
      document.querySelector("g[data-chart-family='bubble']") &&
      document.querySelector("g[data-chart-family='funnel']"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1200);
  const chartOf = (type, nth = 0) =>
    pub
      .locator(".react-aria-Chart")
      .filter({ has: pub.locator(`g[data-chart-family='${type}']`) })
      .nth(nth);
  const shoot = async (type, name) => {
    const box = await chartOf(type).boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...box, scale: 1 },
    });
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(shot.data, "base64"));
  };
  const read = (type) =>
    chartOf(type).evaluate((el) => ({
      tooltip:
        el
          .querySelector("[data-chart-target]")
          ?.getAttribute("data-chart-target") ?? null,
      hot: el.querySelectorAll("[data-chart-hot]").length,
    }));
  const moveTo = async (type, pick) => {
    const chart = chartOf(type);
    await chart.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(300);
    const at = await chart.evaluate(pick);
    await pub.mouse.move(at.x, at.y);
    await pub.waitForTimeout(400);
    const under = await pub.evaluate(({ x, y }) => {
      const e = document
        .elementsFromPoint(x, y)
        .find((n) => n.tagName !== "text" && n.tagName !== "tspan");
      return e?.closest("[data-chart-hot]") ? e.tagName : null;
    }, at);
    return { at, under, state: await read(type) };
  };

  // 2. bubble 원.
  await chartOf("bubble").scrollIntoViewIfNeeded();
  await shoot("bubble", "2-bubble");
  const circles = await chartOf("bubble").evaluate((el) => {
    const g = el.querySelector("g[data-chart-family='bubble']");
    const paths = [...g.querySelectorAll("path")].map((p) => {
      const b = p.getBBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 };
    });
    let overlap = 0;
    for (let i = 0; i < paths.length; i++)
      for (let j = i + 1; j < paths.length; j++)
        if (
          Math.hypot(paths[i].x - paths[j].x, paths[i].y - paths[j].y) <
          paths[i].r + paths[j].r - 0.5
        )
          overlap++;
    return {
      count: paths.length,
      overlap,
      names: [...g.querySelectorAll("text")].map((t) => t.textContent),
    };
  });
  record(
    "2. Publish bubble — one circle per item (10), no two circles overlap, names inside (2-bubble.png)",
    circles.count === 10 &&
      circles.overlap === 0 &&
      circles.names.includes("United States"),
    circles,
  );

  // 3. bubble hover.
  const big = await moveTo("bubble", (el) => {
    const p = [...el.querySelectorAll("g[data-chart-family='bubble'] path")]
      .map((n) => n.getBoundingClientRect())
      .sort((a, b) => b.width - a.width)[0];
    // 가운데 이름 글자 아래가 아닌 자리 — 가운데에서 반지름 절반 아래.
    return { x: p.left + p.width / 2, y: p.top + p.height * 0.75 };
  });
  await shoot("bubble", "3-bubble-hover");
  const empty = await moveTo("bubble", (el) => {
    const b = el.querySelector("[data-chart-targets]").getBoundingClientRect();
    return { x: b.right - 4, y: b.top + 4 };
  });
  record(
    "3. Publish bubble — hovering the largest circle brightens only that circle and it is the topmost shape; an empty corner has no target (3-bubble-hover.png)",
    big.state.tooltip === "item-0" &&
      big.state.hot === 1 &&
      big.under === "path" &&
      empty.state.tooltip === null &&
      empty.state.hot === 0,
    { big, empty },
  );

  // 4. funnel 모양.
  await chartOf("funnel").scrollIntoViewIfNeeded();
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(300);
  await shoot("funnel", "4-funnel");
  const funnel = await chartOf("funnel").evaluate((el) => {
    const g = el.querySelector("g[data-chart-family='funnel']");
    const pieces = [...g.querySelectorAll("path")].filter((p) =>
      (p.getAttribute("fill") ?? "").startsWith("url("),
    );
    const grads = pieces.map((p) => p.getAttribute("fill"));
    const lines = [...g.querySelectorAll("line")].map((l) => ({
      w: l.getAttribute("stroke-width"),
      vertical: l.getAttribute("x1") === l.getAttribute("x2"),
    }));
    const value = [...g.querySelectorAll("text")].find(
      (t) => t.textContent === "10,000" || t.textContent === "10K",
    );
    const name = [...g.querySelectorAll("text")].find(
      (t) => t.textContent === "Visit",
    );
    const stopsOf = (url) => {
      const id = /#([^)]+)\)/.exec(url)?.[1];
      return [
        ...(el.querySelector(`[id="${id}"]`)?.querySelectorAll("stop") ?? []),
      ].map((s) => [s.getAttribute("offset"), s.getAttribute("stop-opacity")]);
    };
    return {
      pieces: pieces.length,
      stops: grads.map(stopsOf),
      lines,
      valueSize: value ? getComputedStyle(value).fontSize : null,
      nameSize: name ? getComputedStyle(name).fontSize : null,
    };
  });
  const sameStops = funnel.stops.every(
    (s) => JSON.stringify(s) === JSON.stringify(funnel.stops[0]),
  );
  record(
    "4. Publish funnel — horizontal funnel: 4 column pieces with the same horizontal gradient, 3 vertical 2px dividers, value text twice the name size (4-funnel.png)",
    funnel.pieces === 4 &&
      sameStops &&
      funnel.lines.length === 3 &&
      funnel.lines.every((l) => l.w === "2" && l.vertical) &&
      parseFloat(funnel.valueSize) === parseFloat(funnel.nameSize) * 2,
    { ...funnel, sameStops },
  );

  // 5. funnel hover.
  const col = await moveTo("funnel", (el) => {
    const ps = [...el.querySelectorAll("g[data-chart-family='funnel'] path")]
      .filter((p) => (p.getAttribute("fill") ?? "").startsWith("url("))
      .map((p) => p.getBoundingClientRect())
      .sort((a, b) => a.left - b.left);
    const b = ps[1];
    // 열 아래쪽 칠 (글자 묶음 아래) — 가운데에서 반높이의 0.6 아래.
    return { x: b.left + b.width / 2, y: b.top + b.height * 0.8 };
  });
  await shoot("funnel", "5-funnel-hover");
  const above = await moveTo("funnel", (el) => {
    const b = el.querySelector("[data-chart-targets]").getBoundingClientRect();
    return { x: b.right - 6, y: b.top + 6 };
  });
  record(
    "5. Publish funnel — hovering the second column brightens only its piece (topmost shape); above the thin last stage there is no target (5-funnel-hover.png)",
    col.state.tooltip === "row-1" &&
      col.state.hot === 1 &&
      col.under === "path" &&
      above.state.tooltip === null &&
      above.state.hot === 0,
    { col, above },
  );

  // 6. 모든 열 글자 줄 — 글자 양옆 화면 픽셀 (그 자리 칠 또는 바탕) 과의 대비 (기본 깔때기 · 겹친 깔때기).
  const contrastOf = (a, b) => {
    const lum = ([r, g, bb]) =>
      [r, g, bb]
        .map((v) => v / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, k) => sum + c * [0.2126, 0.7152, 0.0722][k], 0);
    const [x, y] = [lum(a) + 0.05, lum(b) + 0.05];
    return Math.max(x, y) / Math.min(x, y);
  };
  const pixel = async (x, y) => {
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { x, y, width: 1, height: 1, scale: 1 },
    });
    return pub.evaluate(async (data) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
    }, shot.data);
  };
  const lineContrasts = [];
  for (const nth of [0, 1]) {
    const chart = chartOf("funnel", nth);
    await chart.scrollIntoViewIfNeeded();
    await pub.mouse.move(2, 2);
    await pub.waitForTimeout(400);
    const rows = await chart.evaluate((el) =>
      [...el.querySelectorAll("g[data-chart-family='funnel'] text")].map(
        (t) => {
          const b = t.getBoundingClientRect();
          const fill = getComputedStyle(t)
            .fill.match(/\d+(\.\d+)?/g)
            .slice(0, 3)
            .map(Number);
          return {
            text: t.textContent,
            fill,
            left: { x: b.left - 2, y: b.top + b.height / 2 },
            right: { x: b.right + 2, y: b.top + b.height / 2 },
          };
        },
      ),
    );
    for (const r of rows) {
      const l = await pixel(r.left.x, r.left.y);
      const rr = await pixel(r.right.x, r.right.y);
      lineContrasts.push({
        chart: nth === 0 ? "area" : "layered",
        text: r.text,
        fill: r.fill.join(","),
        min:
          Math.round(
            Math.min(contrastOf(r.fill, l), contrastOf(r.fill, rr)) * 100,
          ) / 100,
      });
    }
  }
  await shoot("funnel", "6-funnel-default");
  await chartOf("funnel", 1).scrollIntoViewIfNeeded();
  const layeredBox = await chartOf("funnel", 1).boundingBox();
  const layeredShot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: { ...layeredBox, scale: 1 },
  });
  writeFileSync(
    `${OUT}/6b-funnel-layered.png`,
    Buffer.from(layeredShot.data, "base64"),
  );
  const low = lineContrasts.filter((c) => c.min < 4.5);
  record(
    "6. Publish funnel (default + layered/step/top) — every column text line has contrast ≥ 4.5 against the screen on both sides (6 · 6b png)",
    lineContrasts.length > 0 && low.length === 0,
    { checked: lineContrasts.length, low, sample: lineContrasts.slice(0, 6) },
  );

  // 6c. glow — 선 없는 칠 (bubble 원 · 겹친 funnel 조각) 에 번짐 filter 가 걸린다.
  const glowOf = (type, nth) =>
    chartOf(type, nth).evaluate((el) => {
      const paths = [
        ...el.querySelectorAll("g[data-chart-family] path"),
      ].filter((p) => (p.getAttribute("fill") ?? "none") !== "none");
      const glowing = paths.filter((p) => {
        const id = /^url\(#(.+)\)$/.exec(p.getAttribute("filter") ?? "")?.[1];
        return id && el.querySelector(`[id="${id}"] feDropShadow`);
      });
      return { fills: paths.length, glowing: glowing.length };
    });
  const bubbleGlow = await glowOf("bubble", 0);
  const funnelGlow = await glowOf("funnel", 1);
  const plainGlow = await glowOf("funnel", 0);
  record(
    "6c. Publish — glow on: every bubble circle and layered funnel piece carries a blur filter; the default funnel (glow off) has none",
    bubbleGlow.fills === 10 &&
      bubbleGlow.glowing === 10 &&
      funnelGlow.fills === 12 &&
      funnelGlow.glowing === 12 &&
      plainGlow.glowing === 0,
    { bubbleGlow, funnelGlow, plainGlow },
  );

  record("7. no page errors", errors.length === 0, errors);
} catch (error) {
  record("harness", false, String(error?.stack ?? error));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
