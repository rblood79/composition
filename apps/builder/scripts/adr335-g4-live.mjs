#!/usr/bin/env node
// adr335-g4-live.mjs — ADR-335 G4 (마지막 Phase) 의 live: 대상 가족마다 Builder · Preview · Publish 에서
// 놓기 · 값 바꾸기 · 키 조작 1 회.
//
//   Builder  — 팔레트 원본을 놓고 (`catalogPaletteInsertPlan`) Canvas 가 상자를 그리는지
//              (`__COMPOSITION_CATALOG__.canvas.boundsOf`), 값을 바꾼 뒤에도 그리는지.
//   Preview  — 비교 모드 (Builder 안 `preview.html` iframe) 에서 루트가 그려지고, 값을 바꾸면
//              그 루트의 DOM 이 바뀌는지 (문서 delta 가 닿는다).
//   Publish  — 헤더의 Preview 버튼이 여는 `publish/` 창에서 루트가 그려지고, 첫 조작 요소에
//              focus 를 두고 키 (Tab · 화살표 · Enter · Esc) 를 누른 뒤 focus 가 어디 있는지.
//
// 결과는 JSON 으로만 남긴다 — 판정은 결과를 읽고 breakdown §기록 에 적는다.
// 사용: node apps/builder/scripts/adr335-g4-live.mjs [<type> …]   (기본 = 아래 TARGETS 전부)
//        (BUILDER_URL 기본 http://localhost:5173) → .agent/runs/adr335-g4/<type>.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = ".agent/runs/adr335-g4";
mkdirSync(OUT, { recursive: true });

/**
 * 가족 (정적 검사 `adr335RacAnatomy` 의 대상 표) → 팔레트에 놓는 type · 바꿀 값 (앞에서부터 받는
 * 첫 것) · 키. 정적 leaf (Icon · Illustration) 와 MeterValue · ProgressBarValue 는 그것을 담는
 * 원본을 놓는다.
 */
const TARGETS = {
  Timeline: {
    place: "Timeline",
    set: [{ orientation: "horizontal" }],
    // (Its items are not controls — RAC's list of static items.)
    keys: [],
  },
  Pagination: {
    place: "Pagination",
    set: [{ size: "L" }],
    // (Its buttons are Tab stops. A Pagination not connected to a list has no pages to turn — its
    //  slots carry no press (`usePagination`) — so the key is the Tab order: Previous → 1 → Next.)
    keys: ["Tab", "Tab", "Enter"],
  },
  Rating: {
    place: "Rating",
    set: [{ value: 3 }],
    // (The value is its input's, not a root attribute.)
    inner: { selector: "input", read: "value", expect: "3" },
    keys: ["ArrowRight"],
  },
  StepList: {
    // (A Stepper has no prop of its own — its StepList is the list; free navigation lets a key move
    //  past the current step.)
    place: "StepList",
    set: [{ allowsFreeNavigation: true }],
    keys: ["ArrowRight", "ArrowRight", "Enter"],
  },
  Nav: { place: "Nav", set: [{ size: "L" }], keys: ["Tab"] },
  Resizable: {
    place: "ResizablePanelGroup",
    set: [{ orientation: "vertical" }],
    keys: ["ArrowDown", "ArrowRight", "Home"],
  },
  Icon: { place: "Icon", set: [{ size: "L" }], keys: [] },
  Illustration: { place: "Illustration", set: [{ size: "L" }], keys: [] },
  MeterValue: { place: "Meter", set: [{ value: 80 }], keys: [] },
  ProgressBarValue: { place: "ProgressBar", set: [{ value: 80 }], keys: [] },
  Cascader: {
    place: "Cascader",
    set: [{ size: "L" }, { isDisabled: true }],
    keys: ["Enter", "ArrowDown", "Escape"],
  },
  FilterBar: {
    place: "FilterBar",
    set: [{ size: "L" }],
    // (A RAC Toolbar: arrows move between its buttons, Tab leaves it. Its 「Add filter」 runs only on a
    //  bar connected to a list — this one is not.)
    keys: ["ArrowRight", "ArrowRight", "ArrowLeft"],
  },
  EventCalendar: {
    place: "EventCalendar",
    set: [{ size: "L" }, { isReadOnly: true }],
    keys: ["Tab", "ArrowRight", "Enter"],
  },
  FileUpload: {
    place: "FileUpload",
    set: [{ showPreview: false }],
    keys: ["Enter", "Escape"],
  },
  // (Not in the palette list — `libraryOnly`, the Site's toast shape — but the insert plan places it.)
  Toast: {
    place: "Toast",
    set: [{ variant: "positive" }, { size: "L" }],
    keys: ["Tab", "Enter"],
  },
  // (FileUpload's value change seen on its root — `isDisabled`; its keys run on the enabled one above.)
  FileUploadDisabled: {
    place: "FileUpload",
    set: [{ isDisabled: true }],
    keys: [],
  },
  Gantt: {
    place: "Gantt",
    set: [{ size: "L" }, { isReadOnly: true }],
    keys: ["Tab", "ArrowDown", "Enter"],
  },
  Chart: {
    place: "Chart",
    set: [{ selectionMode: "single" }, { size: "L" }],
    keys: ["ArrowRight", "End", "Home", "Enter"],
  },
};

