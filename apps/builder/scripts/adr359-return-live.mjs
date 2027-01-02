#!/usr/bin/env node
// adr359-return-live.mjs — 최소 복귀판과 후보판이 같은 프로젝트를 번갈아 열고 고쳐도 작성값이 남는지 실제
// Builder 에서 본다 (ADR-359 breakdown §8.2 h1 · G7 · G9).
//
//   node apps/builder/scripts/adr359-return-live.mjs --return <dist> --candidate <dist> [--defect <dist>] --out <dir>
//
// 세 판을 같은 origin · 같은 브라우저 저장소에서 바꿔 준다. 판은 하니스 빌드다 (`adr359-baseline-live.mjs` 머리말의
// 명령). 저장소 (IndexedDB) 와 파일 (JSON 내보내기 · 가져오기) 을 따로 지나고, 두 방향을 모두 돈다. `--defect` 는
// 결함 비교판 — 같은 파일에서 색을 잃는 것을 보여 이 확인이 실제로 걸러 내는지 본다.
import { createServer } from "node:http";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";

const option = (name) =>
  process.argv.includes(name)
    ? process.argv[process.argv.indexOf(name) + 1]
    : undefined;
const DISTS = {
  return: resolve(option("--return")),
  candidate: resolve(option("--candidate")),
  ...(option("--defect") ? { defect: resolve(option("--defect")) } : {}),
};
const OUT = resolve(option("--out"));
mkdirSync(OUT, { recursive: true });
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
};
let build = "return";
const site = createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  let file = pathname.startsWith("/composition/")
    ? join(DISTS[build], decodeURIComponent(pathname.slice(13)))
    : "";
  if (file && pathname.endsWith("/")) file = join(file, "index.html");
  const found = !!file && existsSync(file) && statSync(file).isFile();
  if (!found) file = join(DISTS[build], "404.html");
  res.writeHead(found ? 200 : 404, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "cache-control": "no-store",
  });
  res.end(readFileSync(file));
});
await new Promise((done) => site.listen(0, "127.0.0.1", done));
const BASE = `http://localhost:${site.address().port}/composition`;

