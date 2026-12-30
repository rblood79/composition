#!/usr/bin/env node
// adr209-bundle-closure.mjs — ADR-209 후속 F3 (§8.2·§8.3) 번들 closure 계산.
//
// 재는 것: production dist 의 entry html 이 실제로 참조하는 초기 집합 (script/modulepreload 의
// **정적 import 를 재귀 추적**한 closure) 과, Chart lazy entry (`RechartsChart-*.js`) 의 정적
// 전이 closure 에서 초기 집합을 뺀 lazy graph. 파일별 raw byte 와 gzip(level 9, mtime 0) byte 를
// 따로 합산한다. CSS 는 JS 와 분리해 기록한다 (과거 기록 209-bundle-closure.json 은 JS 만 합산).
//
// 동적 import (`import("./x.js")`, `__vitePreload`) 는 초기 집합에 넣지 않는다 — 대신 초기 집합이
// 가리키는 동적 대상 목록을 `dynamicTargets` 로 남겨 lazy entry 가 실제로 초기 밖에 있는지 확인한다.
//
// 사용:
//   node apps/builder/scripts/adr209-bundle-closure.mjs --repo <repo-root> --dist <dist-dir> --entry index.html --label builder --out <json>
//   node apps/builder/scripts/adr209-bundle-closure.mjs --compare before.json after.json   # markdown 표
//
// ADR-335 G0 (breakdown §9 번들) — `--family <이름>=<표식>` (여러 번): 가족마다 그 표식이 이름에 든
// lazy chunk 들의 정적 closure 에서 초기 closure 를 뺀 JS (가족별 추가 JS). 여러 가족이 같이 쓰는
// chunk 는 `families.total` 에서 한 번만 센다. 표식이 chunk 를 하나도 잡지 못하면 exit 3 — 조용한
// 0 B 를 내지 않는다. lazy 부분이 없는 가족은 `<이름>=-` 로 적는다 (「lazy 없음」, 0 B 와 구별).
// 표식은 쉼표로 여럿 (`a=x,y` — 표식마다 chunk 를 하나 이상 잡아야 한다). 옮긴 컴포넌트는 catalog
// DOM runtime chunk (`delegatedDom.runtime`) 에 실리므로 그 chunk 도 따로 잰다 — 예:
// `--family dom-runtime=delegatedDom.runtime` (가족의 lazy 표식만 보면 그 증가를 못 본다).
// 표식은 그 진입이 닿는 chunk 안에서만 찾는다. Publish 는 자기 빌드라 Builder · Preview 의 chunk 이름이
// 없을 수 있다 (`--entry publish/index.html` 에 `delegatedDom.runtime` 표식은 exit 3 — 그 runtime 은
// Publish 의 진입 chunk 에 들어 있다).
import { readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { resolve, dirname, join, relative, basename } from "node:path";
import { gzipSync } from "node:zlib";
import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

if (args[0] === "--compare") {
  const before = JSON.parse(readFileSync(args[1], "utf8"));
  const after = JSON.parse(readFileSync(args[2], "utf8"));
  const fmt = (n) => n.toLocaleString("en-US");
  const row = (label, b, a) =>
    `| ${label} | ${fmt(b)} | ${fmt(a)} | ${a - b >= 0 ? "+" : ""}${fmt(a - b)} |`;
  console.log(
    `| ${before.label} (${before.revision.sha.slice(0, 9)} → ${after.revision.sha.slice(0, 9)}) | before B | after B | Δ B |`,
  );
  console.log("| --- | ---: | ---: | ---: |");
  console.log(
    row(
      "initial JS gzip",
      before.initial.js.gzipBytes,
      after.initial.js.gzipBytes,
    ),
  );
  console.log(
    row(
      "initial JS raw",
      before.initial.js.rawBytes,
      after.initial.js.rawBytes,
    ),
  );
  console.log(
    row(
      "initial CSS gzip",
      before.initial.css.gzipBytes,
      after.initial.css.gzipBytes,
    ),
  );
  console.log(
    row(
      "lazy chart graph JS gzip",
      before.lazy.js.gzipBytes,
      after.lazy.js.gzipBytes,
    ),
  );
  console.log(
    row(
      "lazy chart graph JS raw",
      before.lazy.js.rawBytes,
      after.lazy.js.rawBytes,
    ),
  );
  process.exit(0);
}

const repo = resolve(opt("repo", "."));
const dist = resolve(opt("dist"));
const entry = opt("entry", "index.html");
const label = opt("label", basename(dist));
const lazyMarker = opt("lazy", "RechartsChart");
const out = opt("out");
if (!dist || !existsSync(join(dist, entry))) {
  console.error(`entry not found: ${join(dist, entry)}`);
  process.exit(2);
}

const git = (cmd) =>
  execSync(`git -C "${repo}" ${cmd}`, { encoding: "utf8" }).trim();
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const revision = {
  sha: git("rev-parse HEAD"),
  dirtyFiles: git("status --porcelain").split("\n").filter(Boolean),
  dirtyPatchSha256: (() => {
    // Large source removals can exceed Node's 1 MiB default stdout buffer.
    const patch = execFileSync("git", ["-C", repo, "diff"], {
      maxBuffer: 64 * 1024 * 1024,
    });
    return patch.length ? sha256(patch) : null;
  })(),
  lockfileSha256: sha256(readFileSync(join(repo, "pnpm-lock.yaml"))),
  node: process.version,
  pnpm: execSync("pnpm -v", { encoding: "utf8" }).trim(),
};

const html = readFileSync(join(dist, entry), "utf8");
// (Publish 의 진입 문서는 자기 폴더 기준의 상대 주소를 쓴다 — ADR-356 결정 2)
const stripBase = (p) =>
  (p.startsWith(".") ? join(dirname(entry), p) : p)
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/^\/composition\//, "/")
    .replace(/^\//, "");
const seedJs = [];
const seedCss = [];
for (const m of html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g))
  seedJs.push(stripBase(m[1]));
for (const m of html.matchAll(
  /<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g,
))
  seedJs.push(stripBase(m[1]));
for (const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g))
  seedCss.push(stripBase(m[1]));

