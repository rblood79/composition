#!/usr/bin/env node
// 빌더 패널의 포커스 테두리 전수 검사 (headed Chrome) — 요소를 하나씩 키보드 포커스하고, 포커스 때문에
// 새로 생긴 테두리 (outline) 가 자신과 조상에 둘 이상이면 (테두리 안의 테두리) 실패로 센다.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/focus-ring-audit-live.mjs <out-dir>
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/focus-ring-audit-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    new URL(BASE).origin,
  ),
  viewport: { width: 1600, height: 1100 },
});
const page = await context.newPage();
page.setDefaultTimeout(8000);
const wait = (ms) => page.waitForTimeout(ms);
/** 테두리 조합 → 본 자리 */
const nested = new Map();
/** 포커스해도 아무 테두리가 없는 요소 */
const bare = new Map();
let checked = 0;

const audit = async (place, root) => {
  // (수식 키는 RAC 의 키보드 모드를 켜지 않는다)
  await page.keyboard.press("Tab");
  const result = await page.evaluate(async (selector) => {
    const frame = () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    const name = (el) =>
      `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const hidden = (el) =>
      !visible(el) ||
      !el.checkVisibility({ opacityProperty: true }) ||
      Boolean(el.closest('span[style*="clip"], [style*="clip-path"]'));
    const ring = (el) => {
      const s = getComputedStyle(el);
      return s.outlineStyle !== "none" &&
        parseFloat(s.outlineWidth) > 0 &&
        !/(, 0\)|\/ 0\))$/.test(s.outlineColor)
        ? s.outlineWidth
        : "";
    };
    /** 포커스가 바꾸는 테두리 · 그림자의 모양 */
    const look = (el) => {
      const s = getComputedStyle(el);
      return `${ring(el)}|${s.boxShadow}`;
    };
    const found = [];
    const none = [];
    let count = 0;
    for (const host of document.querySelectorAll(selector)) {
      const targets = [
        ...host.querySelectorAll(
          "button, input, textarea, select, a[href], [tabindex], [contenteditable=true]",
        ),
      ].filter(
        (el) =>
          el.getClientRects().length > 0 &&
          !el.disabled &&
          !el.closest("[aria-hidden=true]"),
      );
      for (const el of targets) {
        if (!el.isConnected) continue;
        document.activeElement?.blur?.();
        await frame();
        if (!el.isConnected) continue;
        // 이 요소가 든 상자 (가장 바깥 입력 상자) 안의 모든 것 + 조상
        let box = el.closest("fieldset, .fieldset-row, .list-row, label") ?? el;
        if (!host.contains(box)) box = el;
        const scope = new Set([box, ...box.querySelectorAll("*")]);
        for (let n = box.parentElement; n && n !== host; n = n.parentElement)
          scope.add(n);
        const before = new Map([...scope].map((n) => [n, look(n)]));
        const fill = (n) => getComputedStyle(n).backgroundColor;
        const fills = new Map([...scope].map((n) => [n, fill(n)]));
        // 요소마다 키보드 모드를 다시 켠다 — 패널이 바뀌며 합성 클릭이 나면 포인터 모드로 돌아간다
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
        );
        el.focus({ preventScroll: true });
        await frame();
        const active = document.activeElement;
        if (!active || active === document.body) continue;
        count++;
        const rings = [...scope]
          .filter((n) => n.isConnected && look(n) !== before.get(n))
          .filter((n) => !hidden(n))
          .filter((n) => ring(n) || getComputedStyle(n).boxShadow !== "none")
          .map((n) => `${name(n)}${ring(n) ? "" : " (shadow)"}`);
        // 닫기용 숨은 버튼은 화면에 없다. 숨은 입력 (손잡이 · 스위치) 은 감싼 요소가 대신 보여야 한다.
        // (도구 모음은 포커스를 마지막에 쓴 버튼으로 옮긴다 — 실제 포커스된 쪽도 본다.)
        const standing = [...scope, active].some(
          (n) => !hidden(n) && parseFloat(ring(n) || "0") >= 2,
        );
        // 테두리 대신 바탕으로 알리는 곳 (메뉴 항목 · 열 폭 손잡이)
        const filled = [...scope].some(
          (n) => n.isConnected && !hidden(n) && fill(n) !== fills.get(n),
        );
        // 행은 겹쳐 그린다 (::after)
        const overlaid =
          getComputedStyle(active, "::after").boxShadow !== "none";
        const dismiss = hidden(active) && active.tagName === "BUTTON";
        if (!rings.length && !standing && !filled && !overlaid && !dismiss)
          none.push(
            `${name(active)} in ${name(active.closest("[class]:not([class='']):not(input)") ?? active)} 「${active.getAttribute("aria-label") ?? active.getAttribute("name") ?? ""}」`,
          );
        if (rings.length > 1)
          found.push({
            rings,
            label:
              active.getAttribute("aria-label") ??
              active.textContent?.trim().slice(0, 30) ??
              "",
            field:
              active.closest("fieldset")?.querySelector("legend")
                ?.textContent ?? "",
          });
      }
    }
    document.activeElement?.blur?.();
    return { found, count, none };
  }, root);
  checked += result.count;
  for (const el of result.none) bare.set(el, [...(bare.get(el) ?? []), place]);
  for (const { rings, label, field } of result.found) {
    const key = rings.join("\n      + ");
    const places = nested.get(key) ?? [];
    places.push(`${place} · ${field} · ${label}`);
    nested.set(key, places);
  }
};
const rail = async (label) => {
  const button = page
    .locator(`.panel-toggle-rail button[aria-label="${label}" i]`)
    .first();
  if (!(await button.count())) return false;
  if ((await button.getAttribute("aria-pressed")) !== "true")
    await button.click();
  await wait(800);
  return true;
};
const fromMenu = async (label) => {
  await page.locator("header button, .header button").first().click();
  await wait(400);
  let item = page.getByRole("menuitem", { name: label }).first();
  if (!(await item.isVisible().catch(() => false)))
    item = page.getByRole("menuitemcheckbox", { name: label }).first();
  await item.click();
  await wait(1000);
};
const attempt = async (id, run) => {
  try {
    await run();
  } catch (error) {
    process.stdout.write(`SKIP ${id} — ${String(error).slice(0, 160)}\n`);
    await page.keyboard.press("Escape");
  }
};
const tabs = async (type) => {
  const count = await page
    .locator('[data-panel="properties"] [role=tab]')
    .count();
  for (let i = 0; i < count; i++)
    await attempt(`${type} tab ${i}`, async () => {
      await page.locator('[data-panel="properties"] [role=tab]').nth(i).click();
      await wait(500);
      await audit(`${type}/tab${i}`, '[data-panel="properties"]');
    });
};
/** 팝오버를 열고 그 안을 본다. */
const popover = async (id, trigger) =>
  attempt(id, async () => {
    await page.locator(trigger).first().click();
    await wait(600);
    await audit(`popover ${id}`, ".react-aria-Popover");
    await page.screenshot({ path: `${OUT}/popover-${id}.png` });
    for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
    await wait(300);
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await wait(300);
  await page.keyboard.type("focus ring audit");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  // 전환 중간 값을 읽지 않게
  await page.addStyleTag({
    content: "*, *::before, *::after { transition: none !important; }",
  });
  await wait(1500);
  await audit("shell", "#root");
  await rail("Design");
  await tabs("page");
  const types = [
    ["badge", "Badge"],
    ["text field", "Text ?Field"],
    ["number field", "Number ?Field"],
    ["slider", "Slider"],
    ["select", "Select"],
    ["date picker", "Date ?Picker"],
    ["image", "Image"],
    ["button", "Button"],
    ["bar chart", "Bar ?chart"],
    ["table", "Table"],
    ["gantt", "Gantt"],
    ["color area", "Color ?Area"],
    ["color swatch", "Color ?Swatch"],
    ["event calendar", "Event ?Calendar"],
  ];
  for (const [text, name] of types)
    await attempt(`add ${text}`, async () => {
      await rail("Components");
      await page
        .getByRole("searchbox", { name: "Search components" })
        .fill(text);
      await wait(500);
      await page
        .locator("button.list-item")
        .filter({ hasText: new RegExp(`^${name}$`, "i") })
        .first()
        .click();
      await wait(1200);
      await rail("Design");
      if (text === "badge")
        await page.evaluate(() => {
          const h = window.__COMPOSITION_CATALOG__;
          const ws = h.workspace;
          const r = [...ws.root.domInputs.values()].find(
            (x) => ws.root.typeOf(x) === "Badge",
          );
          const set = (value) => ({ kind: "set", value });
          ws.execute(
            h.commands.setFields({
              targets: [{ kind: "node", id: r.sourceId }],
              visual: {
                boxShadow: set("0px 2px 4px 0px rgba(0,0,0,0.25)"),
                opacity: set(0.8),
                filter: set("blur(2px)"),
              },
            }),
          );
          ws.selectRecords([r.id]);
        });
      await wait(500);
      await tabs(text);
      if (text === "badge") {
        const tab = (re) =>
          page
            .locator('[data-panel="properties"]')
            .getByRole("tab", { name: re })
            .first()
            .click()
            .then(() => wait(500));
        await tab(/style/i);
        await popover("fill", ".fill-layer-row__trigger");
        await popover("shadow", ".effect-layer-row__trigger");
        await popover("border-color", ".property-color-input button");
        await tab(/text/i);
        await popover("font", ".font-picker-trigger");
        await popover("text-color", ".color .color-swatch-button");
      }
    });
  await rail("Components");
  await audit("components", '[data-panel="components"]');
  for (const label of ["Navigator", "Nodes", "Layers", "Data", "Interactions"])
    if (await rail(label)) await audit(label, ".panel");
  await page.keyboard.press("Alt+Digit4");
  await wait(1000);
  await audit("theme", ".themes-panel");
  await popover("theme-accent", ".tint-swatch--custom");
  await attempt("site", async () => {
    await fromMenu(/^Site/);
    await audit("site", ".panel");
  });
} finally {
  await browser.close();
}
for (const [rings, places] of nested)
  process.stdout.write(
    `NESTED ×${places.length}\n      ${rings}\n      at ${[...new Set(places)].slice(0, 5).join(" | ")}\n`,
  );
for (const [el, places] of bare)
  process.stdout.write(
    `NONE ×${places.length} ${el} at ${[...new Set(places)].slice(0, 4).join(" | ")}\n`,
  );
process.stdout.write(`checked ${checked} · nested kinds ${nested.size}\n`);
process.exitCode = nested.size ? 1 : 0;
