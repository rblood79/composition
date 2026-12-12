// ADR-344 G4 — 실제 RAC 달력 상태와 Canvas/Preview/Publish의 색을 독립 픽셀로 확인한다.
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createServer } from "node:http";
import {
  createIsolatedProject,
  loadStorageState,
  waitReady,
} from "./perf-baseline.mjs";

const base = process.env.BUILDER_URL ?? "http://localhost:5173";
const publishBase = process.env.PUBLISH_URL ?? "http://localhost:3001";
const optionalBrowserAssets = new Set([
  new URL("/manifest.json", publishBase).href,
  new URL("/favicon.ico", publishBase).href,
]);
const sourceRoot = resolve(process.env.ADR344_REPO ?? process.cwd());
const sha256 = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
const sourceHashes = () =>
  Object.fromEntries(
    [
      "packages/shared/src/catalog/runtime/resolveThemeSnapshot.ts",
      "packages/shared/src/catalog/runtime/compositionRoot.ts",
      "packages/shared/src/catalog/runtime/libraryVisual.ts",
      "packages/shared/src/catalog/runtime/themeMaps.ts",
      "packages/shared/src/catalog/runtime/persistentLayoutTree.ts",
      "packages/shared/src/catalog/resolution/resolver.ts",
      "apps/builder/src/builder/catalogRuntime/workspace.ts",
      "apps/builder/src/builder/catalogRuntime/canvasBinding.ts",
      "apps/builder/src/builder/workspace/canvas/skia/subtreeTranslate.ts",
      "apps/builder/src/builder/workspace/canvas/skia/SkiaRenderer.ts",
      "packages/shared/src/catalog/runtime/adaptiveContrast.ts",
      "packages/shared/src/catalog/runtime/catalogPreviewSession.ts",
    ].map((file) => [file, sha256(resolve(sourceRoot, file))]),
  );
const sourceHashesAtStart = sourceHashes();
let servedProject = "";
const server = createServer((_req, res) => {
  res.writeHead(200, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "cache-control": "no-store",
  });
  res.end(servedProject);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const projectUrl = `http://127.0.0.1:${server.address().port}/project.json`;
const out = resolve(
  process.env.ADR344_OUT ?? ".agent/runs/20261213-adr344-remaining/live",
);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  headless: process.argv.includes("--headless"),
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
  timezoneId: "Asia/Seoul",
  locale: "en-US",
  storageState: loadStorageState(
    resolve("apps/builder/scripts/.auth-session.json"),
    new URL(base).origin,
  ),
});
const page = await context.newPage();
const errors = [];
const consoleErrors = [];
context.on("console", (message) => {
  if (message.type() === "error") {
    const location = message.location();
    consoleErrors.push({
      text: message.text(),
      location,
      classification:
        /Failed to load resource.*404/.test(message.text()) &&
        optionalBrowserAssets.has(location.url)
          ? "optional-browser-asset-404"
          : "console-error",
    });
  }
});
const resourceFailures = [];
context.on("response", (response) => {
  if (
    response.status() >= 400 &&
    ["script", "stylesheet", "font"].includes(response.request().resourceType())
  )
    resourceFailures.push({
      url: response.url().split("?")[0],
      status: response.status(),
    });
});
page.on("pageerror", (e) => errors.push(e.message));
const navigations = [];
page.on("framenavigated", (frame) => {
  if (frame === page.mainFrame()) navigations.push(frame.url());
});
const results = {
  environment: {
    base,
    publishBase,
    sourceRoot,
    executionCwd: process.cwd(),
    startedAt: new Date().toISOString(),
    harnessSha256: sha256(fileURLToPath(import.meta.url)),
    sourceHashesAtStart,
    viewport: { width: 1440, height: 1000 },
    headed: !process.argv.includes("--headless"),
    dpr: 1,
    cpuThrottle: 1,
  },
  errors,
  consoleErrors,
  resourceFailures,
  navigations,
  checks: [],
};
const save = (name, value) =>
  writeFileSync(resolve(out, name), JSON.stringify(value, null, 2));
