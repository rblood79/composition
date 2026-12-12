#!/usr/bin/env node
// ADR-344 남은 G4 — 실제 규칙 colorScheme, 지연 로드 선택 race, Publish 세션 교체.
// BUILDER_URL=http://localhost:5173 PUBLISH_URL=http://localhost:3001 node apps/builder/scripts/adr344-scheme-live.mjs <out> --headed
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = resolve(
  process.argv.slice(2).find((a) => !a.startsWith("--")) ??
    ".agent/runs/20261213-adr344-remaining/scheme",
);
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const PUBLISH = process.env.PUBLISH_URL ?? "http://localhost:3001";
const OPTIONAL_BROWSER_ASSET_URLS = new Set(
  ["/manifest.json", "/favicon.ico"].map((path) => new URL(path, PUBLISH).href),
);
const EXECUTION_CWD = process.cwd();
const REPO = resolve(process.env.ADR344_REPO ?? EXECUTION_CWD);
const AUTH_STATE =
  process.env.AUTH_STATE ?? `${REPO}/apps/builder/scripts/.auth-session.json`;
const NAME = "zz-adr344-scheme-live";
const results = [];
const errors = [];
const consoleErrors = [];
const hmr = [];
const OWNED_FILES = [
  "apps/builder/tests/adr248-g3/adr335DomCompare.browser.test.ts",
  "packages/shared/src/catalog/runtime/catalogPreviewSession.ts",
  "packages/shared/src/catalog/__tests__/adr344SessionDisposal.test.ts",
  "apps/builder/scripts/adr344-scheme-live.mjs",
];
const sha256 = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
const sourceHashes = () =>
  Object.fromEntries(
    OWNED_FILES.map((file) => [file, sha256(resolve(REPO, file))]),
  );
