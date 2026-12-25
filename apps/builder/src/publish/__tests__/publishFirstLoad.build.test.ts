// @vitest-environment node
/**
 * Publish 방문자의 첫 로드에 무엇이 실리는가 — 배포 설정 (`vite.publish.config.ts`) 의 실제 빌드를 메모리
 * 안에서 돌려 (파일을 쓰지 않는다 — `scripts/publish-first-load-modules.mjs`, 이 실행기 안에서는 빌드가 돌지 않아
 * 따로 띄운다) 진입 HTML 이 정적으로 닿는 청크의 모듈로 잰다 (2026-12-25).
 *
 * 소스의 import 문만 봐서는 알 수 없다: 모듈은 통째로 한 청크에 들어가고, barrel 이 재수출하는 모듈은
 * 「모듈 로드 때 실행되는 코드가 없다」 고 선언돼 있지 않으면 쓰지 않아도 첫 로드에 붙들린다. 그래서 이
 * 셋이 지켜지는지를 결과물에서 확인한다.
 *
 * - **차트 계산** — 첫 화면이 읽는 것은 기본값 · rule 채널 해석 · 종류 표 · 선택 key 뿐이다
 *   (`packages/rendering/src/chart/metrics.ts` 머리말). 계산 코드 (`computeChartScene` · `series` ·
 *   `layout` · `budget` · 마크) 는 Chart 가 그려질 때 받는 청크다. `packages/rendering/package.json`
 *   `sideEffects` 가 이 경계의 전제다.
 * - **데이터 편집 schema · zod** — 문서 검증은 zod 없는 모양 검사를 읽고
 *   (`collections/businessAction.ts` `readBusinessAction`), Publish 는 `@composition/shared` barrel 을
 *   값으로 import 하지 않는다 (`apps/publish/src/App.tsx`).
 * - **TanStack table** — catalog Table 은 RAC Table 이다. TanStack 으로 만든 옛 Table 컴포넌트는
 *   `@composition/shared/components` barrel 의 재수출 때문에 쓰지 않아도 실렸고, 2026-12-25 에 지웠다.
 *   패키지는 표 계산 비교 테스트가 써서 설치돼 있으므로 빌드에 다시 들어오지 않는지 본다.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const BUILDER = resolve(import.meta.dirname, "../../..");

/** 첫 로드 (진입 HTML 의 script 와 그 정적 import) 의 모듈 · 그 밖의 청크에만 있는 모듈 (repo 상대 경로). */
let initial: Set<string>;
let later: Set<string>;
/** ADR-353 G6 — 산출물 사실 (모든 JS 청크 · CSS 파일 · 진입 HTML). */
let artifact: {
  eval: number;
  newFunction: number;
  worker: number;
  variableImport: number;
  hosts: string[];
  cssFiles: string[];
  cssPreloadChunks: string[];
  /** preload 목록 (`__vite__mapDeps`) 에 든 CSS 파일. */
  cssPreloadFiles: string[];
  /** 부팅 진입 청크가 정적으로 읽는 청크. */
  bootStaticImports: string[];
  html: {
    stylesheets: string[];
    moduleScripts: string[];
    modulePreloads: number;
    inlineScripts: number;
    inlineBeforeStylesheet: boolean;
    inlineBeforeModule: boolean;
    remoteScripts: number;
  };
};

