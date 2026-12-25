/**
 * Publish 빌드 — `publish/index.html` (ADR-305 Decision 6 의 별도 진입) 하나만 묶는다.
 *
 * Builder 빌드 (`vite.config.ts`) 다음에 돌아 같은 `dist` 에 더한다: `dist/publish/index.html` 과
 * `dist/assets` 의 Publish 청크. 진입 HTML · 주소 (`<base>publish/`) · 출력 위치는 한 빌드의 세 번째
 * 진입이던 때와 같다 — 달라진 것은 묶는 범위뿐이다.
 *
 * 따로 묶는 이유: tree-shaking 은 빌드 하나가 기준이다. Builder 와 한 빌드에 있으면 Builder 가 쓰는
 * export 가 살아남고, Publish 가 barrel (`packages/rendering/src/index.ts` 등) 로 닿는 모듈은 Publish
 * 청크에 들어간다 — Skia 그리기 · CSS 생성기 · RAC drag · virtualizer 가 방문자 첫 로드에 실렸다
 * (2026-12-24 실측 1,289 → 1,195 kB gzip · 청크 발견 단계 8 → 3). Builder 의 청크 묶음 (`codeSplitting`)
 * 은 Builder · Preview 의 공유를 위한 것이라 여기서는 쓰지 않는다 — Publish 의 묶음은 아래 둘이다
 * (부팅 모듈 · 모든 문서가 받는 core — ADR-353 Phase 2).
 */
import { resolve } from "path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import {
  deployBase,
  lazyJsWithoutModulePreload,
  racLocalesPlugin,
  sharedAlias,
} from "./vite.shared.ts";

const BOOT_ENTRY = "publish-boot";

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

export default defineConfig(({ command }) => ({
  logLevel: "warn",
  clearScreen: false,
  plugins: [
    racLocalesPlugin(),
    react(),
    publishBootScript(deployBase(command)),
  ],
  base: deployBase(command),
  // (`public/` 은 Builder 빌드가 이미 dist 에 복사했다.)
  publicDir: false,
  build: {
    target: "baseline-widely-available",
    // Vite 8 기본 Lightning CSS는 Tailwind v4 @utility 등을 미지원 → esbuild 유지
    cssMinify: "esbuild",
    // Builder 빌드의 산출물을 지우지 않는다.
    emptyOutDir: false,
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
            {
              // The boot entry's own modules — apart from the app's chunk, or the boot would wait for it.
              name: "publish-boot-data",
              test: /(?:catalog[\\/]runtime[\\/]domFamilies|catalog[\\/]scope[\\/](?:generated[\\/])?domFamilyHints|publish[\\/]src[\\/]boot)\.ts$|vite[\\/]preload-helper/,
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
              // (without this a captured module brings every module it imports, the barrel's too)
              includeDependenciesRecursively: false,
              priority: 1,
            },
          ],
        },
      },
    },
  },
  resolve: { alias: sharedAlias },
}));
