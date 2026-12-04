// ADR-332. 같은 Publish 문서에서 전환 전후의 열린 내용과 첫 paint 시간을 수집한다.
// node apps/builder/scripts/adr332-dialogs-live.mjs <fixture.json> <결과 폴더> <production Publish URL>
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [fixture, out, url, subset, sampleIndex] = process.argv.slice(2);
if (!fixture || !out || !url)
  throw Error("fixture, 결과 폴더, Publish 주소가 필요합니다.");
mkdirSync(out, { recursive: true });

const dialog = '[role="dialog"]';
const menu = '[role="menu"]';
const project = JSON.parse(readFileSync(fixture, "utf8"));
const origins = Object.values(project.document.entries).filter(
  (e) => e.kind === "node",
);
const standalone = (type) =>
  origins.find(
    (e) =>
      e.definitionId ===
      "lib:definition:origin-component-" + type.toLowerCase(),
  )?.id;
const bar = origins.find(
  (e) => e.definitionId === "lib:definition:origin-component-filterbar",
);
if (bar && subset)
  bar.props.presets = {
    kind: "set",
    value: [
      { id: "filter-a", name: "Type A", query: bar.props.defaultQuery.value },
    ],
  };
const file = {
  name: "dialogs.json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(project)),
};
const selectors = {
  rowPin: [menu, (p) => p.locator(".table-row-pin-button").first()],
  cellEditor: [
    "[data-catalog-id$=__cell-editor]",
    (p) => p.locator('[slot="edit"]').first(),
  ],
  saved: [menu, (p) => p.getByRole("button", { name: "Saved filters" })],
  rowActions: [
    menu,
    (p) => p.getByRole("button", { name: "Condition actions" }).last(),
    "builder",
  ],
  operator: [
    menu,
    (p) =>
      p
        .locator("[role=treegrid]")
        .getByRole("button", { name: "Equals", exact: true }),
    "builder",
  ],
  add: [
    dialog,
    (p) => p.getByRole("button", { name: "Add task", exact: true }),
  ],
  parent: [
    '[role="listbox"][aria-label="Parent task"], .react-aria-Popover [role="listbox"]',
    (p) => p.getByRole("button", { name: /Parent task/ }),
    "add",
  ],
  edit: [dialog, (p) => p.getByRole("button", { name: /^Project brief,/ })],
  dates: [
    ".react-aria-RangeCalendar",
    (p) => p.locator(".react-aria-DateRangePicker button").first(),
    "edit",
  ],
  createEvent: [dialog, (p) => p.getByRole("button", { name: "Create event" })],
  dayList: [dialog, (p) => p.locator('[data-schedule-day="2026-11-23"]')],
  event: [
    '.react-aria-Modal [role="dialog"]',
    (p) => p.getByRole("row", { name: /Project kickoff All day/ }),
    "dayList",
  ],
  columnMenu: [
    menu,
    (p) => p.getByRole("button", { name: "Status", exact: true }),
  ],
  columnFilter: [
    '[role="dialog"][aria-label="Filter"]',
    (p) => p.getByRole("menuitem", { name: /^Filter/ }),
    "columnMenu",
  ],
  condition: [dialog, (p) => p.getByRole("button", { name: "A", exact: true })],
  fieldMenu: [
    menu,
    (p) => p.getByRole("button", { name: "Add filter", exact: true }),
  ],
  comparison: [menu, (p) => p.getByRole("button", { name: "Equals" })],
  builder: [
    '[role="treegrid"]',
    (p) => p.getByRole("button", { name: "Edit conditions" }),
  ],
  cascader: [
    '[role="grid"][aria-label="Category"], .react-aria-CascaderList',
    (p) => p.getByRole("button", { name: /Choose an option.*Category/ }),
  ],
};
const styleOf = (el) => {
  const s = getComputedStyle(el);
  return Object.fromEntries(
    [
      "backgroundColor",
      "color",
      "borderRadius",
      "padding",
      "fontSize",
      "fontWeight",
      "height",
      "width",
    ].map((k) => [k, s[k]]),
  );
};
const focus = (p) =>
  p.evaluate(() => {
    const el = document.activeElement;
    return [
      el.tagName,
      el.getAttribute("role"),
      el.getAttribute("aria-label"),
      el.getAttribute("name"),
      el.textContent?.trim().slice(0, 60),
    ];
  });

