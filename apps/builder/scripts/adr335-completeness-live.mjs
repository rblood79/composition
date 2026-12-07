#!/usr/bin/env node
// adr335-completeness-live.mjs — ADR-335 breakdown §3.8 완성도 표의 실제 조작 (Phase 0 초안 · 가족마다).
//
// 새 프로젝트에 팔레트 원본을 놓고 Builder 의 Preview 창에서 같은 조작을 하고 결과를 JSON 으로 남긴다
// — 판정 (됨 · 안 됨 · 해당 없음) 은 결과를 읽고 breakdown 에 적는다 (이 스크립트는 판정하지 않는다).
//   1. 접근성 트리 (Playwright `ariaSnapshot`) · 이름 없는 조작 요소
//   2. Tab 순서 (8 회) · 화살표 · Space · Enter · Esc 뒤 focus · aria-selected
//   3. hover · press · focus-visible 의 data 속성과 focus ring (outline · box-shadow)
//   4. 글자 대비 (WCAG — 글자색 대 가장 가까운 불투명 배경) 의 최솟값
//   5. forced colors · 움직임 줄이기 에뮬레이션에서의 칠 · transition
//   6. 사이트 언어 ko 의 글자 (`setSiteSettings`)
//   7. 데이터 연결 — 행 0 · 30 (mock collection) 에서 그려진 항목 수
//   8. Code 보기 — 생성 코드의 import · 요소 이름 (`catalogCodeView`)
//
// 사용: [ADR335_SET='<props JSON>'] node apps/builder/scripts/adr335-completeness-live.mjs <type> [<type> …]
//        (BUILDER_URL 기본 http://localhost:5173 — dev 서버) → .agent/runs/adr335-completeness/<type>.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = ".agent/runs/adr335-completeness";
mkdirSync(OUT, { recursive: true });

/**
 * 가족 · 기준 컴포넌트마다 — 항목 (조작 요소) 선택자, 연결의 fieldMap (없으면 연결을 재지 않는다).
 * 루트는 놓은 노드의 요소 (`data-catalog-id` 가 `::<노드 id>` 로 끝남).
 */
const TYPES = {
  Timeline: {
    item: ".react-aria-TimelineItem",
    fieldMap: { value: "id", title: "title", start: "start" },
  },
  GridList: {
    item: ".react-aria-GridListItem",
    fieldMap: { value: "id", label: "title" },
  },
  Pagination: { item: "button" },
  ActionButtonGroup: { item: "button" },
  Rating: { item: "input,[role=slider],[role=img]" },
  Slider: { item: "input,[role=slider]" },
  StepList: { item: "[role=link],[role=tab],button,a" },
  Tabs: { item: "[role=tab]" },
  Nav: { item: "a,[role=link]" },
  Breadcrumbs: { item: "a,[role=link]" },
  SideNav: { item: "a,[role=link],[role=treeitem]" },
  ResizablePanelGroup: { item: "[role=separator]" },
  // ── 2 묶음 (Phase 2) · 기준 컴포넌트 (breakdown §3.9) ──
  Cascader: { item: "button,input:not([type=hidden]),[role=combobox]" },
  Select: { item: "button" },
  ComboBox: { item: "input,button" },
  Menu: { item: "button,[role=menuitem]" },
  FilterBar: { item: "button,input,[role=row]" },
  TagGroup: { item: "[role=row],button" },
  SearchField: { item: "input,button" },
  Toolbar: { item: "button" },
  EventCalendar: {
    item: "button,[role=button],[role=gridcell]",
    // (Events from a connected list — `dataItem` counts the drawn events, not the day cells.)
    fieldMap: { value: "id", label: "title", start: "start" },
    dataItem: "[data-event-key]",
  },
  Calendar: { item: "button,[role=button]" },
  RangeCalendar: { item: "button,[role=button]" },
  FileUpload: { item: "button,input,[role=button]" },
  DropZone: { item: "button,input,[role=button]" },
  FileTrigger: { item: "button" },
  Toast: { item: "button" },
  Field: { item: "input,textarea,button" },
  TextField: { item: "input,textarea" },
  // ── 3 묶음 (Phase 3) · 기준 컴포넌트 (breakdown §3.9) ──
  Gantt: {
    item: "button,input,[role=row],[role=gridcell],[role=columnheader],[role=separator]",
    // (No `fieldMap` — a Gantt's list is bound on its Table, not its root; its connected rows are
    //  ADR-334's parity fixtures.)
  },
  Table: { item: "[role=row],[role=columnheader],[role=gridcell]" },
  Chart: { item: "[role=option],[role=listbox],button,[tabindex]" },
  ListBox: { item: "[role=option]" },
};

