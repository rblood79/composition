#!/usr/bin/env node
// ADR-330 Phase 2 (G2) 액션 바 live — 버튼을 유지해도 누르는 순간의 선택에 실행된다.
//   새 프로젝트에 절대 배치 frame P · Q · R 를 놓고 (문서 명령), 실제 액션 바 버튼을 누른다.
//   ① 단일 P → Q 뒤 액션 바 Duplicate — Q 바로 뒤에 사본 (P 가 아님). 같은 버튼 요소가 남아 있다
//   ② 단일 P → Q 뒤 ⋯ (More actions) 메뉴의 Delete — Q 가 지워진다
//   ③ 다중 {P, Q} → {Q, R} 뒤 액션 바 Group — 새 frame 이 Q · R 을 담는다, P 는 남는다
//   각각 undo (⌘Z) 1 회로 본문 자식 목록이 이전 그대로. page error 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr330-action-bar-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr330-action-bar-live";
mkdirSync(OUT, { recursive: true });
const HEADED = process.argv.includes("--headed");
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`,
  );
};

const state = loadStorageState(
  `${REPO}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: !HEADED });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));
const undoKey = process.platform === "darwin" ? "Meta+z" : "Control+z";

/** The open page's body id and its children; `ids` = the P · Q · R node ids. */
const body = () =>
  page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const graph = ws.runtime.graph;
    const pageEntry = graph.getEntry(ws.session.getSnapshot().pageId);
    const bodyId = pageEntry.children[0];
    return graph.getEntry(bodyId).children;
  });
const childrenOf = (id) =>
  page.evaluate((nodeId) => {
    const entry =
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(nodeId);
    return entry?.kind === "node" ? entry.children : [];
  }, id);
const select = (ids) =>
  page.evaluate((nodeIds) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    ws.selectRecords(nodeIds.map((id) => ws.root.recordsOfSource(id)[0]));
  }, ids);
const settle = () => page.waitForTimeout(400);
/** Marks the bar button so a later look can tell whether React kept the same element. */
const mark = (name) =>
  page
    .getByRole("button", { name, exact: true })
    .evaluate((el) => el.setAttribute("data-adr330-kept", "1"));
const kept = (name) =>
  page
    .getByRole("button", { name, exact: true })
    .evaluate((el) => el.getAttribute("data-adr330-kept") === "1");
const undo = async () => {
  await page.locator("[data-canvas-container]").first().focus();
  await page.keyboard.press(undoKey);
  await settle();
};

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr330 action bar live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  // P · Q · R: 40 × 20 frames, absolute, apart (the same as the unit test).
  const ids = await page.evaluate(() => {
    const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
    const graph = ws.runtime.graph;
    const bodyId = graph.getEntry(ws.session.getSnapshot().pageId).children[0];
    const set = (value) => ({ kind: "set", value });
    const node = (x, y) => ({
      kind: "node",
      id: ws.newId("node"),
      definitionId: "lib:definition:type-frame",
      children: [],
      props: {},
      visual: {},
      sizing: {
        width: { kind: "set", value: 40 },
        height: { kind: "set", value: 20 },
      },
      descendantOverrides: [],
      layout: {
        position: set("absolute"),
        insetLeft: set(`${x}px`),
        insetTop: set(`${y}px`),
      },
    });
    const entries = [node(40, 40), node(140, 90), node(240, 140)];
    ws.execute(
      commands.insertNodes({
        parent: { kind: "node", id: bodyId },
        entries,
        rootIds: entries.map((e) => e.id),
        newId: ws.newId,
      }),
    );
    return entries.map((e) => e.id);
  });
  const [P, Q, R] = ids;
  await settle();

  // ① Duplicate after P → Q
  await select([P]);
  await settle();
  await mark("Duplicate");
  await select([Q]);
  await settle();
  const keptDuplicate = await kept("Duplicate");
  let before = await body();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await settle();
  let after = await body();
  const copy = after.find((id) => !before.includes(id));
  record(
    "① Duplicate after P → Q copies Q",
    !!copy &&
      after.indexOf(copy) === after.indexOf(Q) + 1 &&
      after.length === before.length + 1,
    {
      keptButton: keptDuplicate,
      before,
      after,
    },
  );
  await undo();
  record(
    "① one undo restores",
    JSON.stringify(await body()) === JSON.stringify(before),
    {
      body: await body(),
    },
  );
  await page.screenshot({ path: `${OUT}/1-duplicate.png` });

  // ② ⋯ Delete after P → Q
  await select([P]);
  await settle();
  await select([Q]);
  await settle();
  before = await body();
  await page.getByRole("button", { name: "More actions", exact: true }).click();
  await settle();
  await page
    .getByRole("menuitem", { name: /^Delete/ })
    .first()
    .click();
  await settle();
  after = await body();
  record(
    "② ⋯ Delete after P → Q deletes Q",
    !after.includes(Q) && after.includes(P) && after.includes(R),
    {
      before,
      after,
    },
  );
  await undo();
  record(
    "② one undo restores",
    JSON.stringify(await body()) === JSON.stringify(before),
    {
      body: await body(),
    },
  );

  // ③ Group after {P, Q} → {Q, R}
  await select([P, Q]);
  await settle();
  await mark("Group");
  await select([Q, R]);
  await settle();
  const keptGroup = await kept("Group");
  before = await body();
  await page.getByRole("button", { name: "Group", exact: true }).click();
  await settle();
  after = await body();
  const group = after.find((id) => !before.includes(id));
  const grouped = group ? await childrenOf(group) : [];
  record(
    "③ Group after {P, Q} → {Q, R} groups Q · R",
    JSON.stringify(grouped) === JSON.stringify([Q, R]) && after.includes(P),
    {
      keptButton: keptGroup,
      after,
      grouped,
    },
  );
  await page.screenshot({ path: `${OUT}/3-group.png` });
  await undo();
  record(
    "③ one undo restores",
    JSON.stringify(await body()) === JSON.stringify(before),
    {
      body: await body(),
    },
  );

  record("page errors 0", errors.length === 0, errors);
} catch (error) {
  record("run", false, String(error?.stack ?? error));
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  writeFileSync(
    `${OUT}/results.json`,
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
}
const failed = results.filter((r) => !r.pass).length;
process.stdout.write(`${results.length - failed}/${results.length} PASS\n`);
process.exit(failed ? 1 : 0);
