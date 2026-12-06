#!/usr/bin/env node
// adr335-perf-baseline.mjs — ADR-335 Phase 0 성능 기준선 (G2 EventCalendar · G3 Gantt · Chart).
//
// production perf dist (`pnpm perf:build-dist -- --out <dir>` — VITE_COMPOSITION_HARNESS=1, 런타임
// 코드는 일반 빌드와 같다) 를 띄워 새 프로젝트에 팔레트 원본을 놓고, Preview 창에서 불리한 문서로
// 정한 조작을 스크립트로 돌린다. 재는 것: rAF 간격 p50 · p95 · p99 · max, long task 수 · 합.
// wall-clock 은 방향만 읽는다 (measurement-validity §5) — 변경 전 · 후 판정은 같은 조건에서 교대 3 쌍.
//
// 불리한 문서 (Phase 0 이 정한다 — 게이트 G2 · G3):
//   - EventCalendar: 한 달 (2026-11) 에 일정 600 (하루 20 — 같은 시간대에 겹침, 종일 1/5) · 월 → 주 →
//     일 → 월 보기 전환 × 3 · 다음 · 이전 달 × 4 · 주 보기에서 일정 끌기 40 걸음 (G2).
//   - Chart: 막대 · 범주 100 × 계열 6 (인라인 `data`, `selectionMode: multiple` · 범례 토글 켬) · 그림
//     영역 hover 훑기 60 걸음 · 표식 클릭 선택 12 (선택된 수를 적는다) · 범례 토글 6 (G3).
//   - Gantt: 작업 1,000 (mock 상한 · 놓은 날부터 20 일에 걸침) 연결 · 세로 wheel 40 · 가로 wheel 40 · 막대 끌기 40 걸음.
//
// 사용: DIST=<perf dist> node apps/builder/scripts/adr335-perf-baseline.mjs [--rates 1,4] [--only gantt]
//        [--tag <이름>]  → .agent/runs/adr335-perf/<tag>.json (로컬 전용)
// 조건: Chrome (`channel: chrome`) headless · viewport 1440×900 · en-US · UTC · 창은 보이는 상태
//       (`visibilityState` 를 결과에 적는다).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { serveHarnessDist, readDistBuild } from "./perfDist.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = argv.indexOf(name);
  return at >= 0 ? argv[at + 1] : fallback;
};
const DIST = process.env.DIST;
if (!DIST) {
  console.error(
    "DIST=<perf dist> 가 없다 — pnpm perf:build-dist -- --out <dir>",
  );
  process.exit(2);
}
const RATES = arg("--rates", "1,4").split(",").map(Number);
const ONLY = arg("--only");
const TAG = arg("--tag", "baseline");
const OUT = ".agent/runs/adr335-perf";
mkdirSync(OUT, { recursive: true });

const server = await serveHarnessDist(DIST, 5183);
const origin = new URL(server.url).origin;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const state = JSON.parse(
  readFileSync("apps/builder/scripts/.auth-session.json", "utf8"),
);
state.origins = state.origins.map((o) => ({ ...o, origin }));
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  timezoneId: "UTC",
});
const errors = [];
context.on("page", (p) => p.on("pageerror", (e) => errors.push(String(e))));

const stats = (values) => {
  const s = [...values].sort((x, y) => x - y);
  const q = (k) =>
    s.length
      ? +s[Math.min(s.length - 1, Math.floor(k * s.length))].toFixed(1)
      : 0;
  return {
    n: s.length,
    p50: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: +(s.at(-1) ?? 0).toFixed(1),
  };
};

/** A new project with one placed origin (and its data), its Preview window open. */
async function openPreview(name, place) {
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  if (process.env.DEBUG) {
    page.on("console", (m) =>
      console.log("[builder]", m.type(), m.text().slice(0, 300)),
    );
    page.on("crash", () => console.log("[crash]"));
    page.on("close", () => console.log("[close]"));
    page.on("pageerror", (e) =>
      console.log("[pageerror]", String(e).slice(0, 300)),
    );
    page.on(
      "framenavigated",
      (f) => f === page.mainFrame() && console.log("[nav]", f.url()),
    );
  }
  await page.goto(server.url + "/dashboard");
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const box = page.getByRole("textbox", { name: /project name/i });
  await box.waitFor();
  await box.fill(`adr335 perf ${name}`);
  await box.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  // (The new project's page can reload once while it opens — wait for the canvas again then.)
  for (let attempt = 0; ; attempt++) {
    await page.waitForLoadState("load");
    await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
    await page.waitForTimeout(500);
    try {
      await page.evaluate(place);
      break;
    } catch (error) {
      if (attempt > 1 || !/context was destroyed/.test(String(error)))
        throw error;
    }
  }
  await page.waitForTimeout(1500);
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const preview = await opened;
  // (The Preview window navigates once after its first load — the ready selector waits past it.)
  return { page, preview };
}

