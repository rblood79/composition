/**
 * 그림자 문자열 → Skia 효과 — Chrome 과 같은 해석.
 *
 * Why (2026-12-28): blur 를 2.355 로 나눠 Canvas 그림자가 Preview 보다 약 15% 선명했고, 색이 이름 ·
 * `oklch()` · 생략이면 검정이었다 (`oklch` 는 안의 숫자를 거리로도 읽었다).
 */
import { describe, expect, it } from "vitest";
import type { DropShadowEffect } from "../../skia/types";
import { buildSkiaEffects, parseBoxShadowEffects } from "../styleConverter";

const filterShadow = (filter: string, color?: string) =>
  buildSkiaEffects({ filter }, color).effects![0] as DropShadowEffect;
const bytes = (effect: DropShadowEffect) =>
  Array.from(effect.color).map((v, i) =>
    i < 3 ? Math.round(v * 255) : Math.round(v * 100) / 100,
  );

describe("box-shadow", () => {
  it("sigma 는 blur 의 절반이다 (CSS Backgrounds 3 · Blink BlurRadiusToStdDev)", () => {
    const [effect] = parseBoxShadowEffects("0 4px 12px 2px rgba(0,0,0,0.5)");
    expect(effect).toMatchObject({
      dx: 0,
      dy: 4,
      sigmaX: 6,
      sigmaY: 6,
      spread: 2,
    });
  });

  it("색을 이름 · oklch · 앞자리로 써도 읽고, 그 안의 숫자를 거리로 읽지 않는다", () => {
    const [named] = parseBoxShadowEffects("red 1px 2px 4px");
    expect(named).toMatchObject({ dx: 1, dy: 2, sigmaX: 2, spread: 0 });
    expect(bytes(named!)).toEqual([255, 0, 0, 1]);
    const [oklch] = parseBoxShadowEffects(
      "oklch(55.1% 0.027 264.364 / 50%) 1px 2px 4px",
    );
    expect(oklch).toMatchObject({ dx: 1, dy: 2, sigmaX: 2, spread: 0 });
    expect(bytes(oklch!)).toEqual([0x6a, 0x72, 0x82, 0.5]);
  });

  it("괄호 안 쉼표로 층을 나누지 않는다", () => {
    const layers = parseBoxShadowEffects(
      "0 1px 2px color-mix(in srgb, rgb(255, 0, 0) 50%, rgb(0, 0, 255)), inset 0 0 4px #fff",
    );
    expect(layers).toHaveLength(2);
    expect(bytes(layers[0]!)).toEqual([128, 0, 128, 1]);
    expect(layers[1]).toMatchObject({ inner: true, sigmaX: 2 });
  });

  it("색 생략 · currentColor 는 글자색이다", () => {
    for (const raw of ["0 2px 4px", "0 2px 4px currentColor"])
      expect(bytes(parseBoxShadowEffects(raw, "#336699")[0]!)).toEqual([
        0x33, 0x66, 0x99, 1,
      ]);
  });

  it("그림자가 아닌 값은 버린다", () => {
    for (const raw of ["none", "", "var(--shadow-md)", "2px", "0 1px red blue"])
      expect(parseBoxShadowEffects(raw)).toEqual([]);
  });
});

describe("filter: drop-shadow()", () => {
  it("셋째 값이 표준편차 자체다 (Filter Effects 1) — 괄호가 든 색도 읽는다", () => {
    const effect = filterShadow(
      "drop-shadow(1px 4px 8px rgba(255, 0, 0, 0.5))",
    );
    expect(effect).toMatchObject({
      dx: 1,
      dy: 4,
      sigmaX: 8,
      sigmaY: 8,
      inner: false,
    });
    expect(bytes(effect)).toEqual([255, 0, 0, 0.5]);
  });

  it("색 생략은 글자색이고, 뒤따르는 함수도 이어서 읽는다", () => {
    const effects = buildSkiaEffects(
      { filter: "drop-shadow(0 1px 2px) blur(3px)" },
      "#336699",
    ).effects!;
    expect(bytes(effects[0] as DropShadowEffect)).toEqual([
      0x33, 0x66, 0x99, 1,
    ]);
    expect(effects[1]).toEqual({ type: "layer-blur", sigma: 3 });
  });
});
