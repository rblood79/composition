/**
 * 나눠 받는 부품은 `chunkLazy` (`packages/shared/src/chunk`) 로만 만든다. React 의 `lazy` 를 그대로 쓰면 파일 하나를 받지
 * 못한 것이 뿌리까지 올라가 Builder · Preview · Publish 화면 전체가 사라진다 (2026-12-30 production 재현).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../../../..");
const SOURCES = [
  "apps/builder/src",
  "apps/publish/src",
  "packages/shared/src",
  "packages/rendering/src",
];
/** 자기 실패 경계를 가진 곳 — 그 밖의 추가는 `chunkLazy` 로. */
const OWN_BOUNDARY = [
  "packages/shared/src/chunk/chunkLazy.tsx",
  // 패널 전체 — 실패 문구 · 새로고침 복구 (ADR-242 HC4)
  "apps/builder/src/builder/panels/core/lazyPanel.runtime.tsx",
  // 코드 편집기 — 렌더 오류까지 읽기 전용 코드로 받는다 (`EditorBoundary`)
  "apps/builder/src/builder/panels/codeView/CatalogCodeViewPanel.tsx",
];

const usesReactLazy = (source: string) =>
  /\bReact\.lazy\b/.test(source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")) ||
  /import\s+(?!type\b)[^;]*?\{[^}]*\blazy\b[^}]*\}\s*from\s*"react"/.test(
    source,
  );

describe("chunkLazy 만 쓴다", () => {
  it("판정식 — React 의 lazy 만 잡고 같은 이름의 지역 함수는 지나친다", () => {
    expect(usesReactLazy('import { lazy, memo } from "react";')).toBe(true);
    expect(usesReactLazy('import React, {\n  lazy,\n} from "react";')).toBe(
      true,
    );
    expect(usesReactLazy("const A = React.lazy(() => x);")).toBe(true);
    expect(usesReactLazy("function lazy(walk) {} lazy(() => 1);")).toBe(false);
    expect(usesReactLazy("/** `React.lazy` */")).toBe(false);
  });

  it("React 의 lazy 를 직접 쓰는 파일은 목록과 같다", () => {
    const found = SOURCES.flatMap((dir) =>
      readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })
        .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
        .map((file) => join(ROOT, dir, file))
        .filter((file) => usesReactLazy(readFileSync(file, "utf8")))
        .map((file) => relative(ROOT, file)),
    );
    expect(found.sort()).toEqual([...OWN_BOUNDARY].sort());
  });
});