const sourceHashesAtStart = sourceHashes();
const metadata = {
  startedAt: new Date().toISOString(),
  executionCwd: EXECUTION_CWD,
  sourceRoot: REPO,
  builderUrl: BASE,
  publishUrl: PUBLISH,
  harnessPath: fileURLToPath(import.meta.url),
  harnessSha256: sha256(fileURLToPath(import.meta.url)),
  sourceHashesAtStart,
  headed: process.argv.includes("--headed"),
  viewport: { width: 1600, height: 1000 },
  cpuThrottling: "not configured (new isolated Chrome)",
};
const record = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${JSON.stringify(detail)}`);
};
const save = () => {
  const sourceHashesAtEnd = sourceHashes();
  writeFileSync(
    `${OUT}/results.json`,
    JSON.stringify(
      {
        metadata: {
          ...metadata,
          endedAt: new Date().toISOString(),
          sourceHashesAtEnd,
          sourceUnchanged:
            JSON.stringify(sourceHashesAtStart) ===
            JSON.stringify(sourceHashesAtEnd),
        },
        results,
        errors,
        consoleErrors,
        hmr,
      },
      null,
      2,
    ) + "\n",
  );
};
const watch = (surface, name) => {
  surface.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  surface.on("console", (message) => {
    if (message.type() === "error") {
      const location = message.location();
      consoleErrors.push({
        surface: name,
        text: message.text(),
        location,
        classification:
          /Failed to load resource.*404/.test(message.text()) &&
          OPTIONAL_BROWSER_ASSET_URLS.has(location.url)
            ? "optional-browser-asset-404"
            : "console-error",
      });
    }
    if (/\[vite\].*(hot updated|page reload)/i.test(message.text()))
      hmr.push(`${name}: ${message.text()}`);
  });
};
const browser = await chromium.launch({
  channel: "chrome",
  headless: !process.argv.includes("--headed"),
});
const context = await browser.newContext({
  storageState: loadStorageState(AUTH_STATE, new URL(BASE).origin),
  viewport: { width: 1600, height: 1000 },
  colorScheme: "light",
});
const page = await context.newPage();
watch(page, "builder");
page.on("dialog", (dialog) => dialog.accept());
let release;
const held = new Promise((r) => {
  release = r;
});
const blocked = [];
await page.route(
  /\/catalog\/runtime\/ladderGenerate\.ts(?:\?|$)/,
  async (route) => {
    blocked.push(route.request().url());
    await held;
    await route.continue();
  },
);

const read = () =>
  page.evaluate(() => {
    const w = window.__COMPOSITION_CATALOG__.workspace;
    const s = w.themeState.snapshot();
    return {
      themeId: s.themeId,
      preset: s.preset,
      mode: w.root.colorMode,
      key: w.themeState.key,
      light: {
        fill: s.colors.light["accent-fill"],
        fg: s.colors.light["on-accent-fill"],
        bg: s.colors.light["page-background"],
      },
      dark: {
        fill: s.colors.dark["accent-fill"],
        fg: s.colors.dark["on-accent-fill"],
        bg: s.colors.dark["page-background"],
      },
      warnings: s.warnings,
    };
  });
const appearance = (surface, preview = false) =>
  surface.evaluate((inside) => {
    const doc = inside
      ? document.querySelector('iframe[title="composition Preview"]')
          .contentDocument
      : document;
    const s = getComputedStyle(doc.documentElement);
    return {
      mode: doc.documentElement.dataset.theme,
      scheme: doc.documentElement.style.colorScheme,
      fill: s.getPropertyValue("--accent-fill").trim(),
      fg: s.getPropertyValue("--fg-on-accent-fill").trim(),
      bg: s.getPropertyValue("--page-background").trim(),
      base: s.getPropertyValue("--bg").trim(),
    };
  }, preview);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: "New project", exact: true })
    .first()
    .click();
  await page.locator(".project-create-input").fill(NAME);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.waitForFunction(() => !!window.__COMPOSITION_CATALOG__?.workspace);
  const projectUrl = page.url();
  await page
    .getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true })
    .click();
  await page.locator('iframe[title="composition Preview"]').waitFor();
  const raceFrame = page.frames().find((f) => f.url().includes("preview.html"));
  await raceFrame.waitForFunction(
    () => document.documentElement.dataset.theme === "light",
  );
  const themes = await page.evaluate(() => {
    const { workspace: w, commands: c } = window.__COMPOSITION_CATALOG__;
    const a = w.themeState.snapshot().themeId;
    w.execute(
      c.duplicateTheme({
        id: a,
        name: "Race Orange",
        newId: w.newId,
        activate: false,
      }),
    );
    const p = w.runtime.graph.getEntry(w.runtime.graph.projectId);
    const b = p.themeIds.at(-1);
    w.execute(
      c.updateTheme({ id: b, preset: { tint: "orange", neutral: "stone" } }),
    );
    w.execute(c.setActiveTheme({ id: b }));
    return { a, b, pendingKey: w.themeState.key };
  });
  await page.waitForFunction(() =>
    window.__COMPOSITION_CATALOG__.workspace.themeState.key.includes(
      "ladders-pending",
    ),
  );
  await page.evaluate((id) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(h.commands.setActiveTheme({ id }));
  }, themes.a);
  const beforeRelease = await read();
  release();
  await page.evaluate(async (repo) => {
    const { loadThemeLadders } = await import(
      `${repo}/packages/shared/src/catalog/runtime/themeLadders.ts`
    );
    await loadThemeLadders();
  }, "/@fs" + REPO);
  await raceFrame.evaluate(async (repo) => {
    const { loadThemeLadders } = await import(
      `${repo}/packages/shared/src/catalog/runtime/themeLadders.ts`
    );
    await loadThemeLadders();
  }, "/@fs" + REPO);
  await page.waitForFunction(
    () =>
      !window.__COMPOSITION_CATALOG__.workspace.themeState.key.includes(
        "ladders-pending",
      ),
  );
  await page.waitForTimeout(300);
  const afterRelease = await read();
  const previewAfterRelease = await appearance(page, true);
  record(
    "지연 모듈 로드 중 다른 테마 선택은 최종 활성 테마를 보존",
    blocked.length > 0 &&
      beforeRelease.themeId === themes.a &&
      afterRelease.themeId === themes.a &&
      afterRelease.light.fill === "#0072ce" &&
      previewAfterRelease.fill === "#0072ce" &&
      afterRelease.warnings.length === 0,
    {
      blocked: blocked.length,
      beforeRelease,
      afterRelease,
      previewAfterRelease,
    },
  );
  await page.unroute(/\/catalog\/runtime\/ladderGenerate\.ts(?:\?|$)/);

  const fixture = await page.evaluate(
    async ({ repo }) => {
      const h = window.__COMPOSITION_CATALOG__,
        w = h.workspace,
        g = w.runtime.graph;
      const body = g.getEntry(w.session.getSnapshot().pageId).children[0];
      const host = {
        graph: g,
        records: w.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => w.itemOfRecord(i),
        pageContent: () => ({ kind: "node", id: body }),
        newId: w.newId,
      };
      const { catalogNewInteraction, catalogInteractionsCommand } =
        await import("/src/builder/catalogRuntime/interactions.ts");
      const buttons = {};
      for (const [name, capabilityId] of [
        ["Dark scheme", "darkScheme"],
        ["Light scheme", "lightScheme"],
      ]) {
        const plan = h.palette.catalogPaletteInsertPlan(host, "Button", {
          children: name,
          variant: "accent",
        });
        w.execute(plan.command);
        const owner = { ownerId: plan.id };
        const rule = catalogNewInteraction(
          owner,
          "onPress",
          { opcode: "capability", target: { nodeId: body }, capabilityId },
          w.newId,
        );
        w.execute(
          catalogInteractionsCommand(owner, [rule], "ADR344 colorScheme rule"),
        );
        buttons[name] = plan.id;
      }
      w.execute(
        h.commands.updateTheme({
          id: w.themeState.snapshot().themeId,
          preset: { tint: "yellow", neutral: "mist", darkMode: "light" },
        }),
      );
      const { buildCatalogProjectJson, catalogProjectContent } = await import(
        `${repo}/packages/shared/src/catalog/runtime/exchange.ts`
      );
      const file = await buildCatalogProjectJson(
        catalogProjectContent(g),
        async () => null,
      );
      return { buttons, body, file };
    },
    { repo: "/@fs" + REPO },
  );
  await page.waitForFunction(
    () =>
      !window.__COMPOSITION_CATALOG__.workspace.themeState.key.includes(
        "ladders-pending",
      ),
  );
  const expected = await read();
  writeFileSync(`${OUT}/fixture.json`, fixture.file);
  const compareButton = page.getByRole("button", {
    name: "Compare mode (Preview + Skia)",
    exact: true,
  });
  if (await compareButton.count()) await compareButton.click();
  const iframe = page.frameLocator('iframe[title="composition Preview"]');
  const split = page.getByRole("separator", {
    name: "Resize the CSS / Canvas compare split",
  });
  await split.focus();
  await split.press("End");
  await iframe.getByRole("button", { name: /Dark scheme$/ }).waitFor();
  await iframe.getByRole("button", { name: /Dark scheme$/ }).click();
  await page.waitForTimeout(200);
  const previewDark = await appearance(page, true);
  record(
    "실제 Preview 규칙 darkScheme",
    previewDark.mode === "dark" &&
      previewDark.fill === expected.dark.fill &&
      previewDark.bg === expected.dark.bg,
    previewDark,
  );
  await page.screenshot({ path: `${OUT}/preview-dark.png` });
  await iframe.getByRole("button", { name: /Light scheme$/ }).click();
  await page.waitForTimeout(150);
  const previewLight = await appearance(page, true);
  record(
    "실제 Preview 규칙 lightScheme",
    previewLight.mode === "light" &&
      previewLight.fill === expected.light.fill &&
      previewLight.bg === expected.light.bg,
    previewLight,
  );

  const pub = await context.newPage();
  watch(pub, "publish");
  await pub.goto(PUBLISH);
  await pub.locator("input[type=file]").setInputFiles({
    name: "scheme.json",
    mimeType: "application/json",
    buffer: Buffer.from(fixture.file),
  });
  await pub.getByRole("button", { name: /Dark scheme$/ }).waitFor();
  await pub.getByRole("button", { name: /Dark scheme$/ }).click();
  const publishDark = await appearance(pub);
  record(
    "로컬 Publish 실제 규칙 darkScheme",
    publishDark.mode === "dark" &&
      publishDark.fill === expected.dark.fill &&
      publishDark.bg === expected.dark.bg,
    publishDark,
  );
  await pub.getByRole("button", { name: /Light scheme$/ }).click();
  const publishLight = await appearance(pub);
  record(
    "로컬 Publish 실제 규칙 lightScheme",
    publishLight.mode === "light" &&
      publishLight.fill === expected.light.fill &&
      publishLight.bg === expected.light.bg,
    publishLight,
  );
  await pub.screenshot({ path: `${OUT}/publish-light.png` });

  const files = await page.evaluate(
    async ({ repo }) => {
      const h = window.__COMPOSITION_CATALOG__,
        w = h.workspace;
      const { buildCatalogProjectJson, catalogProjectContent } = await import(
        `${repo}/packages/shared/src/catalog/runtime/exchange.ts`
      );
      const file = async (preset) => {
        w.execute(
          h.commands.updateTheme({
            id: w.themeState.snapshot().themeId,
            preset,
          }),
        );
        return buildCatalogProjectJson(
          catalogProjectContent(w.runtime.graph),
          async () => null,
        );
      };
      const a = await file({
        tint: "yellow",
        neutral: "mist",
        darkMode: "system",
      });
      const b = await file({
        tint: "blue",
        neutral: "neutral",
        darkMode: "light",
      });
      const c = await file({
        tint: "pink",
        neutral: "stone",
        darkMode: "system",
      });
      const colors = w.themeState.snapshot().colors;
      return {
        a,
        b,
        c,
        expected: {
          light: {
            fill: colors.light["accent-fill"],
            bg: colors.light["page-background"],
          },
          dark: {
            fill: colors.dark["accent-fill"],
            bg: colors.dark["page-background"],
          },
        },
      };
    },
    { repo: "/@fs" + REPO },
  );
  const replacement = await context.newPage();
  watch(replacement, "replacement");
  await replacement.goto(PUBLISH);
  // Publish는 첫 파일 뒤 chooser를 숨긴다. App이 쓰는 공개 production 세션 경계에서 실제 교체 순서를 실행한다.
  const setup = async (first, next) =>
    replacement.evaluate(
      async ({ repo, first, next }) => {
        window.__adr344Sessions?.forEach((s) => s.dispose());
        const { buildCodeCatalogLibrary } = await import(
          `${repo}/packages/shared/src/catalog/document/codeCatalogLibrary.ts`
        );
        const { loadCatalogProjectText } =
          await import("/src/catalogProject.ts");
        const { createPublishedSession } =
          await import("/src/catalogSession.ts");
        const { loadThemeLadders } = await import(
          `${repo}/packages/shared/src/catalog/runtime/themeLadders.ts`
        );
        await loadThemeLadders();
        const lib = await buildCodeCatalogLibrary();
        const a = createPublishedSession(
          await loadCatalogProjectText(first, lib),
          lib,
        );
        const b = createPublishedSession(
          await loadCatalogProjectText(next, lib),
          lib,
        );
        a.dispose();
        window.__adr344Sessions = [a, b];
        return { sessionReplaced: true };
      },
      { repo: "/@fs" + REPO, first, next },
    );
  await setup(files.a, files.b);
  await replacement.emulateMedia({ colorScheme: "light" });
  const fixedBefore = await appearance(replacement);
  await replacement.emulateMedia({ colorScheme: "dark" });
  await replacement.waitForTimeout(150);
  const fixedAfter = await appearance(replacement);
  record(
    "Publish 교체 system→fixed 뒤 OS dark는 이전 테마를 복원하지 않음",
    fixedBefore.mode === "light" &&
      fixedAfter.mode === "light" &&
      fixedBefore.fill === "#0072ce" &&
      fixedAfter.fill === "#0072ce",
    { fixedBefore, fixedAfter },
  );
  await replacement.emulateMedia({ colorScheme: "light" });
  await setup(files.a, files.c);
  const systemLight = await appearance(replacement);
  await replacement.emulateMedia({ colorScheme: "dark" });
  await replacement.waitForTimeout(150);
  const systemDark = await appearance(replacement);
  record(
    "Publish 교체 system→system 뒤 현재 pink/stone 테마가 OS를 따름",
    systemLight.mode === "light" &&
      systemDark.mode === "dark" &&
      systemLight.fill === files.expected.light.fill &&
      systemDark.fill === files.expected.dark.fill &&
      systemLight.bg === files.expected.light.bg &&
      systemDark.bg === files.expected.dark.bg,
    { systemLight, systemDark },
  );
  await replacement.close();
  await pub.close();
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: `Actions for ${NAME}`, exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: `Actions for ${NAME}`, exact: true })
    .waitFor({ state: "detached" });
  record(
    "임시 프로젝트 정리",
    (await page
      .getByRole("button", { name: `Actions for ${NAME}`, exact: true })
      .count()) === 0,
    { projectUrl },
  );
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` }).catch(() => {});
  writeFileSync(
    `${OUT}/failure.txt`,
    await page
      .locator("body")
      .innerText()
      .catch(() => ""),
  );
  for (const [i, f] of page.frames().entries())
    writeFileSync(`${OUT}/frame-${i}.html`, await f.content().catch(() => ""));
  record("harness exception", false, {
    message: String(error),
    stack: error.stack,
  });
} finally {
  release();
  save();
  await browser.close();
}
if (results.some((r) => !r.ok) || errors.length) process.exitCode = 1;
