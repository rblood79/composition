#!/usr/bin/env node
// Chart reaviz 5단계 D6 live — Radial Bar (`radialColumn`, reaviz `RadialBarChart`) (사용자 2026-12-02 「이어서 D6
//   시작해」, headed Chrome).
//   1. Components 패널에서 「Radial Bar Chart」 를 넣는다 → chartType radialColumn
//   2. Design 패널 — 종류 칸 「Radial Bar」 · Curved Bars · Gradient Fill (켬) · Guide Bar (켬) · Inner Radius · 각도
//   3. Canvas 를 찍는다 (3-canvas.png)
//   4. Publish — 막대 8 개가 세로 gradient (linearGradient), 막대를 가리키면 안내 막대 (0.2) + 밝힘
//   5. Curved · gradient 끔 · guide 끔 · 반 바퀴 · 기준선 → Publish: 단색 막대 8, 기준선 원, 가리켜도 안내 막대 없음
//   5b. 거꾸로 범위 (시작 180 · 끝 0) 의 둥근 막대 — 8 개가 보이고 가리키면 안내 막대 · 밝힘
//   5c. 한 바퀴 거꾸로 (360 → 0) — 반시계 (둘째 범주가 12 시 왼쪽)
//   6. 시리즈 둘 (grouped) → Publish: 막대 = 범주 × 2, 두 색
//   7. 종류 왕복 Pie → Radial → Radial Bar — 어느 쪽도 「Check chart settings」 아님 (기준선은 남아 있다)
//   8. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d6-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d6-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1600)}\n`,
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

