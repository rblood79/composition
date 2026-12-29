#!/usr/bin/env node
// lazy-load-failure-live.mjs — 지연 로딩 조각 (chunk) 을 받지 못했을 때 그 자리만 실패하는지 본다 (production 빌드).
//
//   B*  Builder — Design 패널의 조각 · Canvas 글자 편집기 (입력 · 저장 유지) · 헤더 메뉴
//   P*  Preview (비교 모드 iframe) · Publish 창 — 부품 조각을 막고 옆의 Button 이 남는지, 실패를 알리는지
//   R*  차단을 풀고 「다시 시도」 → 내용
//
// 사용: pnpm perf:build-dist -- --out <dist> 뒤
//   node apps/builder/scripts/lazy-load-failure-live.mjs --dist <dist> [--out <dir>] [--only B1,P2] [--webkit]
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, webkit } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { serveHarnessDist } from "./perfDist.mjs";

const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
};
const dist = arg("--dist");
if (!dist) {
  console.error("--dist <dir> 필요 (pnpm perf:build-dist -- --out <dir>)");
  process.exit(2);
}
const OUT = resolve(arg("--out") ?? "/private/tmp/lazy-load-failure-live");
mkdirSync(OUT, { recursive: true });
const only = arg("--only")?.split(",");
const PORT = Number(arg("--port") ?? 4183);
const server = await serveHarnessDist(resolve(dist), PORT);
const browser = process.argv.includes("--webkit")
  ? await webkit.launch()
  : await chromium.launch({ channel: "chrome" });
const storageState = loadStorageState(
  resolve("apps/builder/scripts/.auth-session.json"),
  new URL(server.url).origin,
);
const results = [];