const check = (name, condition, detail) => {
  results.checks.push({ name, pass: !!condition, detail });
  if (!condition) throw new Error(`${name}: ${JSON.stringify(detail)}`);
};
const settle = async () => {
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await page.waitForTimeout(250);
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const sample = (image, x, y) => {
  const at = (Math.round(y) * image.width + Math.round(x)) * 4;
  return [...image.data.slice(at, at + 3)];
};
const closeRgb = (a, b) =>
  a.length === 3 && a.every((v, i) => Math.abs(v - b[i]) <= 1);
const decode = (buffer) => PNG.sync.read(buffer);
async function compare(enabled) {
  const on = page.getByRole("button", { name: "Skia only mode", exact: true });
  if ((await on.count()) !== Number(enabled)) {
    await page
      .getByRole("button", {
        name: enabled ? "Compare mode (Preview + Skia)" : "Skia only mode",
        exact: true,
      })
      .click();
    await settle();
    await waitReady(page, { settleMs: 0 });
  }
  if (enabled) {
    const split = page.getByRole("separator", {
      name: "Resize the CSS / Canvas compare split",
    });
    await split.focus();
    await page.keyboard.press("End");
    await settle();
    await page.waitForFunction(() =>
      document
        .querySelector("iframe")
        ?.contentDocument?.querySelector(".react-aria-Calendar"),
    );
    const frame = page.frames().find((f) => f.url().includes("preview.html"));
    await frame.locator(".react-aria-Calendar").waitFor();
    return frame;
  }
}
async function canvasPixels(name, ids, invalid) {
  await page.bringToFront();
  await compare(false);
  await page.mouse.move(1100, 700);
  await settle();
  const info = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__,
      w = h.workspace;
    return {
      camera: h.canvas.camera(),
      mode: w.root.colorMode,
      colors: w.themeState.snapshot().colors[w.root.colorMode],
      grids: [...w.root.canvasInputs.values()]
        .filter((r) => r.derivedProps?._calendarGrid)
        .map((r) => ({
          id: r.id,
          model: JSON.parse(r.derivedProps._calendarGrid),
          bounds: h.canvas.boundsOf(r.id),
        })),
    };
  });
  const bytes = await page.locator("canvas").first().screenshot();
  check(
    `${name} both Canvas calendar grids`,
    info.grids.length === 2 &&
      [ids.calendar, ids.range].every(
        (id) =>
          info.grids.filter((grid) => grid.id.includes(`${id}::`)).length === 1,
      ),
    info.grids.map((grid) => grid.id),
  );
  writeFileSync(resolve(out, `${name}-canvas.png`), bytes);
  const shot = decode(bytes),
    observations = [];
  const fill = info.colors[invalid ? "negative-fill" : "accent-fill"];
  const fg = info.colors[invalid ? "on-negative" : "on-accent-fill"];
  for (const grid of info.grids) {
    check(
      `${name} Canvas selected model`,
      grid.model.selected?.length > 0,
      grid,
    );
    for (const [row, col, how] of grid.model.selected) {
      if (!["selected", "start", "end", "startEnd"].includes(how)) continue;
      const pitch = grid.bounds.width / 7,
        cell = pitch - 4;
      const x = info.camera.x + grid.bounds.x + col * pitch + 2 + cell / 2;
      const y = info.camera.y + grid.bounds.y + 30 + row * pitch + 2 + cell / 2;
      const actual = sample(shot, x - cell * 0.32, y + 2);
      check(`${name} Canvas ${how} fill`, closeRgb(actual, rgb(fill)), {
        expected: fill,
        actual,
        x,
        y,
        grid: grid.id,
      });
      let glyph = false;
      for (let dy = -6; dy <= 6; dy++)
        for (let dx = -7; dx <= 7; dx++)
          if (closeRgb(sample(shot, x + dx, y + dy), rgb(fg))) glyph = true;
      check(`${name} Canvas ${how} text pixels`, glyph, { expected: fg, x, y });
      const isToday =
        grid.model.today?.[0] === row && grid.model.today?.[1] === col;
      if (isToday) {
        const dot = sample(shot, x, y + cell / 2 - 4);
        check(`${name} Canvas ${how} today dot`, closeRgb(dot, rgb(fg)), {
          expected: fg,
          dot,
        });
      }
      observations.push({
        id: grid.id,
        how,
        fill: actual,
        foreground: fg,
        isToday,
      });
    }
  }
  return { ...info, observations };
}