const FAMILY = "g[data-chart-family='radialColumn']";

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz d6 live");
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
  await search.fill("radial bar");
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: /^Radial Bar Chart$/ })
    .first()
    .click();
  await page.waitForFunction(
    () => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()].some(
        (r) => ws.root.typeOf(r) === "Chart",
      );
    },
    null,
    { timeout: 20000 },
  );
  const rc = (await charts())[0];
  record("1. Components panel → Radial Bar Chart", !!rc, {
    chartType: rc?.props.chartType,
  });
  if (rc?.props.chartType !== "radialColumn")
    throw new Error("radialColumn not inserted");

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
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  // 2. Design 패널.
  await page.evaluate(
    (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
    rc.id,
  );
  if (
    !(await page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  await page.waitForTimeout(800);
  const panelState = await panel.evaluate((root) => {
    const lines = root.innerText.split("\n").map((l) => l.trim());
    // 켜고 끄는 칸은 칩 (RAC ToggleButton — `aria-pressed`).
    const chip = (label) => {
      const b = [...root.querySelectorAll("[aria-pressed]")].find(
        (e) => (e.textContent ?? "").trim() === label,
      );
      return b ? b.getAttribute("aria-pressed") === "true" : null;
    };
    return {
      type: lines.includes("Radial Bar Chart"),
      curved: chip("Curved Bars") === false,
      gradient: chip("Gradient Fill"),
      guide: chip("Guide Bar"),
      inner: lines.includes("Inner radius (%)"),
      start: lines.includes("Start angle (deg)"),
    };
  });
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  record(
    "2. Design panel — type Radial Bar Chart, Curved Bars off, Gradient Fill on, Guide Bar on, Inner radius, Start angle",
    panelState.type &&
      panelState.curved &&
      panelState.gradient === true &&
      panelState.guide === true &&
      panelState.inner &&
      panelState.start,
    panelState,
  );
  // 3. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

  const openPublish = async (tag) => {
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
    pub.on("pageerror", (e) => errors.push(`publish ${tag}: ${e.message}`));
    await pub.bringToFront();
    await pub.waitForURL((url) => String(url) !== "about:blank", {
      timeout: 30000,
    });
    return pub;
  };
  const bars = (pub) =>
    pub.evaluate((sel) => {
      const g = document.querySelector(sel);
      if (!g)
        return {
          bars: 0,
          invalid: true,
          diagnostics: [
            ...document.querySelectorAll("[data-chart-diagnostics]"),
          ].map((e) => e.getAttribute("data-chart-diagnostics")),
        };
      const svg = g.ownerSVGElement;
      const paths = [...g.querySelectorAll("path")].filter((p) =>
        /chart-series|url\(/.test(p.getAttribute("fill") ?? ""),
      );
      const gradient = paths.filter((p) => {
        const m = (p.getAttribute("fill") ?? "").match(/url\(#(.+)\)/);
        return m && svg.querySelector(`linearGradient[id="${m[1]}"]`);
      }).length;
      const colors = new Set(
        paths.map((p) =>
          (p.getAttribute("fill") ?? "").replace(/url\(#.+\)/, "grad"),
        ),
      );
      return {
        bars: paths.length,
        gradient,
        colors: colors.size,
        // family 기준선 = 기준선 토큰 색의 path (scene `role: "reference"`).
        reference: g.querySelectorAll("path[stroke*='chart-reference']").length,
        invalid: [...document.querySelectorAll(".react-aria-Chart")].some((c) =>
          (c.textContent ?? "").includes("Check chart settings"),
        ),
      };
    }, FAMILY);
  /** 첫 막대 안 한 점 (화면 좌표). */
  const barPoint = (pub) =>
    pub.evaluate((sel) => {
      const g = document.querySelector(sel);
      const p = [...g.querySelectorAll("path")].find((x) =>
        /chart-series|url\(/.test(x.getAttribute("fill") ?? ""),
      );
      const b = p.getBBox();
      const ctm = p.getScreenCTM();
      for (let i = 1; i < 12; i++)
        for (let j = 1; j < 12; j++) {
          const x = b.x + (b.width * i) / 12;
          const y = b.y + (b.height * j) / 12;
          if (p.isPointInFill(new DOMPoint(x, y))) {
            const s = new DOMPoint(x, y).matrixTransform(ctm);
            return { x: s.x, y: s.y };
          }
        }
      return null;
    }, FAMILY);
  const hover = async (pub) => {
    const pt = await barPoint(pub);
    if (!pt) return { pt: null };
    await pub.mouse.move(pt.x, pt.y);
    await pub.waitForTimeout(500);
    return pub.evaluate(
      (p) => ({
        pt: p,
        guide:
          document
            .querySelector("[data-chart-guide-bar] path")
            ?.getAttribute("fill-opacity") ?? null,
        hot:
          document.elementFromPoint(p.x, p.y)?.closest("[data-chart-hot]") !==
          null,
      }),
      pt,
    );
  };
  const waitBars = (pub) =>
    pub
      .waitForFunction((sel) => document.querySelector(sel), FAMILY, {
        timeout: 30000,
      })
      .then(() => pub.waitForTimeout(1200));

  // 4. 기본.
  const pub1 = await openPublish("default");
  await waitBars(pub1);
  const d1 = await bars(pub1);
  const h1 = await hover(pub1);
  await pub1.screenshot({ path: `${OUT}/4-publish-hover.png` });
  record(
    "4. Publish default — 8 bars with vertical linearGradient, hover shows guide 0.2 + brighten",
    d1?.bars === 8 &&
      d1.gradient === 8 &&
      !d1.invalid &&
      h1.guide === "0.2" &&
      h1.hot,
    { ...d1, ...h1 },
  );
  await page.bringToFront();

  // 5. 옵션.
  await setProps(rc.sourceId, {
    curvedBars: true,
    shapeGradient: false,
    guideBar: false,
    startAngle: 0,
    endAngle: 180,
    referenceLines: [{ value: 30, label: "Goal" }],
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/5-canvas-options.png` });
  const pub2 = await openPublish("options");
  await waitBars(pub2);
  const d2 = await bars(pub2);
  const h2 = await hover(pub2);
  await pub2.screenshot({ path: `${OUT}/5-publish-options.png` });
  record(
    "5. curved · gradient off · guide off · half circle · reference → 8 solid bars, reference ring, no guide on hover",
    d2?.bars === 8 &&
      d2.gradient === 0 &&
      d2.reference >= 1 &&
      !d2.invalid &&
      h2.guide === null,
    { ...d2, ...h2 },
  );
  await page.bringToFront();

  // 5b. 거꾸로 범위 (Codex 종료 판독 2026-12-02) — 시작 180 · 끝 0 의 둥근 막대가 그려지고 가리킬 수 있다.
  await setProps(rc.sourceId, {
    startAngle: 180,
    endAngle: 0,
    guideBar: true,
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/5b-canvas-reversed.png` });
  const pubR = await openPublish("reversed");
  await waitBars(pubR);
  const dR = await bars(pubR);
  const sizes = await pubR.evaluate(
    (sel) =>
      [...document.querySelectorAll(`${sel} path`)]
        .filter((p) => /chart-series/.test(p.getAttribute("fill") ?? ""))
        .map((p) => {
          const b = p.getBBox();
          return Math.min(b.width, b.height);
        }),
    FAMILY,
  );
  const hR = await hover(pubR);
  const tip = await pubR.evaluate(
    () =>
      document.querySelector(".chart-tooltip, [role='tooltip']") !== null ||
      [...document.querySelectorAll("div")].some(
        (d) =>
          /Value\s*\d/.test(d.textContent ?? "") && d.childElementCount < 6,
      ),
  );
  await pubR.screenshot({ path: `${OUT}/5b-publish-reversed.png` });
  record(
    "5b. start 180 → end 0, curved: 8 visible bars, hover hits a bar (guide 0.2 + brighten)",
    dR?.bars === 8 && sizes.every((v) => v > 2) && hR.guide === "0.2" && hR.hot,
    { ...dR, sizes, ...hR, tip },
  );
  await page.bringToFront();

  // 5c. 한 바퀴 거꾸로 (360 → 0, Codex 종료 판독 2026-12-02) — 반시계: 둘째 범주 (IDS) 이름이 12 시의 왼쪽.
  await setProps(rc.sourceId, { startAngle: 360, endAngle: 0 });
  await page.waitForTimeout(1000);
  const pubF = await openPublish("full-reversed");
  await waitBars(pubF);
  const order = await pubF.evaluate((sel) => {
    const g = document.querySelector(sel);
    const svg = g.ownerSVGElement;
    const pos = (name) => {
      const t = [...svg.querySelectorAll("text")].find(
        (x) => x.textContent === name,
      );
      const b = t.getBBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const top = pos("Phishing");
    return { phishing: top, ids: pos("IDS"), botnet: pos("Botnet") };
  }, FAMILY);
  await pubF.screenshot({ path: `${OUT}/5c-publish-full-reversed.png` });
  record(
    "5c. start 360 → end 0: counterclockwise — IDS left of Phishing, Botnet right of it",
    order.ids.x < order.phishing.x && order.botnet.x > order.phishing.x,
    order,
  );
  await page.bringToFront();

  // 6. grouped.
  const teams = ["Phishing", "IDS", "Malware", "DLP", "DDoS"].flatMap(
    (threat, k) => [
      // 팔레트로 넣은 차트의 축 필드는 `category` · `value` (기록 props).
      { category: threat, team: "Red", value: 12 + k * 3 },
      { category: threat, team: "Blue", value: 30 - k * 4 },
    ],
  );
  await setProps(rc.sourceId, {
    data: teams,
    color: "team",
    showLegend: true,
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/6-canvas-grouped.png` });
  const pub3 = await openPublish("grouped");
  await waitBars(pub3);
  const d3 = {
    ...(await bars(pub3)),
    props: await page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart",
      );
      const { data, ...rest } = r.props;
      return { ...rest, rows: Array.isArray(data) ? data.length : typeof data };
    }),
  };
  await pub3.screenshot({ path: `${OUT}/6-publish-grouped.png` });
  record(
    "6. two series (grouped) → 10 bars in 2 colours",
    d3?.bars === 10 && d3.colors === 2 && !d3.invalid,
    d3,
  );
  await page.bringToFront();

  // 7. 종류 왕복 (기준선이 남은 채로).
  const round = {};
  for (const type of ["pie", "radial", "radialColumn"]) {
    await setProps(rc.sourceId, { chartType: type });
    await page.waitForTimeout(900);
    const pub = await openPublish(type);
    await pub
      .waitForFunction(
        () =>
          document.querySelector(
            ".react-aria-Chart .recharts-surface, .react-aria-Chart [data-chart-family], .react-aria-Chart [data-chart-diagnostics]",
          ),
        null,
        { timeout: 30000 },
      )
      .catch(() => null);
    await pub.waitForTimeout(1200);
    round[type] = await pub.evaluate(() =>
      [...document.querySelectorAll(".react-aria-Chart")].some((c) =>
        (c.textContent ?? "").includes("Check chart settings"),
      ),
    );
    await page.bringToFront();
  }
  record(
    "7. type round trip Pie → Radial → Radial Bar with a reference line: never Check chart settings",
    Object.values(round).every((v) => v === false),
    round,
  );
  record("8. page errors 0", errors.length === 0, { errors });
} catch (e) {
  record("harness", false, String(e?.stack ?? e));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
