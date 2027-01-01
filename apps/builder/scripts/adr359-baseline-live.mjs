#!/usr/bin/env node
// adr359-baseline-live.mjs — 대표 컴포넌트의 지금 모습 · 동작을 빌드한 Builder 에서 적고, 적어 둔 것과 견준다
// (ADR-359 Phase 0 — breakdown §8.2 G7 의 기준).
//
//   VITE_DEMO_MODE=true VITE_COMPOSITION_HARNESS=1 vite build --outDir <dist> 와 Publish 빌드 (<dist>/publish) 를 준다.
//   node apps/builder/scripts/adr359-baseline-live.mjs --dist <dist> --out <dir> [--record]
//
// 새 프로젝트에 표본을 고정 id 로 놓고 Canvas 기록 · Preview · 게시 화면 (Chrome · WebKit) 을 읽는다. 이어서
// 편집 → 되돌리기 → 다시 실행 → 다시 열기, 디자인 시스템 전환과 복귀에서 문서가 그대로인지 본다. `--record` 만
// 기준 (`tests/adr359/baseline/live.json`) 을 쓴다. 허용차: 상자 1 CSS px, 그 밖은 같아야 한다.
import { createServer } from "node:http";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";

const option = (name) => process.argv[process.argv.indexOf(name) + 1];
const DIST = resolve(option("--dist"));
const OUT = resolve(option("--out"));
const RECORD = process.argv.includes("--record");
const BASELINE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../tests/adr359/baseline/live.json",
);
mkdirSync(OUT, { recursive: true });
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};
const site = createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  let file = pathname.startsWith("/composition/")
    ? join(DIST, decodeURIComponent(pathname.slice(13)))
    : "";
  if (pathname === "/composition/published.json")
    file = join(OUT, "published.json");
  if (file && pathname.endsWith("/")) file = join(file, "index.html");
  const found = !!file && existsSync(file) && statSync(file).isFile();
  if (!found) file = join(DIST, "404.html");
  res.writeHead(found ? 200 : 404, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
  });
  res.end(readFileSync(file));
});
await new Promise((done) => site.listen(0, "127.0.0.1", done));
const BASE = `http://localhost:${site.address().port}/composition`;

const set = (value) => ({ kind: "set", value });
/** breakdown §13 — one node per risk, by a fixed id. */
const SAMPLES = [
  ["button", "Button", { label: "Save" }],
  ["button-off", "Button", { label: "Off", isDisabled: true }],
  [
    "button-state",
    "Button",
    { label: "Stated" },
    { hover: { color: set("#00aa00"), backgroundColor: set("#654321") } },
  ],
  [
    "toggle",
    "ToggleButton",
    { isSelected: true },
    {
      selected: { color: set("#aa0000") },
      hover: { color: set("#0000bb"), backgroundColor: set("#654321") },
    },
  ],
  [
    "text",
    "TextField",
    {
      label: "Name",
      isRequired: true,
      isInvalid: true,
      errorMessage: "Enter a name.",
    },
  ],
  ["otp", "OtpInput", { value: "123456" }],
  [
    "number-end",
    "NumberField",
    { label: "Amount", value: "100", minValue: 0, maxValue: 100, step: 1 },
  ],
  [
    "number-read",
    "NumberField",
    { label: "Fixed", value: "50", isReadOnly: true },
  ],
  ["combo", "ComboBox", { label: "City", isReadOnly: true }],
  ["date", "DatePicker", { label: "Day", isReadOnly: true }],
  ["range", "RangeSlider", { label: "Range" }],
  ["checks", "CheckboxGroup", { label: "Options" }],
  ["radios", "RadioGroup", { label: "Plan" }],
  ["group", "Group", { isInvalid: true }],
  ["tabs", "Tabs", {}],
  ["segments", "SegmentedControl", {}],
  ["dot", "Badge", { isDot: true }],
];
const ID = (name) => `project:node:s-${name}`;

