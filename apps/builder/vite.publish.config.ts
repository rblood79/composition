/**
 * Publish 빌드 — `publish/index.html` (ADR-305 Decision 6 의 별도 진입) 하나만 묶는다.
 *
 * Builder 빌드 (`vite.config.ts`) 다음에 돌아 그 `dist` 안에 자기 폴더 하나 (`dist/publish/`) 를 낸다: 진입 HTML ·
 * `assets/` (청크 · CSS · 서체 · 정의 자료) · `licenses/` · 파일 목록 `runtime.json`. 주소는 모두 진입 문서
 * 기준의 상대 경로라, 이 폴더만 어느 경로에 올려도 열린다 (ADR-356 결정 2 — Builder 의 게시 버튼과 납품 묶음이
 * 같은 파일을 쓴다). 게시 화면의 주소 (`<base>publish/`) 는 그대로다.
 *
 * 따로 묶는 이유: tree-shaking 은 빌드 하나가 기준이다. Builder 와 한 빌드에 있으면 Builder 가 쓰는
 * export 가 살아남고, Publish 가 barrel (`packages/rendering/src/index.ts` 등) 로 닿는 모듈은 Publish
 * 청크에 들어간다 — Skia 그리기 · CSS 생성기 · RAC drag · virtualizer 가 방문자 첫 로드에 실렸다
 * (2026-12-24 실측 1,289 → 1,195 kB gzip · 청크 발견 단계 8 → 3). Builder 의 청크 묶음 (`codeSplitting`)
 * 은 Builder · Preview 의 공유를 위한 것이라 여기서는 쓰지 않는다 — Publish 의 묶음은 아래 셋이다
 * (부팅 모듈 · 모든 문서가 받는 core · DOM family 의 절반 이상이 같이 쓰는 RAC 모듈 — ADR-353 Phase 2).
 */
import { readdirSync, readFileSync } from "fs";
import { resolve } from "path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import {
  publishDefinitionData,
  publishBindingContracts,
  publishDefinitionSeams,
} from "./vite.publishDefinitions.ts";
import { publishFamilySampleSeams } from "./vite.publishFamilySamples.ts";
import {
  publishFeatureChunkGroups,
  publishFeatureSeams,
  readPublishFeatureManifest,
} from "./vite.publishFeatures.ts";

/** ADR-353 Phase 4 — `undefined`: the build splits no feature unit (the manifest's generator). */
const featureManifest =
  process.env.PUBLISH_FEATURES === "off"
    ? undefined
    : readPublishFeatureManifest();
import { publishRuntimeFiles } from "./vite.publishRuntimeFiles.ts";
import {
  lazyJsWithoutModulePreload,
  racLocalesPlugin,
  sharedAlias,
} from "./vite.shared.ts";

const BOOT_ENTRY = "publish-boot";

/**
 * Every address the build writes is from the entry HTML (ADR-356 결정 2): the chunks and the CSS by Vite's
 * relative base, the boot script and the definition data by the plugins that are given it here.
 */
const RELATIVE_BASE = "./";

/**
 * ADR-353 Phase 2 — the boot module (`apps/publish/src/boot.ts`) as a second module script of the entry
 * HTML. It is added after the build: a module script written in the HTML source is merged into the one
 * entry, and that entry runs only when the app's whole chunk has arrived. `async` — it runs when it is
 * here, not after the app.
 */
function publishBootScript(base: string): Plugin {
  return {
    name: "composition:publish-boot",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, context) {
        const chunk = Object.values(context.bundle ?? {}).find(
          (item) =>
            item.type === "chunk" && item.isEntry && item.name === BOOT_ENTRY,
        );
        if (!chunk) throw new Error(`${BOOT_ENTRY} 청크가 빌드 결과에 없다`);
        return [
          {
            tag: "script",
            attrs: {
              type: "module",
              async: true,
              crossorigin: true,
              src: `${base}${chunk.fileName}`,
            },
            injectTo: "head",
          },
        ];
      },
    },
  };
}

/**
 * ADR-356 HC8 — the license of every font the runtime ships goes with it: `licenses/` beside the entry
 * HTML (the fonts themselves are imported — `apps/publish/src/fontFiles.ts`).
 */
function publishFontLicenses(): Plugin {
  const folder = resolve(import.meta.dirname, "public/fonts");
  return {
    name: "composition:publish-font-licenses",
    apply: "build",
    generateBundle() {
      for (const name of readdirSync(folder))
        if (name.endsWith("-LICENSE.txt"))
          this.emitFile({
            type: "asset",
            fileName: `licenses/${name}`,
            source: readFileSync(resolve(folder, name)),
          });
    },
  };
}

