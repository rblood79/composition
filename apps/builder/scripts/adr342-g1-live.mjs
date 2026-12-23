#!/usr/bin/env node
// ADR-342 Phase 1 live (headed Chrome, real Builder + Preview window) — 계층 표의 합계 범위 · 부모 하위 집계.
//
// 새 프로젝트에 계층 데이터 (E ─ M1 ─ P1 · P2, E ─ M2 — E 의 무게 칸만 비어 있다) 와 Table (계층,
// Status 열 「Sum」, 합계 행, 「빈 부모 칸에 하위 집계」) 를 만든다. 기대값은 손으로 센 값이다:
//   맨 아래 단계만 (기본) = P1 40 + P2 20 + M2 40 = 100 · 모든 단계 = 60 + 40 + 20 + 40 = 160 · 맨 위만 = 0
//   E 의 빈 칸 = 「≈ 100」 (참고 — 맨 아래 단계의 합)
// 확인: ① Builder Canvas record (합계 행 · 부모 칸 · 파생 변형 `reference`) ② Preview 창 (펼침 · 합계 행 · 부모 칸
// · 칸 글자색이 낮아짐) ③ 범위를 바꾸면 두 곳이 같이 바뀐다.
//
//   BUILDER_URL=http://localhost:5173 [SHOT=dir] node apps/builder/scripts/adr342-g1-live.mjs
import { readFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { railButton } from "./railButton.mjs";

const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = process.env.SHOT ?? "/private/tmp/adr342-g1-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({
  headless: process.argv.includes("--headless"),
  channel: "chrome",
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1200 },
});
const page = await context.newPage();
const errors = [];
const watch = (p, name) => {
  p.on("pageerror", (e) => errors.push(`${name} pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error" && !/favicon/.test(m.location()?.url ?? ""))
      errors.push(`${name} console: ${m.text().slice(0, 300)}`);
  });
};
watch(page, "builder");
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`, JSON.stringify(detail));
};
const ROWS = [
  { id: "E", name: "E", type: "", parent: null, status: null },
  { id: "M1", name: "M1", type: "", parent: "E", status: 60 },
  { id: "P1", name: "P1", type: "", parent: "M1", status: 40 },
  { id: "P2", name: "P2", type: "", parent: "M1", status: 20 },
  { id: "M2", name: "M2", type: "", parent: "E", status: 40 },
];
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("zz-adr342-g1-live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const tableId = await page.evaluate(async (ROWS) => {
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
            id: "parts",
            name: "parts",
            keyField: "p-id",
            schema: [
              { id: "p-id", key: "id", type: "string" },
              { id: "p-name", key: "name", type: "string" },
              { id: "p-type", key: "type", type: "string" },
              {
                id: "p-parent",
                key: "parent",
                type: "reference",
                reference: {
                  collectionId: "parts",
                  keyField: "p-id",
                  hierarchy: { name: "Assembly", kind: "containment" },
                },
              },
              { id: "p-status", key: "status", type: "number" },
            ],
          },
          { op: "insert_rows", collectionId: "parts", rows: ROWS },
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
    const before = new Set(r.canvasInputs.keys());
    ws.execute(h.palette.catalogPaletteInsertPlan(ctx, "Table").command);
    const table = [...r.canvasInputs.values()].find(
      (x) => r.typeOf(x) === "Table" && !before.has(x.id),
    ).sourceId;
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: table }],
        {
          collectionId: "data:collection:parts",
          fieldMap: { parentId: "data:field:p-parent" },
        },
        ws.newId,
      ),
    );
    return table;
  }, ROWS);
  await page.waitForTimeout(1200);

  // Status 열 「Sum」 · 합계 행 · 「빈 부모 칸에 하위 집계」 켬 · 합계 대상 기본 (맨 아래).
  const setup = await page.evaluate(async (tableId) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const r = ws.root;
    const c = h.commands;
    const { catalogTableTotalsCommand } =
      await import("/src/builder/catalogRuntime/tableTotals.ts");
    const header = [...r.domInputs.values()].find(
      (x) => x.ruleId === "TableHeader",
    );
    const cols = header.children.map((id) => r.domInputs.get(id));
    const status = cols.find((x) => x.props.key === "status");
    if (!status) return { cols: cols.map((x) => x.props.key) };
    ws.execute(
      c.setFields({
        targets: [ws.positionOfRecord(status.id).target],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
    ws.execute(
      catalogTableTotalsCommand(ws.runtime.graph, tableId, true, ws.newId),
    );
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: tableId }],
        props: { showParentAggregates: { kind: "set", value: true } },
      }),
    );
    return { ok: true };
  }, tableId);
  if (!setup.ok) throw new Error(`no status column: ${JSON.stringify(setup)}`);
  await page.waitForTimeout(1200);

  const canvasRead = () =>
    page.evaluate(() => {
      const r = window.__COMPOSITION_CATALOG__.workspace.root;
      const cells = [...r.domInputs.values()].filter(
        (x) => x.ruleId === "Cell",
      );
      const refCell = cells.find((x) =>
        String(x.props.children ?? "").startsWith("≈"),
      );
      const footer = [...r.domInputs.values()].find(
        (x) => x.ruleId === "TableFooter",
      );
      const footCells = footer
        ? footer.children
            .map((id) => r.domInputs.get(id))
            .flatMap((row) =>
              (row?.children ?? []).map((id) => r.domInputs.get(id)),
            )
            .map((x) => String(x?.props.children ?? ""))
        : [];
      return {
        ref: refCell && {
          text: refCell.props.children,
          mark: refCell.props._referenceCell,
          derived: refCell.derivedProps?.reference,
        },
        footer: footCells,
      };
    });
  const setScope = (value) =>
    page.evaluate(
      (arg) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: arg.tableId }],
            props: { treeTotals: { kind: "set", value: arg.value } },
          }),
        );
      },
      { tableId, value },
    );

  let canvas = await canvasRead();
  record(
    "1 Canvas — 기본 (맨 아래): E 칸 ≈ 100 참고 · 합계 100",
    canvas.ref?.text === "≈ 100" &&
      canvas.ref?.mark === true &&
      canvas.ref?.derived === "true" &&
      canvas.footer.includes("100"),
    canvas,
  );
  await page.screenshot({ path: `${OUT}/canvas-leaves.png` });
  // Canvas 의 칸 글자색 — 참고 칸 (≈ 100) 이 합계 칸 (100) 보다 옅다 (가장 어두운 픽셀의 밝기).
  const shot = (await page.screenshot()).toString("base64");
  const darkest = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const scale = img.width / window.innerWidth;
    const lowest = (x, y, w, h) => {
      const d = g.getImageData(x * scale, y * scale, w * scale, h * scale).data;
      let m = 765;
      for (let i = 0; i < d.length; i += 4)
        m = Math.min(m, d[i] + d[i + 1] + d[i + 2]);
      return m;
    };
    return { ref: lowest(940, 119, 40, 15), total: lowest(940, 147, 40, 15) };
  }, shot);
  record(
    "1b Canvas — 참고 칸 글자가 합계 칸보다 옅다 (픽셀)",
    darkest.ref > darkest.total,
    darkest,
  );
  await setScope("all");
  await page.waitForTimeout(800);
  canvas = await canvasRead();
  record(
    "2 Canvas — 모든 단계: 합계 160",
    canvas.footer.includes("160"),
    canvas,
  );
  await setScope("top");
  await page.waitForTimeout(800);
  canvas = await canvasRead();
  record(
    "3 Canvas — 맨 위만: 합계 0 (E 칸은 비어 있다)",
    canvas.footer.some((t) => t === "0"),
    canvas,
  );
  await setScope("leaves");
  await page.waitForTimeout(800);

  // Properties 패널 — Table 의 「합계 대상」 · 「빈 부모 칸에 하위 집계」 와 Column 의 「합계 대상」.
  await page.evaluate((tableId) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const record = [...ws.root.canvasInputs.values()].find(
      (x) => x.sourceId === tableId,
    );
    ws.selectItems([ws.itemOfRecord(record.id)]);
  }, tableId);
  await page.waitForTimeout(600);
  const properties = railButton(page, "properties");
  if ((await properties.getAttribute("aria-pressed")) !== "true") {
    await properties.click();
    await page.waitForTimeout(1200);
  }
  const panelText = await page.evaluate(() => document.body.innerText);
  record(
    "1c Properties 패널 — Table 의 「합계 대상」 · 「빈 부모 칸에 하위 집계」",
    /Total over|합계 대상/.test(panelText) &&
      /Sub-aggregates in empty parent cells|빈 부모 칸에 하위 집계/.test(
        panelText,
      ),
    {
      total: /Total over|합계 대상/.test(panelText),
      sub: /Sub-aggregates in empty parent cells|빈 부모 칸에 하위 집계/.test(
        panelText,
      ),
    },
  );
  await page.screenshot({ path: `${OUT}/panel-table.png` });
  // Preview 창 (열 때의 문서를 읽는다 — 범위마다 새로 연다)
  let pub;
  const openPreview = async () => {
    await pub?.close();
    const popup = context.waitForEvent("page", { timeout: 30000 });
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) =>
          ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
        )
        ?.click(),
    );
    pub = await popup;
    watch(pub, "preview");
    await pub.waitForURL((url) => String(url) !== "about:blank", {
      timeout: 30000,
    });
    await pub.waitForSelector('[role="treegrid"] tbody [role="row"]', {
      timeout: 60000,
    });
    await pub.waitForTimeout(1000);
  };
  await openPreview();
  const preview = () =>
    pub.evaluate(() => {
      const process_html = (c) =>
        c
          ? "style=" +
            c.getAttribute("style") +
            " | color=" +
            getComputedStyle(c).color +
            " | inner=" +
            [...c.querySelectorAll("*")]
              .map((x) => x.tagName + ":" + getComputedStyle(x).color)
              .join(",")
          : null;
      const rows = [...document.querySelectorAll('tbody [role="row"]')].map(
        (row) => [
          (row.querySelector('[role="rowheader"]')?.textContent ?? "").trim(),
          (
            row.querySelectorAll('[role="gridcell"]')[1]?.textContent ?? ""
          ).trim(),
          getComputedStyle(row.querySelectorAll('[role="gridcell"]')[1] ?? row)
            .color,
        ],
      );
      const foot = [
        ...document.querySelectorAll(
          'tfoot [role="row"] [role="gridcell"], tfoot [role="row"] [role="rowheader"]',
        ),
      ].map((c) => (c.textContent ?? "").trim());
      const cell = document.querySelector(
        'tbody [role="row"] [role="gridcell"]:nth-child(3)',
      );
      const html = process_html(cell);
      return { rows, foot, html };
    });
  let view = await preview();
  record(
    "4 Preview — 맨 위 행 E 의 빈 칸 ≈ 100 · 합계 행 100",
    view.rows[0]?.[1] === "≈ 100" && view.foot.includes("100"),
    view,
  );
  // 펼침 — E · M1
  for (let i = 0; i < 2; i += 1) {
    await pub.evaluate((i) => {
      const chevrons = [...document.querySelectorAll('tbody [slot="chevron"]')];
      chevrons[i]?.click();
    }, i);
    await pub.waitForTimeout(500);
  }
  view = await preview();
  const byName = Object.fromEntries(view.rows.map((r) => [r[0], r]));
  const refColor = byName.E?.[2];
  const ownColor = byName.P1?.[2];
  record(
    "5 Preview — E ≈ 100 · M1 60 (값 있음, 참고 아님) · P1 40 · 참고 칸 글자색이 낮아짐",
    byName.E?.[1] === "≈ 100" &&
      byName.M1?.[1] === "60" &&
      byName.P1?.[1] === "40" &&
      refColor !== ownColor,
    { rows: view.rows, refColor, ownColor },
  );
  await pub.screenshot({ path: `${OUT}/preview-leaves.png` });
  // 범위를 바꾼 문서를 Preview 가 새로 열면 같은 값이 나온다 (Canvas 와 같은 함수 — 한쪽만 바뀌지 않는다).
  await setScope("all");
  await page.waitForTimeout(1500);
  await openPreview();
  view = await preview();
  record(
    "6 Preview — 모든 단계: 합계 160 · E 참고 ≈ 160",
    view.foot.includes("160") && view.rows[0]?.[1] === "≈ 160",
    view,
  );
  await pub.screenshot({ path: `${OUT}/preview-all.png` });
  await setScope("top");
  await page.waitForTimeout(1500);
  await openPreview();
  view = await preview();
  record("7 Preview — 맨 위만: 합계 0", view.foot.includes("0"), view);
  await setScope("leaves");
  await page.waitForTimeout(1500);
  await openPreview();
  view = await preview();
  record("8 Preview — 다시 맨 아래: 합계 100", view.foot.includes("100"), view);
} catch (error) {
  record("script", false, String(error?.stack ?? error));
}
record("console / page 오류 없음", errors.length === 0, errors.slice(0, 5));
console.log(
  JSON.stringify({
    pass: results.filter((r) => r.ok).length,
    total: results.length,
  }),
);
await browser.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