const COLOR = "#1247bb";
const OWN = "#aa3311";
const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass, detail });
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${name}${detail === undefined || pass ? "" : ` ${JSON.stringify(detail).slice(0, 1200)}`}`,
  );
};

const browser = await chromium.launch({ channel: "chrome", headless: false });
const context = await browser.newContext({
  locale: "en-US",
  timezoneId: "Asia/Seoul",
  viewport: { width: 1600, height: 1000 },
  acceptDownloads: true,
});
const page = await context.newPage();
page.setDefaultTimeout(20_000);
const errors = [];
page.on("pageerror", (error) => errors.push(`${build}: ${error}`));

const ready = async () => {
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace?.runtime,
  );
  await page.waitForSelector(".app:not(.builder-booting)");
  await page.waitForTimeout(1500);
};
const newProject = async (name) => {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const title = page.getByRole("textbox", { name: /project name/i });
  await title.fill(name);
  await title.press("Enter");
  await page.waitForURL(/\/builder\//);
  await ready();
  return page.url();
};
/** The document by entry id, without its revision (every save raises it). */
const read = () =>
  page.evaluate(() => {
    const { entries } =
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.exportDocument();
    return JSON.parse(JSON.stringify(entries));
  });
const differences = (left, right, path = "") => {
  if (
    left === null ||
    right === null ||
    typeof left !== "object" ||
    typeof right !== "object"
  )
    return left === right ? [] : [path];
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].flatMap(
    (key) => differences(left[key], right[key], `${path}/${key}`),
  );
};
/** The same project, where its id is the importing project's (and the name it keeps). */
const rehomed = (entries) => {
  const project = Object.values(entries).find(
    (item) => item.kind === "project",
  );
  const { name: _name, ...rest } = project;
  const text = JSON.stringify({
    ...Object.fromEntries(
      Object.entries(entries).filter(([id]) => id !== project.id),
    ),
    project: rest,
  });
  return JSON.parse(text.replaceAll(project.id, "PROJECT"));
};
const label = (text) =>
  page.evaluate((value) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id: "project:node:r-button" }],
        props: { label: { kind: "set", value } },
      }),
    );
  }, text);
const settle = () => page.waitForTimeout(1500);

async function author() {
  await page.evaluate(
    async ({ color, own }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const graph = ws.runtime.graph;
      const body = graph.getEntry(graph.getEntry(graph.projectId).pageIds[0])
        .children[0];
      const place = (id, type, props) => {
        const definitionId = h.palette.catalogPaletteDefinitionId(
          graph.library,
          type,
        );
        ws.execute(
          h.commands.insertNodes({
            parent: { kind: "node", id: body },
            entries: [
              {
                kind: "node",
                id: `project:node:r-${id}`,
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
              },
            ],
            rootIds: [`project:node:r-${id}`],
            newId: ws.newId,
          }),
        );
        return definitionId;
      };
      place("button", "Button", { label: "Save" });
      place("card", "Card", {});
      const origin = place("color", "ColorPicker", {});
      place("own", "ColorPicker", { defaultValue: own });
      ws.setLibraryUnlocked(true);
      ws.execute(
        h.commands.setLibraryDefault({
          definitionId: origin,
          scope: "defaults",
          key: "defaultValue",
          write: { kind: "set", value: color },
          newId: ws.newId,
        }),
      );
      ws.setLibraryUnlocked(false);
      // Two copies of shadcn/ui: one the theme names, one only held.
      await h.designSystem.ensureBuiltInDesignSystem("shadcn");
      const source = h.designSystem
        .preparedBuilderDesignSystems()
        .find((item) => item.set.id === "shadcn").definition;
      for (const id of ["mine", "held"])
        ws.execute(
          h.commands.createDesignSystem({
            entry: {
              kind: "designSystem",
              id: `project:designSystem:r-${id}`,
              definition: {
                ...JSON.parse(JSON.stringify(source)),
                id,
                name: id,
              },
            },
          }),
        );
      await h.designSystem.syncStoredDesignSystems(ws.runtime.graph);
    },
    { color: COLOR, own: OWN },
  );
  // (the name is written as a theme edit: a build that cannot draw the set still holds it)
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    ws.execute((reader) => {
      const theme = reader.getEntry(
        reader.getEntry(ws.runtime.graph.projectId).themeIds[0],
      );
      return {
        label: "Design system",
        ops: [
          {
            kind: "put",
            entry: {
              ...theme,
              preset: { ...theme.preset, designSystem: "mine" },
            },
          },
        ],
      };
    });
  });
  await settle();
}

const colorsOf = (entries) => ({
  origin: Object.values(entries).find(
    (item) =>
      item.kind === "definitionOverride" && /colorpicker/.test(item.targetId),
  )?.defaults.defaultValue?.value,
  own: entries["project:node:r-own"]?.props.defaultValue?.value,
});

async function openIn(which, url) {
  build = which;
  const started = Date.now();
  await page.goto(url);
  await ready();
  return Date.now() - started;
}

async function exportFile(name) {
  await page
    .getByRole("button", { name: /^menu$/i })
    .first()
    .click();
  await page.getByRole("menuitem", { name: /^file$/i }).hover();
  await page.getByRole("menuitem", { name: /^file$/i }).press("ArrowRight");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: /Export as JSON/i }).click(),
  ]);
  const path = join(OUT, `${name}.json`);
  await download.saveAs(path);
  return path;
}
async function importFile(path) {
  await page.locator('input[type="file"][accept*=".zip"]').setInputFiles(path);
  await page.waitForFunction(() =>
    window.__COMPOSITION_CATALOG__?.workspace?.runtime.graph.getEntry(
      "project:node:r-button",
    ),
  );
  await ready();
}

/** What Canvas, Preview and the published page show of the set and of the picker's own color. */
async function looks() {
  const canvas = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return Object.fromEntries(
      ["button", "card"].map((name) => {
        const id = ws.recordsOfNode(`project:node:r-${name}`)[0];
        const box = ws.root.getGeometry([id]).get(id);
        return [name, [Math.round(box.width), Math.round(box.height)]];
      }),
    );
  });
  const dom = (list) =>
    Object.fromEntries(
      list.map((name) => {
        const at = document.querySelector(
          `[data-catalog-id$="::project:node:r-${name}"]`,
        );
        const style = getComputedStyle(at);
        const box = at.getBoundingClientRect();
        return [
          name,
          {
            box: [Math.round(box.width), Math.round(box.height)],
            look: [
              style.borderRadius,
              style.backgroundColor,
              style.boxShadow,
              style.fontSize,
            ],
            inputs: [...at.querySelectorAll("input")].map((item) => item.value),
          },
        ];
      }),
    );
  await page.locator('.header [aria-label*="Compare mode"]').first().click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(3500);
  const frame = page.frame({ url: /preview\.html/ });
  const names = ["button", "card", "own", "color"];
  const preview = await frame.evaluate(dom, names);
  const width = await frame.evaluate(() => innerWidth);
  await page.screenshot({ path: join(OUT, `looks-${build}.png`) });
  // (a new tab, or the reason there is none — a toast that goes by itself)
  const opening = context
    .waitForEvent("page", { timeout: 15_000 })
    .catch(() => undefined);
  const telling = page
    .getByText(/Not published/)
    .first()
    .textContent({ timeout: 15_000 })
    .catch(() => undefined);
  await page
    .getByRole("button", { name: /^Preview$/ })
    .first()
    .click();
  const told = await Promise.race([
    opening.then((tab) => (tab ? undefined : telling)),
    telling.then((text) => text ?? opening.then(() => undefined)),
  ]);
  if (told) {
    // (pressed again after the first answer has gone, it answers again)
    const answer = page.getByText(/Not published/);
    await answer.first().waitFor({ state: "detached" });
    await page
      .getByRole("button", { name: /^Preview$/ })
      .first()
      .click();
    const again = await answer
      .first()
      .waitFor({ timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    return { canvas, preview, told, again };
  }
  const published = await opening;
  if (!published) return { canvas, preview };
  await published.setViewportSize({ width, height: 1000 });
  await published.waitForSelector('[data-catalog-id$="::project:node:r-own"]', {
    state: "attached",
  });
  await published.waitForTimeout(2000);
  const publish = await published.evaluate(dom, names);
  await published.screenshot({ path: join(OUT, `publish-${build}.png`) });
  await published.close();
  return { canvas, preview, publish };
}

const results = {};
try {
  for (const [first, second] of [
    ["return", "candidate"],
    ["candidate", "return"],
  ]) {
    const way = `${first} → ${second} → ${first}`;
    build = first;
    const url = await newProject(`adr359 ${first}`);
    if (first === "candidate") {
      // (this build cannot draw the copy, so the author's project is the one the other build made)
      await importFile(join(OUT, "return-start.json"));
      await settle();
    } else {
      await author();
      await exportFile("return-start");
    }
    const start = await read();
    check(
      `${way}: 시작 문서의 색`,
      colorsOf(start).origin === COLOR,
      colorsOf(start),
    );
    if (first === "return") results.looks = await looks();
    else {
      const seen = await looks();
      check(
        "후보판: 그릴 수 없는 한 벌을 쓰는 사이트는 게시하지 않고 까닭을 알린다",
        !seen.publish && /Not published/.test(seen.told ?? "") && seen.again,
        Object.keys(seen),
      );
    }

    const openedIn = await openIn(second, url);
    results[`open ms ${second}`] = openedIn;
    check(
      `${way}: 상대 판이 저장소에서 같은 문서를 연다`,
      differences(start, await read()).length === 0,
      differences(start, await read()),
    );
    await label(`by ${second}`);
    await page.evaluate(() => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const id = "project:designSystem:r-held";
      const { definition } = ws.runtime.graph.getEntry(id);
      ws.execute(
        h.commands.updateDesignSystem({
          id,
          definition: {
            ...definition,
            tokens: {
              ...definition.tokens,
              radius: { ...definition.tokens.radius, md: 11 },
            },
          },
        }),
      );
      ws.undo();
      ws.redo();
    });
    await settle();
    const bySecond = await read();
    const expected = [
      "/project:designSystem:r-held/definition/tokens/radius/md",
      "/project:node:r-button/props/label/value",
    ];
    check(
      `${way}: 고친 두 값만 다르다`,
      JSON.stringify(differences(start, bySecond).sort()) ===
        JSON.stringify(expected),
      differences(start, bySecond),
    );
    const file = await exportFile(`from-${second}`);

    await openIn(first, url);
    check(
      `${way}: 처음 판이 저장소에서 다시 연다`,
      differences(bySecond, await read()).length === 0,
      differences(bySecond, await read()),
    );
    await label(`by ${first}`);
    await settle();
    await openIn(first, url);
    const last = await read();
    check(
      `${way}: 다시 고쳐 저장해도 고친 값만 다르다`,
      JSON.stringify(differences(start, last).sort()) ===
        JSON.stringify(expected) && colorsOf(last).own === OWN,
      differences(start, last),
    );

    // The file the second build wrote, in a new project of the first.
    await newProject(`adr359 file ${first}`);
    await importFile(file);
    await settle();
    const imported = await read();
    check(
      `${way}: 상대 판의 파일을 처음 판이 가져온다`,
      differences(rehomed(bySecond), rehomed(imported)).length === 0,
      differences(rehomed(bySecond), rehomed(imported)),
    );
    await page.reload();
    await ready();
    check(
      `${way}: 가져온 프로젝트를 저장소에서 다시 연다`,
      differences(imported, await read()).length === 0,
      differences(imported, await read()),
    );
  }
  const { canvas, preview, publish } = results.looks;
  check(
    "복귀판: Preview 와 게시 화면이 같다",
    JSON.stringify(preview) === JSON.stringify(publish),
    { preview, publish },
  );
  check(
    "복귀판: Canvas 와 Preview 의 상자가 같다 (1px)",
    ["button", "card"].every((name) =>
      canvas[name].every((n, i) => Math.abs(n - preview[name].box[i]) <= 1),
    ),
    { canvas, preview },
  );
  check(
    "복귀판: 배치에 쓴 색이 화면의 시작 색이다",
    JSON.stringify(preview.own.inputs).toLowerCase().includes(OWN),
    preview.own.inputs,
  );
  if (DISTS.defect) {
    build = "defect";
    await newProject("adr359 defect");
    await importFile(join(OUT, "return-start.json"));
    const lost = colorsOf(await read()).origin;
    check(
      "결함 비교판은 같은 파일에서 색을 잃는다 (감도)",
      lost === undefined,
      lost,
    );
  }
} catch (error) {
  check("끝까지 돌았다", false, String(error?.stack ?? error));
  await page.screenshot({ path: join(OUT, "failure.png") }).catch(() => {});
} finally {
  await browser.close();
  site.close();
}
check("화면 오류 0", errors.length === 0, errors);
writeFileSync(
  join(OUT, "return.json"),
  JSON.stringify({ checks, results }, null, 2),
);
process.exitCode = checks.every((item) => item.pass) ? 0 : 1;