const state = JSON.parse(
  readFileSync("apps/builder/scripts/.auth-session.json", "utf8"),
);
state.origins = state.origins.map((o) => ({ ...o, origin: url }));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
  locale: "en-US",
  timezoneId: "UTC",
});
await context.routeWebSocket(/^ws:\/\/localhost:\d+\/\?token=/, (s) =>
  s.send(JSON.stringify({ type: "connected" })),
);
const errors = [];
const watch = (p, where) => {
  p.on("pageerror", (e) => errors.push(`${where}: ${String(e)}`));
};
context.on("page", (p) => watch(p, p.url()));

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

/** The Canvas box of the placed node (its record identity ends with the node id). */
const CANVAS_BOX = (id) => {
  const { workspace: ws, canvas } = window.__COMPOSITION_CATALOG__;
  canvas.rebind?.();
  const identity = [...ws.root.canvasInputs.keys()].find(
    (k) => k === id || k.endsWith(`::${id}`),
  );
  const b = identity ? canvas.boundsOf(identity) : null;
  return b
    ? { identity, w: Math.round(b.width), h: Math.round(b.height) }
    : { identity: identity ?? null, w: 0, h: 0 };
};

const FOCUSED = (root) => {
  const a = document.activeElement;
  if (!a || a === document.body) return null;
  return {
    inside: !!document.querySelector(root)?.contains(a),
    tag: a.tagName.toLowerCase(),
    role: a.getAttribute("role"),
    name: (a.getAttribute("aria-label") ?? a.textContent ?? "")
      .trim()
      .slice(0, 30),
    selected: a.getAttribute("aria-selected"),
    expanded: a.getAttribute("aria-expanded"),
    value:
      a.getAttribute("aria-valuenow") ??
      (a.tagName === "INPUT" ? a.value : null),
    active: a.getAttribute("aria-activedescendant") ?? undefined,
    // (The root's heading — EventCalendar's · Gantt's period.)
    heading:
      document
        .querySelector(root)
        ?.querySelector("h1,h2,h3,[role=heading]")
        ?.textContent?.trim()
        .slice(0, 24) || undefined,
    // (The root's current item — Pagination's page, StepList's step.)
    current:
      document
        .querySelector(root)
        ?.querySelector("[aria-current]:not([aria-current=false])")
        ?.textContent?.trim()
        .slice(0, 20) || undefined,
    // (An overlay the key opened — RAC Popover · Modal · Menu.)
    overlay:
      [...document.querySelectorAll("[role=dialog],[role=listbox],[role=menu]")]
        .filter((e) => !document.querySelector(root)?.contains(e))
        .map((e) => e.getAttribute("role"))
        .join(",") || undefined,
  };
};

