// ADR-256 Phase 5a live: a Breadcrumbs placed from the palette stands bound to Pages (ADR-337) — on
// a new project's only page it shows Home, the current crumb. Crumbs added after it: every crumb
// but the last is RAC's Link with its href and a separator, the last is current without one; the
// Canvas crumbs and labels sit where the Preview's do. Four crumbs all show; the fifth folds the
// ones between into the folder menu (S2 `MAX_VISIBLE_ITEMS` 4) on both sides, and the menu lists
// them with their hrefs. After a reload the same. Real Builder, headed Chrome.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr256-p5a-breadcrumbs-live.mjs <out>
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1500)}\n`,
  );
};
page.on("pageerror", (e) =>
  errors.push(`pageerror: ${e.message.slice(0, 300)}`),
);
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`);
});
async function addFromPalette(label) {
  const search = page.getByLabel("Search components");
  if (!(await search.isVisible().catch(() => false)))
    await page
      .getByRole("button", { name: "Components", exact: true })
      .first()
      .click();
  await search.fill(label);
  await page.waitForTimeout(300);
  await page
    .locator(".list-item", { hasText: new RegExp(`^${label}$`, "i") })
    .first()
    .click();
  await page.waitForTimeout(800);
  await page.keyboard.press("Escape");
}
async function compareOn() {
  const button = page
    .getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true })
    .first();
  if (await button.isVisible().catch(() => false)) await button.click();
  await page.waitForTimeout(3000);
}