const state = JSON.parse(
  readFileSync("apps/builder/scripts/.auth-session.json", "utf8"),
);
state.origins = state.origins.map((o) => ({ ...o, origin: url }));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  timezoneId: "UTC",
});
await context.routeWebSocket(/^ws:\/\/localhost:\d+\/\?token=/, (s) =>
  s.send(JSON.stringify({ type: "connected" })),
);
const errors = [];
context.on("page", (p) => p.on("pageerror", (e) => errors.push(String(e))));

const HOST = () => {
  const { workspace: ws } = window.__COMPOSITION_CATALOG__;
  return {
    graph: ws.runtime.graph,
    records: ws.root.domInputs,
    selection: () => [],
    itemOfRecord: (id) => ws.itemOfRecord(id),
    pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
    newId: ws.newId,
  };
};

async function newProject(name) {
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(url + "/dashboard");
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const box = page.getByRole("textbox", { name: /project name/i });
  await box.waitFor();
  await box.fill(name);
  await box.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForLoadState("load");
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(500);
  return page;
}

async function place(page, type) {
  return page.evaluate(
    ([type, host]) => {
      const { workspace: ws, palette } = window.__COMPOSITION_CATALOG__;
      const plan = palette.catalogPaletteInsertPlan(
        new Function(`return (${host})()`)(),
        type,
      );
      ws.execute(plan.command);
      return plan.id;
    },
    [type, HOST.toString()],
  );
}

async function openPreview(page, root) {
  await page.waitForTimeout(800);
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const preview = await opened;
  // (attached — an empty list has no height.)
  await preview.locator(root).first().waitFor({ state: "attached" });
  await preview.waitForTimeout(800);
  return preview;
}

/** Text contrast in the root: the lowest ratio of a text's color over its nearest opaque background. */
const CONTRAST = (root) => {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number);
    return { r, g, b, a };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.9) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const rows = [];
  const walker = document.createTreeWalker(
    document.querySelector(root),
    NodeFilter.SHOW_TEXT,
  );
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || !el.checkVisibility()) continue;
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    const bg = bgOf(el);
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    rows.push({
      text: n.textContent.trim().slice(0, 24),
      ratio: +((hi + 0.05) / (lo + 0.05)).toFixed(2),
      size: s.fontSize,
    });
  }
  return rows.sort((a, b) => a.ratio - b.ratio).slice(0, 4);
};

const FOCUSED = (root) => {
  const a = document.activeElement;
  if (!a || a === document.body) return null;
  const s = getComputedStyle(a);
  return {
    inside: !!document.querySelector(root)?.contains(a),
    tag: a.tagName.toLowerCase(),
    role: a.getAttribute("role"),
    name: (a.getAttribute("aria-label") ?? a.textContent ?? "")
      .trim()
      .slice(0, 30),
    selected: a.getAttribute("aria-selected"),
    value:
      a.getAttribute("aria-valuenow") ??
      (a.tagName === "INPUT" ? a.value : null),
    focusVisible: a.hasAttribute("data-focus-visible"),
    // (A listbox that moves its focus virtually — Chart's plot area: the option it points at.)
    active: a.getAttribute("aria-activedescendant")
      ? (() => {
          const o = document.getElementById(
            a.getAttribute("aria-activedescendant"),
          );
          return o
            ? `${o.getAttribute("aria-label") ?? o.textContent} selected=${o.getAttribute("aria-selected")}`
            : "(missing)";
        })()
      : undefined,
    ring:
      s.outlineStyle !== "none"
        ? `outline ${s.outlineWidth} ${s.outlineColor}`
        : s.boxShadow !== "none"
          ? `shadow ${s.boxShadow.slice(0, 40)}`
          : "none",
  };
};