/** The first control in the root a key reaches (Tab order). */
const FIRST_CONTROL = ([root, name]) => {
  const el = document.querySelector(root);
  const all = [
    ...(el?.querySelectorAll(
      'button:not([disabled]),[href],input:not([type=hidden]):not([disabled]),[tabindex]:not([tabindex="-1"]),[role=separator],[role=slider]',
    ) ?? []),
  ];
  // (A named control — e.g. FilterBar's 「Add filter」, not its first chip's remove button.)
  const c = name
    ? all.find((e) =>
        new RegExp(name).test(e.getAttribute("aria-label") ?? e.textContent),
      )
    : all[0];
  if (!c) return false;
  c.focus();
  return document.activeElement === c;
};

/** Focus the root's control (or the named one) and press the keys — where focus is after each. */
async function runKeys(target, keyboard, root, spec) {
  const rows = [];
  const focused = await target.evaluate(FIRST_CONTROL, [root, spec.focus]);
  rows.push({
    key: "(focus)",
    focused,
    at: await target.evaluate(FOCUSED, root),
  });
  for (const key of spec.keys) {
    await keyboard.press(key);
    await target.waitForTimeout?.(250);
    await new Promise((r) => setTimeout(r, 250));
    rows.push({ key, at: await target.evaluate(FOCUSED, root) });
  }
  return rows;
}