/** The frame recorder in the Preview window (rAF intervals · long tasks while `on`). */
async function instrument(p) {
  await p.evaluate(() => {
    window.__perf = { frames: [], long: [], on: false };
    new PerformanceObserver((list) => {
      if (window.__perf.on)
        for (const entry of list.getEntries())
          window.__perf.long.push(entry.duration);
    }).observe({ type: "longtask", buffered: false });
    let last = performance.now();
    const tick = (t) => {
      if (window.__perf.on) window.__perf.frames.push(t - last);
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function run(p, name, act) {
  await p.evaluate(() => {
    window.__perf.frames = [];
    window.__perf.long = [];
    window.__perf.on = true;
  });
  const t0 = Date.now();
  await act();
  await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    window.__perf.on = false;
    return {
      frames: window.__perf.frames,
      long: window.__perf.long,
      visibility: document.visibilityState,
    };
  });
  return {
    name,
    wall: Date.now() - t0,
    frame: stats(r.frames),
    longTasks: r.long.length,
    longTotal: Math.round(r.long.reduce((a, b) => a + b, 0)),
    visibility: r.visibility,
  };
}

// ── 문서 ──────────────────────────────────────────────────────────────────────────────────────
/** In the Builder page: place `type` with props, optionally bound to a mock collection. */
function placeScript() {
  return ({ type, props, collection, fieldMap }) => {
    const {
      workspace: ws,
      palette,
      commands: { addCollection },
      binding: { catalogBindingRef, catalogBindingCommand },
    } = window.__COMPOSITION_CATALOG__;
    const host = {
      graph: ws.runtime.graph,
      records: ws.root.domInputs,
      selection: () => [],
      itemOfRecord: (id) => ws.itemOfRecord(id),
      pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
      newId: ws.newId,
    };
    const plan = palette.catalogPaletteInsertPlan(host, type, props);
    ws.execute(plan.command);
    if (collection) {
      ws.execute(
        addCollection({
          entry: {
            kind: "collection",
            id: `data:collection:${collection.name}`,
            name: collection.name,
            schema: collection.fields.map(([key, type]) => ({
              id: key,
              key,
              type,
            })),
            useMockData: true,
            mockData: collection.rows,
          },
        }),
      );
      ws.execute(
        catalogBindingCommand(
          [{ kind: "node", id: plan.id }],
          catalogBindingRef({
            source: "dataTable",
            collectionId: collection.name,
            name: collection.name,
            fieldMap,
          }),
        ),
      );
    }
  };
}
const place = (spec) =>
  new Function(`return (${placeScript().toString()})(${JSON.stringify(spec)})`);

const day = (i) =>
  new Date(Date.UTC(2026, 10, 1 + (i % 30))).toISOString().slice(0, 10);
const calendarRows = Array.from({ length: 600 }, (_, i) => {
  const d = day(i);
  const hour = 9 + (i % 4); // (같은 날 20 개가 09 ~ 12 시에 겹친다)
  const allDay = i % 5 === 0;
  return {
    id: `e${i}`,
    title: `Event ${i}`,
    start: allDay ? d : `${d}T${String(hour).padStart(2, "0")}:00:00Z`,
    end: allDay ? d : `${d}T${String(hour + 2).padStart(2, "0")}:00:00Z`,
  };
});
const chartRows = Array.from({ length: 600 }, (_, i) => ({
  category: `C${Math.floor(i / 6)}`,
  value: String(10 + ((i * 37) % 90)),
  series: "ABCDEF"[i % 6],
}));
// (The Gantt opens at the day it is placed — the tasks start from today so their bars are in view.)
const today = Date.UTC(
  new Date().getUTCFullYear(),
  new Date().getUTCMonth(),
  new Date().getUTCDate(),
);
const fromToday = (n) =>
  new Date(today + n * 86_400_000).toISOString().slice(0, 10);
const ganttRows = Array.from({ length: 1000 }, (_, i) => ({
  id: `t${i}`,
  title: `Task ${i}`,
  start: fromToday(i % 20),
  end: fromToday((i % 20) + 3),
  progress: (i * 7) % 100,
}));

const CASES = {
  eventcalendar: {
    spec: {
      type: "EventCalendar",
      props: { defaultDate: "2026-11-15" },
      collection: {
        name: "events",
        fields: [
          ["id", "string"],
          ["title", "string"],
          ["start", "date"],
          ["end", "date"],
        ],
        rows: calendarRows,
      },
      fieldMap: { value: "id", title: "title", start: "start", end: "end" },
    },
    ready: ".react-aria-EventCalendar",
    // (그려진 일정 글자 수 — 「+N more」 로 접힌 것은 세지 않는다)
    count: () => (document.body.innerText.match(/Event \d+/g) ?? []).length,
    async acts(p) {
      const view = (name) =>
        p
          .getByRole("radio", { name })
          .or(p.getByRole("button", { name, exact: true }))
          .first();
      // (The heading after each step goes into the record — the clicks changed the view.)
      const heading = () =>
        p.evaluate(
          () =>
            document
              .querySelector(".react-aria-EventCalendar")
              ?.querySelector("h1, h2, h3, [slot=title]")?.textContent,
        );
      const out = [];
      const seen = [];
      out.push(
        await run(p, "view-switch", async () => {
          for (let i = 0; i < 3; i++)
            for (const name of ["Week", "Day", "Month"]) {
              await view(name).click();
              await p.waitForTimeout(150);
              if (i === 0) seen.push(await heading());
            }
        }),
      );
      out.at(-1).moved = seen.splice(0);
      out.push(
        await run(p, "month-nav", async () => {
          for (const name of ["Next", "Next", "Previous", "Previous"]) {
            await p
              .getByRole("button", { name: new RegExp(`^${name}`) })
              .first()
              .click();
            await p.waitForTimeout(150);
            seen.push(await heading());
          }
        }),
      );
      out.at(-1).moved = seen.splice(0);
      // (Drag an event in the week view — G2 names it: its label (title, start, end) before and after,
      //  and its top in the middle of the drag.)
      await view("Week").click();
      await p.waitForTimeout(400);
      // (A timed event button of the grid — inside the viewport, its `style.top` is its start.)
      const target = await p.evaluate(() => {
        const buttons = [
          ...document.querySelectorAll(
            ".schedule-time-column button:not([data-schedule-band])",
          ),
        ].filter((e) => e.querySelector(".schedule-title"));
        const e = buttons[0];
        if (!e) return null;
        e.setAttribute("data-adr335-drag", "");
        e.scrollIntoView({ block: "center" });
        return true;
      });
      if (!target) throw new Error("eventcalendar: 끌 일정이 보이지 않는다");
      const event = p.locator("[data-adr335-drag]");
      const read = () =>
        event.evaluate((e) => `${e.textContent} @ top ${e.style.top}`);
      await p.waitForTimeout(300);
      const before = await read();
      const box = await event.boundingBox();
      let mid;
      out.push(
        await run(p, "event-drag", async () => {
          await p.mouse.move(box.x + box.width / 2, box.y + 6);
          await p.mouse.down();
          for (let i = 1; i <= 40; i++) {
            await p.mouse.move(box.x + box.width / 2, box.y + 6 + i * 3);
            if (i === 20)
              mid = await event
                .evaluate((e) => e.getBoundingClientRect().top)
                .catch(() => null);
          }
          await p.mouse.up();
        }),
      );
      out.at(-1).moved = {
        before,
        after: await read().catch(() => "gone"),
        topBefore: Math.round(box.y),
        topMid: mid && Math.round(mid),
      };
      await view("Month").click();
      return out;
    },
  },
  chart: {
    spec: {
      type: "Chart",
      // (Selection · legend toggles on — G3 names both: `selectionMode` · `legendToggle`.)
      props: {
        data: chartRows,
        chartType: "bar",
        selectionMode: "multiple",
        showLegend: true,
        legendToggle: true,
        // (Hover draws the tooltip — the heavier case, and the hover's evidence.)
        showTooltip: true,
      },
    },
    ready: ".react-aria-Chart svg",
    count: () =>
      document.querySelectorAll(".react-aria-Chart svg .recharts-rectangle")
        .length,
    async acts(p) {
      const area = await p.evaluate(() => {
        const r = document
          .querySelector(".react-aria-Chart svg")
          .getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      });
      const out = [];
      // (The tooltip names the category under the pointer — a light observer collects the
      // distinct categories the sweep showed, the hover's evidence.)
      await p.evaluate(() => {
        const seen = new Set();
        window.__adr335Hover = seen;
        new MutationObserver(() => {
          const tip = document.querySelector(".react-aria-Chart-tooltip");
          if (tip) seen.add(tip.getAttribute("data-chart-target"));
        }).observe(document.querySelector(".react-aria-Chart"), {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["data-chart-target"],
        });
      });
      out.push(
        await run(p, "hover-sweep", async () => {
          // (Low on the plot, like the clicks — every category's bars reach there.)
          for (let i = 0; i <= 60; i++)
            await p.mouse.move(
              area.x + (area.w * (i + 0.5)) / 61,
              area.y + area.h * 0.8,
            );
        }),
      );
      out.at(-1).moved = await p.evaluate(() => {
        const n = window.__adr335Hover.size;
        window.__adr335Hover.clear();
        return { tooltipTargets: n };
      });
      const selectedCount = () =>
        p.evaluate(
          () =>
            document.querySelectorAll(".react-aria-Chart [aria-selected=true]")
              .length,
        );
      // (Rates share one page — the 4× pass toggles the 1× selection back off,
      // so the record keeps the count before and after.)
      const selectedBefore = await selectedCount();
      out.push(
        await run(p, "mark-click", async () => {
          for (let i = 0; i < 12; i++) {
            await p.mouse.click(
              area.x + (area.w * (i + 0.5)) / 12,
              area.y + area.h * 0.8,
            );
            await p.waitForTimeout(80);
          }
        }),
      );
      // (The clicks selected marks — the selected count goes into the record.)
      out.at(-1).moved = {
        selectedBefore,
        selectedAfter: await selectedCount(),
      };
      const toggles = p.locator("[data-chart-legend-toggle]");
      if ((await toggles.count()) === 0)
        throw new Error(
          "chart: 범례 토글이 없다 — legendToggle 이 그려지지 않음",
        );
      const pressed = () =>
        p.evaluate(() =>
          [...document.querySelectorAll("[data-chart-legend-toggle]")]
            .map((e) => e.getAttribute("aria-pressed"))
            .join(" "),
        );
      {
        // (Each series off, then back on — the next rate's mark-click needs the
        // series drawn. The state halfway shows the toggles flipped.)
        const pressedBefore = await pressed();
        let pressedMid;
        out.push(
          await run(p, "legend-toggle", async () => {
            const n = await toggles.count();
            for (let i = 0; i < 2 * n; i++) {
              await toggles.nth(i % n).click();
              await p.waitForTimeout(80);
              if (i === n - 1) pressedMid = await pressed();
            }
          }),
        );
        out.at(-1).moved = {
          pressedBefore,
          pressedMid,
          pressedAfter: await pressed(),
        };
      }
      return out;
    },
  },
  gantt: {
    spec: {
      type: "Gantt",
      props: {},
      collection: {
        name: "tasks",
        fields: [
          ["id", "string"],
          ["title", "string"],
          ["start", "date"],
          ["end", "date"],
          ["progress", "number"],
        ],
        rows: ganttRows,
      },
      fieldMap: {
        value: "id",
        title: "title",
        start: "start",
        end: "end",
        progress: "progress",
      },
    },
    ready: "[data-gantt-bar]",
    count: () => document.querySelectorAll("[data-gantt-bar]").length,
    async acts(p) {
      // (The rows' scroll box — the first ancestor of a bar that scrolls vertically.)
      const grid = await p.evaluate(() => {
        let g = document.querySelector("[data-gantt-bar]");
        while (
          g &&
          !(
            g.scrollHeight > g.clientHeight + 10 &&
            /auto|scroll/.test(getComputedStyle(g).overflowY)
          )
        )
          g = g.parentElement;
        g.setAttribute("data-adr335-scroller", "");
        g.scrollTop = 0;
        g.scrollIntoView({ block: "start" });
        const r = g.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          w: r.width,
          h: Math.min(r.height, innerHeight - r.y),
        };
      });
      await p.waitForTimeout(500);
      const out = [];
      out.push(
        await run(p, "vscroll", async () => {
          await p.mouse.move(grid.x + 100, grid.y + grid.h / 2);
          for (let i = 0; i < 40; i++) await p.mouse.wheel(0, 120);
        }),
      );
      // (The wheel moved the list — its scroll position and row count go into the record.)
      out.at(-1).moved = await p.evaluate(() => {
        const g = document.querySelector("[data-adr335-scroller]");
        return {
          scrollTop: Math.round(g.scrollTop),
          rows: document
            .querySelector("[role=grid],[role=treegrid]")
            ?.getAttribute("aria-rowcount"),
        };
      });
      await p.evaluate(() => {
        document.querySelector("[data-adr335-scroller]").scrollTop = 0;
      });
      await p.waitForTimeout(500);
      // (The timeline moved — visible bars' left edges before and after.)
      const timelineAt = () =>
        p.evaluate(() =>
          // (A bar that starts before the window sits clipped at the track edge — the
          // first three visible bars together show the axis moved.)
          [...document.querySelectorAll("[data-gantt-bar]")]
            .map((e) => e.getBoundingClientRect())
            .filter((r) => r.top > 60 && r.bottom < innerHeight)
            .slice(0, 3)
            .map((r) => Math.round(r.left))
            .join(" "),
        );
      const cell = await p.evaluate(() => {
        const r = [...document.querySelectorAll("[data-gantt-part=cell]")]
          .map((e) => e.getBoundingClientRect())
          .find((r) => r.width > 40 && r.top > 60 && r.bottom < innerHeight);
        if (!r) throw new Error("gantt: 보이는 timeline 칸이 없다");
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      const panBefore = await timelineAt();
      out.push(
        await run(p, "hpan", async () => {
          // (Over a timeline cell — each cell's track owns the horizontal wheel.)
          await p.mouse.move(cell.x, cell.y);
          for (let i = 0; i < 40; i++) await p.mouse.wheel(60, 0);
        }),
      );
      out.at(-1).moved = { before: panBefore, after: await timelineAt() };
      for (let i = 0; i < 40; i++) await p.mouse.wheel(-60, 0);
      await p.waitForTimeout(800);
      const bar = await p.evaluate(() => {
        const b = [...document.querySelectorAll("[data-gantt-bar]")]
          .map((e) => e.getBoundingClientRect())
          .filter(
            (r) =>
              r.width > 12 &&
              r.y > 60 &&
              r.right < innerWidth - 200 &&
              r.bottom < innerHeight,
          )
          .sort((a, b) => b.width - a.width)[0];
        return (
          b && {
            x: b.x + b.width / 2,
            y: b.y + b.height / 2,
            left: Math.round(b.x),
          }
        );
      });
      if (bar)
        out.push(
          await run(p, "bar-drag", async () => {
            await p.mouse.move(bar.x, bar.y);
            await p.mouse.down();
            for (let i = 1; i <= 40; i++)
              await p.mouse.move(bar.x + i * 4, bar.y);
            await p.mouse.up();
          }),
        );
      // (The bar moved — the left edge of the bar under the start point, before and after.)
      if (bar) {
        const leftAt = (y) =>
          p.evaluate(
            (y) =>
              [...document.querySelectorAll("[data-gantt-bar]")]
                .map((e) => e.getBoundingClientRect())
                .filter((r) => r.top <= y && r.bottom >= y)
                .map((r) => Math.round(r.left))[0] ?? null,
            y,
          );
        out.at(-1).moved = {
          barLeftBefore: bar.left,
          barLeftAfter: await leftAt(bar.y),
        };
      }
      return out;
    },
  },
};

const results = [];
for (const [name, c] of Object.entries(CASES)) {
  if (ONLY && ONLY !== name) continue;
  const { page, preview } = await openPreview(name, place(c.spec));
  await preview.locator(c.ready).first().waitFor();
  await preview.evaluate(() => document.fonts.ready);
  await preview.waitForTimeout(1000);
  const drawn = {
    elements: await preview.evaluate(
      () => document.querySelectorAll("*").length,
    ),
    marks: await preview.evaluate(c.count),
  };
  await instrument(preview);
  const cdp = await context.newCDPSession(preview);
  for (const rate of RATES) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    for (const r of await c.acts(preview))
      results.push({ case: name, rate, drawn, ...r });
  }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await preview.close();
  await page.close();
}

console.table(
  results.map((r) => ({
    case: r.case,
    rate: r.rate,
    act: r.name,
    wall: r.wall,
    ...r.frame,
    long: r.longTasks,
    longMs: r.longTotal,
    vis: r.visibility,
  })),
);
const file = `${OUT}/${TAG}.json`;
writeFileSync(
  file,
  JSON.stringify(
    {
      dist: readDistBuild(DIST),
      conditions: {
        browser: "chrome headless",
        viewport: "1440x900",
        locale: "en-US",
        timezone: "UTC",
        rates: RATES,
      },
      results,
      errors,
    },
    null,
    1,
  ),
);
console.log(file, "errors", errors.length, errors.slice(0, 3));
await browser.close();
await server.close();