for (const engine of ["chrome", "webkit"]) {
  const browser =
    engine === "chrome"
      ? await chromium.launch({ channel: "chrome", headless: false })
      : await webkit.launch({ headless: false });
  try {
    const page = await browser.newPage({
      locale: "en-US",
      viewport: { width: 1360, height: 960 },
    });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const cdp =
      engine === "chrome" ? await page.context().newCDPSession(page) : null;
    const buttonOf = (name) => selectors[name][1](page);
    for (const rate of cdp ? [1, 4] : [1]) {
      if (cdp) await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      for (const [name, [selector, , setup]] of Object.entries(selectors)) {
        if (subset && !subset.split(",").includes(name)) continue;
        if (
          !subset &&
          ["saved", "rowActions", "operator", "rowPin", "cellEditor"].includes(
            name,
          )
        )
          continue;
        for (let sample = 0; sample < 3; sample++) {
          if (sampleIndex !== undefined && sample !== Number(sampleIndex))
            continue;
          const resultPath =
            out + "/" + [engine, rate, name, sample].join("-") + ".json";
          if (process.env.ADR332_RESUME === "1" && existsSync(resultPath))
            continue;
          await page.goto(url);
          await page.locator("input[type=file]").setInputFiles(file);
          await page.getByRole("button", { name: "Edit conditions" }).waitFor();
          // 먼저 열어야 하는 팝업도 초기 레이아웃과 lazy 툴바 교체 후 실제 버튼을 누른다.
          await page.waitForLoadState("networkidle");
          if (setup) {
            const trigger = buttonOf(setup);
            await trigger.scrollIntoViewIfNeeded();
            await trigger.hover();
            await page.evaluate(async () => {
              await document.fonts.ready;
              await new Promise((done) =>
                requestAnimationFrame(() => requestAnimationFrame(done)),
              );
            });
            await trigger.click();
          }
          const button = buttonOf(name);
          await button.scrollIntoViewIfNeeded();
          // 큰 표의 초기 배치와 폰트 로드가 끝난 뒤 누른 시각부터 측정한다.
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(done)),
            );
          });
          if (name === "cellEditor")
            await button
              .locator(
                "xpath=ancestor::*[@role='gridcell' or @role='rowheader'][1]",
              )
              .hover();
          else await button.hover();
          const target =
            name === "builder"
              ? '.react-aria-FilterBar [role="treegrid"], .react-aria-Popover [role="treegrid"]'
              : selector;
          await button.evaluate((el, selector) => {
            el.ownerDocument.addEventListener(
              "pointerdown",
              () => {
                const start = performance.now();
                const observe = () => {
                  const match = [...document.querySelectorAll(selector)].find(
                    (e) =>
                      e.getBoundingClientRect().width &&
                      getComputedStyle(e).visibility !== "hidden",
                  );
                  if (!match) return requestAnimationFrame(observe);
                  requestAnimationFrame(() => {
                    window.__dialogPaint = performance.now() - start;
                  });
                };
                requestAnimationFrame(observe);
              },
              { capture: true, once: true },
            );
          }, target);
          await button.click();
          await page
            .waitForFunction(
              () => Number.isFinite(window.__dialogPaint),
              null,
              { timeout: 7000 },
            )
            .catch(async (e) => {
              console.error(
                name,
                (await page.locator("body").ariaSnapshot())
                  .split("\n")
                  .slice(-60)
                  .join("\n"),
              );
              throw e;
            });
          const surface = page.locator(target).filter({ visible: true }).last();
          const result = {
            ms: await page.evaluate(() => window.__dialogPaint),
            focus: await focus(page),
          };
          if (!sample) {
            result.tree = await surface.ariaSnapshot();
            result.style = {};
            result.palette = {};
            for (const [part, type] of Object.entries({
              Button: "Button",
              Input: "TextField",
              Label: "TextField",
              Select: "Select",
              TextField: "TextField",
              ColorSwatchPicker: "ColorSwatchPicker",
            })) {
              const source = standalone(type);
              if (!source) continue;
              const ref = page.locator(`[data-catalog-id$="::${source}"]`);
              const actual =
                part === type
                  ? ref
                  : ref.locator(".react-aria-" + part).first();
              if (await actual.count())
                result.palette[part] = await actual.evaluate(styleOf);
            }
            for (const part of [
              "Button",
              "Input",
              "Label",
              "Select",
              "ListBox",
              "ListBoxItem",
              "TextField",
            ]) {
              const local = surface
                .locator(".react-aria-" + part)
                .filter({ visible: true })
                .first();
              if (await local.count())
                result.style[part] = await local.evaluate(styleOf);
            }
            if (cdp)
              result.ax = (await cdp.send("Accessibility.getFullAXTree")).nodes
                .filter((n) => !n.ignored)
                .map((n) => [n.role?.value, n.name?.value]);
            await page.screenshot({
              path: out + "/" + engine + "-" + name + ".png",
            });
            await page.keyboard.press("Tab");
            result.tab = await focus(page);
            await page.keyboard.press("Escape");
            result.escape = await focus(page);
          }
          writeFileSync(resultPath, JSON.stringify(result, null, 2));
        }
        console.log(engine, rate, name);
      }
    }
    writeFileSync(
      out + "/" + engine + "-page-errors.json",
      JSON.stringify(errors, null, 2),
    );
    // WebKit 기준선의 ResizeObserver 진단은 결과에 보존해 이후 빌드와 대조한다.
    assert.deepEqual(
      errors.filter(
        (message) =>
          engine !== "webkit" ||
          message !==
            "ResizeObserver loop completed with undelivered notifications.",
      ),
      [],
    );
  } finally {
    await browser.close();
  }
}