await page.goto(`${BASE}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
await page.waitForTimeout(300);
await page.keyboard.type("ADR-256 P5a breadcrumbs");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(
  () => window.__COMPOSITION_CATALOG__?.workspace,
  null,
  { timeout: 30000 },
);
await page.waitForTimeout(1500);
await addFromPalette("breadcrumbs");
const commands = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;
const crumbsId = await page.evaluate(() => {
  const ws = window.__COMPOSITION_CATALOG__.workspace;
  return [...ws.root.canvasInputs.values()].find(
    (r) => ws.root.typeOf(r) === "Breadcrumbs",
  ).sourceId;
});
await compareOn();
const read = () =>
  page.evaluate((crumbsId) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const doc = document.querySelector("#previewFrame")?.contentDocument;
    const owner = [...(doc?.querySelectorAll("[data-catalog-id]") ?? [])].find(
      (e) => e.getAttribute("data-catalog-id").endsWith(`::${crumbsId}`),
    );
    const top = [...ws.root.canvasInputs.values()].find(
      (r) => r.sourceId === crumbsId,
    );
    const crumbs = top.children.map((c) => ws.root.canvasInputs.get(c));
    const abs = (rid) => {
      let x = 0,
        y = 0,
        cur = ws.root.canvasInputs.get(rid);
      while (cur && cur.id !== top.id) {
        const g = ws.root.getGeometry([cur.id]).get(cur.id);
        x += g.x;
        y += g.y;
        cur = ws.root.canvasInputs.get(cur.parentId);
      }
      return [Math.round(x), Math.round(y)];
    };
    const ob = owner?.getBoundingClientRect();
    return {
      preview: owner
        ? [...owner.querySelectorAll(":scope > li")].map((li) => {
            if (li.classList.contains("breadcrumb-menu"))
              return { folder: true };
            // (S2 구조 — 2e5bbb9e7, 2026-11-13: a crumb's text is a Text node; the DOM wraps it in
            //  RAC's Link `a.breadcrumb-link`, the current crumb in `div.breadcrumb-current`.)
            const a = li.querySelector(".breadcrumb-link, .breadcrumb-current");
            const r = a?.getBoundingClientRect();
            return {
              text: a?.textContent,
              tag: a?.tagName.toLowerCase(),
              href: a?.getAttribute("href"),
              current: li.hasAttribute("data-current"),
              separator: !!li.querySelector(".react-aria-Icon"),
              at: r ? [Math.round(r.x - ob.x), Math.round(r.y - ob.y)] : null,
            };
          })
        : null,
      canvas: crumbs.map((crumb) => {
        const kids = crumb.children.map((c) => ws.root.canvasInputs.get(c));
        const link = kids.find((k) => k.props.slot !== "separator");
        const sep = kids.find((k) => k.props.slot === "separator");
        return {
          text: link?.props.children,
          separator: !!sep && sep.hidden !== true,
          // (A crumb in the folder menu leaves the flow: no box.)
          folded: !ws.root.getGeometry([crumb.id]).get(crumb.id)?.width,
          at: link ? abs(link.id) : null,
        };
      }),
    };
  }, crumbsId);
/** Add `count` crumbs after the last one, each with its own href (`/more<n>`). */
const addCrumbs = async (from, count) => {
  await page.evaluate(
    async ({ commands, crumbsId, from, count }) => {
      const { insertNodes } = await import(commands);
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      for (let n = from; n < from + count; n++) {
        const id = ws.newId("node");
        ws.execute(
          insertNodes({
            parent: { kind: "node", id: crumbsId },
            entries: [
              {
                kind: "node",
                id,
                definitionId:
                  "lib:definition:origin-component-breadcrumb-item-default",
                children: [],
                props: { href: { kind: "set", value: `/more${n}` } },
                visual: {},
                sizing: {},
                descendantOverrides: [],
              },
            ],
            rootIds: [id],
            newId: ws.newId,
          }),
        );
      }
    },
    { commands, crumbsId, from, count },
  );
  await page.waitForTimeout(1500);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** [href, separator, current] of each Preview crumb, "folder" for the folder menu. */
const previewCrumbs = (r) =>
  r.preview?.map((c) =>
    c.folder ? "folder" : [c.href, c.separator, c.current],
  );
/** The Canvas labels of the crumbs that show sit where the Preview's do (±1px). */
const aligned = (r) => {
  const canvas = r.canvas.filter((c) => !c.folded);
  const preview = (r.preview ?? []).filter((c) => !c.folder);
  return (
    canvas.length > 0 &&
    canvas.length === preview.length &&
    canvas.every((c, i) =>
      c.at.every((v, k) => Math.abs(v - preview[i].at[k]) <= 1),
    )
  );
};

const r0 = await read();
record(
  "C-1 placed: bound to Pages — Home alone, current without a link or a separator (both sides)",
  same(
    r0.preview?.map((c) => [c.text, c.href, c.separator, c.current]),
    [["Home", null, false, true]],
  ) &&
    same(
      r0.canvas.map((c) => [c.text, c.separator]),
      [["Home", false]],
    ) &&
    aligned(r0),
  r0,
);
await addCrumbs(1, 3);
const r1 = await read();
record(
  "C-2 four crumbs all show: Links with their hrefs and separators, the last current without one (both sides, labels ±1px)",
  same(previewCrumbs(r1), [
    ["/", true, false],
    ["/more1", true, false],
    ["/more2", true, false],
    [null, false, true],
  ]) &&
    same(
      r1.canvas.map((c) => [c.separator, c.folded]),
      [
        [true, false],
        [true, false],
        [true, false],
        [false, false],
      ],
    ) &&
    aligned(r1),
  r1,
);
await addCrumbs(4, 1);
const r2 = await read();
record(
  "C-3 the fifth crumb folds the ones between: first, folder, last two (both sides, labels ±1px)",
  same(previewCrumbs(r2), [
    ["/", true, false],
    "folder",
    ["/more3", true, false],
    [null, false, true],
  ]) &&
    same(
      r2.canvas.map((c) => c.folded),
      [false, true, true, false, false],
    ) &&
    aligned(r2),
  r2,
);
const preview = page.frameLocator("#previewFrame");
await preview.locator(".breadcrumb-menu button").focus({ timeout: 5000 });
await page.keyboard.press("Enter");
await page.waitForTimeout(600);
const menu = await preview
  .locator("[role=menuitem]")
  .evaluateAll((items) => items.map((item) => item.getAttribute("href")));
record(
  "C-4 the folder menu lists the folded crumbs with their hrefs",
  same(menu, ["/more1", "/more2"]),
  { menu },
);
await page.keyboard.press("Escape");
await page.waitForTimeout(1500);
await page.reload();
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(
  () => window.__COMPOSITION_CATALOG__?.workspace,
  null,
  { timeout: 30000 },
);
await page.waitForTimeout(2500);
await compareOn();
const r3 = await read();
record(
  "C-5 reopened: the same crumbs, folder and separators",
  !!r3.preview && same(r3, r2),
  r3,
);
await page.screenshot({ path: `${OUT}/breadcrumbs.png` });
record("C-6 no page errors", errors.length === 0, { errors });
writeFileSync(
  `${OUT}/results.json`,
  JSON.stringify({ results, errors }, null, 2),
);
await browser.close();
process.exit(results.every((r) => r.pass) ? 0 : 1);
