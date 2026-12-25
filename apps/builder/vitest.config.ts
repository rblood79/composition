import { resolve } from "path";
import { playwright } from "@vitest/browser-playwright";
import wasm from "vite-plugin-wasm";
import {
  defineConfig,
  type TestUserConfig,
  type ViteUserConfig,
} from "vitest/config";

const shared = (path: string) =>
  resolve(import.meta.dirname, "../../packages/shared/src", path);

export const sharedResolve: ViteUserConfig["resolve"] = {
  alias: [
    { find: "@", replacement: resolve(import.meta.dirname, "src") },
    {
      find: /^@composition\/shared\/components\/styles\/(.*)$/,
      replacement: shared("components/styles/$1"),
    },
    {
      find: /^@composition\/shared\/components\/(.*)$/,
      replacement: shared("components/$1"),
    },
    {
      find: "@composition/shared/components",
      replacement: shared("components/index.ts"),
    },
    {
      find: "@composition/shared/assets",
      replacement: shared("assets/index.ts"),
    },
    {
      find: "@composition/shared/utils",
      replacement: shared("utils/index.ts"),
    },
    {
      find: "@composition/shared/types",
      replacement: shared("types/index.ts"),
    },
    {
      find: "@composition/shared/hooks",
      replacement: shared("hooks/index.ts"),
    },
    { find: "@composition/shared", replacement: shared("index.ts") },
  ],
};

// ADR-916 Phase 2-B (B2): dual-run 테스트가 두 wasm-pack 산출물(--target bundler)을 ES 모듈로
// 로드하려면 vite-plugin-wasm 이 필요하다. 플러그인이 `configResolved` 에서 실행 환경을 기억하므로
// project 마다 새 인스턴스를 만든다.
// vite-plugin-wasm 3.6은 이름이 정확히 `vitest`인 plugin으로 Node 실행을 감지하지만 Vitest 5는
// plugin 이름을 `vitest:*`로 바꿨다. 호환 marker가 없으면 browser URL을 Node fetch에 넘겨
// WASM 테스트가 실패한다. browser project 에 marker 를 두면 .wasm 이 base64 inline 으로 바뀐다.
export const nodePlugins = () => [{ name: "vitest" }, wasm()];
export const browserPlugins = () => [wasm()];

export const unitTest: TestUserConfig = {
  environment: "jsdom",
  // 무거운 jsdom 통합 테스트 (250 행 목록 · 가상 Table · Library 페이지 열기) 는 4 core 컨테이너의 전체
  // 실행에서 한 건에 5 ~ 20 s 다 — vitest 기본 5 s 로는 부하에 따라 시간 초과가 나고, 초과한 테스트의
  // 비동기 작업이 같은 파일의 다음 테스트를 오염시켜 빈 목록 같은 가짜 실패를 낸다 (2026-12-03 실측:
  // main 의 실패 65 건 중 약 40 건). 더 긴 테스트는 지금처럼 자기 timeout 을 둔다.
  testTimeout: 30_000,
  setupFiles: [
    "./src/test/iconData.ts",
    "./src/test/domFamilies.ts",
    "./src/test/vmRealm.ts",
    "./src/test/rtlCleanup.ts",
    "./src/test/waitDefaults.ts",
    "./src/test/i18nPreload.ts",
  ],
  expect: { poll: { timeout: 10_000 } },
  // ADR-256 G5 example 13: the S2 oracle (`@react-spectrum/s2`, a test-only devDependency) imports
  // its compiled `.css` — Vite transforms it (inline) instead of Node loading it.
  server: { deps: { inline: [/@react-spectrum\/s2/] } },
  include: [
    "src/**/__tests__/**/*.test.ts",
    "src/**/__tests__/**/*.test.tsx",
    "src/**/*.test.ts",
    "src/**/*.test.tsx",
  ],
  exclude: ["**/node_modules/**", "**/*.browser.test.tsx"],
};

/**
 * vm context (`unit` 의 `pool: "vmThreads"`) 에서 돌지 않는 파일 — jsdom window 를 전역으로 두면
 * 다르게 움직이는 것 (`window.location` 재정의 · `performance` · `FontFace` · canvas · 타이머 대역) 을
 * 직접 다룬다. 기본 pool 의 `unit-forks` 가 파일마다 새 jsdom 으로 돌린다. vm 에서만 실패하는 새
 * 테스트는 여기 더한다.
 */
export const UNIT_FORKS_ONLY = [
  "src/builder/catalogRuntime/__tests__/adr256SlotInsertOptions.test.ts",
  "src/builder/catalogRuntime/__tests__/libraryCanvasBinding.test.tsx",
  "src/builder/catalogRuntime/__tests__/stagedLoadWorkspace.test.ts",
  "src/builder/fonts/__tests__/spectrumFontLoading.test.ts",
  "src/builder/panels/core/lazyPanel.test.tsx",
  "src/builder/utils/perfMarks.userTiming.test.ts",
  "src/builder/workspace/canvas/utils/canvas2dSegmentCache.test.ts",
  "src/builder/workspace/canvas/utils/textMeasure.test.ts",
  "src/preview/catalog/__tests__/adr310ShowMore.test.tsx",
  "src/preview/catalog/__tests__/adr323GanttTable.test.tsx",
  "src/utils/ui/viewTransition.test.ts",
];

