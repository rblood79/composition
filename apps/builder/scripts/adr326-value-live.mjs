#!/usr/bin/env node
// ADR-326 후속 live — 5,000 끝 항목을 연결한 Cascader 의 값 쓰기 비용 (사용자 「별도 후속 작업 시작해」
// 2026-11-29). 실제 Builder 에서 5 × 10 × 10 × 10 중첩 표에 연결한 Cascader 셋 (columns · tree · drill,
// 모두 「Open」) 을 놓고, 값을 단계가 다른 끝 항목으로 바꿔 쓴다 — 기대값은 이 파일에 적었다.
//   1 값 쓰기 1 회 (`workspace.execute` + 다음 그리기 프레임) 중앙값 < 1,000 ms (세 방식 — 사용자 「1초 넘게 멈춤」,
//     수리 전 같은 하니스 Chrome 4.1 s · WebKit 5.5 s. 처음 잡은 300 ms 는 못 미쳤다 — 남은 몫은 Canvas 의
//     필드 subtree 다시 그리기)
//   2 쓴 뒤의 Canvas record (항목 · 부품의 숨김 · 파생 값) = 새로고침해 다시 연 문서의 record
//   3 Canvas 의 보이는 항목: tree 는 고른 값의 조상까지 펼침 (뿌리 5 + 10 × 3 = 35 행) ·
//     drill 은 고른 값의 단계 10 행 + 경로 조상 3 (`pass` — 상자 없이 서 있음) · columns 는 첫 단계 5 행
//   4 필드 label 쓰기 1 회 (같은 방식으로 잼) 중앙값 < 1,000 ms — 후속 3 (2026-11-29): 수리 전 같은 하니스 Chrome
//     3.2 s (template 이 묶은 key 하나에 record 27,807 을 다시 해석), 수리 뒤 0.29 ~ 0.40 s. 2 의 record 대조가
//     label 쓴 뒤 상태를 본다
//   page error 0
//
//   BROWSER=webkit BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr326-value-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr326-value-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const WEBKIT = process.env.BROWSER === "webkit";
const NAME = WEBKIT ? "webkit" : "chrome";
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} [${NAME}] ${id} — ${JSON.stringify(detail).slice(0, 900)}\n`,
  );
};
const state = JSON.parse(
  readFileSync(
    process.env.AUTH_STATE ?? `${REPO}/apps/builder/scripts/.auth-session.json`,
    "utf8",
  ),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = WEBKIT
  ? await webkit.launch()
  : await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));
const settle = (ms = 250) => page.waitForTimeout(ms);
const BIG = Array.from({ length: 5 }, (_, a) => ({
  id: `A${a}`,
  name: `Area ${a}`,
  sub: Array.from({ length: 10 }, (_, b) => ({
    id: `A${a}B${b}`,
    name: `Block ${a}-${b}`,
    sub: Array.from({ length: 10 }, (_, c) => ({
      id: `A${a}B${b}C${c}`,
      name: `Cell ${a}-${b}-${c}`,
      sub: Array.from({ length: 10 }, (_, d) => ({
        id: `A${a}B${b}C${c}D${d}`,
        name: `Leaf ${a}-${b}-${c}-${d}`,
      })),
    })),
  })),
}));
const VALUES = ["A1B2C3D4", "A4B0C9D1", "A0B5C5D5", "A3B3C1D9", "A2B8C0D0"];
const MODES = ["columns", "tree", "drill"];
const EXPECT_SHOWN = { columns: 5, tree: 35, drill: 13 };

/** Each field's items and parts as the Canvas holds them: hidden · derived values. */
const snapshot = () =>
  page.evaluate(() => {
    const r = window.__COMPOSITION_CATALOG__.workspace.root;
    const out = {};
    for (const field of [...r.canvasInputs.values()].filter(
      (x) => r.typeOf(x) === "Cascader",
    )) {
      const rows = [];
      let shown = 0;
      const visit = (id) => {
        const rec = r.canvasInputs.get(id);
        if (!rec) return;
        if (
          r.typeOf(rec) === "CascaderItem" ||
          r.typeOf(rec.parentId && r.canvasInputs.get(rec.parentId)) ===
            "CascaderItem"
        )
          rows.push(
            `${rec.id}|${rec.hidden === true}|${JSON.stringify(rec.derivedProps ?? null)}`,
          );
        if (r.typeOf(rec) === "CascaderItem" && rec.hidden !== true) shown++;
        for (const child of rec.children) visit(child);
      };
      visit(field.id);
      out[field.props.label] = { rows: rows.sort(), shown };
    }
    return out;
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await settle(300);
  await page.keyboard.type(`adr326 value live ${NAME}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await settle(1500);
  await page.evaluate(
    async ({ BIG, MODES }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const r = ws.root;
      const c = h.commands;
      const { useDataStore } = await import("/src/builder/stores/data.ts");
      await useDataStore.getState().applyDataChange(
        {
          origin: "user",
          ops: [
            {
              op: "create_collection",
              id: "big",
              name: "big",
              schema: [
                { id: "b-id", key: "id", type: "string" },
                { id: "b-name", key: "name", type: "string" },
                { id: "b-sub", key: "sub", type: "array" },
              ],
            },
            { op: "insert_rows", collectionId: "big", rows: BIG },
          ],
        },
        { projectId: location.pathname.split("/").at(-1) },
      );
      const ctx = {
        graph: ws.runtime.graph,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
        newId: ws.newId,
      };
      for (const mode of MODES) {
        const before = new Set(r.canvasInputs.keys());
        ws.execute(h.palette.catalogPaletteInsertPlan(ctx, "Cascader").command);
        const id = [...r.canvasInputs.values()].find(
          (x) => r.typeOf(x) === "Cascader" && !before.has(x.id),
        ).sourceId;
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id }],
            {
              collectionId: "data:collection:big",
              fieldMap: {
                value: "data:field:b-id",
                children: "data:field:b-sub",
              },
            },
            ws.newId,
          ),
        );
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id }],
            props: {
              label: { kind: "set", value: mode },
              mode: { kind: "set", value: mode },
              defaultOpen: { kind: "set", value: true },
            },
          }),
        );
      }
      ws.selectItems([]);
    },
    { BIG, MODES },
  );
  await settle(2500);

  if (process.env.PROFILE && !WEBKIT) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
    await cdp.send("Profiler.start");
    await page.evaluate(
      () =>
        new Promise((done) => {
          const h = window.__COMPOSITION_CATALOG__;
          const ws = h.workspace;
          const r = ws.root;
          const field = [...r.canvasInputs.values()].find(
            (x) => r.typeOf(x) === "Cascader" && x.props.label === "tree",
          );
          ws.execute(
            h.commands.setFields({
              targets: [{ kind: "node", id: field.sourceId }],
              props: { defaultValue: { kind: "set", value: "A2B2C2D2" } },
            }),
          );
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        }),
    );
    const { profile } = await cdp.send("Profiler.stop");
    writeFileSync(process.env.PROFILE, JSON.stringify(profile));
  }
  const times = {};
  for (const mode of MODES) {
    const ms = [];
    for (const value of VALUES)
      ms.push(
        await page.evaluate(
          ({ mode, value }) =>
            new Promise((done) => {
              const h = window.__COMPOSITION_CATALOG__;
              const ws = h.workspace;
              const r = ws.root;
              const field = [...r.canvasInputs.values()].find(
                (x) => r.typeOf(x) === "Cascader" && x.props.label === mode,
              );
              const t = performance.now();
              ws.execute(
                h.commands.setFields({
                  targets: [{ kind: "node", id: field.sourceId }],
                  props: { defaultValue: { kind: "set", value } },
                }),
              );
              requestAnimationFrame(() =>
                requestAnimationFrame(() => done(performance.now() - t)),
              );
            }),
          { mode, value },
        ),
      );
    await settle(300);
    const sorted = [...ms].sort((a, b) => a - b);
    times[mode] = { median: Math.round(sorted[2]), all: ms.map(Math.round) };
  }
  record(
    "1 값 쓰기 1 회 (execute + 다음 그리기) 중앙값 < 1,000 ms — 세 방식",
    MODES.every((mode) => times[mode].median < 1000),
    times,
  );
  const labelTimes = {};
  for (const mode of MODES) {
    const ms = [];
    for (const label of ["Region", "Area", "Zone", "Place", mode])
      ms.push(
        await page.evaluate(
          ({ mode, label, last }) =>
            new Promise((done) => {
              const h = window.__COMPOSITION_CATALOG__;
              const ws = h.workspace;
              const r = ws.root;
              // (The fields are found by their mode — the label is what this writes.)
              const field = [...r.canvasInputs.values()].find(
                (x) => r.typeOf(x) === "Cascader" && x.props.mode === mode,
              );
              const t = performance.now();
              ws.execute(
                h.commands.setFields({
                  targets: [{ kind: "node", id: field.sourceId }],
                  props: { label: { kind: "set", value: last ? mode : label } },
                }),
              );
              requestAnimationFrame(() =>
                requestAnimationFrame(() => done(performance.now() - t)),
              );
            }),
          { mode, label, last: label === mode },
        ),
      );
    await settle(300);
    const sorted = [...ms].sort((a, b) => a - b);
    labelTimes[mode] = {
      median: Math.round(sorted[2]),
      all: ms.map(Math.round),
    };
  }
  const after = await snapshot();
  await settle(1500);
  await page.reload();
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForFunction(
    () => {
      const r = window.__COMPOSITION_CATALOG__.workspace.root;
      return (
        [...r.canvasInputs.values()].filter(
          (x) => r.typeOf(x) === "CascaderItem",
        ).length > 1000
      );
    },
    null,
    { timeout: 60000 },
  );
  await settle(2500);
  const reopened = await snapshot();
  const same = MODES.map((mode) => {
    const a = after[mode]?.rows ?? [];
    const b = reopened[mode]?.rows ?? [];
    const differ = a.filter((row, i) => row !== b[i]);
    return {
      mode,
      records: a.length,
      differ: differ.length,
      first: differ[0] ?? null,
      second: b[a.indexOf(differ[0])] ?? null,
    };
  });
  record(
    "2 쓴 뒤의 Canvas record = 새로고침해 다시 연 문서의 record",
    same.every(
      (s) =>
        s.records > 1000 &&
        s.differ === 0 &&
        after[s.mode].rows.length === reopened[s.mode].rows.length,
    ),
    same,
  );
  record(
    "3 보이는 항목 — columns 5 · tree 35 (뿌리 5 + 10 × 3) · drill 13 (단계 10 + 경로 조상 3)",
    MODES.every((mode) => after[mode]?.shown === EXPECT_SHOWN[mode]),
    Object.fromEntries(MODES.map((mode) => [mode, after[mode]?.shown])),
  );
  record(
    "4 필드 label 쓰기 1 회 (execute + 다음 그리기) 중앙값 < 1,000 ms — 세 방식",
    MODES.every((mode) => labelTimes[mode].median < 1000),
    labelTimes,
  );
  await page.screenshot({ path: `${OUT}/${NAME}-after.png` });
} catch (error) {
  record(
    "실행 오류",
    false,
    String(error?.stack ?? error)
      .split("\n")
      .slice(0, 4)
      .join(" | "),
  );
}
record("page error 0", errors.length === 0, errors.slice(0, 4));
writeFileSync(`${OUT}/${NAME}.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.pass).length;
process.stdout.write(
  `\n[${NAME}] ${failed ? `FAIL ${failed}` : `ALL PASS ${results.length}`}\n`,
);
await browser.close();
process.exit(failed ? 1 : 0);
