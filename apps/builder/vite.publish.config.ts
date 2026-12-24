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
 * 은 Builder · Preview 의 공유를 위한 것이라 여기서는 쓰지 않는다.
 */
import { resolve } from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import {
  deployBase,
  lazyJsWithoutModulePreload,
  racLocalesPlugin,
  sharedAlias,
} from "./vite.shared.ts";

export default defineConfig(({ command }) => ({
  logLevel: "warn",
  clearScreen: false,
  plugins: [racLocalesPlugin(), react()],
  base: deployBase(command),
  // (`public/` 은 Builder 빌드가 이미 dist 에 복사했다.)
  publicDir: false,
  build: {
    target: "baseline-widely-available",
    // Vite 8 기본 Lightning CSS는 Tailwind v4 @utility 등을 미지원 → esbuild 유지
    cssMinify: "esbuild",
    // Builder 빌드의 산출물을 지우지 않는다.
    emptyOutDir: false,
    modulePreload: lazyJsWithoutModulePreload,
    rolldownOptions: {
      input: {
        publish: resolve(import.meta.dirname, "publish/index.html"),
      },
    },
  },
  resolve: { alias: sharedAlias },
}));
