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
import { WHOLE_DEFINITION_BYTES } from "../../../vite.publishDefinitions";

const BUILDER = resolve(import.meta.dirname, "../../..");

/** 첫 로드 (진입 HTML 의 script 와 그 정적 import) 의 모듈 · 그 밖의 청크에만 있는 모듈 (repo 상대 경로). */
let initial: Set<string>;
let later: Set<string>;
/** `button` family 가 첫 로드에 더하는 모듈 (단순 문서가 받는 전부). */
let buttonFamily: string[];
/** DOM family 진입 수와, 전체 family 가 첫 로드 뒤에 더 받는 JS 파일 수. */
let families: { entries: number; files: number };
/** 진입 청크를 import 하는 청크 수와, 그것을 맨 먼저 import 하지 않는 청크. */
let entryFirst: { chunks: number; late: string[] };
/** ADR-353 Phase 4 — the feature chunks, and those of them in a static import cycle. */
let features: { chunks: number; cyclic: string[] };
/** ADR-353 Phase 3 — 정의 자료 (JSON 파일) 와 전체 자료 청크. */
let definitionData: {
  folders: number;
  files: number;
  scopeGzip: number;
  wholeGzip: number;
  wholeInFirstLoad: boolean;
};
/** ADR-353 G6 — 산출물 사실 (모든 JS 청크 · CSS 파일 · 진입 HTML). */
let artifact: {
  eval: number;
  newFunction: number;
  worker: number;
  variableImport: number;
  hosts: string[];
  /** 진입 HTML 과 CSS 파일이 가리키는 산출물 밖의 자원 (ADR-356 G1). */
  outsideResources: string[];
  /** 런타임이 스스로 싣는 서체와 그 라이선스 원문 (ADR-356 결정 2 · HC8). */
  fonts: string[];
  licenses: string[];
  /** `runtime.json` 과 빌드가 쓴 파일의 차이 (ADR-356 결정 3). */
  runtimeFiles: { listed: number; missing: string[]; extra: string[] };
  /** 사이트 맨 위 기준의 주소 — 런타임 폴더를 옮기면 깨진다 (ADR-356 결정 2). */
  rootAddresses: string[];
  cssFiles: string[];
  cssPreloadChunks: string[];
  /** preload 목록 (`__vite__mapDeps`) 에 든 CSS 파일. */
  cssPreloadFiles: string[];
  /** 부팅 진입 청크가 정적으로 읽는 청크. */
  bootStaticImports: string[];
  /** 부팅 진입 청크가 앱과 나란히 요청하는 청크. */
  bootDynamicImports: string[];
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
    buttonFamily: string[];
    families: typeof families;
    entryFirst: typeof entryFirst;
    features: typeof features;
    definitionData: typeof definitionData;
    artifact: typeof artifact;
  };
  initial = new Set(read.initial);
  later = new Set(read.later);
  buttonFamily = read.buttonFamily;
  families = read.families;
  entryFirst = read.entryFirst;
  features = read.features;
  definitionData = read.definitionData;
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
      // (ADR-352 Phase 2 — 종류표 (`chartKinds.ts`) 와 가리킴 표시 표 (`hoverKinds.ts`) 는 Chart 를 그릴 때 받는다. 새 차트를
      //  만드는 값 (`authoring.ts`) 은 Publish 빌드에 없다.)
      "brushKinds.ts",
      "families/registry.ts",
      "fieldRef.ts",
      "finite.ts",
      "ink.ts",
      "layerModel.ts",
      // (ADR-352 Phase 7-B — 무늬 이름 목록 (0.5 KB). 받을 묶음을 고르는 판정이 읽는다.)
      "markPatterns.ts",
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

  it("새 차트를 만드는 값 (프리셋 · 기본값 · 표본) 은 Publish 빌드에 없다", () => {
    const all = [...initial, ...later];
    expect(
      all.filter((id) =>
        /rendering\/src\/chart\/authoring\.ts|catalog\/chartCreation\.ts/.test(
          id,
        ),
      ),
    ).toEqual([]);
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
 * 기준선 목록에서 늘지 않는다 (오류 문구 링크 · namespace — 실행 코드가 아니다).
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

  it("서체와 라이선스 원문은 Publish 빌드가 스스로 낸다 (ADR-356 결정 2 · HC8)", () => {
    expect(artifact.fonts).toEqual([
      "assets/InterVariable.woff2",
      "assets/MonoplexKR-Regular.woff2",
      "assets/PretendardVariable.woff2",
    ]);
    expect(artifact.licenses).toEqual([
      "Inter-LICENSE.txt",
      "MonoplexKR-LICENSE.txt",
      "Pretendard-LICENSE.txt",
      "THIRD-PARTY-NOTICES.txt",
    ]);
  });

  it("파일 목록 (runtime.json) 이 빌드가 쓴 파일과 같다 — 누락 0 · 남는 것 0 (ADR-356 결정 3)", () => {
    expect(artifact.runtimeFiles.listed).toBeGreaterThan(400);
    expect(artifact.runtimeFiles.missing).toEqual([]);
    expect(artifact.runtimeFiles.extra).toEqual([]);
  });

  it("런타임 안의 주소는 모두 진입 문서나 청크 기준이다 — 폴더를 어느 경로에 올려도 열린다 (ADR-356 결정 2)", () => {
    expect(artifact.rootAddresses).toEqual([]);
  });

  it("HTML · CSS 가 가리키는 외부 자원이 없다 (ADR-356 G1)", () => {
    expect(artifact.outsideResources).toEqual([]);
  });

  it("코드에 글자로 든 원격 host 가 기준선에서 늘지 않는다 — 요청을 내는 host 는 없다", () => {
    // (오류 문구의 링크 · namespace · 주소를 풀 때의 기준 글자다. 서체 · 표본 API 의 host 는 ADR-356 이 없앴다.)
    const BASELINE = [
      "bit.ly",
      "localhost",
      "react.dev",
      "redux-toolkit.js.org",
      "redux.js.org",
      "rolldown.rs",
      "stuk.github.io",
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

  // (앱은 library 와 함께 늘 테마 사다리를 기다린다 — 정의 자료를 설치한 뒤에야 찾으면 첫 화면이 그만큼 늦다)
  it("부팅 청크가 테마 사다리를 앱과 나란히 요청한다", () => {
    expect(artifact.bootDynamicImports).toContain("assets/ladderGenerate");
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
  // ADR-353 Phase 2 보강 — RAC 의 Select · ComboBox 와 그것들이 그리는 것 (ListBox · Popover · Dialog · Menu)
  // 은 모든 문서가 받는 코드가 아니다. core 모듈 하나가 그 state context 를 이름으로 import 하거나 (picker
  // spinner), 컴포넌트 파일의 재수출이 공용 Button 을 끌면 (Toast → Button → Slider · Select) 전부 첫
  // 로드로 돌아온다 — 2026-12-25 실측 790,591 → 734,949 B.
  it("첫 로드에 RAC 의 목록 · overlay 컴포넌트가 없다", () => {
    const rac = [...initial]
      .map(
        (id) =>
          /react-aria-components\/dist\/private\/([A-Za-z]+)\.mjs$/.exec(
            id,
          )?.[1],
      )
      .filter((name): name is string => !!name);
    // (vacuity guard — the core still draws with RAC: Button · Link · Text · Heading …)
    expect(rac).toContain("Button");
    expect(
      rac.filter((name) =>
        [
          "ListBox",
          "Menu",
          "Select",
          "ComboBox",
          "Slider",
          "Popover",
          "Dialog",
          "Toolbar",
        ].includes(name),
      ),
    ).toEqual([]);
    expect(initial.has("packages/shared/src/components/Slider.tsx")).toBe(
      false,
    );
    expect(initial.has("packages/shared/src/components/Button.tsx")).toBe(
      false,
    );
  });

  it("Button 하나짜리 문서가 더 받는 것은 버튼뿐이다 — 다른 family 의 부품 · 그룹의 Toolbar 없음", () => {
    expect(buttonFamily).toContain("packages/shared/src/components/Button.tsx");
    const foreign = buttonFamily.filter(
      (id) =>
        /react-aria-components\/dist\/private\/(?!Button\.mjs|Link\.mjs)/.test(
          id,
        ) ||
        /carousel|passwordVisibility\.components|ActionButtonGroup\.tsx|Toolbar/.test(
          id,
        ),
    );
    expect(foreign).toEqual([]);
    // (2026-12-25: 13 모듈 — 다른 family 의 것이 섞이면 수십으로 는다. family 의 절반 이상이 같이 쓰는
    //  RAC 묶음 `publish-rac-shared` 111 모듈도 여기에 닿으면 안 된다)
    expect(buttonFamily.length).toBeLessThan(30);
  });

  it("family 청크가 잘게 쪼개지지 않는다 — 전체 family 가 더 받는 파일 수 (전체 팔레트의 허용 폭)", () => {
    expect(families.entries).toBe(32);
    // (2026-12-25: 102 파일. `publish-rac-shared` 묶음이 없으면 131 — 1 kB 안 되는 청크 수십 개가 따로
    //  압축돼 전체 팔레트가 받는 JS 가 기준선의 +3 % (ADR-353 결정 1) 를 넘는다)
    expect(families.files).toBeLessThan(115);
  });

  // 진입 청크와 그것이 정적으로 읽는 차트 청크는 서로를 import 한다. 부팅 모듈이 DOM family 를 진입보다
  // 먼저 import 하므로, 차트 청크를 진입보다 먼저 적은 청크 (Chart family) 에서 평가가 시작되면 진입의 모듈
  // 최상위 코드가 비어 있는 export 를 읽는다 — 「f is not iterable」 · 빈 화면 (2026-12-25 Fast 4G · CPU 4 배에서
  // 매번 재현).
  it("진입 청크를 import 하는 청크는 모두 그것을 맨 먼저 import 한다", () => {
    expect(entryFirst.chunks).toBeGreaterThan(100);
    expect(entryFirst.late).toEqual([]);
  });

  it("feature 청크 (unit · 다른 청크와 같이 쓰는 것) 는 정적 import 순환에 없다 (ADR-353 Phase 4)", () => {
    expect(features.chunks).toBeGreaterThan(3);
    expect(features.cyclic).toEqual([]);
  });

  it("rule 표 · origin library 는 첫 로드에 없다 — 문서가 쓰는 자료만 받는다 (ADR-353 Phase 3)", () => {
    for (const module of [
      "packages/shared/src/catalog/generated/componentRulesTable.ts",
      "packages/shared/src/catalog/document/generated/reusableOriginLibrary.ts",
      // (두 이음매의 전체판 — Publish 빌드는 범위판으로 바꿔 묶는다)
      "packages/shared/src/catalog/designSystem/defaultRuleTableSource.ts",
      "packages/shared/src/catalog/document/originLibrarySource.ts",
      // (부팅 힌트 표 — 전체 자료를 받는 문서만 받는다)
      "packages/shared/src/catalog/scope/generated/domFamilyHints.ts",
    ])
      expect(initial.has(module), module).toBe(false);
    for (const module of [
      "packages/shared/src/catalog/scope/scopedRuleTableSource.ts",
      "packages/shared/src/catalog/scope/scopedOriginLibrarySource.ts",
    ])
      expect(initial.has(module), module).toBe(true);
    // (전체 자료는 지금의 모듈 그대로, 첫 로드 밖의 청크다)
    expect(
      later.has("packages/shared/src/catalog/generated/componentRulesTable.ts"),
    ).toBe(true);
    expect(definitionData.wholeInFirstLoad).toBe(false);
    // (생성기는 빌드 때만 돈다 — 산출물에 없다)
    for (const module of [...initial, ...later])
      expect(module).not.toMatch(
        /scope\/(?:buildDefinitionGroups|publishDefinitionData|ruleRowStoredForm)\.ts$/,
      );
  });

  it("정의 자료는 JSON 파일로 나간다 — 표 · 검증 목록 · 공용 바탕 한 파일과 정의별 파일", () => {
    expect(definitionData.folders).toBe(1);
    // (2026-12-25: scope.json + 정의별 365 개)
    expect(definitionData.files).toBeGreaterThan(300);
    // (scope.json 36.2 kB gzip — 표 9.3 · 검증 목록 11.4 · 공용 바탕 15.2. ADR-353 Phase 4 가
    //  binding 을 첫 로드에서 빼며 실행 어휘 · binding type 이름 · 공용 binding 이 여기 더해졌다)
    expect(definitionData.scopeGzip).toBeGreaterThan(15_000);
    expect(definitionData.scopeGzip).toBeLessThan(40_000);
  });

  it("전체 자료 청크의 크기가 앱이 견주는 값 (`WHOLE_DEFINITION_BYTES`) 과 맞는다", () => {
    // (받을 자료가 이 값보다 크면 문서는 전체 자료를 받는다 — 값이 실제 청크와 벌어지면 판정이 틀어진다)
    expect(
      Math.abs(definitionData.wholeGzip - WHOLE_DEFINITION_BYTES) /
        WHOLE_DEFINITION_BYTES,
    ).toBeLessThan(0.15);
  });
});