async function probe(type) {
  const spec = TYPES[type];
  const result = { type, at: new Date().toISOString() };
  const page = await newProject(`zz-adr335-${type}-completeness`);
  const id = await place(page, type);
  result.node = id;
  // (`ADR335_SET='{"aria-label":""}'` — props written on the placed root before the checks, e.g. to
  //  clear an authored name and read the component's own default.)
  if (process.env.ADR335_SET) {
    result.set = JSON.parse(process.env.ADR335_SET);
    await page.evaluate(
      ([id, props]) => {
        const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
        ws.execute(
          commands.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(props).map(([key, value]) => [
                key,
                { kind: "set", value },
              ]),
            ),
          }),
        );
      },
      [id, result.set],
    );
  }
  const root = `[data-catalog-id$="::${id}"]`;
  spec.root = root;

  // ── Preview: 접근성 · 키 · 상호작용 · 대비 · 에뮬레이션 ──
  let p = await openPreview(page, spec.root);
  result.aria = await p.locator(spec.root).first().ariaSnapshot();
  result.items = await p.locator(spec.root).locator(spec.item).count();
  // (The item selector must find the controls the tree shows — else the key · pointer checks run on
  //  nothing: fail instead of recording 0.)
  if (
    result.items === 0 &&
    /- (link|button|tab|slider|row|separator|option|checkbox|radio)\b/.test(
      result.aria,
    )
  )
    throw new Error(
      `${type}: 항목 선택자 ${spec.item} 가 트리의 조작 요소를 못 찾음\n${result.aria}`,
    );
  result.unnamedControls = await p.evaluate(
    (sel) =>
      [
        ...document
          .querySelector(sel)
          .querySelectorAll(
            "button,a,input,[role=button],[role=row],[role=gridcell],[role=option],[tabindex]",
          ),
      ]
        .filter(
          (e) =>
            !(
              e.getAttribute("aria-label") ||
              e.getAttribute("aria-labelledby") ||
              e.textContent.trim()
            ),
        )
        // (The opening tag without its `data-catalog-id` — a long one hides the role · tabindex.)
        .map((e) =>
          `<${e.tagName.toLowerCase()} ${[...e.attributes]
            .filter((a) => a.name !== "data-catalog-id")
            .map((a) => `${a.name}="${a.value}"`)
            .join(" ")}>`.slice(0, 240),
        ),
    spec.root,
  );
  await p.evaluate(() => document.activeElement?.blur());
  await p.mouse.click(5, 5);
  result.tab = [];
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press("Tab");
    result.tab.push(await p.evaluate(FOCUSED, spec.root));
  }
  result.contrast = await p.evaluate(CONTRAST, spec.root);
  // (Painted shapes — an element with its own fill or border: in forced colors, does it keep a
  //  visible edge, or turn into the page's Canvas color with no border?)
  const PAINT = (sel) =>
    [...document.querySelector(sel).querySelectorAll("*")]
      .filter((e) => e.checkVisibility())
      .map((e) => {
        const s = getComputedStyle(e);
        return {
          e,
          bg: s.backgroundColor,
          border:
            s.borderTopStyle !== "none" && parseFloat(s.borderTopWidth) > 0
              ? s.borderTopColor
              : "",
        };
      })
      .filter((x) => !/rgba\(\d+, \d+, \d+, 0\)/.test(x.bg) || x.border)
      .slice(0, 8)
      .map((x, i) => {
        x.e.setAttribute("data-adr335-paint", String(i));
        return {
          i,
          cls: x.e.className.toString().slice(0, 28),
          bg: x.bg,
          border: x.border,
        };
      });
  const before = await p.evaluate(PAINT, spec.root);
  await p.emulateMedia({ forcedColors: "active" });
  await p.waitForTimeout(150);
  const after = await p.evaluate(() =>
    [...document.querySelectorAll("[data-adr335-paint]")].map((e) => {
      const s = getComputedStyle(e);
      const page = getComputedStyle(document.body).backgroundColor;
      return {
        bg: s.backgroundColor,
        border:
          s.borderTopStyle !== "none" && parseFloat(s.borderTopWidth) > 0
            ? s.borderTopColor
            : "",
        // (S2 draws some edges as an outline in forced colors — a Slider's track.)
        outline:
          s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0
            ? s.outlineColor
            : "",
        adjust: s.forcedColorAdjust,
        // (No visible edge left: the page's color or transparent, and no border or outline.)
        gone:
          (s.backgroundColor === page ||
            /rgba\(\d+, \d+, \d+, 0\)/.test(s.backgroundColor)) &&
          !(s.borderTopStyle !== "none" && parseFloat(s.borderTopWidth) > 0) &&
          !(s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0),
      };
    }),
  );
  // (A shape already the page's color before — a white thumb box — is not a loss.)
  const pageColor = await p.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  result.forcedColors = before
    .map((x, i) => ({ ...x, forced: after[i] }))
    .filter((x) => x.bg !== pageColor || x.border);
  // (Transitions · animations inside the root — pseudo elements too: a Resizable Handle's pill is
  //  its `::before`.)
  const MOTION = (sel) =>
    [...document.querySelector(sel).querySelectorAll("*")]
      .flatMap((e) =>
        [null, "::before", "::after"].map((pseudo) => ({
          pseudo,
          s: getComputedStyle(e, pseudo),
        })),
      )
      .filter(
        ({ pseudo, s }) =>
          (pseudo === null || s.content !== "none") &&
          (s.transitionDuration.split(",").some((d) => parseFloat(d) > 0) ||
            s.animationName !== "none"),
      )
      .map(
        ({ pseudo, s }) =>
          `${pseudo ?? ""}${s.transitionProperty}:${s.transitionDuration}|${s.animationName}`,
      )
      .slice(0, 5);
  await p.emulateMedia({ forcedColors: "none" });
  result.motionAtRest = await p.evaluate(MOTION, spec.root);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForTimeout(150);
  result.motion = await p.evaluate(MOTION, spec.root);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  // (Last — a click can navigate away: a Nav link.)
  // (Keys inside: focus the first item, then arrows · Space · Enter · Escape.)
  const first = p.locator(spec.root).locator(spec.item).first();
  const hasItem = (await first.count()) > 0;
  // (A click can move the page — a Nav link: read the item with a short timeout, else null.)
  const firstEval = (fn) =>
    first.evaluate(fn, undefined, { timeout: 3000 }).catch(() => null);
  result.itemFound = hasItem;
  await first.focus({ timeout: 2000 }).catch(() => {});
  result.keys = {};
  for (const key of [
    "ArrowDown",
    "ArrowDown",
    "ArrowUp",
    "ArrowRight",
    "ArrowRight",
    "ArrowLeft",
    "End",
    "Home",
    "Space",
    "Enter",
    "Escape",
  ]) {
    await p.keyboard.press(key);
    await p.waitForTimeout(60);
    (result.keys[key] ??= []).push(await p.evaluate(FOCUSED, spec.root));
  }
  // (Pointer: hover · press data attributes on the first item.)
  const box = (await first
    .boundingBox({ timeout: 2000 })
    .catch(() => null)) ?? {
    x: 5,
    y: 5,
    width: 0,
    height: 0,
  };
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.waitForTimeout(80);
  result.hover = !hasItem
    ? null
    : await firstEval((e) => ({
        hovered: e.hasAttribute("data-hovered"),
        cursor: getComputedStyle(e).cursor,
      }));
  await p.mouse.down();
  result.press = !hasItem
    ? null
    : await firstEval((e) => e.hasAttribute("data-pressed"));
  await p.mouse.up();
  result.afterClick = !hasItem
    ? null
    : await firstEval((e) => ({
        selected: e.getAttribute("aria-selected"),
        dataSelected: e.hasAttribute("data-selected"),
      }));
  await p.close();

  // ── 사이트 언어 ko ──
  await page.evaluate(() => {
    const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
    ws.execute(commands.setSiteSettings({ patch: { lang: "ko" } }));
  });
  p = await openPreview(page, spec.root);
  result.ko = (await p.locator(spec.root).first().innerText()).slice(0, 200);
  // (The root's accessible name in ko — a default name the component gives must follow the language.)
  result.koName = await p.locator(spec.root).first().getAttribute("aria-label");
  await p.close();
  await page.evaluate(() => {
    const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
    ws.execute(commands.setSiteSettings({ patch: { lang: undefined } }));
  });

  // ── 데이터 연결 — 행 0 · 30 ──
  result.data = {};
  for (const count of spec.fieldMap ? [0, 30] : []) {
    await page.evaluate(
      ([id, count, fieldMap]) => {
        const {
          workspace: ws,
          commands: { addCollection },
          binding: { catalogBindingRef, catalogBindingCommand },
        } = window.__COMPOSITION_CATALOG__;
        const name = `rows${count}`;
        ws.execute(
          addCollection({
            entry: {
              kind: "collection",
              id: `data:collection:${name}`,
              name,
              schema: [
                ["id", "string"],
                ["title", "string"],
                ["start", "date"],
              ].map(([key, type]) => ({ id: key, key, type })),
              useMockData: true,
              mockData: Array.from({ length: count }, (_, i) => ({
                id: `r${i}`,
                title: `Row ${i}`,
                start: `2026-11-${String(1 + (i % 28)).padStart(2, "0")}`,
              })),
            },
          }),
        );
        ws.execute(
          catalogBindingCommand(
            [{ kind: "node", id }],
            catalogBindingRef({
              source: "dataTable",
              collectionId: name,
              name,
              fieldMap,
            }),
          ),
        );
      },
      [id, count, spec.fieldMap],
    );
    p = await openPreview(page, spec.root).catch(() => null);
    result.data[count] = p
      ? {
          items: await p
            .locator(spec.root)
            .locator(spec.dataItem ?? spec.item)
            .count(),
          text: (await p.locator(spec.root).first().innerText()).slice(0, 80),
          height: (await p.locator(spec.root).first().boundingBox())?.height,
        }
      : { items: "root not drawn" };
    await p?.close();
  }

  // ── Code 보기 ──
  result.code = await page.evaluate(async () => {
    const { catalogCodeView, catalogCodeViewData } =
      await import("/src/builder/catalogRuntime/codeView.ts");
    const { workspace: ws } = window.__COMPOSITION_CATALOG__;
    const graph = ws.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    const view = catalogCodeView(
      graph,
      project.pageIds[0],
      catalogCodeViewData(graph),
    );
    const text =
      view?.files?.find?.((f) => /page/i.test(f.path))?.content ??
      view?.code ??
      JSON.stringify(view).slice(0, 2000);
    return String(text)
      .split("\n")
      .filter((l) => /import|<[A-Z]|item\./.test(l))
      .slice(0, 30)
      .join("\n");
  });
  await page.close();
  return result;
}

for (const type of process.argv.slice(2)) {
  if (!TYPES[type]) {
    console.error(`모르는 type: ${type} (${Object.keys(TYPES).join(" · ")})`);
    process.exit(2);
  }
  const result = await probe(type);
  writeFileSync(`${OUT}/${type}.json`, `${JSON.stringify(result, null, 1)}\n`);
  console.log(`${OUT}/${type}.json`);
}
console.log("errors", errors.length, errors.slice(0, 3));
await browser.close();