/** 새 프로젝트 하나 — `block` 에 맞는 JS 요청은 `blocked.on` 인 동안 끊긴다. */
async function open(block, blocked) {
  const context = await browser.newContext({
    storageState,
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
  });
  const gate = { on: blocked, hits: 0, passed: 0 };
  await context.route(
    (url) => block.test(url.pathname),
    (route) => {
      if (gate.on) {
        gate.hits++;
        return route.abort("failed");
      }
      gate.passed++;
      return route.continue();
    },
  );
  const errors = [];
  context.on("page", (p) =>
    p.on("pageerror", (e) => errors.push(String(e).slice(0, 200))),
  );
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(`${server.url}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const name = page.getByRole("textbox", { name: /project name/i });
  await name.fill("zz-lazy-load-failure");
  await name.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForSelector(".app:not(.builder-booting)");
  await page.waitForTimeout(800);
  return { context, page, gate, errors };
}

async function place(page, label) {
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit2");
    await search.waitFor();
  }
  await search.fill(label);
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: new RegExp(`^${label}$`, "i") })
    .first()
    .click();
  await page.waitForTimeout(1200);
}

/** 패널을 단축키로 연다 · 닫는다. */
async function toggle(page, key) {
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press(key);
  await page.waitForTimeout(700);
}

/** 화면이 살아 있는가 — Builder 뿌리에 내용이 있고 Canvas 가 있다. */
const builderAlive = (page) =>
  page.evaluate(() => ({
    root: document.getElementById("root").childElementCount,
    canvas: !!document.querySelector('[data-catalog-canvas="true"]'),
    alerts: [...document.querySelectorAll('[role="alert"]')].map((el) =>
      el.textContent.trim(),
    ),
  }));
const drawn = (target) =>
  target.evaluate(() => ({
    body: document.body.innerText.trim().slice(0, 160),
    button: !!document.querySelector(".react-aria-Button"),
    alerts: [...document.querySelectorAll('[role="alert"]')].map((el) =>
      el.textContent.trim(),
    ),
  }));

// 시나리오마다 자기 context · 프로젝트라 서로 닿지 않는다 — 넷씩 같이 돌린다.
const queue = [];
function scenario(id, title, block, run) {
  if (!only || only.includes(id)) queue.push([id, title, block, run]);
}
async function runScenario([id, title, block, run]) {
  const env = await open(block, !id.startsWith("L"));
  let row;
  try {
    row = await run(env);
  } catch (error) {
    row = { pass: false, error: String(error).slice(0, 300) };
  }
  row = { id, title, ...row, blocked: env.gate.hits, pageErrors: env.errors };
  // (막은 요청이 없으면 실패 경로를 타지 않은 것이다.)
  if (!env.gate.hits) row.pass = false;
  results.push(row);
  console.log(
    `${row.pass ? "PASS" : "FAIL"} ${id} ${title} — ${JSON.stringify(row)}`,
  );
  await env.page.screenshot({ path: join(OUT, `${id}.png`) }).catch(() => {});
  await env.context.close();
}

// ── Builder ──
const PANEL_PARTS = [
  ["B1", "Design 패널 · 날짜 칸", /\/DateKindField-/, "Date picker"],
  [
    "B2",
    "Design 패널 · Chart 프리셋",
    /\/ChartPresetGrid-/,
    "Bar chart",
    ".panel-wrapper[data-panel='properties'] button[aria-label*='reset' i]",
  ],
];
for (const [id, title, block, label, opener] of PANEL_PARTS)
  scenario(id, title, block, async ({ page, gate }) => {
    await place(page, label);
    await toggle(page, "Alt+Digit5");
    if (opener) await page.locator(opener).first().click();
    await page.waitForTimeout(800);
    const alive = await builderAlive(page);
    const pass = alive.root > 0 && alive.canvas && alive.alerts.length > 0;
    if (!pass) return { pass, alive };
    // 다시 시도 — 같은 문서에서 받거나, 받지 못하면 새로고침으로 복구한다.
    gate.on = false;
    let reloads = 0;
    page.on("load", () => reloads++);
    await page.locator('[role="alert"] button').first().click();
    await page.waitForTimeout(6000);
    const after = await builderAlive(page);
    return {
      // (같은 조각을 쓰는 칸이 여럿이면 한 번에 모두 낫는다.)
      pass:
        after.root > 0 &&
        after.canvas &&
        after.alerts.length === 0 &&
        gate.passed > 0,
      alive,
      after,
      reloads,
      passed: gate.passed,
    };
  });

scenario(
  "B3",
  "Canvas 글자 편집기",
  /\/EditorField-[^/]*\.js/,
  async ({ page }) => {
    await place(page, "Text");
    // (놓은 글자가 왼쪽 패널 밑에 있다.)
    await toggle(page, "Alt+Digit2");
    const box = await page.evaluate(() => {
      const { workspace: ws, canvas } = window.__COMPOSITION_CATALOG__;
      const record = [...ws.root.canvasInputs.values()].find(
        (r) => r.bindingId === "text" && r.sourceId.startsWith("project:"),
      );
      const b = canvas.boundsOf(record.id);
      const c = canvas.camera();
      const r = document
        .querySelector('[data-catalog-canvas="true"]')
        .getBoundingClientRect();
      return {
        x: r.left + c.x + (b.x + b.width / 2) * c.zoom,
        y: r.top + c.y + (b.y + b.height / 2) * c.zoom,
      };
    });
    const editor = page.getByTestId("catalog-text-editor");
    for (let i = 0; i < 4 && !(await editor.count().catch(() => 0)); i++) {
      await page.mouse.dblclick(box.x, box.y);
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(800);
    const alive = await builderAlive(page);
    if (!alive.root || !(await editor.count())) return { pass: false, alive };
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("typed while the editor failed");
    await page.keyboard.press("ControlOrMeta+Enter");
    await page.waitForTimeout(500);
    const saved = await page.evaluate(() => {
      const { workspace: ws } = window.__COMPOSITION_CATALOG__;
      return JSON.stringify(
        [...ws.root.canvasInputs.values()]
          .filter((r) => r.bindingId === "text")
          .map((r) => r.props),
      ).includes("typed while the editor failed");
    });
    return { pass: saved && alive.canvas, alive, saved };
  },
);

scenario("B4", "헤더 전체 메뉴", /\/HeaderMainMenu-/, async ({ page }) => {
  await page.locator("header button, .header button").first().click();
  await page.waitForTimeout(1200);
  const alive = await builderAlive(page);
  return {
    pass: alive.root > 0 && alive.canvas && alive.alerts.length > 0,
    alive,
  };
});

// ── Preview · Publish ──
/** [id, 이름, 막을 조각, 팔레트 이름, 그 자리의 표시 판정] */
const PARTS = [
  ["P1", "Chart 그림", /\/RechartsChart-/, "Bar chart", "alert"],
  ["P2", "Rating (그림 유지)", /\/rating\.components-/, "Rating", "drawn"],
  [
    "P3",
    "Event calendar",
    /\/eventCalendar\.components-/,
    "Event calendar",
    "alert",
  ],
  ["P4", "Filter bar", /\/filterBar\.components-/, "Filter bar", "alert"],
  [
    "P5",
    "Resizable 손잡이 (그림 유지)",
    /\/useResizableHandle-/,
    "Resizable panels",
    "drawn",
  ],
  ["P6", "Side navigation", /\/sideNav\.components-/, "Side nav", "alert"],
];
for (const [id, title, block, label, expected] of PARTS)
  scenario(id, title, block, async ({ context, page, gate }) => {
    await place(page, label);
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    await place(page, "Button");
    const opened = context.waitForEvent("page");
    await page
      .getByRole("button", { name: /^Preview$/ })
      .first()
      .click();
    const pub = await opened;
    await pub.waitForURL(/\/publish\//);
    await pub.waitForTimeout(3500);
    const publish = await drawn(pub);
    // 다시 시도 — 같은 문서에서 새로 받아 내용이 나온다 (방문자의 화면은 새로고침하지 않는다).
    let retried = null;
    if (expected === "alert" && publish.button) {
      gate.on = false;
      await pub.locator('[role="alert"] button').first().click();
      await pub.waitForTimeout(2500);
      retried = await drawn(pub);
      gate.on = true;
    }
    await pub.screenshot({ path: join(OUT, `${id}-publish.png`) });
    await pub.close();
    await page.bringToFront();
    await page
      .getByRole("button", { name: /Compare mode/i })
      .first()
      .click();
    await page.locator("iframe#previewFrame").waitFor();
    await page.waitForTimeout(3500);
    const preview = await drawn(page.frame({ url: /preview\.html/ }));
    const ok = (state) =>
      state.button &&
      (expected === "alert"
        ? state.alerts.length === 1
        : state.alerts.length === 0);
    return {
      pass:
        ok(preview) &&
        ok(publish) &&
        !/couldn't open/i.test(publish.body) &&
        (expected !== "alert" ||
          (retried?.button === true && retried.alerts.length === 0)),
      retried,
      preview,
      publish,
    };
  });

/** Publish 창을 연다. */
async function openPublish({ context, page }) {
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^Preview$/ })
    .first()
    .click();
  const pub = await opened;
  await pub.waitForURL(/\/publish\//);
  await pub.waitForTimeout(3000);
  return pub;
}
const setProps = (page, type, props) =>
  page.evaluate(
    ([type, props]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const record = [...ws.root.domInputs.values()].find(
        (r) => ws.root.typeOf(r) === type && r.sourceId.startsWith("project:"),
      );
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id: record.sourceId }],
          props: Object.fromEntries(
            Object.entries(props).map(([k, value]) => [
              k,
              { kind: "set", value },
            ]),
          ),
        }),
      );
    },
    [type, props],
  );
const retry = async (target, gate) => {
  gate.on = false;
  await target.locator('[role="alert"] button').first().click();
  await target.waitForTimeout(2500);
};

// ── 그림은 남지만 조작이 빠지는 자리 — 알리고 다시 받는다 ──
scenario("T1", "Chart 도구 줄", /\/chartRangeParts-/, async (env) => {
  await place(env.page, "Line chart");
  await setProps(env.page, "Chart", { zoomControls: true, tableView: true });
  const pub = await openPublish(env);
  const before = await drawn(pub);
  await pub.screenshot({ path: join(OUT, "T1-publish.png") });
  await retry(pub, env.gate);
  const tools = await pub.locator("[data-chart-range-tools] button").count();
  const after = await drawn(pub);
  return {
    pass: before.alerts.length === 1 && after.alerts.length === 0 && tools > 0,
    before,
    after,
    tools,
  };
});
scenario("T2", "Gantt 도구", /\/ganttNavigation\.components-/, async (env) => {
  await place(env.page, "Gantt");
  const pub = await openPublish(env);
  const before = await drawn(pub);
  await pub.screenshot({ path: join(OUT, "T2-publish.png") });
  await retry(pub, env.gate);
  const text = () => pub.evaluate(() => document.body.innerText);
  const shown = await text();
  await pub.getByRole("button", { name: "Next period" }).first().click();
  await pub.waitForTimeout(500);
  const moved = (await text()) !== shown;
  const after = await drawn(pub);
  return {
    pass: before.alerts.length === 1 && after.alerts.length === 0 && moved,
    before: before.alerts,
    after: after.alerts,
    moved,
  };
});
scenario(
  "T3",
  "Cascader 열기 (Escape 로 닫기)",
  /\/cascaderMenu\.components-/,
  async (env) => {
    await place(env.page, "Cascader");
    const pub = await openPublish(env);
    const trigger = pub.locator(".react-aria-Cascader button").first();
    const popover = pub.locator(".react-aria-Popover");
    await trigger.click();
    await pub.waitForTimeout(800);
    const before = await drawn(pub);
    await pub.screenshot({ path: join(OUT, "T3-publish.png") });
    await pub.keyboard.press("Escape");
    await pub.waitForTimeout(500);
    const closed = (await popover.count()) === 0;
    await trigger.click();
    await pub.waitForTimeout(800);
    await retry(pub, env.gate);
    const after = await drawn(pub);
    const open = await popover.count();
    await pub.keyboard.press("Escape");
    await pub.waitForTimeout(500);
    return {
      pass:
        before.alerts.length === 1 &&
        closed &&
        after.alerts.length === 0 &&
        open > 0 &&
        (await popover.count()) === 0,
      before: before.alerts,
      closed,
      open,
      after: after.alerts,
      closedAfter: (await popover.count()) === 0,
    };
  },
);
// ── 시작 언어 파일 ──
for (const [id, title, files] of [
  ["L1", "시작 언어 파일 → 다른 언어로 연다", /\/en-US-/],
  ["L2", "언어 파일 전부 → 알림과 새로고침", /\/(en-US|ko-KR)-/],
])
  scenario(id, title, files, async ({ page, gate }) => {
    gate.on = true;
    await page.reload();
    await page.waitForTimeout(2500);
    const state = await page.evaluate(() => ({
      text: document.getElementById("root").innerText.trim().slice(0, 80),
      canvas: !!document.querySelector('[data-catalog-canvas="true"]'),
      reload: !!document.querySelector('[role="alert"] + button'),
    }));
    return {
      pass: id === "L1" ? state.canvas : state.reload,
      state,
    };
  });

await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift())
      await runScenario(next);
  }),
);
results.sort((a, b) => a.id.localeCompare(b.id));
await browser.close();
await server.close();
writeFileSync(join(OUT, "result.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
