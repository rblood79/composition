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

beforeAll(() => {
  const out = execFileSync(
    process.execPath,
    [resolve(BUILDER, "scripts/publish-first-load-modules.mjs")],
    { cwd: BUILDER, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const read = JSON.parse(out) as { initial: string[]; later: string[] };
  initial = new Set(read.initial);
  later = new Set(read.later);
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
    expect(under(initial, "packages/shared/src/components/chart/")).toEqual([
      "drawnTargets.ts",
      "windowTrack.base.ts",
      "windowTrack.components.tsx",
      "windowTrack.runtime.tsx",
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