// 문장 경계에 `/` 를 둔다: rolldown 은 CSS 만 남은 import 자리에 `/* empty css */` 를 남기고 바로 다음
// import 를 붙여 쓴다 (`/* empty css */import"./src-….js"`). 이 경계를 놓치면 그 chunk 와 그 아래 전부가
// 초기 집합에서 빠진다 — 2026-12-24 까지 Preview 초기 JS 가 751,076 B 인데 336,657 B 로 기록됐다.
const STATIC_IMPORT =
  /(?:^|[;}\s/])import(?:\s*[\w$*{}\s,]*?\s*from)?\s*["']([^"']+)["']/g;
const STATIC_EXPORT =
  /(?:^|[;}\s/])export\s*[\w$*{}\s,]*?\s*from\s*["']([^"']+)["']/g;
const DYNAMIC_IMPORT = /import\(\s*["'`]([^"'`]+)["'`]\s*\)/g; // rolldown 은 backtick 으로 낸다
const cache = new Map();
function readJs(rel) {
  if (cache.has(rel)) return cache.get(rel);
  const abs = join(dist, rel);
  const src = readFileSync(abs, "utf8");
  const resolveRel = (spec) =>
    relative(dist, resolve(dirname(abs), spec))
      .split("\\")
      .join("/");
  const statics = new Set();
  for (const m of src.matchAll(STATIC_IMPORT))
    if (m[1].startsWith(".")) statics.add(resolveRel(m[1]));
  for (const m of src.matchAll(STATIC_EXPORT))
    if (m[1].startsWith(".")) statics.add(resolveRel(m[1]));
  const dynamics = new Set();
  for (const m of src.matchAll(DYNAMIC_IMPORT))
    if (m[1].startsWith(".")) dynamics.add(resolveRel(m[1]));
  const info = {
    statics: [...statics],
    dynamics: [...dynamics],
    rawBytes: statSync(abs).size,
    gzipBytes: gzipSync(readFileSync(abs), { level: 9 }).length,
  };
  cache.set(rel, info);
  return info;
}
function closure(seeds) {
  const seen = new Set();
  const stack = [...seeds];
  while (stack.length) {
    const rel = stack.pop();
    if (seen.has(rel)) continue;
    if (!existsSync(join(dist, rel))) continue;
    seen.add(rel);
    for (const dep of readJs(rel).statics) stack.push(dep);
  }
  return [...seen].sort();
}
const sum = (files, key) => files.reduce((acc, f) => acc + readJs(f)[key], 0);
const cssStats = (files) => {
  let rawBytes = 0,
    gzipBytes = 0;
  for (const f of files) {
    const buf = readFileSync(join(dist, f));
    rawBytes += buf.length;
    gzipBytes += gzipSync(buf, { level: 9 }).length;
  }
  return { files, rawBytes, gzipBytes };
};

const initialJs = closure(seedJs);
const initialSet = new Set(initialJs);
const dynamicTargets = [
  ...new Set(initialJs.flatMap((f) => readJs(f).dynamics)),
].sort();

// 이름 표식은 이 진입이 닿는 chunk (정적 · 동적 import 를 끝까지 따라간 집합) 안에서만 찾는다. dist 에는
// 다른 빌드의 chunk 가 같이 있다 — Publish 는 자기 빌드 (`vite.publish.config.ts`) 라 `dist/publish/assets` 에
// 같은 이름 표식의 chunk 가 따로 있고, 폴더 전체에서 찾으면 남의 빌드 것까지 합산한다.
function reachable(seeds) {
  const seen = new Set();
  const stack = [...seeds];
  while (stack.length) {
    const rel = stack.pop();
    if (seen.has(rel)) continue;
    if (!existsSync(join(dist, rel))) continue;
    seen.add(rel);
    const { statics, dynamics } = readJs(rel);
    for (const dep of statics) stack.push(dep);
    for (const dep of dynamics) stack.push(dep);
  }
  return [...seen].sort();
}
const entryChunks = reachable(seedJs);
const chunksNamed = (markers) =>
  entryChunks.filter(
    (f) => f.endsWith(".js") && markers.some((m) => basename(f).includes(m)),
  );
const lazyEntries = chunksNamed([lazyMarker]);
const lazyClosure = closure(lazyEntries).filter((f) => !initialSet.has(f));

const familyArgs = args.flatMap((arg, i) =>
  arg === "--family" ? [args[i + 1]] : [],
);
const families = {};
const familyFiles = new Set();
const unmatched = [];
for (const spec of familyArgs) {
  const [name, marker, ...extra] = (spec ?? "").split("=");
  // (Every family has a name and one marker list — `=-` · `a` · `a=b=c` · a trailing `--family`.)
  if (!name?.trim() || marker === undefined || extra.length) {
    console.error(`family spec is not <name>=<markers>: ${spec}`);
    process.exit(2);
  }
  if (marker === "-") {
    families[name] = { marker: null, lazy: "none" };
    continue;
  }
  const markers = (marker ?? "").split(",");
  // (An empty marker — `a=x,` · `a=` — is in every file name: it would pick every chunk.)
  if (markers.some((m) => m.trim() === "")) {
    console.error(`family spec has an empty marker: ${spec}`);
    process.exit(2);
  }
  const entries = chunksNamed(markers);
  const missed = markers.filter(
    (m) => !entries.some((entry) => basename(entry).includes(m)),
  );
  if (missed.length) unmatched.push(`${name}=${missed.join(",")}`);
  const files = closure(entries).filter((f) => !initialSet.has(f));
  for (const f of files) familyFiles.add(f);
  families[name] = {
    marker,
    entries,
    js: {
      files,
      rawBytes: sum(files, "rawBytes"),
      gzipBytes: sum(files, "gzipBytes"),
    },
  };
}
if (unmatched.length) {
  console.error(`family marker matched no chunk: ${unmatched.join(", ")}`);
  process.exit(3);
}

const result = {
  label,
  measuredAt: new Date().toISOString(),
  repo,
  dist: relative(repo, dist),
  entry,
  revision,
  gzip: "node:zlib gzipSync level 9 (header mtime 0), per-file sum",
  initial: {
    seeds: seedJs,
    js: {
      files: initialJs,
      rawBytes: sum(initialJs, "rawBytes"),
      gzipBytes: sum(initialJs, "gzipBytes"),
    },
    css: cssStats(seedCss),
  },
  dynamicTargets,
  lazy: {
    marker: lazyMarker,
    entries: lazyEntries,
    entryInInitial: lazyEntries.some((f) => initialSet.has(f)),
    entryReachableDynamically: lazyEntries.some((f) =>
      dynamicTargets.includes(f),
    ),
    js: {
      files: lazyClosure,
      rawBytes: sum(lazyClosure, "rawBytes"),
      gzipBytes: sum(lazyClosure, "gzipBytes"),
    },
  },
  ...(familyArgs.length
    ? {
        families: {
          ...families,
          total: {
            files: [...familyFiles].sort(),
            rawBytes: sum([...familyFiles], "rawBytes"),
            gzipBytes: sum([...familyFiles], "gzipBytes"),
          },
        },
      }
    : {}),
};
const text = JSON.stringify(result, null, 2);
if (out) writeFileSync(out, text);
console.log(
  `[ADR-209 closure] ${label} @ ${revision.sha.slice(0, 9)}${revision.dirtyFiles.length ? ` (dirty ${revision.dirtyFiles.length})` : ""} — initial JS gzip ${result.initial.js.gzipBytes.toLocaleString("en-US")} B (${initialJs.length} files) · CSS gzip ${result.initial.css.gzipBytes.toLocaleString("en-US")} B · lazy ${lazyMarker} gzip ${result.lazy.js.gzipBytes.toLocaleString("en-US")} B (${lazyClosure.length} files, entry in initial=${result.lazy.entryInInitial}, dynamic-reachable=${result.lazy.entryReachableDynamically})`,
);
for (const [name, family] of Object.entries(families))
  console.log(
    `  family ${name}: ${family.js ? `+${family.js.gzipBytes.toLocaleString("en-US")} B gzip (${family.js.files.length} files)` : "lazy 없음"}`,
  );
