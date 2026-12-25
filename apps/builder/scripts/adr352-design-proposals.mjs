#!/usr/bin/env node
// adr352-design-proposals.mjs — ADR-352 Phase 1-A · B 시안: 실제 Builder 에 차트를 팔레트로 놓고, 같은 데이터 · 크기에
// 설정 묶음 (arm) 을 바꿔 가며 Publish 화면을 찍는다. 화면을 만드는 것은 제품 코드뿐이다 — 이 스크립트는 놓고 찍는다.
//
// 입력 (--spec <json>): { cases: [{ id, palette, size: {width,height}, props, arms: { <이름>: { …props } } }] }
//   props = 모든 arm 에 공통으로 넣는 값 (데이터 등), arms[이름] = 그 arm 만의 값. arm 마다 차트 노드를 따로 놓는다.
// 출력 (--out <dir>): <case>--<arm>.png (차트 요소만) · proposals.json (노드 · 적용된 props · 상자 · page error)
//
// 사용: BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr352-design-proposals.mjs --spec <json> --out <dir>
//        [--theme dark]   인증: apps/builder/scripts/.auth-session.json (없으면 ADR352_AUTH_STATE)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = resolve(arg("out", ".agent/runs/adr352-design-proposals"));
const THEME = arg("theme", "light");
const specPath = arg("spec", "");
if (!specPath || !existsSync(specPath)) {
  console.error("--spec <json> 이 필요하다");
  process.exit(2);
}
const spec = JSON.parse(readFileSync(specPath, "utf-8"));
mkdirSync(OUT, { recursive: true });
const authPath =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
if (!existsSync(authPath)) {
  console.error(`인증 파일 없음: ${authPath} (ADR352_AUTH_STATE 로 지정)`);
  process.exit(2);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  storageState: loadStorageState(authPath, new URL(url).origin),
  viewport: { width: 1680, height: 1050 },
  deviceScaleFactor: 2,
  locale: "en-US",
  timezoneId: "UTC",
  colorScheme: THEME === "dark" ? "dark" : "light",
  reducedMotion: "reduce",
});
const errors = [];
context.on("page", (p) =>
  p.on("pageerror", (e) => errors.push(`${p.url()}: ${String(e)}`)),
);

const page = await context.newPage();
page.setDefaultTimeout(30000);
await page.goto(`${url}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
const nameBox = page.getByRole("textbox", { name: /project name/i });
await nameBox.waitFor();
await nameBox.fill("zz-adr352-design-proposals");
await nameBox.press("Enter");
await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
await page.waitForLoadState("load");
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
await page.waitForTimeout(800);

const search = page.getByRole("searchbox", { name: "Search components" });
if (!(await search.isVisible().catch(() => false))) {
  await page.keyboard.press("Alt+Digit2");
  await page.waitForTimeout(500);
}
const chartIds = () =>
  page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.domInputs.values()]
      .filter((r) => ws.root.typeOf(r) === "Chart")
      .map((r) => r.sourceId);
  });
/** 팔레트 항목을 눌러 차트 하나를 놓고 그 노드 id 를 돌려준다 (선택은 비운다 — 다음 것도 page 끝에 놓이게). */
async function place(palette) {
  const before = new Set(await chartIds());
  await search.fill(palette);
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: new RegExp(`^${palette}$`, "i") })
    .first()
    .click();
  await page.waitForFunction((n) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return (
      [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      ).length > n
    );
  }, before.size);
  const id = (await chartIds()).find((x) => !before.has(x));
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  return id;
}
const setFields = (id, props, sizing) =>
  page.evaluate(
    ([id, props, sizing]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const set = (value) => ({ kind: "set", value });
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id }],
          sizing: { width: set(sizing.width), height: set(sizing.height) },
          props: Object.fromEntries(
            Object.entries(props).map(([k, v]) => [k, set(v)]),
          ),
        }),
      );
      const record = [...ws.root.domInputs.values()].find(
        (r) => r.sourceId === id,
      );
      // 넣은 키가 실제로 record 에 실렸는지 (data 는 행 수만).
      return Object.fromEntries(
        Object.keys(props).map((k) => [
          k,
          k === "data" ? (record.props.data?.length ?? null) : record.props[k],
        ]),
      );
    },
    [id, props, sizing],
  );

const placed = [];
for (const c of spec.cases)
  for (const [arm, armProps] of Object.entries(c.arms)) {
    const id = await place(c.palette);
    const props = { isAnimationActive: false, ...c.props, ...armProps };
    const applied = await setFields(id, props, c.size);
    placed.push({ case: c.id, arm, node: id, size: c.size, applied });
    console.log(`놓음 ${c.id} · ${arm}`);
  }

// ── Publish 창에서 찍는다 (배율 1 · 실제 DOM) ──
const opened = context.waitForEvent("page");
await page
  .getByRole("button", { name: /^(Preview|미리보기)$/ })
  .first()
  .click();
const pub = await opened;
await pub.waitForURL(/\/publish\//, { timeout: 20000 });
await pub.bringToFront();
const charts = pub.locator(".react-aria-Chart");
await pub.waitForFunction(
  (n) => document.querySelectorAll(".react-aria-Chart").length === n,
  placed.length,
  { timeout: 30000 },
);
await pub.evaluate(() => document.fonts.ready.then(() => true));
await pub.waitForTimeout(1500);
for (let i = 0; i < placed.length; i++) {
  const el = charts.nth(i);
  await el.scrollIntoViewIfNeeded();
  await pub.mouse.move(2, 2);
  const box = await el.boundingBox();
  const file = `${placed[i].case}--${placed[i].arm}.png`;
  await el.screenshot({ path: join(OUT, file) });
  placed[i].shot = file;
  placed[i].box = box && {
    width: Math.round(box.width),
    height: Math.round(box.height),
  };
  placed[i].dom = await el.evaluate((node) => ({
    texts: node.querySelectorAll("svg text").length,
    paths: node.querySelectorAll("svg path").length,
    rects: node.querySelectorAll("svg rect").length,
    theme: document.documentElement.className.slice(0, 80),
  }));
  const wrong =
    box &&
    (Math.abs(box.width - placed[i].size.width) > 1 ||
      Math.abs(box.height - placed[i].size.height) > 1);
  console.log(
    `${wrong ? "크기 다름" : "찍음"} ${file} ${JSON.stringify(placed[i].box)}`,
  );
}
writeFileSync(
  join(OUT, "proposals.json"),
  `${JSON.stringify({ at: new Date().toISOString(), url, theme: THEME, placed, errors }, null, 1)}\n`,
);
console.log(
  `\n${placed.length}장 · page error ${errors.length} → ${join(OUT, "proposals.json")}`,
);
await browser.close();
process.exit(errors.length ? 1 : 0);