beforeAll(() => {
  const out = execFileSync(
    process.execPath,
    [resolve(BUILDER, "scripts/publish-first-load-modules.mjs")],
    { cwd: BUILDER, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const read = JSON.parse(out) as {
    initial: string[];
    later: string[];
    artifact: typeof artifact;
  };
  initial = new Set(read.initial);
  later = new Set(read.later);
  artifact = read.artifact;
}, 120_000);

const under = (modules: Set<string>, dir: string) =>
  [...modules]
    .filter((id) => id.startsWith(dir))
    .map((id) => id.slice(dir.length))
    .sort();

describe("Publish 첫 로드 — 빌드 결과물", () => {
  it("진입 HTML 에서 첫 로드를 읽었다", () => {
    expect(initial.has("apps/publish/src/App.tsx")).toBe(true);
    expect(later.size).toBeGreaterThan(0);
  });

  it("차트 계산 코드는 첫 로드에 없다 — 첫 화면이 읽는 모듈만 있다", () => {
    expect(under(initial, "packages/rendering/src/chart/")).toEqual([
      "arcWidth.ts",
      "authoring.ts",
      "brushKinds.ts",
      "families/registry.ts",
      "fieldRef.ts",
      "finite.ts",
      "ink.ts",
      "layerModel.ts",
      "metrics.ts",
      "options.ts",
      "roles.ts",
      "selection.ts",
      "types.ts",
    ]);
    // 계산 코드는 빌드에 있고 (Chart 가 그려질 때 받는다), 첫 로드 밖이다.
    for (const module of [
      "computeChartScene.ts",
      "series.ts",
      "layout.ts",
      "budget.ts",
      "presentation.ts",
      "marks/bar.ts",
    ])
      expect(later.has(`packages/rendering/src/chart/${module}`), module).toBe(
        true,
      );
  });

  it("차트 그리기 (SVG 장식 · Recharts host) 는 첫 로드에 없다", () => {
    // (ADR-353 Phase 2 — the Chart component is the `chart` DOM family's: its window track left the
    //  first load with it.)
    expect(under(initial, "packages/shared/src/components/chart/")).toEqual([
      "drawnTargets.ts",
    ]);
    expect(
      later.has("packages/shared/src/components/chart/svgDecorations.tsx"),
    ).toBe(true);
  });

  it("데이터 편집 schema 와 zod 는 Publish 빌드에 없다", () => {
    const all = [...initial, ...later];
    expect(all.filter((id) => /node_modules\/zod\//.test(id))).toEqual([]);
    expect(
      all.filter((id) => id === "packages/shared/src/schemas/dataChange.ts"),
    ).toEqual([]);
  });

  it("TanStack table 은 Publish 빌드에 없다", () => {
    const all = [...initial, ...later];
    expect(
      all.filter((id) => /@tanstack\/(react-table|table-core)\//.test(id)),
    ).toEqual([]);
  });
});

/**
 * ADR-353 G6 — 범위 설치가 들어와도 산출물의 실행 코드는 산출물 안의 파일에서만 온다. 묶음 주소는 빌드가 낸
 * 글자 그대로의 동적 import 이고 (파일의 type 이름이 주소로 흘러 들어가지 않는다 — R10), 원격 host 는 2026-12-25
 * 기준선 목록에서 늘지 않는다 (폰트 스타일 · 표본 endpoint 기본값 · 오류 문구 링크 · namespace — 실행 코드가 아니다).
 */
describe("Publish 산출물 — ADR-353 G6", () => {
  it("eval · Function 생성자 · Worker 가 없고, 동적 import 의 인자는 모두 글자다", () => {
    expect({
      eval: artifact.eval,
      newFunction: artifact.newFunction,
      worker: artifact.worker,
      variableImport: artifact.variableImport,
    }).toEqual({ eval: 0, newFunction: 0, worker: 0, variableImport: 0 });
  });

  it("코드에 글자로 든 원격 host 가 기준선에서 늘지 않는다", () => {
    const BASELINE = [
      "bit.ly",
      "dummyjson.com",
      "fonts.googleapis.com",
      "jsonplaceholder.typicode.com",
      "localhost",
      "react.dev",
      "redux-toolkit.js.org",
      "redux.js.org",
      "rolldown.rs",
      "stuk.github.io",
      "use.typekit.net",
      "www.w3.org",
    ];
    expect(artifact.hosts.filter((host) => !BASELINE.includes(host))).toEqual(
      [],
    );
  });

  it("CSS 는 진입의 한 장이다 — lazy 청크에 딸린 CSS 파일이 없다", () => {
    expect(artifact.cssFiles).toEqual(["assets/publish.css"]);
  });

  it("preload 목록의 CSS 는 진입 HTML 이 이미 실은 시트뿐이다", () => {
    // 진입 청크를 되읽는 lazy 청크에 번들러가 진입 CSS 를 preload 의존으로 붙인다 (Phase 2 의 DOM family 청크가
    // 모두 그렇다). Vite 의 preload 는 문서에 이미 있는 시트를 다시 받지 않으므로 그 시트는 요청이 되지 않는다.
    // 위험은 HTML 이 싣지 않은 CSS 다 — preload 가 실패한 주소를 받은 것으로 기억해 복구가 다시 받지 못한다
    // (breakdown §2.12). 그래서 세는 것은 청크 수가 아니라 preload 목록에 든 CSS 파일이다 (2026-12-25 — Phase 1 의
    // 「청크 둘」 은 이 불변식의 대리 지표였다).
    expect(artifact.cssPreloadFiles).toEqual(artifact.html.stylesheets);
    expect(artifact.html.stylesheets).toEqual(["assets/publish.css"]);
  });

  it("진입 HTML: inline script 하나 (프로젝트 파일 조기 요청) 가 시트 · 모듈보다 앞이고, 모듈은 앱과 부팅 둘이다", () => {
    expect(artifact.html).toEqual({
      stylesheets: ["assets/publish.css"],
      // (ADR-353 Phase 2 — 부팅 모듈은 빌드 뒤에 넣은 두 번째 module script 다: `async` 라 앱 청크를 기다리지
      //  않고 문서의 DOM family 요청을 시작한다 — `apps/publish/src/boot.ts`.)
      moduleScripts: ["assets/publish", "assets/publish-boot (async)"],
      // (`<link rel=modulepreload>` 는 0 — WebKit 은 실패한 modulepreload 를 새로고침 뒤에도 기억해, core
      //  청크의 요청이 한 번 실패한 탭이 빈 화면으로 남는다. 2026-12-25 Playwright WebKit 27.2 실측 —
      //  링크가 있으면 새로고침 두 번에도 재요청 0, 없으면 첫 새로고침에 열린다.)
      modulePreloads: 0,
      inlineScripts: 1,
      inlineBeforeStylesheet: true,
      inlineBeforeModule: true,
      remoteScripts: 0,
    });
  });

  it("부팅 청크는 앱의 청크를 정적으로 읽지 않는다 (앱보다 먼저 실행된다)", () => {
    expect(artifact.bootStaticImports).toEqual([]);
  });

  it("전체 설치 모듈은 Publish 빌드에 없다 — family 는 문서가 쓰는 것만 받는다", () => {
    const all = [...initial, ...later];
    expect(
      all.filter((id) => id.endsWith("catalog/runtime/domFullInstall.ts")),
    ).toEqual([]);
    // (family 색인 모듈은 첫 로드가 아니라 나중 청크에 있다)
    expect(under(initial, "packages/shared/src/catalog/runtime/dom/")).toEqual(
      [],
    );
    expect(later.has("packages/shared/src/catalog/runtime/dom/table.ts")).toBe(
      true,
    );
  });
});