export const chromium = (
  provider = playwright(),
): NonNullable<TestUserConfig["browser"]> => ({
  enabled: true,
  provider,
  headless: true,
  screenshotFailures: false,
  instances: [{ browser: "chromium" }],
});

// ADR-156 Phase 1 — Chrome 차등 하니스 (G1). jsdom 은 레이아웃 계산이 없어 oracle 이 될 수 없다.
// @vitest/browser + Playwright(Chromium)로 실 DOM `getBoundingClientRect`(leg 1, ground truth)와
// 엔진 `computeLayout`(leg 2)을 한 파일에서 대조한다 — 두 leg 가 한 번에 돌아 상수 고정(순환 oracle)이
// 불필요하다.
export const parityTest: TestUserConfig = {
  include: ["tests/parity/**/*.browser.test.ts"],
  // DOM leg 페이지의 root 폰트 문맥을 production 과 같이 고정한다 — 앱 배럴의 CSS 부작용에
  // 기대지 않는다 (2026-09-16 CSS 단일 채널 뒤 DOM leg 만 Times 로 떨어졌다, harness/setupThemeFont.ts).
  // ADR-293 — 테마 색은 Preview 처럼 resolver snapshot 이 싣는다 (`preview-system.css` 는 계산하지 않는다 —
  // 없으면 `border: … var(--border)` 같은 선언이 무효가 돼 DOM leg 상자가 달라진다).
  setupFiles: [
    "./src/test/iconData.ts",
    "./src/test/domFamilies.ts",
    "./tests/parity/harness/setupThemeFont.ts",
    "./tests/parity/harness/setupPreviewThemeVars.ts",
    "./src/test/waitDefaults.ts",
  ],
  expect: { poll: { timeout: 10_000 } },
};

// ADR-209 실제 Recharts와 Canvas 기하 대조.
export const chartTest: TestUserConfig = {
  ...parityTest,
  include: ["../../packages/shared/src/components/chart/*.browser.test.tsx"],
  testTimeout: 15000,
};

/** 같은 차트 테스트를 브라우저의 실제 media query를 dark/reduced-motion으로 설정해 돌리는 대조군. */
const chartA11yTest: TestUserConfig = {
  ...chartTest,
  include: [
    "../../packages/shared/src/components/chart/chartInteraction.browser.test.tsx",
    "../../packages/shared/src/components/chart/chartTheme.browser.test.tsx",
    "../../packages/shared/src/components/chart/rechartsRuntime.browser.test.tsx",
  ],
};

// `vitest run --project <name>` 으로 고른다. ADR-248 G3 하니스 (`vitest.adr248-g3.browser.config.ts`)
// 는 고정 캡처가 oracle 이라 기본 실행에 섞이지 않게 별도 config 로 둔다.
export default defineConfig({
  resolve: sharedResolve,
  test: {
    // `unit` (vmThreads) worker 의 메모리 상한 — 기본값 (전체 메모리 / core 수) 이면 4 worker 가
    // 15 GB 를 다 써서 실행이 OOM 으로 죽는다 (2026-12-03 실측).
    vmMemoryLimit: "1500MB",
    projects: [
      // 단위 테스트 — jsdom 을 파일마다가 아니라 worker 마다 한 번 만든다 (파일별 격리는 vm context 가
      // 유지). 2026-12-03 실측 (4 core, 1,274 파일): 1,569 s → 913 s. worker 가 메모리 상한을
      // 넘으면 다시 띄운다 (아래 `vmMemoryLimit` — project 가 아니라 root 설정만 읽힌다).
      {
        plugins: nodePlugins(),
        test: {
          name: "unit",
          ...unitTest,
          pool: "vmThreads",
          exclude: [...(unitTest.exclude ?? []), ...UNIT_FORKS_ONLY],
        },
      },
      {
        plugins: nodePlugins(),
        test: { name: "unit-forks", ...unitTest, include: UNIT_FORKS_ONLY },
      },
      // ADR-220 고정 컨텍스트 스냅샷 하니스 — `ADR220_SNAPSHOT_ARM` 이 없으면 전부 skip 한다.
      //   ADR220_SNAPSHOT_ARM=baseline|candidate TZ=UTC pnpm -F @composition/builder exec vitest run --project adr220
      {
        plugins: nodePlugins(),
        test: {
          name: "adr220",
          ...unitTest,
          include: ["scripts/adr220-snapshot.test.ts"],
        },
      },
      {
        plugins: browserPlugins(),
        test: { name: "parity", ...parityTest, browser: chromium() },
      },
      {
        plugins: browserPlugins(),
        test: { name: "chart", ...chartTest, browser: chromium() },
      },
      // ADR-299 G0 — 글자 편집 상자 입력 (한글 IME 조합) 은 대상 브라우저 둘 (Chrome + WebKit) 에서 잰다.
      {
        plugins: browserPlugins(),
        test: {
          name: "text-edit",
          include: ["tests/text-edit/**/*.browser.test.{ts,tsx}"],
          browser: {
            ...chromium(),
            instances: [{ browser: "chromium" }, { browser: "webkit" }],
          },
        },
      },
      {
        plugins: browserPlugins(),
        test: {
          name: "chart-a11y",
          ...chartA11yTest,
          browser: chromium(
            playwright({
              contextOptions: {
                colorScheme: "dark",
                reducedMotion: "reduce",
                deviceScaleFactor: 2,
              },
            }),
          ),
        },
      },
    ],
  },
});
