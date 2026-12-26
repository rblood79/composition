/**
 * 차트 종류표와 생성 자료의 경계 (ADR-352 Phase 2 · ADR-353 크기 한도) — 그리는 쪽이 `authoring.ts` 의 이름을 하나라도
 * 읽으면 프리셋 · 기본값 · 검색어 · 표본이 Publish 에 다시 실린다.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as authoring from "../authoring";
import { CHART_KINDS, chartKindOf } from "../chartKinds";

const PACKAGES = resolve(import.meta.dirname, "../../../..");
const SOURCES = ["rendering/src", "shared/src"].map((p) => join(PACKAGES, p));
/** 새 차트를 만들거나 패널에서 프리셋을 고르는 코드 — Publish 가 받지 않는다. */
const CREATION = [
  "rendering/src/chart/authoring.ts",
  "shared/src/catalog/chartCreation.ts",
];

const files = SOURCES.flatMap((root) =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|__tests__/.test(f))
    .map((f) => join(root, f)),
);

describe("차트 종류표 — 읽는 쪽은 생성 자료를 받지 않는다", () => {
  it("생성 자료의 이름은 생성 파일에만 있다", () => {
    const names = new RegExp(`\\b(${Object.keys(authoring).join("|")})\\b`);
    const readers = files
      .filter((file) => {
        const code = readFileSync(file, "utf8").replace(
          /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
          "",
        );
        return names.test(code);
      })
      .map((file) => relative(PACKAGES, file));
    expect(readers.sort()).toEqual([...CREATION].sort());
  });

  it("종류마다 첫 생성 행과 이름 · 옵션이 같다", () => {
    expect(authoring.CHART_TYPE_DESCRIPTORS.map((d) => d.chartType)).toEqual(
      CHART_KINDS.map((k) => k.chartType),
    );
    for (const d of authoring.CHART_TYPE_DESCRIPTORS)
      expect(chartKindOf(d.chartType)).toMatchObject({
        label: d.label,
        options: d.options,
      });
    expect(chartKindOf("no-such-kind").chartType).toBe("bar");
  });
});