/**
 * ADR-353 — every chunk that imports the app's chunk (the entry — `publish-core`) imports it first.
 *
 * The entry and the chart chunks it imports statically import each other (the chart computation is
 * kept out of `publish-core`). Entered from the entry that cycle resolves; entered from the other side
 * — a chunk that lists `authoring` before the entry — the entry's module-level code runs while
 * `authoring`'s exports are still unset (`[...SERIES_CHART_TYPES]` → "f is not iterable", a blank tab).
 * The boot module imports DOM families before the entry has run, and the chart family is such a chunk:
 * which side is entered first is a race (seen with the definition data's hint — Fast 4G · CPU 4×, every
 * run). With the entry first in every chunk, any way in evaluates the cycle from the entry's side.
 * (rolldown's own answer is `strictExecutionOrder`: +24 kB on the first load.)
 */
function entryImportedFirst(): Plugin {
  return {
    name: "composition:publish-entry-imported-first",
    apply: "build",
    generateBundle(_options, bundle) {
      const entry = Object.values(bundle).find(
        (item) =>
          item.type === "chunk" && item.isEntry && item.name === "publish",
      );
      if (!entry) throw new Error("publish 진입 청크가 빌드 결과에 없다");
      const name = entry.fileName.split("/").pop()!;
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // (a static import of the entry, as the bundler writes it: named · namespace · bare)
      const statement = new RegExp(
        `import(?:\\{[^}]*\\}|\\*as [\\w$]+|)(?:from)?"\\./${escaped}";`,
      );
      for (const item of Object.values(bundle)) {
        if (item.type !== "chunk" || item === entry) continue;
        if (!item.imports.includes(entry.fileName)) continue;
        const match = statement.exec(item.code);
        if (!match)
          throw new Error(
            `${item.fileName}: the import of ${name} was not found to move first`,
          );
        item.code =
          match[0] +
          item.code.slice(0, match.index) +
          item.code.slice(match.index + match[0].length);
        item.imports = [
          entry.fileName,
          ...item.imports.filter((file) => file !== entry.fileName),
        ];
      }
    },
  };
}

/**
 * `packages/rendering/src/chart` — what the Chart's contract reads: the whole definition data receives it too, for a
 * document without a Chart.
 */
const CHART_CONTRACT = [
  "arcWidth",
  "chartKinds",
  "gridFadeKinds",
  "hoverKinds",
  "metrics",
];
/** The rest of what every drawn Chart reaches. */
const CHART_CORE = [
  "axes",
  "budget",
  "categoryColors",
  "colorSlots",
  "computeChartScene",
  "curves",
  "fieldDisplay",
  "fieldRules",
  "frame",
  "geometry",
  "gridLine",
  "hiddenSeries",
  "highlight",
  "highlightGrid",
  "hoverGeometry",
  "layout",
  "legend",
  "model",
  "polar",
  "polarAxes",
  "presentation",
  "remapExtras",
  "scales",
  "sceneStates",
  "selectionPaint",
  "series",
  "skeletonScene",
  "timeAxis",
  "timeFormat",
  "timeIntervals",
  "timeTicks",
  "tooltip",
  "marks/annotations",
  "marks/area",
  "marks/bar",
  "marks/d3Arc",
  "marks/dots",
  "marks/effects",
  "marks/fit",
  "marks/gradientStops",
  "marks/line",
  "marks/pie",
  "marks/pieLabels",
  "marks/radar",
  "marks/radial",
  "marks/referenceLine",
  "marks/seriesDecor",
  "marks/seriesExtras",
  "marks/seriesStyle",
  "marks/sizeRange",
  "marks/windowTrack",
  "families/shapes",
];
const chartModules = (names: readonly string[]) =>
  new RegExp(
    `packages[\\\\/]rendering[\\\\/]src[\\\\/]chart[\\\\/](?:${names.join("|").replaceAll("/", "[\\\\/]")})\\.ts$`,
  );

