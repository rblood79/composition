#!/usr/bin/env node
// ADR-345 Phase 2 — Preview · Publish 진입점의 번들에 CSS 생성기가 실리지 않는지 확인한다.
//
// 내장 한 벌의 생성 sheet 는 빌드 때, 프로젝트 저장형은 Builder 가 만든다 (breakdown §4.2 「검사 시점」).
// Preview · Publish 실행 환경에는 결과 CSS 와 공용 판정만 간다 — 생성기 (`catalogCssInputs` ·
// `generateCSS`) 가 진입점에서 tree-shake 뒤에도 남으면 실패한다. rendering 의 barrel 이
// `CSSGenerator.ts` 를 import 그래프에 넣는 것은 허용한다 (runtime 이 읽는 `ARCHETYPE_BASE_STYLES`
// 표만 남는다 — 2026-12-14 실측).
//
// 종료 코드: 0 — PASS · 1 — 생성기 함수가 번들에 남음 · 2 — 번들 실패

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const requireFromBuilder = createRequire(
  path.join(ROOT, "apps/builder/package.json"),
);
const requireFromVite = createRequire(requireFromBuilder.resolve("vite"));
const esbuild = requireFromVite("esbuild");

const ENTRIES = [
  "apps/builder/src/preview/index.tsx",
  "apps/publish/src/App.tsx",
];
/** 생성기의 함수 선언 — 번들 출력에 이 이름의 선언이 있으면 생성기가 실린 것이다. */
const GENERATOR_FUNCTIONS = [
  "generateCSS",
  "generateSizeStyles",
  "generateCompositionCSS",
  "catalogCssInputs",
  "activeCatalogCssInputs",
  "compileConditionTree",
  // ADR-345 Phase 2 · 2b — the set's bundle and the generator-side checks (`designSystem/css.ts` ·
  //   `outputChecks.ts` · `contrastChecks.ts` — Builder and tests only).
  "designSystemGeneratedSheets",
  "designSystemComponentsCss",
  "designSystemOutputIssues",
  "designSystemContrastIssues",
  // ADR-345 Phase 2 · 2c — the Builder's preparation (bundle + autoprefixer · checks): the Preview
  //   receives the result over `CATALOG_DESIGN_SYSTEM`, it never prepares a set itself.
  "designSystemBundleFor",
  "prepareBuilderDesignSystem",
  // ADR-345 Phase 4 — the project-stored sets' registration and the publish step's bundle: Builder only
  //   (Publish receives `{definition, revision, css}` in the project file — `ProjectContentV2.designSystem`).
  "syncStoredDesignSystems",
  "publishedDesignSystemFor",
];

const GENERATOR_PATTERN = new RegExp(
  `function (${GENERATOR_FUNCTIONS.join("|")})\\d*\\(`,
  "g",
);

/** One entry's bundle text — a build failure ends the gate (exit 2). */
async function bundleText(entry) {
  try {
    const result = await esbuild.build({
      entryPoints: [path.join(ROOT, entry)],
      absWorkingDir: ROOT,
      bundle: true,
      write: false,
      treeShaking: true,
      format: "esm",
      platform: "browser",
      logLevel: "silent",
      outdir: path.join(ROOT, ".agent/tmp-design-system-bundle"),
      loader: {
        ".css": "empty",
        ".svg": "empty",
        ".png": "empty",
        ".wasm": "empty",
        ".woff2": "empty",
        ".woff": "empty",
        ".ttf": "empty",
      },
      external: ["*?url", "*?raw", "*?worker", "virtual:*", "*?inline"],
      define: { "import.meta.env": "{}" },
    });
    return (
      result.outputFiles.find((file) => file.path.endsWith(".js"))?.text ?? ""
    );
  } catch (error) {
    console.error(
      `[design-system-bundle] ${entry}: 번들 실패`,
      error?.errors?.slice(0, 3) ?? error,
    );
    process.exit(2);
  }
}

// (the entries are independent builds — they run together, the report keeps the entry order)
const texts = await Promise.all(ENTRIES.map(bundleText));
let failed = false;
ENTRIES.forEach((entry, index) => {
  const found = [
    ...new Set([...texts[index].matchAll(GENERATOR_PATTERN)].map((m) => m[1])),
  ];
  if (found.length > 0) {
    failed = true;
    console.error(
      `[design-system-bundle] ${entry}: 생성기 함수가 번들에 남음 — ${found.join(", ")}`,
    );
  } else {
    console.log(`[design-system-bundle] ${entry}: 생성기 0`);
  }
});
process.exit(failed ? 1 : 0);