/** What a person meets: the box, the paint, what it is called and whether it can be used. */
const readDom = (names) => {
  const round = (value) => Math.round(value * 10) / 10;
  return Object.fromEntries(
    names.map((name) => {
      const root = document.querySelector(
        `[data-catalog-id$="::project:node:s-${name}"]`,
      );
      if (!root) return [name, null];
      const box = root.getBoundingClientRect();
      const style = getComputedStyle(root);
      return [
        name,
        {
          box: [round(box.width), round(box.height)],
          paint: [
            style.color,
            style.backgroundColor,
            style.borderTopColor,
            style.borderTopWidth,
            style.opacity,
            style.fontSize,
          ],
          buttons: [...root.querySelectorAll("button")].map((button) =>
            button.disabled || button.getAttribute("aria-disabled") === "true"
              ? "off"
              : "on",
          ),
          states: root
            .getAttributeNames()
            .filter((key) =>
              /^data-(disabled|invalid|readonly|required|selected)$/.test(key),
            )
            .sort(),
        },
      ];
    }),
  );
};

/** The names and roles as assistive technology is given them (Playwright's aria snapshot). */
async function readNames(frame) {
  const out = {};
  for (const [name] of SAMPLES) {
    const at = frame.locator(`[data-catalog-id$="::${ID(name)}"]`).first();
    // (A node that is itself the widget: its own line comes with it.)
    out[name] = (await at.count())
      ? (await at.ariaSnapshot({ timeout: 5000 })).split("\n")
      : null;
  }
  return out;
}

const active = (frame) =>
  frame.evaluate(() => {
    const at = document.activeElement;
    const owner = at?.closest("[data-catalog-id*='project:node:s-']");
    return at && at !== document.body
      ? `${/project:node:(s-[a-z-]+)/.exec(owner?.getAttribute("data-catalog-id") ?? "")?.[1] ?? "?"} ${at.getAttribute("role") ?? (at.tagName === "INPUT" ? `input:${at.type}` : at.tagName.toLowerCase())}`
      : null;
  });

/** The places where two readings are not the same; a box may be 1 CSS px off. */
const differences = (left, right, path = "") => {
  if (/\.box$/.test(path) && Array.isArray(left) && Array.isArray(right))
    return left.every((value, i) => Math.abs(value - right[i]) <= 1)
      ? []
      : [`${path}: ${left} / ${right}`];
  if (
    left === null ||
    right === null ||
    typeof left !== "object" ||
    typeof right !== "object"
  )
    return left === right
      ? []
      : [`${path}: ${JSON.stringify(left)} / ${JSON.stringify(right)}`];
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].flatMap(
    (key) => differences(left[key], right[key], `${path}.${key}`),
  );
};

/** Keyboard and pointer, in one fixed order from a fresh page. */
async function operate(page, frame, hoverable = true) {
  const at = (name) =>
    frame.locator(`[data-catalog-id$="::${ID(name)}"]`).first();
  const paint = (name) =>
    at(name).evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.color, style.backgroundColor];
    });
  const out = {};
  await frame.evaluate(() => document.activeElement?.blur?.());
  await at("button").locator("xpath=.").focus();
  const order = [await active(frame)];
  for (let i = 0; i < 45; i += 1) {
    await page.keyboard.press("Tab");
    const now = await active(frame);
    if (!now || now.startsWith("?")) break;
    order.push(now);
  }
  out.tabOrder = order;
  const back = [];
  await at("button").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  back.push(await active(frame));
  out.shiftTabReturnsTo = back[0];
  if (hoverable) {
    await at("button-state").hover();
    await page.waitForTimeout(350);
    out.statedHover = await paint("button-state");
    out.toggle = { selected: await paint("toggle") };
    await at("toggle").hover();
    await page.waitForTimeout(350);
    out.toggle.selectedHover = await paint("toggle");
    await at("toggle").click();
    await page.waitForTimeout(350);
    out.toggle.hover = await paint("toggle");
    await page.mouse.move(2, 2);
    await page.waitForTimeout(350);
    out.toggle.resting = await paint("toggle");
  }
  const amount = at("number-end");
  const value = () => amount.locator("input[type=text]").first().inputValue();
  const buttons = () =>
    amount
      .locator("button")
      .evaluateAll((list) =>
        list.map((button) => (button.disabled ? "off" : "on")),
      );
  out.number = { start: [await value(), await buttons()] };
  await amount.locator("input[type=text]").first().focus();
  await page.keyboard.press("ArrowUp");
  out.number.up = [await value(), await buttons()];
  await page.keyboard.press("ArrowDown");
  out.number.down = [await value(), await buttons()];
  const tab = frame.locator(`[data-catalog-id$="::${ID("tabs")}"] [role=tab]`);
  const chosen = () =>
    tab.evaluateAll((list) =>
      list.map((item) => item.getAttribute("aria-selected")),
    );
  out.tabs = { start: await chosen() };
  await tab.first().focus();
  await page.keyboard.press("ArrowRight");
  out.tabs.right = await chosen();
  const thumbs = at("range").locator("input[type=range]");
  out.range = {
    start: await thumbs.evaluateAll((list) => list.map((i) => i.value)),
  };
  const rings = () =>
    at("range")
      .locator(".react-aria-SliderThumb")
      .evaluateAll((list) =>
        list.map((item) => {
          const style = getComputedStyle(item);
          return style.outlineStyle === "none" ? "none" : style.outlineWidth;
        }),
      );
  await at("number-end").locator("input[type=text]").first().focus();
  await page.keyboard.press("Tab");
  await thumbs.nth(1).focus();
  await page.keyboard.press("ArrowRight");
  out.range.secondRight = await thumbs.evaluateAll((list) =>
    list.map((i) => i.value),
  );
  out.range.rings = await rings();
  return out;
}

