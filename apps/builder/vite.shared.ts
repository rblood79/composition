/**
 * Builder 빌드 (`vite.config.ts`) 와 Publish 빌드 (`vite.publish.config.ts`) 가 같이 쓰는 설정.
 * 두 빌드가 같은 소스를 묶으므로 alias · RAC 문자열 범위가 갈리면 안 된다. base 는 Builder 만 쓴다 — Publish 는
 * 자기 폴더 안의 상대 경로다 (ADR-356 결정 2).
 */
import type { AliasOptions, BuildEnvironmentOptions, ConfigEnv } from "vite";
import optimizeLocales from "@react-aria/optimize-locales-plugin";

const dir = import.meta.dirname;
const shared = (path: string) => `${dir}/../../packages/shared/src/${path}`;

/** 배포 base — gh-pages 의 저장소 경로. dev 서버는 root. */
export const deployBase = (command: ConfigEnv["command"]) =>
  command === "build" ? "/composition/" : "/";

/** Builder UI i18n (`SupportedLocale`) · Publish 런타임 i18n 과 같은 en-US / ko-KR 만 RAC 문자열에 남긴다. */
export function racLocalesPlugin() {
  return {
    ...optimizeLocales.vite({ locales: ["en-US", "ko-KR"] }),
    enforce: "pre" as const,
  };
}

/** `@composition/shared` alias — 구체적인 것부터 (순서가 뜻이다). */
export const sharedAlias: AliasOptions = [
  { find: "@", replacement: `${dir}/src` },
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
];

/**
 * JS 는 `<link rel=modulepreload>` 로 미리 받지 않는다 (CSS 는 유지).
 * WebKit 은 실패한 modulepreload 를 메모리 캐시에 남겨, 이후 같은 URL 의 `import()` 가
 * 요청 없이 실패한다 — 새로고침 뒤에도 (ADR-242 후속, Playwright WebKit 실측). 그러면
 * lazy chunk 로드가 한 번 실패한 탭은 다시 시도 · 새로고침으로 복구되지 않는다. 링크 없이
 * `import()` 만 쓰면 실패가 남지 않는다. 대가는 lazy chunk 의 하위 의존 JS 가 병렬이 아닌
 * 순차로 받아지는 것 — initial 공유 chunk 는 이미 실려 있고, 초기 화면 밖 패널은 idle 에
 * 미리 받으므로 체감이 없다.
 */
export const lazyJsWithoutModulePreload: BuildEnvironmentOptions["modulePreload"] =
  {
    resolveDependencies: (_filename, deps) =>
      deps.filter((dep) => dep.endsWith(".css")),
  };
