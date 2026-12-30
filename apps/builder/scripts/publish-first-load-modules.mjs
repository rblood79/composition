/**
 * Publish 첫 로드의 모듈 목록 — 배포 설정 (`vite.publish.config.ts`) 의 빌드를 메모리 안에서 돌려 (파일을 쓰지
 * 않는다) 진입 HTML 이 정적으로 닿는 청크의 모듈과 그 밖의 청크에만 있는 모듈을 JSON 으로 낸다.
 *
 *   node scripts/publish-first-load-modules.mjs            # { initial, later, gzip, files, artifact }
 *
 * `artifact` 는 ADR-353 G6 의 산출물 사실이다 — 실행 코드의 출처 (eval · Function · Worker · 글자가 아닌 인자의
 * 동적 import) · 코드에 글자로 든 원격 host · CSS 파일 수 · preload 목록에 든 CSS 파일 · 진입 HTML 의 script · 시트.
 *
 * 게이트 `src/publish/__tests__/publishFirstLoad.build.test.ts` 가 이 출력을 읽는다 (테스트 실행기 안에서는
 * 빌드를 돌릴 수 없어 따로 띄운다). 크기는 참고용이다 — 배포 크기의 정본은 `adr209-bundle-closure.mjs`.
 */
import { posix, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";

// 배포와 같은 빌드를 잰다 — 테스트 실행기가 띄우면 NODE_ENV 가 test 라 React 의 개발판이 묶인다
// (개발 경고의 링크 · 풀리지 않은 동적 import 가 산출물 사실에 섞인다).
process.env.NODE_ENV = "production";

const BUILDER = resolve(import.meta.dirname, "..");
const REPO = resolve(BUILDER, "../..");

const result = await build({
  configFile: resolve(BUILDER, "vite.publish.config.ts"),
  logLevel: "silent",
  build: { write: false },
});
const output = (Array.isArray(result) ? result : [result]).flatMap(
  (part) => part.output,
);
const chunks = new Map(
  output
    .filter((item) => item.type === "chunk")
    .map((chunk) => [chunk.fileName, chunk]),
);
const html = output.find(
  (item) => item.type === "asset" && item.fileName === "index.html",
);
if (!html) throw new Error("진입 문서 (index.html) 가 빌드 결과에 없다");
const seeds = [
  ...String(html.source).matchAll(/src="[^"]*\/(assets\/[^"]+\.js)"/g),
].map((match) => match[1]);
const files = new Set();
const walk = (file) => {
  const chunk = chunks.get(file);
  if (!chunk || files.has(file)) return;
  files.add(file);
  chunk.imports.forEach(walk);
};
seeds.forEach(walk);

const repoPath = (id) =>
  id.startsWith(REPO)
    ? id.slice(REPO.length + 1)
    : id.replace(/^.*\/node_modules\//, "node_modules/");
const initial = new Set();
const later = new Set();
let gzip = 0;
for (const [file, chunk] of chunks) {
  if (files.has(file)) gzip += gzipSync(chunk.code, { level: 9 }).length;
  for (const [id, module] of Object.entries(chunk.modules))
    if (module.renderedLength > 0)
      (files.has(file) ? initial : later).add(repoPath(id));
}
// ── ADR-353 G6 — 산출물 사실 (Publish 빌드의 모든 JS 청크) ──
const count = (code, pattern) => (code.match(pattern) ?? []).length;
const hosts = new Set();
const cssPreloadChunks = [];
const cssPreloadFiles = new Set();
const sources = { eval: 0, newFunction: 0, worker: 0, variableImport: 0 };
for (const [file, chunk] of chunks) {
  const code = chunk.code;
  sources.eval += count(code, /(?<![.\w$])eval\(/g);
  sources.newFunction += count(code, /\bnew Function\(/g);
  sources.worker += count(code, /\bnew (?:Shared)?Worker\(/g);
  // (a dynamic import the bundler could not resolve keeps a non-literal argument — a template
  //  literal with a substitution included: `import(\`./types/${type}.js\`)`)
  sources.variableImport += count(
    code,
    /(?<![.\w$])import\((?!\s*(?:["']|`[^`$]*`\s*\)))/g,
  );
  for (const match of code.matchAll(
    /https?:\/\/([a-z0-9][a-z0-9.-]*[a-z0-9])/gi,
  ))
    hosts.add(match[1].toLowerCase());
  // (the preload list of this chunk's dynamic imports — `__vite__mapDeps`)
  const preload = /m\.f=\[([^\]]*)\]/.exec(code)?.[1] ?? "";
  if (/\.css["']/.test(preload))
    cssPreloadChunks.push(file.replace(/-[\w-]{8}\.js$/, ""));
  for (const match of preload.matchAll(/["']([^"']+\.css)["']/g))
    // (a relative base writes the address from the chunk)
    cssPreloadFiles.add(
      posix
        .join(posix.dirname(file), match[1])
        .replace(/-[\w-]{8}\.css$/, ".css"),
    );
}
const htmlText = String(html.source);
// (ADR-353 Phase 2 — the boot entry runs before the app: it must import no chunk statically)
const bootChunk = [...chunks.values()].find(
  (chunk) => chunk.isEntry && chunk.name === "publish-boot",
);
// ADR-356 G1 — what the entry HTML and the sheets make a browser fetch from another host: `src` · `href`
// of the HTML, `url()` · `@import` of a CSS (the CSS a JS chunk carries as text included — `?inline`).
const OUTSIDE = String.raw`["']?((?:https?:)?\/\/[^"')\s>]+)`;
const outsideResources = new Set();
const outside = (where, text, before) => {
  for (const match of text.matchAll(new RegExp(before + OUTSIDE, "gi")))
    outsideResources.add(`${where} ${match[1]}`);
};
// (`@import\s*` — the minifier writes `@import"https://…"` for every form of it.)
const IN_CSS = String.raw`(?:\burl\(\s*|@import\s*)\\?`;
const markup = htmlText.replace(/<!--[\s\S]*?-->/g, "");
outside("html", markup, String.raw`\b(?:src|href)=`);
outside("html", markup, IN_CSS);
for (const item of output) {
  const css =
    item.type === "chunk"
      ? item.code
      : item.fileName.endsWith(".css")
        ? String(item.source)
        : "";
  outside(item.fileName, css, IN_CSS);
}
const inlineAt = htmlText.indexOf("<script>");
const artifact = {
  ...sources,
  hosts: [...hosts].sort(),
  outsideResources: [...outsideResources].sort(),
  // (ADR-356 — the runtime's own fonts and their licenses)
  fonts: output
    .filter((item) => /\.(woff2?|ttf|otf)$/.test(item.fileName))
    .map((item) => item.fileName.replace(/-[\w-]{8}\.(\w+)$/, ".$1"))
    .sort(),
  licenses: output
    .filter((item) => item.fileName.startsWith("licenses/"))
    .map((item) => item.fileName.split("/").pop())
    .sort(),
  // (ADR-356 결정 3 — the runtime's file list against what the build wrote)
  runtimeFiles: (() => {
    const list = output.find((item) => item.fileName === "runtime.json");
    if (!list) return { listed: 0, missing: ["runtime.json"], extra: [] };
    const listed = JSON.parse(String(list.source)).files.map(
      (file) => file.path,
    );
    const written = output
      .map((item) => item.fileName)
      .filter((path) => path !== "runtime.json");
    return {
      listed: listed.length,
      missing: written.filter((path) => !listed.includes(path)),
      extra: listed.filter((path) => !written.includes(path)),
    };
  })(),
  // (ADR-356 결정 2 — an address from the site's root would leave the folder)
  rootAddresses: [
    ...new Set([
      ...[
        ...htmlText
          .replace(/<!--[\s\S]*?-->/g, "")
          .matchAll(/\b(?:src|href)="(\/[^"]*)"/g),
      ].map((match) => `html ${match[1]}`),
      ...output.flatMap((item) => {
        const text =
          item.type === "chunk"
            ? item.code
            : item.fileName.endsWith(".css")
              ? String(item.source)
              : "";
        return [
          ...text.matchAll(/["'`(](\/(?:composition|assets|fonts)\/[^"'`)]*)/g),
        ].map((match) => `${item.fileName} ${match[1]}`);
      }),
    ]),
  ],
  cssFiles: output
    .filter((item) => item.type === "asset" && item.fileName.endsWith(".css"))
    .map((item) => item.fileName.replace(/-[\w-]{8}\.css$/, ".css"))
    .sort(),
  cssPreloadChunks: cssPreloadChunks.sort(),
  cssPreloadFiles: [...cssPreloadFiles].sort(),
  bootStaticImports: bootChunk
    ? bootChunk.imports.map((file) => file.replace(/-[\w-]{8}\.js$/, ""))
    : ["(부팅 청크 없음)"],
  bootDynamicImports: (bootChunk?.dynamicImports ?? []).map((file) =>
    file.replace(/-[\w-]{8}\.js$/, ""),
  ),
  html: {
    stylesheets: [
      ...htmlText.matchAll(
        /rel="stylesheet"[^>]*href="[^"]*\/(assets\/[^"]+\.css)"/g,
      ),
    ]
      .map((match) => match[1].replace(/-[\w-]{8}\.css$/, ".css"))
      .sort(),
    moduleScripts: [
      ...htmlText.matchAll(
        /<script type="module"([^>]*)src="[^"]*\/(assets\/[^"]+)\.js"/g,
      ),
    ]
      .map(
        (match) =>
          `${match[2].replace(/-[\w-]{8}$/, "")}${/\basync\b/.test(match[1]) ? " (async)" : ""}`,
      )
      .sort(),
    // (JS only — WebKit keeps a failed `modulepreload`, see `vite.publish.config.ts`)
    modulePreloads: count(htmlText, /rel="modulepreload"/g),
    inlineScripts: count(htmlText, /<script>/g),
    inlineBeforeStylesheet:
      inlineAt >= 0 && inlineAt < htmlText.indexOf('rel="stylesheet"'),
    inlineBeforeModule:
      inlineAt >= 0 && inlineAt < htmlText.indexOf('<script type="module"'),
    remoteScripts: count(htmlText, /<script[^>]+src="https?:/g),
  },
};
// ADR-353 Phase 2 보강 — what the `button` family adds to the first load: the modules of its dynamic
// entry's static closure that the first load does not already hold. A document with one Button receives
// exactly this.
const buttonEntry = [...chunks.values()].find(
  (chunk) =>
    chunk.isDynamicEntry &&
    /catalog[\\/]runtime[\\/]dom[\\/]button\.ts$/.test(
      chunk.facadeModuleId ?? "",
    ),
);
const buttonFiles = new Set();
const walkFamily = (file) => {
  const chunk = chunks.get(file);
  if (!chunk || files.has(file) || buttonFiles.has(file)) return;
  buttonFiles.add(file);
  chunk.imports.forEach(walkFamily);
};
if (buttonEntry) walkFamily(buttonEntry.fileName);
const buttonFamily = new Set();
for (const file of buttonFiles)
  for (const [id, module] of Object.entries(chunks.get(file).modules))
    if (module.renderedLength > 0) buttonFamily.add(repoPath(id));
// What all the DOM families add together — the files a full-palette document requests after the
// first load. Left to the bundler every set of families that shares a module is a chunk of its own
// (131 files, most under 1 kB); `publish-rac-shared` keeps the widely shared ones in one.
const familyEntries = [...chunks.values()].filter(
  (chunk) =>
    chunk.isDynamicEntry &&
    /catalog[\\/]runtime[\\/]dom[\\/][a-z]+\.ts$/.test(
      chunk.facadeModuleId ?? "",
    ),
);
const familyFiles = new Set();
const walkFamilies = (file) => {
  const chunk = chunks.get(file);
  if (!chunk || files.has(file) || familyFiles.has(file)) return;
  familyFiles.add(file);
  chunk.imports.forEach(walkFamilies);
};
for (const entry of familyEntries) walkFamilies(entry.fileName);
// ADR-353 — every chunk that imports the entry's chunk imports it first: entered from any chunk, the
// cycle between the entry and the chart chunks is evaluated from the entry's side (`vite.publish.config.ts`
// `entryImportedFirst`).
const entryChunk = [...chunks.values()].find(
  (chunk) => chunk.isEntry && chunk.name === "publish",
);
const entryName = entryChunk.fileName.split("/").pop();
const entryLate = [];
let entryImporters = 0;
for (const [file, chunk] of chunks) {
  if (chunk === entryChunk || !chunk.imports.includes(entryChunk.fileName))
    continue;
  entryImporters += 1;
  const first = /(?:from|import)"\.\/([^"]+)"/.exec(chunk.code)?.[1];
  if (first !== entryName) entryLate.push(file.replace(/-[\w-]{8}\.js$/, ""));
}
// ADR-353 Phase 4 — the feature chunks (the units and what they share with other chunks) are in no
// static import cycle: a chunk of a cycle that runs first reads values that are not there yet — the
// install arrays held `undefined` (2026-12-25).
const isFeatureChunk = (file) =>
  /publish-feature-|composition-feature-/.test(file);
const reaches = (from, to) => {
  const seen = new Set();
  const queue = [...(chunks.get(from)?.imports ?? [])];
  while (queue.length) {
    const file = queue.pop();
    if (file === to) return true;
    if (seen.has(file)) continue;
    seen.add(file);
    queue.push(...(chunks.get(file)?.imports ?? []));
  }
  return false;
};
const featureChunks = [...chunks.keys()].filter(isFeatureChunk);
const features = {
  chunks: featureChunks.length,
  cyclic: featureChunks.filter((file) => reaches(file, file)).sort(),
};

// ADR-353 Phase 3 — the definition data: JSON files beside the chunks, and the whole data's chunk.
const dataFiles = output
  .filter(
    (item) =>
      item.type === "asset" &&
      /assets\/definitions-[0-9a-f]+\/[^/]+\.json$/.test(item.fileName),
  )
  .map((item) => item.fileName);
const wholeEntry = [...chunks.values()].find((chunk) =>
  Object.keys(chunk.modules).some((id) =>
    /catalog[\\/]generated[\\/]componentRulesTable\.ts$/.test(id),
  ),
);
const wholeFiles = new Set();
const walkWhole = (file) => {
  const chunk = chunks.get(file);
  if (!chunk || files.has(file) || wholeFiles.has(file)) return;
  wholeFiles.add(file);
  chunk.imports.forEach(walkWhole);
};
if (wholeEntry) walkWhole(wholeEntry.fileName);
let wholeGzip = 0;
for (const file of wholeFiles)
  wholeGzip += gzipSync(chunks.get(file).code, { level: 9 }).length;
const scopeFile = output.find(
  (item) =>
    item.type === "asset" &&
    /definitions-[0-9a-f]+\/scope\.json$/.test(item.fileName),
);
process.stdout.write(
  JSON.stringify({
    files: files.size,
    gzip,
    artifact,
    entryFirst: { chunks: entryImporters, late: entryLate.sort() },
    features,
    definitionData: {
      folders: [...new Set(dataFiles.map((name) => name.split("/")[1]))].length,
      files: dataFiles.length,
      scopeGzip: scopeFile
        ? gzipSync(String(scopeFile.source), { level: 9 }).length
        : 0,
      wholeGzip,
      wholeInFirstLoad: Boolean(wholeEntry && files.has(wholeEntry.fileName)),
    },
    families: { entries: familyEntries.length, files: familyFiles.size },
    buttonFamily: buttonEntry
      ? [...buttonFamily].sort()
      : ["(button family 청크 없음)"],
    initial: [...initial].sort(),
    later: [...later].filter((id) => !initial.has(id)).sort(),
  }),
);
