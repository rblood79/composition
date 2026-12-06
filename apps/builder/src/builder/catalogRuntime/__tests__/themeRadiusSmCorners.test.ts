/**
 * 테마 Radius 를 따르는 `sm` 모서리 (사용자 결정 2026-12-06): EventCalendar 일정 칩 · ResizableHandle 손잡이 ·
 * Gantt 작업 막대는 S2 에 대응 부품이 없어 4px 고정이었다 — 셋 다 테마 Radius 의 `sm` 단 (기본 4) 이다.
 * DOM 은 `var(--catalog-token-radius-sm)`, Canvas 는 설치된 테마의 `{radius.sm}` px.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "@composition/shared";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../fonts/customFonts";
import { resolveThemeSnapshot } from "../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import {
  catalogRadiusPx,
  catalogRadiusVar,
} from "../../../../../../packages/shared/src/catalog/rule/themeRadius";
import { catalogResizableHandleShapes } from "../ruleShapes";

const GENERATED = resolve(
  __dirname,
  "../../../../../../packages/shared/src/components/styles/generated",
);
const block = (file: string, selector: string) => {
  const css = readFileSync(resolve(GENERATED, file), "utf8");
  const at = css.indexOf(`${selector} {`);
  expect(at).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf("}", at));
};
const installRadius = (radiusScale: "md" | "lg") =>
  installThemeMaps(
    resolveThemeSnapshot(
      createThemeDefinition("r", "R", { ...DEFAULT_THEME_PRESET, radiusScale }),
      { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY },
    ),
  );

afterEach(() => installThemeMaps(null));

describe("테마 Radius 의 sm 단 — 칩 · 손잡이 · 막대", () => {
  it("Canvas 값 = 설치된 테마의 sm (기본 4 · lg 배율 6), DOM = var(--catalog-token-radius-sm)", () => {
    expect(catalogRadiusPx("sm")).toBe(4);
    installRadius("lg");
    expect(catalogRadiusPx("sm")).toBe(6);
    expect(catalogRadiusVar("sm")).toBe("var(--catalog-token-radius-sm)");
  });

  it("생성 시트: EventCalendar 일정 칩 · ResizableHandle 손잡이가 테마 sm 변수", () => {
    expect(
      block(
        "ResizableHandle.css",
        ".react-aria-ResizableHandle > .resizable-grip",
      ),
    ).toContain("border-radius: var(--catalog-token-radius-sm);");
    const calendar = readFileSync(
      resolve(GENERATED, "EventCalendarView.css"),
      "utf8",
    );
    expect(calendar).not.toMatch(/border-radius: 4px/);
    expect(calendar).toContain("border-radius: var(--catalog-token-radius-sm);");
  });

  it("Canvas 손잡이: 테마 Radius lg 에서 6", () => {
    installRadius("lg");
    const grip = catalogResizableHandleShapes({
      type: "ResizableHandle",
      node: {
        props: { withHandle: true },
        derivedProps: { _resizableHandleAxis: "row" },
      } as never,
      rect: { width: 12, height: 200 } as never,
    }).find((shape) => shape.type === "roundRect") as
      { radius: number } | undefined;
    expect(grip?.radius).toBe(6);
  });
});