const results = {};
const errors = [];
const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass, detail });
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${name}${detail === undefined || pass ? "" : ` ${JSON.stringify(detail).slice(0, 900)}`}`,
  );
};
const names = SAMPLES.map(([name]) => name);
const browser = await chromium.launch({ channel: "chrome", headless: false });
const context = await browser.newContext({
  locale: "en-US",
  timezoneId: "Asia/Seoul",
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
page.setDefaultTimeout(20_000);
page.on("pageerror", (error) => errors.push(`builder: ${error}`));
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const title = page.getByRole("textbox", { name: /project name/i });
  await title.fill("adr359 baseline");
  await title.press("Enter");
  await page.waitForURL(/\/builder\//);
  const ready = async () => {
    await page.waitForFunction(
      () => window.__COMPOSITION_CATALOG__?.workspace?.runtime,
    );
    await page.waitForSelector(".app:not(.builder-booting)");
    await page.waitForTimeout(1500);
  };
  await ready();
  await page.evaluate((samples) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const graph = ws.runtime.graph;
    const body = graph.getEntry(graph.getEntry(graph.projectId).pageIds[0])
      .children[0];
    for (const [name, type, props, stateRules] of samples) {
      const definitionId = h.palette.catalogPaletteDefinitionId(
        graph.library,
        type,
      );
      const id = `project:node:s-${name}`;
      ws.execute(
        h.commands.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId,
              children: [],
              props: h.palette.catalogCreationProps(
                graph,
                definitionId,
                type,
                props,
              ),
              visual: {},
              sizing: {},
              descendantOverrides: [],
              ...(stateRules ? { stateRules } : {}),
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
    }
  }, SAMPLES);
  await page.waitForTimeout(800);

  const exported = () =>
    page.evaluate(() => {
      const { revision, ...document } =
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.exportDocument();
      return JSON.stringify(document);
    });
  const canvas = (list) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const round = (value) => Math.round(value * 10) / 10;
    return Object.fromEntries(
      list.map((name) => {
        const id = ws.recordsOfNode(`project:node:s-${name}`)[0];
        const record = ws.root.canvasInputs.get(id);
        const box = ws.root.getGeometry([id]).get(id);
        const inside = [];
        const walk = (at) => {
          const item = ws.root.canvasInputs.get(at);
          if (!item || item.hidden) return;
          if (item.bindingId === "button")
            inside.push(
              item.props.isDisabled === true ||
                item.derivedProps?.isDisabled === true
                ? "off"
                : "on",
            );
          item.children.forEach(walk);
        };
        record.children.forEach(walk);
        return [
          name,
          {
            box: [round(box.width), round(box.height)],
            statedColor: record.visual.color ?? null,
            buttonsInside: inside,
          },
        ];
      }),
    );
  };
  const original = await exported();
  writeFileSync(join(OUT, "project.json"), original);
  results.canvas = await page.evaluate(canvas, names);
  await page.screenshot({ path: join(OUT, "canvas.png") });

  // Edit, undo, redo, undo: only what was edited moves, and it comes back.
  const edit = (props) =>
    page.evaluate((given) => {
      const h = window.__COMPOSITION_CATALOG__;
      h.workspace.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: "project:node:s-button" }],
          props: given,
        }),
      );
    }, props);
  const history = (way) =>
    page.evaluate((name) => {
      window.__COMPOSITION_CATALOG__.workspace[name]();
    }, way);
  await edit({ isDisabled: set(true) });
  const edited = await exported();
  await history("undo");
  const undone = await exported();
  await history("redo");
  const redone = await exported();
  await history("undo");
  check(
    "편집 → 되돌리기 → 다시 실행이 문서를 그대로 돌려준다",
    undone === original && redone === edited && edited !== original,
  );

  // Another design system and back: what was written stays.
  const written = (text) => {
    const { entries } = JSON.parse(text);
    return JSON.stringify(names.map((name) => entries[ID(name)]));
  };
  const theme = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const graph = h.workspace.runtime.graph;
    const id = graph.getEntry(graph.projectId).themeIds[0];
    return {
      id,
      commands: Object.keys(h.commands).filter((k) => /theme/i.test(k)),
    };
  });
  const useSet = (designSystem) =>
    page.evaluate(
      ({ id, designSystem: to }) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        ws.execute((reader) => {
          const entry = reader.getEntry(id);
          const preset = { ...entry.preset };
          if (to) preset.designSystem = to;
          else delete preset.designSystem;
          return {
            label: "Design system",
            ops: [{ kind: "put", entry: { ...entry, preset } }],
          };
        });
      },
      { id: theme.id, designSystem },
    );
  await useSet("shadcn");
  await page.waitForTimeout(2500);
  results.canvasShadcn = await page.evaluate(canvas, names);
  check(
    "다른 디자인 시스템에서도 쓴 값이 그대로다",
    written(await exported()) === written(original),
  );
  await useSet(undefined);
  await page.waitForTimeout(1500);
  check(
    "되돌아온 디자인 시스템의 문서가 처음과 같다",
    (await exported()) === original,
  );
  const canvasBack = await page.evaluate(canvas, names);
  check(
    "되돌아온 Canvas 가 처음과 같다",
    JSON.stringify(canvasBack) === JSON.stringify(results.canvas),
  );

  // Reopened from the store.
  await page.waitForTimeout(1500);
  await page.reload();
  await ready();
  // (The store hands its entries back in its own order.)
  const byId = (text) => {
    const { entries, ...rest } = JSON.parse(text);
    return {
      ...rest,
      entries: Object.fromEntries(
        Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)),
      ),
    };
  };
  const reopened = differences(byId(original), byId(await exported()));
  check("새로 열어도 문서가 같다 (IndexedDB)", reopened.length === 0, reopened);

  // Frames while the Library's Button hover is written again and again.
  results.frames = await page.evaluate(async () => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const button = h.palette.catalogPaletteDefinitionId(
      ws.runtime.graph.library,
      "Button",
    );
    ws.showDefinition(button);
    ws.setLibraryUnlocked(true);
    await new Promise((done) => setTimeout(done, 3000));
    const run = async () => {
      const frames = [];
      const commands = [];
      let last = performance.now();
      for (let i = 0; i < 20; i += 1) {
        const from = performance.now();
        ws.execute(
          h.commands.setLibraryDefault({
            definitionId: button,
            scope: "stateRules",
            state: "hover",
            key: "backgroundColor",
            write: { kind: "set", value: i % 2 ? "#127abc" : "#ab2345" },
            newId: ws.newId,
          }),
        );
        commands.push(performance.now() - from);
        for (let j = 0; j < 3; j += 1) {
          const now = await new Promise(requestAnimationFrame);
          frames.push(now - last);
          last = now;
        }
      }
      const at = (list, q) => {
        const sorted = [...list].sort((a, b) => a - b);
        return (
          Math.round(sorted[Math.floor((sorted.length - 1) * q)] * 10) / 10
        );
      };
      return {
        frame: [0.5, 0.95, 0.99].map((q) => at(frames, q)),
        command: at(commands, 0.5),
      };
    };
    await run();
    const two = [await run(), await run()];
    for (let i = 0; i < 60; i += 1) ws.undo();
    return two;
  });
  console.log(
    "INFO  Library 편집 프레임 [p50 p95 p99] · 명령 중앙값",
    JSON.stringify(results.frames),
  );
  await page.reload();
  await ready();

  // Preview.
  await page.locator('.header [aria-label*="Compare mode"]').first().click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(3500);
  const preview = page.frame({ url: /preview\.html/ });
  results.preview = {
    dom: await preview.evaluate(readDom, names),
    names: await readNames(preview),
  };
  const width = await preview.evaluate(() => innerWidth);
  await page.screenshot({ path: join(OUT, "preview.png") });

  // Publish, at the page's own width.
  const [published] = await Promise.all([
    context.waitForEvent("page"),
    page
      .getByRole("button", { name: /^Preview$/ })
      .first()
      .click(),
  ]);
  published.on("pageerror", (error) => errors.push(`publish: ${error}`));
  await published.waitForURL(/\/publish\//);
  writeFileSync(
    join(OUT, "published.json"),
    await published.evaluate(async () =>
      (await fetch(new URLSearchParams(location.search).get("project"))).text(),
    ),
  );
  const lookAt = async (tab, file) => {
    await tab.setViewportSize({ width, height: 1000 });
    await tab.waitForSelector(`[data-catalog-id$="::${ID("dot")}"]`, {
      state: "attached",
    });
    await tab.waitForTimeout(2000);
    const read = {
      dom: await tab.evaluate(readDom, names),
      names: await readNames(tab.mainFrame()),
    };
    await tab.screenshot({ path: join(OUT, file), fullPage: true });
    return { ...read, operated: await operate(tab, tab.mainFrame()) };
  };
  results.publish = await lookAt(published, "publish.png");

  const safari = await webkit.launch();
  try {
    const tab = await (
      await safari.newContext({
        locale: "en-US",
        timezoneId: "Asia/Seoul",
        deviceScaleFactor: 1,
      })
    ).newPage();
    tab.on("pageerror", (error) => errors.push(`webkit: ${error}`));
    await tab.goto(`${BASE}/publish/?project=${BASE}/published.json`);
    results.publishWebkit = await lookAt(tab, "publish-webkit.png");
    results.webkitVersion = safari.version();
  } finally {
    await safari.close();
  }
  results.environment = {
    chrome: browser.version().split(".")[0],
    webkit: results.webkitVersion,
    pageWidth: width,
    deviceScaleFactor: 1,
    locale: "en-US",
    timeZone: "Asia/Seoul",
    designSystem: "spectrum2",
  };
  delete results.webkitVersion;
} catch (error) {
  check("끝까지 돌았다", false, String(error?.stack ?? error));
  await page.screenshot({ path: join(OUT, "failure.png") }).catch(() => {});
} finally {
  await browser.close();
  site.close();
}

const { frames: _frames, environment, ...kept } = results;
writeFileSync(
  join(OUT, "live.json"),
  JSON.stringify({ ...results, errors }, null, 2),
);
check("화면 오류 0", errors.length === 0, errors);
if (results.publish) {
  const between = differences(results.preview, {
    dom: results.publish.dom,
    names: results.publish.names,
  });
  check("Preview 와 게시 화면이 같다", between.length === 0, between);
}
if (RECORD) {
  writeFileSync(
    BASELINE,
    `${JSON.stringify({ environment, ...kept }, null, 2)}\n`,
  );
  console.log("RECORDED", BASELINE);
} else {
  const changed = differences(JSON.parse(readFileSync(BASELINE, "utf8")), {
    environment,
    ...kept,
  });
  check("기준과 같다", changed.length === 0, changed);
}
process.exitCode = checks.every((item) => item.pass) ? 0 : 1;
