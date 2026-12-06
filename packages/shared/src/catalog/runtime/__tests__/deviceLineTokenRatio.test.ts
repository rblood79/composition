/**
 * 다른 단계의 줄 높이 토큰 (Codex 종료 리뷰 5회째 — 사용자 「진행」 2026-12-06): 글자 크기와 다른 단계의
 * `{typography.<L>--line-height}` 를 쓴 글자는 비율 (줄 px ÷ 글자 px) 이다 — Canvas 는 비율을 물려준다. 터치
 * 벌에서 그 비율은 토큰의 터치 줄 ÷ 터치 글자여야 하므로, DOM 은 두 비율을 기기 표시
 * (`--catalog-token-size-device-touch`, 데스크톱 0 · 터치 1) 로 고르는 숫자를 쓴다.
 * oracle: 모든 글자 단계 × 줄 단계에서 식의 터치 값 = 테마 터치 변수의 L ÷ F (기본 테마 · 글자 크기와 줄을
 * 직접 고친 테마).
 */
import { afterEach, describe, expect, it } from "vitest";
import { TYPOGRAPHY_STEPS } from "@composition/rendering";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
  type ThemeDefinition,
} from "@composition/shared";
import { resolveThemeSnapshot } from "../resolveThemeSnapshot";
import { installThemeMaps } from "../themeMaps";
import { catalogDeviceLineTokenRatioCss } from "../deviceTypography";

const SEED = {
  fontFamily: "Pretendard",
  fontSize: 16,
  lineHeight: 1.5,
} as never;
const STEPS = Object.keys(TYPOGRAPHY_STEPS).filter((key) => key !== "text-md");

/** `calc(a / b + (c / d - a / b) * var(--catalog-token-size-device-touch))` at a flag value. */
function evaluate(css: string, flag: number): number {
  const body = css
    .replace(/^calc\((.*)\)$/, "$1")
    .replace("var(--catalog-token-size-device-touch)", String(flag));
  return Function(`return (${body});`)() as number;
}

function touchPx(snapshot: ReturnType<typeof resolveThemeSnapshot>, name: string): number {
  const value = snapshot.touchCssVars.find((v) => v.name === `--catalog-token-${name}`)?.value;
  expect([name, value]).toEqual([name, expect.any(String)]);
  return parseFloat(value!);
}
function touchLineRatio(
  snapshot: ReturnType<typeof resolveThemeSnapshot>,
  name: string,
): number {
  const value = snapshot.touchCssVars.find(
    (v) => v.name === `--catalog-token-${name}--line-height`,
  )!.value;
  return evaluate(value.startsWith("calc(") ? value : `calc(${value})`, 1);
}

afterEach(() => installThemeMaps(null));

describe("catalogDeviceLineTokenRatioCss", () => {
  const themes: Record<string, ThemeDefinition["tokens"]> = {
    default: {},
    override: {
      "typography.text-sm": { type: "number", value: 15, source: "spec-token" },
      "typography.text-lg--line-height": { type: "number", value: 30, source: "spec-token" },
    },
  };
  it.each(Object.entries(themes))(
    "%s theme: every size step × line step — desktop = the record's ratio, touch = the touch vars' L ÷ F",
    (_label, tokens) => {
      const snapshot = resolveThemeSnapshot(
        createThemeDefinition("t", "T", DEFAULT_THEME_PRESET, tokens),
        { baseTypographySeed: SEED },
      );
      installThemeMaps(snapshot);
      const wrong: string[] = [];
      for (const font of STEPS)
        for (const line of STEPS) {
          if (font === line) continue;
          const fontPx = Number(snapshot.typography[font]);
          const linePx = Number(snapshot.typography[`${line}--line-height`]);
          const css = catalogDeviceLineTokenRatioCss(line, fontPx, font);
          const desktop = linePx / fontPx;
          const touch =
            (touchLineRatio(snapshot, line) * touchPx(snapshot, line)) /
            touchPx(snapshot, font);
          if (css === undefined) {
            // (No switch when both sets give the same ratio.)
            if (Math.abs(desktop - touch) > 1e-9) wrong.push(`${font} × ${line}: none`);
            continue;
          }
          if (Math.abs(evaluate(css, 0) - desktop) > 1e-9 || Math.abs(evaluate(css, 1) - touch) > 1e-9)
            wrong.push(`${font} × ${line}: ${evaluate(css, 0)} · ${evaluate(css, 1)} ≠ ${desktop} · ${touch}`);
        }
      expect(wrong).toEqual([]);
    },
  );

  it("a literal px size (no size token) keeps its px at touch — the line's touch px over it", () => {
    const snapshot = resolveThemeSnapshot(
      createThemeDefinition("t", "T", DEFAULT_THEME_PRESET, {}),
      { baseTypographySeed: SEED },
    );
    installThemeMaps(snapshot);
    expect(catalogDeviceLineTokenRatioCss("text-lg", 15, undefined)).toBe(
      "calc(22 / 15 + (26 / 15 - 22 / 15) * var(--catalog-token-size-device-touch))",
    );
  });

  it("without an installed theme there is no touch table — no switch", () => {
    installThemeMaps(null);
    expect(catalogDeviceLineTokenRatioCss("text-lg", 14, "text-sm")).toBeUndefined();
  });
});