const readDom = (ids) => {
  const color = (value) => {
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const roots = [ids.calendar, ids.range].map((id) =>
    document.querySelector(`[data-catalog-id$="::${id}"]`),
  );
  return {
    mode: document.documentElement.dataset.theme,
    roots: roots.map((root) => ({
      type: root.className,
      html: root.outerHTML.slice(0, 1200),
      selected: [
        ...root.querySelectorAll(".react-aria-CalendarCell[data-selected]"),
      ].map((el) => {
        const style = getComputedStyle(el),
          rect = el.getBoundingClientRect();
        return {
          text: el.textContent,
          attributes: Object.fromEntries(
            [...el.attributes]
              .filter((a) => a.name.startsWith("data-"))
              .map((a) => [a.name, a.value]),
          ),
          background: color(style.backgroundColor),
          color: color(style.color),
          after: getComputedStyle(el, "::after").backgroundColor,
          rect: rect.toJSON(),
        };
      }),
    })),
  };
};
async function domState(frame, name, ids, colors, invalid) {
  const values = await frame.evaluate(readDom, ids);
  const fill = colors[invalid ? "negative-fill" : "accent-fill"];
  const fg = colors[invalid ? "on-negative" : "on-accent-fill"];
  for (const root of values.roots) {
    const ends = root.selected.filter(
      (cell) =>
        root.type === "react-aria-Calendar" ||
        "data-selection-start" in cell.attributes ||
        "data-selection-end" in cell.attributes,
    );
    check(
      `${name} RAC actual selected endpoints`,
      ends.length === (root.type === "react-aria-Calendar" ? 1 : 2),
      root,
    );
    for (const cell of ends) {
      check(
        `${name} ${root.type} computed fill`,
        closeRgb(cell.background, rgb(fill)),
        cell,
      );
      check(
        `${name} ${root.type} computed text`,
        closeRgb(cell.color, rgb(fg)),
        cell,
      );
      const rootId =
        root.type === "react-aria-Calendar" ? ids.calendar : ids.range;
      const element = frame
        .locator(
          `[data-catalog-id$="::${rootId}"] .react-aria-CalendarCell[data-selected]`,
        )
        .filter({ hasText: new RegExp(`^${cell.text}$`) });
      const image = decode(await element.screenshot());
      const x = image.width / 2,
        y = image.height / 2;
      check(
        `${name} ${root.type} pixel fill`,
        closeRgb(sample(image, x - image.width * 0.32, y + 2), rgb(fill)),
        { fill, cell },
      );
      if ("data-today" in cell.attributes) {
        check(
          `${name} ${root.type} pixel today`,
          closeRgb(sample(image, x, image.height - 4), rgb(fg)),
          { fg, cell },
        );
      }
    }
  }
  const ordinary = await frame.evaluate((ids) => {
    const get = (id) => document.querySelector(`[data-catalog-id$="::${id}"]`);
    const button = get(ids.button),
      cb = get(ids.checkbox),
      link = get(ids.link);
    return {
      button: {
        fill: getComputedStyle(button).backgroundColor,
        text: getComputedStyle(button).color,
      },
      checkbox: {
        fill: getComputedStyle(cb.querySelector(".checkbox")).backgroundColor,
        stroke: getComputedStyle(cb.querySelector("svg")).stroke,
      },
      link: getComputedStyle(link).color,
    };
  }, ids);
  const css = (hex) => `rgb(${rgb(hex).join(", ")})`;
  check(
    `${name} Button final pair`,
    ordinary.button.fill === css(colors["accent-fill"]) &&
      ordinary.button.text === css(colors["on-accent-fill"]),
    ordinary,
  );
  check(
    `${name} Checkbox actual pair`,
    ordinary.checkbox.fill === css(colors["selection-accent"]) &&
      ordinary.checkbox.stroke === css(colors.base),
    ordinary,
  );
  check(
    `${name} Link final color`,
    ordinary.link === css(colors["accent-content"]),
    ordinary,
  );
  return { ...values, ordinary };
}

async function interactiveStates(frame, name, ids, colors, invalid) {
  const ui = frame.page();
  for (const id of [ids.calendar, ids.range]) {
    const cell = frame
      .locator(
        `[data-catalog-id$="::${id}"] .react-aria-CalendarCell[data-selected]`,
      )
      .first();
    const read = () =>
      cell.evaluate((el) => ({
        hovered: el.hasAttribute("data-hovered"),
        pressed: el.hasAttribute("data-pressed"),
        focus: el.hasAttribute("data-focus-visible"),
        invalid: el.hasAttribute("data-invalid"),
        rootInvalid: el
          .closest(".react-aria-Calendar,.react-aria-RangeCalendar")
          .hasAttribute("data-invalid"),
        fill: getComputedStyle(el).backgroundColor,
        text: getComputedStyle(el).color,
      }));
    const want = (v, pressed = false) => {
      // RAC useCalendarCell: 새 Range anchor를 누르는 동안 기존 range의 invalid 표시를 감춘다.
      // 실제 invalid를 그대로 정답으로 쓰지 않고 이 D1 전이를 명시적으로 검증한다.
      const cellInvalid = invalid && !(id === ids.range && pressed);
      const face =
        colors[cellInvalid ? "negative-fill-hover" : "accent-fill-hover"];
      const text = colors[cellInvalid ? "on-negative" : "on-accent-fill"];
      return (
        v.invalid === cellInvalid &&
        v.rootInvalid === invalid &&
        v.fill === `rgb(${rgb(face).join(", ")})` &&
        v.text === `rgb(${rgb(text).join(", ")})`
      );
    };
    await cell.hover();
    await page.waitForTimeout(100);
    let value = await read();
    check(
      `${name} actual RAC hover ${id}`,
      value.hovered && want(value),
      value,
    );
    await ui.mouse.move(1100, 700);
    await cell.focus();
    await ui.keyboard.press("ArrowRight");
    await ui.keyboard.press("ArrowLeft");
    value = await read();
    check(`${name} actual RAC focus ${id}`, value.focus && want(value), value);
    await cell.hover();
    await ui.mouse.down();
    await page.waitForTimeout(50);
    value = await read();
    check(
      `${name} actual RAC pressed ${id}`,
      value.pressed && want(value, true),
      value,
    );
    await ui.mouse.up();
  }
}

try {
  await createIsolatedProject(page, base);
  // Vite의 cold dependency 최적화가 Dashboard → Builder 첫 전환 뒤 reload할 수 있다.
  await page.waitForLoadState("networkidle");
  await waitReady(page);
  await page.bringToFront();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const ids = await page.evaluate(async () => {
    const h = window.__COMPOSITION_CATALOG__,
      w = h.workspace,
      g = w.runtime.graph;
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const end = new Date(`${today}T12:00:00+09:00`);
    end.setDate(end.getDate() + 3);
    const last = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(end);
    const body = g.getEntry(w.session.getSnapshot().pageId).children[0];
    const host = {
      graph: g,
      records: w.root.domInputs,
      selection: () => [],
      itemOfRecord: (id) => w.itemOfRecord(id),
      pageContent: () => ({ kind: "node", id: body }),
      newId: w.newId,
    };
    const add = (type, props, x, y) => {
      const plan = h.palette.catalogPaletteInsertPlan(host, type, {
        ...props,
        style: {
          position: "absolute",
          left: x,
          top: y,
          width: type.includes("Calendar") ? 238 : 140,
        },
      });
      if (!plan.command) throw Error(`${type} placement refused`);
      w.execute(plan.command);
      return plan.id;
    };
    const calendar = add("Calendar", { value: today, locale: "en-US" }, 50, 80);
    const range = add(
      "RangeCalendar",
      { value: { start: today, end: last }, locale: "en-US" },
      350,
      80,
    );
    const button = add(
      "Button",
      { children: "Accent", variant: "accent" },
      650,
      80,
    );
    const checkbox = add(
      "Checkbox",
      { isSelected: true, isEmphasized: true },
      650,
      150,
    );
    const link = add("Link", { children: "Link" }, 650, 220);
    w.selectRecords([]);
    await h.canvas.setCamera({ scale: 1, x: 30, y: 30 });
    return {
      calendar,
      range,
      button,
      checkbox,
      link,
      today,
      last,
      theme: w.themeState.snapshot().themeId,
    };
  });
  results.ids = ids;
  await settle();
  const inspect = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__,
      w = h.workspace;
    return {
      camera: h.canvas.camera(),
      viewport: [...document.querySelectorAll("canvas")].map((c) => ({
        w: c.width,
        h: c.height,
        rect: c.getBoundingClientRect().toJSON(),
      })),
      grids: [...w.root.canvasInputs.values()]
        .filter((r) => r.derivedProps?._calendarGrid)
        .map((r) => ({
          id: r.id,
          props: r.derivedProps,
          bounds: h.canvas.boundsOf(r.id),
        })),
      scene: [...w.root.canvasInputs.values()]
        .filter((r) => /Calendar|calendar/.test(r.type))
        .map((r) => ({
          id: r.id,
          type: r.type,
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
        })),
    };
  });
  save("setup.json", inspect);
  await page.screenshot({ path: resolve(out, "setup.png") });
  if (process.env.ADR344_SETUP_ONLY === "1") {
    results.setupOnly = true;
  } else {
    const variants = [
      { name: "blue-neutral", tint: "blue", neutral: "neutral" },
      { name: "yellow-mist", tint: "yellow", neutral: "mist" },
      { name: "green-mauve", tint: "green", neutral: "mauve" },
      { name: "orange-stone", tint: "orange", neutral: "stone" },
      { name: "custom-mist", tint: "blue", neutral: "mist", custom: "#8C8CBB" },
      {
        name: "custom-mauve",
        tint: "blue",
        neutral: "mauve",
        custom: "#8C8CBB",
      },
      { name: "legacy-blue", tint: "blue", neutral: "neutral", legacy: true },
    ];
    results.cases = [];
    for (const variant of variants)
      for (const mode of ["light", "dark"]) {
        await compare(false);
        await page.evaluate(
          ({ ids, variant, mode }) => {
            const h = window.__COMPOSITION_CATALOG__,
              w = h.workspace;
            let id = ids.theme;
            if (variant.legacy) {
              const g = w.runtime.graph,
                project = g.getEntry(g.projectId);
              id = project.themeIds.find(
                (id) => g.getEntry(id).name === "Legacy",
              );
              if (!id) {
                id = w.newId("theme");
                w.execute(
                  h.commands.createTheme({
                    theme: {
                      kind: "theme",
                      id,
                      name: "Legacy",
                      tokenIds: [],
                      preset: {
                        tint: "blue",
                        neutral: "neutral",
                        radius: "md",
                        darkMode: mode,
                      },
                    },
                  }),
                );
              }
            }
            w.execute(h.commands.setActiveTheme({ id }));
            w.execute(
              h.commands.updateTheme({
                id,
                preset: {
                  tint: variant.tint,
                  neutral: variant.neutral,
                  darkMode: mode,
                },
              }),
            );
            if (
              variant.custom ||
              w.runtime.graph
                .getEntry(id)
                .tokenIds.some(
                  (token) =>
                    w.runtime.graph.getEntry(token).name === "color.accent",
                )
            )
              w.execute(
                h.commands.setThemeToken({
                  themeId: id,
                  name: "color.accent",
                  value: variant.custom
                    ? { tokenType: "color", value: variant.custom }
                    : null,
                  newId: w.newId,
                }),
              );
          },
          { ids, variant, mode },
        );
        await page.waitForFunction(
          () =>
            !window.__COMPOSITION_CATALOG__.workspace.themeState
              .snapshot()
              .warnings.includes("theme-ladders-pending"),
        );
        for (const invalid of [false, true]) {
          await compare(false);
          await page.evaluate(
            ({ ids, invalid }) => {
              const h = window.__COMPOSITION_CATALOG__;
              h.workspace.execute(
                h.commands.setFields({
                  targets: [ids.calendar, ids.range].map((id) => ({
                    kind: "node",
                    id,
                  })),
                  props: { isInvalid: { kind: "set", value: invalid } },
                }),
              );
            },
            { ids, invalid },
          );
          await settle();
          const name = `${variant.name}-${mode}-${invalid ? "invalid" : "selected"}`;
          const canvas = await canvasPixels(name, ids, invalid);
          if (!variant.legacy)
            check(
              `${name} automatic warnings`,
              (await page.evaluate(
                () =>
                  window.__COMPOSITION_CATALOG__.workspace.themeState.snapshot()
                    .warnings.length,
              )) === 0,
              variant,
            );
          if (variant.name === "blue-neutral")
            check(
              `${name} approved Blue`,
              canvas.colors["accent-fill"] === "#0072ce",
              canvas.colors["accent-fill"],
            );
          if (variant.name === "green-mauve" && mode === "light")
            check(
              `${name} approved Green black text`,
              canvas.colors["accent-fill"] === "#00965e" &&
                canvas.colors["on-accent-fill"] === "#000000",
              canvas.colors,
            );
          const frame = await compare(true);
          await page.mouse.move(1100, 700);
          await settle();
          const dom = await domState(frame, name, ids, canvas.colors, invalid);
          check(`${name} Preview mode`, dom.mode === canvas.mode, {
            preview: dom.mode,
            canvas: canvas.mode,
          });
          await page.screenshot({ path: resolve(out, `${name}-preview.png`) });
          servedProject = await page.evaluate(async (path) => {
            const m = await import(path);
            return m.buildCatalogProjectJson(
              m.catalogProjectContent(
                window.__COMPOSITION_CATALOG__.workspace.runtime.graph,
              ),
              async () => null,
            );
          }, `/@fs${sourceRoot}/packages/shared/src/catalog/runtime/exchange.ts`);
          const publication = await context.newPage();
          publication.on("pageerror", (e) => errors.push(e.message));
          await publication.goto(
            `${publishBase}/?project=${encodeURIComponent(projectUrl)}`,
            { waitUntil: "networkidle" },
          );
          await publication.locator(".react-aria-Calendar").waitFor();
          await publication.bringToFront();
          const published = await domState(
            publication.mainFrame(),
            `${name} Publish`,
            ids,
            canvas.colors,
            invalid,
          );
          check(`${name} Publish mode`, published.mode === canvas.mode, {
            publish: published.mode,
            canvas: canvas.mode,
          });
          await publication.screenshot({
            path: resolve(out, `${name}-publish.png`),
          });
          await interactiveStates(
            publication.mainFrame(),
            `${name} Publish`,
            ids,
            canvas.colors,
            invalid,
          );
          await publication.close();
          await page.bringToFront();
          await interactiveStates(frame, name, ids, canvas.colors, invalid);
          results.cases.push({ name, canvas, dom, published });
          save("results.json", results);
        }
      }
    check(
      "7 themes × 2 modes × 2 selection states",
      results.cases.length === 28,
      results.cases.map((entry) => entry.name),
    );
    check("console page errors", errors.length === 0, errors);
    check(
      "unclassified console.error messages",
      consoleErrors.every(
        (error) => error.classification === "optional-browser-asset-404",
      ),
      consoleErrors,
    );
    check(
      "script/CSS/font HTTP failures",
      resourceFailures.length === 0,
      resourceFailures,
    );
  }
} catch (error) {
  results.url = page.url();
  results.failure = error.stack ?? String(error);
  await page.screenshot({ path: resolve(out, "failure.png") }).catch(() => {});
  console.error(results.failure);
  process.exitCode = 1;
} finally {
  results.environment.endedAt = new Date().toISOString();
  results.environment.sourceHashesAtEnd = sourceHashes();
  results.environment.sourceUnchanged =
    JSON.stringify(sourceHashesAtStart) ===
    JSON.stringify(results.environment.sourceHashesAtEnd);
  save("results.json", results);
  await context.close();
  await browser.close();
  await new Promise((r) => server.close(r));
}
