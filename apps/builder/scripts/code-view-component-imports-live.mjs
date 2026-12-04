#!/usr/bin/env node
// Code view live — a component is imported from its file, `@composition/components/<file>` (사용자
// 결정 2026-12-04). A new project gets a TagGroup · Table
// (RAC), an ActionButton (S2) and a Timeline (composition) from the palette insert; the Code panel
// is opened from its toolbar button and its editor text is read.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/code-view-component-imports-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/code-view-component-imports-live";
mkdirSync(OUT, { recursive: true });
const HEADED = process.argv.includes("--headed");
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const TYPES = ["TagGroup", "Table", "ActionButton", "Timeline", "Popover"];

const state = loadStorageState(
  `${REPO}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: !HEADED });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(e.message));
let pass = true;
const check = (id, ok, detail) => {
  pass &&= ok;
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${detail}`);
};

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("code view imports live");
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
  await page.evaluate((types) => {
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
    for (const type of types)
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx, type).command);
    // The palette's Gantt — the `Gantt` type's origin (ADR-334).
    ws.execute(h.palette.catalogPaletteInsertPlan(ctx, "Gantt").command);
  }, TYPES);
  await page.waitForTimeout(800);
  // The panel's toggle (toolbar, when the layout shows it) or its shortcut (⌥9).
  const toggle = page.getByRole("button", { name: /^(코드|Code)$/ }).first();
  if (await toggle.isVisible().catch(() => false)) await toggle.click();
  else {
    await page.locator("[data-canvas-container]").first().focus();
    await page.keyboard.press("Alt+Digit9");
  }
  await page.waitForSelector(".cm-content", { timeout: 30000 });
  await page.waitForTimeout(1000);
  const code = await page.evaluate(() =>
    [...document.querySelectorAll(".cm-content .cm-line")]
      .map((line) => line.textContent)
      .join("\n"),
  );
  writeFileSync(`${OUT}/code.tsx`, code);
  // Each Library origin file the panel lists (read only) — its text, for the report.
  const libraryText = {};
  for (const name of ["ActionButton", "Table", "Popover"]) {
    const file = page.getByText(
      `node_modules/@composition/library/${name}.tsx`,
      {
        exact: true,
      },
    );
    if (!(await file.isVisible().catch(() => false))) continue;
    await file.click();
    await page.waitForTimeout(600);
    libraryText[name] = await page.evaluate(() =>
      [...document.querySelectorAll(".cm-content .cm-line")]
        .map((line) => line.textContent)
        .join("\n"),
    );
    writeFileSync(`${OUT}/library-${name}.tsx`, libraryText[name]);
  }
  await page.screenshot({ path: `${OUT}/code-view.png` });
  const imports = code.split("\n").filter((line) => line.startsWith("import "));
  console.log(imports.join("\n"));
  const expect = [
    // (S2 방식 2026-12-05 — the TagGroup origin's empty state comes from the TagGroup's file.)
    "import {IllustratedMessage, Tag, TagGroup} from '@composition/components/TagGroup';",
    "from '@composition/components/Table';",
    "import {ActionButton} from '@composition/components/ActionButton';",
    "from '@composition/components/Timeline';",
  ];
  for (const line of expect)
    check(
      line,
      imports.some((i) => i.includes(line)),
      "in the Code panel",
    );
  check(
    "no component from react-aria-components",
    !imports.some(
      (i) =>
        /from 'react-aria-components'/.test(i) &&
        /\b(TagGroup|Table|ActionButton|Timeline)\b/.test(i),
    ),
    imports.filter((i) => i.includes("react-aria-components")).join(" | ") ||
      "none",
  );
  // A Library origin file imports its own name's component under the module's name (S2's
  // `Button as RACButton` — 사용자 결정 2026-12-04), root and descendants alike.
  for (const name of ["ActionButton", "Popover"]) {
    const text = libraryText[name] ?? "";
    check(
      `${name} origin file: ${name} as Components${name}`,
      text.includes(`${name} as Components${name}`) &&
        text.includes(`<Components${name} `) &&
        !new RegExp(`</?${name}[ >]`).test(text),
      text.split("\n").find((line) => line.includes(`${name}`)) ?? "no file",
    );
  }
  check("page errors", errors.length === 0, errors.join(" | ") || "0");
} finally {
  await browser.close();
}
process.exit(pass ? 0 : 1);
