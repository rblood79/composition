#!/usr/bin/env node
// Code view imports — S2 방식 (사용자 결정 2026-12-05): a part comes from the outermost component
// around it whose file exports it (S2's `s2/Dialog` exports Heading · ButtonGroup · Button …); one
// name from one file — a Button on the page and a Button in a Gantt keep the Button's own file.
//
//   BUILDER_URL=http://localhost:5174 node apps/builder/scripts/code-view-s2-imports-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/code-view-s2-imports-live";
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

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("code view s2 imports live");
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
  const place = (types) =>
    page.evaluate((types) => {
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
      return types.map((type) => {
        const plan = h.palette.catalogPaletteInsertPlan(ctx, type);
        if (!plan) return `${type}: no plan`;
        ws.execute(plan.command);
        return type;
      });
    }, types);
  const placedTypes = await place(["Gantt", "Dialog", "Form"]);
  check(
    "place: Gantt · Dialog · Form",
    placedTypes.every((t) => !t.includes("no plan")),
    placedTypes,
  );
  await page.waitForTimeout(1200);
  const readCode = async (name) => {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit9");
    await page.waitForSelector(".cm-content", { timeout: 30000 });
    await page.waitForTimeout(1200);
    // (CodeMirror keeps only the lines in view: scroll and gather the lines by their gutter numbers.)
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
    writeFileSync(`${OUT}/${name}.tsx`, code);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    await page.keyboard.press("Alt+Digit9");
    await page.waitForTimeout(600);
    return code;
  };
  const imports = (code) =>
    code
      .split("\n")
      .filter(
        (line) =>
          line.startsWith("import {") &&
          line.includes("'@composition/components/"),
      );
  const namesOf = (line) => /^import \{([^}]*)\}/.exec(line)[1].split(", ");
  const first = await readCode("1-gantt-dialog");
  const one = imports(first);
  console.log(one.join("\n"));
  const gantt = one.find((l) => l.endsWith("/Gantt';"));
  check(
    "gantt: its parts from the Gantt file (Toolbar · Select · Table · Column · Row)",
    !!gantt &&
      ["Gantt", "Toolbar", "Select", "Table", "Column", "Row"].every((n) =>
        namesOf(gantt).includes(n),
      ),
    gantt,
  );
  const dialog = one.find((l) => l.endsWith("/Dialog';"));
  check(
    "dialog: its parts from the Dialog file",
    !!dialog && namesOf(dialog).length > 1,
    dialog,
  );
  // (「S2 와 동일하게 Form 만」 — S2 exports Form alone: its fields from their own files.)
  const form = one.find((l) => l.endsWith("/Form';"));
  check(
    "form: the Form's line is Form alone",
    form === "import {Form} from '@composition/components/Form';",
    form,
  );
  const all = one.flatMap(namesOf);
  check("one name from one file", new Set(all).size === all.length, all);
  check(
    "no Collection from react-aria-components",
    !/import \{[^}]*\bCollection\b[^}]*\} from 'react-aria-components'/.test(
      first,
    ),
    "",
  );
  // A Button on the page, outside the Gantt and the Dialog: Button keeps its own file.
  await place(["Button"]);
  await page.waitForTimeout(800);
  const second = await readCode("2-with-button");
  const two = imports(second);
  console.log(two.join("\n"));
  const holders = two.filter((l) => namesOf(l).includes("Button"));
  check(
    "button outside: Button from its own file only",
    holders.length === 1 && holders[0].endsWith("/Button';"),
    holders,
  );
  const all2 = two.flatMap(namesOf);
  check(
    "one name from one file (with the Button)",
    new Set(all2).size === all2.length,
    all2,
  );
} finally {
  check("no page errors", errors.length === 0, errors.slice(0, 3));
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`${results.length - failed}/${results.length} passed → ${OUT}`);
  process.exit(failed ? 1 : 0);
}
