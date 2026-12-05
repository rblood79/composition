#!/usr/bin/env node
// ADR-334 live — the palette's Gantt is the `Gantt` type: `Gantt > Toolbar + Table` in Layers · the
// root's props in the Design panel · the Table's time axis from the root · the toolbar linked by
// slot (a button removed, the rest stay) · Preview (Compare Mode) draws the same · saved and
// reopened.
//
//   BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr334-gantt-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr334-gantt-live";
mkdirSync(OUT, { recursive: true });
const HEADED = process.argv.includes("--headed");
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: !HEADED });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};

// The Gantt's facts as the Builder holds them (document · Canvas records).
const read = () =>
  page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const graph = ws.runtime.graph;
    const records = [...ws.root.canvasInputs.values()];
    const gantt = records.find((r) => r.ruleId === "Gantt");
    const kids = (gantt?.children ?? []).map((id) =>
      ws.root.canvasInputs.get(id),
    );
    const table = records.find(
      (r) => typeof r.props.catalogTimelineSource === "string",
    );
    // (Its tasks and its view are two props — `catalogTimelineSourceOf`.)
    const source = table
      ? {
          ...JSON.parse(table.props.catalogTimelineSource),
          ...JSON.parse(table.props.catalogTimelineView ?? "{}"),
        }
      : undefined;
    const slotted = (slot) => records.find((r) => r.props.slot === slot);
    const node = gantt && graph.getEntry(ws.itemOfRecord(gantt.id)?.target?.id);
    return {
      gantt: gantt?.id,
      ganttNode: node?.id,
      definition: node?.definitionId,
      partTypes: kids.map((k) => k?.ruleId ?? k?.bindingId),
      scale: source?.scale,
      start: source?.start,
      period: slotted("title")?.props.children,
      slots: [
        "today",
        "previous",
        "next",
        "zoomOut",
        "zoomIn",
        "addTask",
        "scale",
      ].filter((slot) => !!slotted(slot)),
      layers: [
        ...document.querySelectorAll("[data-layer-name], [role=treeitem]"),
      ]
        .map((el) => el.textContent?.trim())
        .filter((text) => text && /^(Gantt|Toolbar|Table)/.test(text))
        .slice(0, 6),
    };
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr334 gantt live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
  );
  await page.waitForTimeout(1500);
  const projectUrl = page.url();

  // 1. The palette's Gantt (the real insert plan the palette runs).
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const ctx = {
      graph: ws.runtime.graph,
      records: ws.root.domInputs,
      selection: () => [],
      itemOfRecord: (i) => ws.itemOfRecord(i),
      pageContent: () => ({
        kind: "node",
        id: ws.runtime.graph.getEntry(ws.session.getSnapshot().pageId)
          .children[0],
      }),
      newId: ws.newId,
    };
    const plan = h.palette.catalogPaletteInsertPlan(ctx, "Gantt");
    ws.execute(plan.command);
  });
  await page.waitForTimeout(1200);
  const placed = await read();
  check(
    "place: the Gantt type's origin",
    placed.definition === "lib:definition:origin-component-gantt",
    placed.definition,
  );
  check(
    "place: parts are Toolbar · Table (+ editor)",
    placed.partTypes[0] === "Toolbar" && placed.partTypes[1] === "Table",
    placed.partTypes,
  );
  check(
    "place: the Table's axis from the root (week · 2026-11-23)",
    placed.scale === "week" && placed.start === "2026-11-23",
    { scale: placed.scale, start: placed.start },
  );
  check(
    "place: the period heading (title slot) shows the axis",
    /\d{4}/.test(String(placed.period)),
    placed.period,
  );
  check("place: the toolbar's slots", placed.slots.length === 7, placed.slots);
  await page.screenshot({ path: `${OUT}/1-placed.png` });

  // 2. The Design panel shows the Gantt's own props (select the Gantt).
  await page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    ws.session.select([ws.itemOfRecord(id)]);
  }, placed.gantt);
  await page.waitForTimeout(500);
  // (The Design panel — ⌥5; the UI may be in English or Korean.)
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Alt+Digit5");
  await page.waitForTimeout(1200);
  const panelText = await page.evaluate(() => document.body.innerText);
  writeFileSync(`${OUT}/panel.txt`, panelText);
  for (const labels of [
    ["Time scale", "시간 단위", "시간 척도"],
    ["Start date", "시작 날짜", "시작일"],
    ["Shade weekends", "주말"],
    ["Read only", "읽기 전용"],
  ])
    check(
      `panel: ${labels[0]}`,
      labels.some((label) => panelText.includes(label)),
      labels,
    );
  await page.screenshot({ path: `${OUT}/2-panel.png` });

  // 3. A root prop reaches the Table's axis and the toolbar (month).
  await page.evaluate((id) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id }],
        props: { defaultScale: { kind: "set", value: "month" } },
      }),
    );
  }, placed.ganttNode);
  await page.waitForTimeout(800);
  const month = await read();
  check(
    "root defaultScale=month → axis month",
    month.scale === "month",
    month.scale,
  );

  // 4. The add-task button removed: the other slots stay (no fixed part).
  const removed = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const add = [...ws.root.canvasInputs.values()].find(
      (r) => r.props.slot === "addTask",
    );
    try {
      ws.execute(
        h.commands.removeTargets({ targets: [ws.itemOfRecord(add.id).target] }),
      );
      return "removed";
    } catch (e) {
      return String(e?.code ?? e);
    }
  });
  await page.waitForTimeout(800);
  const afterRemove = await read();
  check("remove addTask", removed === "removed", removed);
  check(
    "remove addTask: the rest stay",
    afterRemove.slots.join() === "today,previous,next,zoomOut,zoomIn,scale",
    afterRemove.slots,
  );
  await page.screenshot({ path: `${OUT}/3-removed.png` });

  // 5. Preview (Compare Mode): the same Gantt — toolbar, period, task bars.
  const compare = page
    .locator('[aria-label="Compare mode (Preview + Skia)"]')
    .first();
  if (await compare.isVisible().catch(() => false)) {
    await compare.click();
    const frame = page.frameLocator("#previewFrame");
    await frame
      .getByRole("toolbar", { name: /Gantt navigation|간트 탐색/ })
      .waitFor({ timeout: 30000 });
    const preview = await frame.locator("body").evaluate((body) => ({
      heading: body.querySelector(".react-aria-CalendarHeading")?.textContent,
      buttons: [...body.querySelectorAll("[role=toolbar] button")].map(
        (b) => b.getAttribute("aria-label") || b.textContent?.trim(),
      ),
      bars: body.querySelectorAll(
        "[role=grid] [role=row], [role=treegrid] [role=row]",
      ).length,
      grid: !!body.querySelector("[role=grid], [role=treegrid]"),
    }));
    check(
      "preview: toolbar · period heading",
      /\d{4}/.test(String(preview.heading)),
      preview.heading,
    );
    check(
      "preview: no add-task button (removed)",
      !preview.buttons.some((b) => /Add task|작업 추가/.test(String(b))),
      preview.buttons,
    );
    check(
      "preview: the Table grid with task rows",
      preview.grid && preview.bars > 0,
      { rows: preview.bars },
    );
    await page.screenshot({ path: `${OUT}/4-compare.png` });
    await page.locator('[aria-label="Skia only mode"]').first().click();
    await page.waitForTimeout(600);
    // Preview mode — the running page: the toolbar's slots move the period · zoom.
    const [popup] = await Promise.all([
      context.waitForEvent("page", { timeout: 8000 }).catch(() => undefined),
      page.locator('[aria-label="Preview"]').first().click(),
    ]);
    const run = popup ?? page;
    const root = popup ? run : run.frameLocator("#previewFrame");
    if (popup) await popup.waitForLoadState();
    const heading = root.locator(".react-aria-CalendarHeading").first();
    await heading.waitFor({ timeout: 30000 });
    const before = await heading.textContent();
    // (The slots' presses come with the Gantt's lazy controller — press until it has loaded.)
    let next = before;
    for (let tries = 0; tries < 20 && next === before; tries++) {
      await root
        .getByRole("button", { name: /Next period|다음 기간/ })
        .first()
        .click();
      await run.waitForTimeout(500);
      next = await heading.textContent();
    }
    check(
      "preview: Next period (slot next) moves the period",
      next !== before,
      { before, next },
    );
    const scaleButton = root
      .getByRole("button", { name: /Time scale|시간 단위/ })
      .first();
    await scaleButton.click();
    await root
      .getByRole("option", { name: /^(Week|주)$/ })
      .first()
      .click();
    await run.waitForTimeout(600);
    const scaleText = await scaleButton.textContent();
    check(
      "preview: scale Select (slot scale) → week",
      /Week|주/.test(String(scaleText)),
      scaleText,
    );
    await root
      .getByRole("button", { name: /Zoom in|확대/ })
      .first()
      .click();
    await run.waitForTimeout(400);
    check(
      "preview: Zoom in (slot zoomIn) — no error",
      errors.length === 0,
      errors,
    );
    await run.screenshot({ path: `${OUT}/4-preview.png` });
    if (popup) await popup.close();
  } else check("preview: Compare Mode button", false, "not found");

  // 6. Saved and reopened: the root's month, the removed button.
  await page.waitForTimeout(1500);
  await page.goto(projectUrl);
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
  );
  await page.waitForTimeout(2000);
  const reopened = await read();
  check(
    "reopen: the Gantt type",
    reopened.definition === "lib:definition:origin-component-gantt",
    reopened.definition,
  );
  check("reopen: month kept", reopened.scale === "month", reopened.scale);
  check(
    "reopen: addTask still removed",
    !reopened.slots.includes("addTask"),
    reopened.slots,
  );
  await page.screenshot({ path: `${OUT}/5-reopened.png` });
  // 7. Code view — `<Gantt>` with the Toolbar · Table inside, read without an error.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Alt+Digit9");
  await page.waitForSelector(".cm-content", { timeout: 30000 });
  await page.waitForTimeout(1200);
  // (CodeMirror keeps only the lines in view as elements: scroll its scroller and gather the lines by
  //  their gutter numbers.)
  const code = await page.evaluate(async () => {
    const scroller = document.querySelector(".cm-scroller");
    const lines = new Map();
    for (let top = 0; ; top += scroller.clientHeight * 0.7) {
      scroller.scrollTop = top;
      await new Promise((resolve) => setTimeout(resolve, 60));
      const numbers = [
        ...document.querySelectorAll(".cm-lineNumbers .cm-gutterElement"),
      ].filter(
        (el) =>
          el.style.visibility !== "hidden" && /^\d+$/.test(el.textContent),
      );
      // (Paired by height, not order: CodeMirror keeps the cursor's line in the DOM off view.)
      const texts = new Map(
        [...document.querySelectorAll(".cm-content .cm-line")].map((line) => [
          Math.round(line.getBoundingClientRect().top),
          line.textContent,
        ]),
      );
      for (const el of numbers) {
        const text = texts.get(Math.round(el.getBoundingClientRect().top));
        if (text !== undefined) lines.set(Number(el.textContent), text);
      }
      if (top > scroller.scrollHeight) break;
    }
    return [...lines.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, text]) => text)
      .join("\n");
  });
  // (The gatherer pairs gutter numbers with lines in view — the closing tags carry the structure.)
  writeFileSync(`${OUT}/code.tsx`, code);
  check(
    "code view: <Gantt …> holds <Toolbar> and <Table>",
    /<Gantt[\s>]/.test(code) &&
      /<\/Toolbar>/.test(code) &&
      /<\/Table>/.test(code) &&
      /<\/Gantt>/.test(code) &&
      code.indexOf("</Toolbar>") < code.indexOf("</Table>") &&
      code.indexOf("</Table>") < code.indexOf("</Gantt>"),
    code
      .split("\n")
      .filter((l) => /Gantt|Toolbar|<Table/.test(l))
      .slice(0, 6),
  );
  // (ADR-332 fixed runtime parts — the task editor · the Add task form — are no code positions.)
  check(
    "code view: no fixed runtime part (task editor Modal · Add task form)",
    !code.includes('<Slot name="button-group/Buttons">') &&
      !code.includes("Aardvark") &&
      !/<Form[\s>]/.test(code),
    code
      .split("\n")
      .filter((l) => /Modal|Slot name|Aardvark|<Form/.test(l))
      .slice(0, 6),
  );
  await page.screenshot({ path: `${OUT}/6-code.png` });
  await page.keyboard.press("Alt+Digit9");
  // 8. The Library page opens with the Gantt origin's card.
  const library = await page.evaluate(async () => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    try {
      ws.showDefinition("view:components");
    } catch (e) {
      return { error: String(e?.code ?? e?.message ?? e).slice(0, 200) };
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const gantts = [...ws.root.domInputs.values()].filter(
      (r) => r.ruleId === "Gantt",
    );
    return { gantts: gantts.length };
  });
  check(
    "library page: opens with the Gantt card",
    !library.error && library.gantts >= 1,
    library,
  );
  await page.screenshot({ path: `${OUT}/7-library.png` });
  check("no page errors", errors.length === 0, errors.slice(0, 5));
} catch (error) {
  check("run", false, String(error?.stack ?? error).slice(0, 600));
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