async function probe(type) {
  const spec = TARGETS[type];
  const result = { type, place: spec.place, at: new Date().toISOString() };
  const page = await newProject(`zz-adr335-g4-${type}`);
  const id = await page.evaluate(
    ([type, host]) => {
      const { workspace: ws, palette } = window.__COMPOSITION_CATALOG__;
      const plan = palette.catalogPaletteInsertPlan(
        new Function(`return (${host})()`)(),
        type,
      );
      ws.execute(plan.command);
      return plan.id;
    },
    [spec.place, HOST.toString()],
  );
  result.node = id;
  const root = `[data-catalog-id$="::${id}"]`;
  await page.waitForTimeout(800);

  // ── Builder (Canvas) ──
  result.builder = { placed: await page.evaluate(CANVAS_BOX, id) };

  // ── Preview (비교 모드 iframe) ──
  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click();
  const frameEl = page.locator("iframe#previewFrame");
  await frameEl.waitFor();
  const frame = page.frameLocator("iframe#previewFrame");
  await frame
    .locator(root)
    .first()
    .waitFor({ state: "attached", timeout: 20000 })
    .catch(() => {});
  const previewHtml = async () =>
    (await frame.locator(root).count())
      ? await frame
          .locator(root)
          .first()
          .evaluate((e) => e.outerHTML)
      : null;
  await page.waitForTimeout(1000);
  const before = await previewHtml();
  result.preview = { drawn: before !== null, length: before?.length ?? 0 };

  // ── 값 바꾸기 (같은 문서 명령 — Canvas · Preview 둘 다 본다) ──
  result.set = await page.evaluate(
    ([id, candidates]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const tried = [];
      for (const props of candidates) {
        try {
          ws.execute(
            commands.setFields({
              targets: [{ kind: "node", id }],
              props: Object.fromEntries(
                Object.entries(props).map(([k, value]) => [
                  k,
                  { kind: "set", value },
                ]),
              ),
            }),
          );
          return { props, tried };
        } catch (e) {
          tried.push(`${JSON.stringify(props)}: ${String(e).slice(0, 80)}`);
        }
      }
      return { props: null, tried };
    },
    [id, spec.set],
  );
  await page.waitForTimeout(1200);
  const after = await previewHtml();
  result.preview.changed =
    before !== null && after !== null && after !== before;
  result.builder.afterSet = await page.evaluate(CANVAS_BOX, id);
  // (The same keys in the Preview iframe — focus inside the frame, keys from the page.)
  const previewFrame = page.frame({ url: /preview\.html/ });
  if (spec.keys.length && after !== null && previewFrame)
    result.previewKeys = await runKeys(previewFrame, page.keyboard, root, spec);

  // ── Publish (헤더 Preview 버튼 — `publish/` 창) · 키 조작 ──
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  await pub.waitForURL(/\/publish\//, { timeout: 20000 }).catch(() => {});
  result.publish = { url: pub.url().replace(/\?.*/, "") };
  await pub
    .locator(root)
    .first()
    .waitFor({ state: "attached", timeout: 20000 })
    .catch(() => {});
  await pub.waitForTimeout(1200);
  result.publish.drawn = (await pub.locator(root).count()) > 0;
  if (result.publish.drawn) {
    const box = await pub.locator(root).first().boundingBox();
    result.publish.box = box && {
      w: Math.round(box.width),
      h: Math.round(box.height),
    };
    // (The changed value reached Publish too: the root attributes the change added in Preview —
    //  `name="value"` pairs of the root's start tag — are on Publish's root as well.)
    const attrs = (html) =>
      new Set(
        (html?.match(/^<[^>]*>/)?.[0] ?? "").match(/[\w:-]+="[^"]*"/g) ?? [],
      );
    const added = [...attrs(after)].filter((a) => !attrs(before).has(a));
    const published = attrs(
      await pub
        .locator(root)
        .first()
        .evaluate((e) => e.outerHTML),
    );
    result.publish.changedAttrs = added;
    result.publish.sameAsPreview = added.every((a) => published.has(a));
    if (spec.inner)
      result.publish.inner = await pub
        .locator(root)
        .first()
        .locator(spec.inner.selector)
        .first()
        .evaluate((e, read) => e[read] ?? e.getAttribute(read), spec.inner.read)
        .catch(() => null);
  }
  if (spec.keys.length && result.publish.drawn)
    result.keys = await runKeys(pub, pub.keyboard, root, spec);
  await pub.close();
  await page.close();
  return result;
}

const types = process.argv.slice(2).length
  ? process.argv.slice(2)
  : Object.keys(TARGETS);
for (const type of types) {
  if (!TARGETS[type]) {
    console.error(`모르는 type: ${type} (${Object.keys(TARGETS).join(" · ")})`);
    process.exit(2);
  }
  const before = errors.length;
  const result = await probe(type).catch((e) => ({
    type,
    failed: String(e).slice(0, 300),
  }));
  result.errors = errors.slice(before);
  writeFileSync(`${OUT}/${type}.json`, `${JSON.stringify(result, null, 1)}\n`);
  const k = result.keys?.at(-1)?.at;
  console.log(
    type.padEnd(16),
    result.failed
      ? `FAILED ${result.failed}`
      : [
          `canvas ${result.builder.placed.w}x${result.builder.placed.h}→${result.builder.afterSet.w}x${result.builder.afterSet.h}`,
          `preview ${result.preview.drawn ? "drawn" : "MISSING"} changed=${result.preview.changed}`,
          `set ${JSON.stringify(result.set.props)}`,
          `publish ${result.publish.drawn ? "drawn" : "MISSING"} same=${result.publish.sameAsPreview} ${JSON.stringify(result.publish.changedAttrs ?? [])}`,
          result.previewKeys
            ? `previewKeys focus=${result.previewKeys[0].focused} last=${(() => {
                const p = result.previewKeys.at(-1)?.at;
                return p
                  ? `${p.tag}${p.role ? `[${p.role}]` : ""} inside=${p.inside}`
                  : "body";
              })()}`
            : "previewKeys —",
          result.keys
            ? `keys focus=${result.keys[0].focused} last=${k ? `${k.tag}${k.role ? `[${k.role}]` : ""} inside=${k.inside}` : "body"}`
            : "keys —",
          `errors ${result.errors.length}`,
        ].join(" · "),
  );
}
await browser.close();