export default defineConfig({
  // The entry HTML's folder: Vite keeps an HTML entry's path from the root, so the output folder holds
  // `index.html` itself and not `publish/index.html`. (The env files stay the app's.)
  root: resolve(import.meta.dirname, "publish"),
  envDir: import.meta.dirname,
  logLevel: "warn",
  clearScreen: false,
  plugins: [
    racLocalesPlugin(),
    react(),
    publishBootScript(RELATIVE_BASE),
    // ADR-353 Phase 3 — the rule table and the origin library arrive as the data a document needs.
    publishDefinitionSeams(),
    publishBindingContracts(),
    publishDefinitionData(RELATIVE_BASE),
    // The families' new-chart samples are read by the Builder only.
    publishFamilySampleSeams(),
    // ADR-353 Phase 4 — the data engine · rule execution · edits arrive as the units a document uses.
    // (`PUBLISH_FEATURES=off`: the manifest's generator reads the graph before they are split.)
    ...(featureManifest ? [publishFeatureSeams(featureManifest)] : []),
    entryImportedFirst(),
    publishFontLicenses(),
    // (last: it lists what the others wrote)
    publishRuntimeFiles(),
  ],
  base: RELATIVE_BASE,
  // (`public/` 은 Builder 빌드가 이미 dist 에 복사했다. 서체는 거기서 읽지 않고 import 해 이 빌드가 낸다.)
  publicDir: false,
  build: {
    target: "baseline-widely-available",
    // Vite 8 기본 Lightning CSS는 Tailwind v4 @utility 등을 미지원 → esbuild 유지
    cssMinify: "esbuild",
    // 자기 폴더다 — 앞 빌드의 파일을 남기지 않는다 (목록에 없는 파일이 남으면 납품 묶음과 갈린다). `--outDir` 를
    // 줄 때도 이 폴더를 준다: Builder 의 출력 폴더를 주면 그것을 지운다.
    outDir: resolve(import.meta.dirname, "dist/publish"),
    emptyOutDir: true,
    // JS is not preloaded with `<link rel=modulepreload>` — the entry HTML's static chunks too. With the
    // links the first screen was 0.1 ~ 0.17 s earlier (one discovery step less), but WebKit keeps a
    // failed `modulepreload`: a core chunk whose request failed once is never asked for again, reload
    // after reload — the tab stays blank (ADR-353 Phase 2, Playwright WebKit 27.2; without the link a
    // reload opens the site). The same finding as the Builder build's (`lazyJsWithoutModulePreload`).
    modulePreload: lazyJsWithoutModulePreload,
    rolldownOptions: {
      input: {
        publish: resolve(import.meta.dirname, "publish/index.html"),
        [BOOT_ENTRY]: resolve(import.meta.dirname, "../publish/src/boot.ts"),
      },
      output: {
        codeSplitting: {
          groups: [
            // ADR-353 Phase 4 — a feature unit is one chunk.
            ...(featureManifest
              ? publishFeatureChunkGroups(featureManifest)
              : []),
            {
              // The boot entry's own modules — apart from the app's chunk, or the boot would wait for it.
              name: "publish-boot-data",
              // (ADR-353 Phase 3 — the definition data's requests and the scope table's reader too. The
              //  hint table is not here: only a document that takes the whole data receives it.
              //  Phase 4 — the feature units' loaders and what decides them.)
              test: /(?:catalog[\\/]runtime[\\/]domFamilies|catalog[\\/]scope[\\/]domFamilyHints|catalog[\\/]scope[\\/](?:definitionGroups|definitionDataTypes|requiredSet|dependencyTable|libraryScope|featureNeeds)|catalog[\\/]designSystem[\\/]defaultId|publish[\\/]src[\\/](?:boot|definitionRequests|featureInstall))\.ts$|vite[\\/]preload-helper|composition-feature-units$/,
              priority: 2,
            },
            {
              // ADR-353 — what every document receives is one chunk. Without it the DOM families
              // (dynamic imports — `catalog/runtime/domFamilies.ts`) make the bundler cut the first
              // load at every module two of them share: 112 files, each compressed alone.
              name: "publish-core",
              tags: ["$initial"],
              // (Not the chart computation: the `@composition/rendering` barrel names it, so it counts
              //  as the entry's — in this chunk the code only a drawn Chart runs would ride with every
              //  document, 110 kB before compression. Left to the bundler it stays with the Chart.)
              test: /^(?!.*packages[\\/]rendering[\\/]src[\\/]chart[\\/])/,
              // (without this a captured module brings every module it imports, the barrel's too.
              //  rolldown recommends `strictExecutionOrder` with it against chunks that run out of
              //  order: measured +24 kB on the first load, and no such chunk has been seen — the browser
              //  runs of each phase open every sample with this build.)
              includeDependenciesRecursively: false,
              priority: 1,
            },
            {
              // ADR-352 — what every drawn Chart computes with is one chunk (the `chart` DOM family reaches
              // all of it): left to the bundler each set of chart families that shares a module makes a
              // chunk of its own — 16 of them, half under 3 kB. A module a kind alone uses is not named
              // here; one missing from the list only stays a chunk of its own (the file count of
              // `publishFirstLoad.build.test.ts` tells).
              name: "publish-chart-core",
              test: chartModules(CHART_CORE),
              includeDependenciesRecursively: false,
              priority: 1,
            },
            {
              name: "publish-chart-contract",
              test: chartModules(CHART_CONTRACT),
              includeDependenciesRecursively: false,
              priority: 1,
            },
            {
              // The RAC modules at least half of the DOM families (32) reach are one chunk. Left to the
              // bundler each set of families that shares a module gets a chunk of its own: 41 chunks
              // ten or more families reach, most under 1 kB and compressed alone — the full palette
              // received 1,477 kB, over the +3 % it is allowed (ADR-353 decision 1), and the form
              // sample 100 files. With this: 44 kB in one chunk, the form sample −13 kB, every family
              // −14 kB. A document of a family that used only a few of them receives the whole chunk
              // (Chart · Disclosure · StepList alone +42 kB, Tabs +22 kB) — still less than when they
              // rode in the core. The Button family reaches none of it (`publishFirstLoad.build.test.ts`).
              name: "publish-rac-shared",
              test: /node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:react-aria|react-stately|react-aria-components|@internationalized|@react-aria|@react-stately|@react-types)[\\/]/,
              minShareCount: 16,
              priority: 0,
            },
          ],
        },
      },
    },
  },
  resolve: { alias: sharedAlias },
});
