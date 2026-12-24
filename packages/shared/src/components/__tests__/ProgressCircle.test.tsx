import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ProgressCircle } from "../ProgressCircle";
import { resolveComponentRule } from "../../catalog/resolvers/resolveComponentRule";
import { colorTokenToCss } from "../../catalog/resolvers/colorTokenToCss";
import { toRacProps } from "../../catalog/outputs/toRacProps";
import { progressCircleBinding } from "../../catalog/bindings/ProgressCircle.binding";
import { paintAt } from "../../catalog/rule/rulePaintTree";

/**
 * ADR-912 진로 1번 ProgressCircle proof slice (value-fill internal leaf catalog 발효, 2026-06-06).
 *
 * **track/indicator 색 = rule + {color.accent}(DOM/Skia 대칭)**: track stroke 를
 *   resolveComponentRule("ProgressCircle").variants.default.paint.backgroundColor 의 기본 값(TokenRef) → colorTokenToCss,
 *   indicator stroke 를 {color.accent}(spec PROGRESSCIRCLE_FILL_COLORS / Skia escape value_fill_arc 와
 *   동일 source)로 적용. Skia escape 가 같은 두 색을 읽으므로 시각 대칭.
 *
 * **value 비례 호**: S2 처럼 `pathLength` 100 의 circle — stroke-dashoffset = 100 - value%.
 *   Skia escape 는 arc sweepAngle = (value/100)*360 — 같은 비율. RTL/jsdom 없이 react-dom/server
 *   renderToStaticMarkup 으로 정적 출력 직접 검사.
 */

/** SVG indicator circle(2번째 circle, stroke-dashoffset 보유)의 stroke 색 추출. */
function indicatorStroke(html: string): string | null {
  // indicator circle 은 stroke-dasharray 를 가진 circle.
  const m = html.match(/<circle[^>]*stroke-dasharray[^>]*>/);
  if (!m) return null;
  const s = m[0].match(/stroke="([^"]+)"/);
  return s ? s[1] : null;
}

/** SVG track circle(1번째 circle, stroke-dasharray 없음)의 stroke 색 추출. */
function trackStroke(html: string): string | null {
  const first = html.match(/<circle[^>]*>/);
  if (!first) return null;
  const s = first[0].match(/stroke="([^"]+)"/);
  return s ? s[1] : null;
}

describe("ProgressCircle — track/indicator 색 = rule (DOM/Skia 대칭)", () => {
  it("track stroke = rule fill default base ({color.neutral-subtle} → var(--bg-muted))", () => {
    const html = renderToStaticMarkup(<ProgressCircle value={50} />);
    const rule = resolveComponentRule("ProgressCircle");
    const expected = colorTokenToCss(
      paintAt(rule?.variants?.default?.paint.backgroundColor),
      "var(--bg-muted)",
    );
    expect(trackStroke(html)).toBe(expected);
    expect(trackStroke(html)).toBe("var(--bg-muted)");
  });

  it("indicator stroke = {color.accent} → var(--accent) (spec/Skia escape 와 동일 source)", () => {
    const html = renderToStaticMarkup(<ProgressCircle value={50} />);
    expect(indicatorStroke(html)).toBe("var(--accent)");
  });

  it("rule 에 indicator 색 필드 없음 — track 만 fill base, indicator 는 {color.accent} 고정", () => {
    const rule = resolveComponentRule("ProgressCircle");
    const variant = rule?.variants?.default;
    // track = 칠 트리의 기본 배경, indicator 별도 필드 미존재 → {color.accent}(spec PROGRESSCIRCLE_FILL_COLORS)
    expect(paintAt(variant?.paint.backgroundColor)).toBe(
      "{color.neutral-subtle}",
    );
  });
});

describe("ProgressCircle — value 비례 호 + indeterminate", () => {
  it("value 0 → indicator circle 없음 (track 만)", () => {
    const html = renderToStaticMarkup(<ProgressCircle value={0} />);
    expect(html).not.toContain("stroke-dasharray");
    expect(html).toContain("<circle"); // track 은 존재
  });

  it("value 75 → indicator circle 존재 (stroke-dashoffset 비례)", () => {
    const html = renderToStaticMarkup(<ProgressCircle value={75} />);
    expect(html).toContain("stroke-dasharray");
    expect(html).toContain("stroke-dashoffset");
    // S2 `ProgressCircle.tsx`: pathLength 100 · dasharray "100 200" · offset = 100 - percentage.
    expect(html).toContain('pathLength="100"');
    expect(html).toContain('stroke-dasharray="100 200"');
    expect(html).toContain('stroke-dashoffset="25"');
  });

  it("isIndeterminate → 270° 정적 indicator 호 (Skia value_fill_arc 와 같은 호 — 2026-10-14 Button pending)", () => {
    // 전에는 track 만 그려 Skia (270° 호) 와 갈렸다 — CSS 애니메이션은 없었다.
    const html = renderToStaticMarkup(
      <ProgressCircle value={50} isIndeterminate />,
    );
    expect(html).toContain("data-indeterminate-arc");
    expect(html).toContain('stroke-dashoffset="25"');
    // aria-valuenow 없음 (indeterminate)
    expect(html).not.toContain("aria-valuenow");
  });
});

describe("ProgressCircle — size → 지름 (rule height) + 선 굵기 (rule indicator.strokeWidth) — S2", () => {
  // S2 `ProgressCircle.tsx`: 지름 S 16 · M 32 · L 64 (`size()` — 터치 × 1.25), 선 S 2 · M 3 · L 4 (`pxToRem` — 터치 불변).
  //   원은 상자 비율 (r = calc(50% - 굵기/2)) 이라 viewBox 가 없다 — 상자가 커져도 선 굵기는 그대로.
  it.each([
    ["S", 16, 2],
    ["M", 32, 3],
    ["L", 64, 4],
  ] as const)("size %s → 지름 %ipx 식 · 선 %i", (size, diameter, sw) => {
    const html = renderToStaticMarkup(
      <ProgressCircle size={size} value={50} />,
    );
    expect(html).toContain(`* ${diameter} / 1)`);
    expect(html).toContain(`stroke-width="${sw}"`);
    // 반지름은 CSS `r` 로 준다 — SVG 속성 `r="calc(…)"` 는 WebKit 이 console 오류를 낸다 (그리기는 한다).
    expect(html).toContain(`style="r:calc(50% - ${sw / 2}px)`);
    expect(html).not.toContain('r="calc(');
    expect(html).not.toContain("viewBox");
  });
});

/**
 * cutover DOM 경로 회귀 — toRacProps 경유 (StatusLight/Avatar slice 2026-06-06 버그 선례 방지).
 *
 * **Why**: catalog 의 size kind 는 기본 data-attr 라우팅(`data-size`)이라, 그대로 두면 ProgressCircle.tsx
 * 의 size prop 이 undefined → 항상 default(md, 32px) 고정. binding `propPassthrough: ["size"]` 로 prop
 * 통과시켜 해소. value(number)/isIndeterminate(boolean)는 DATA_ATTR_KINDS 가 아니라 기본 React prop 통과.
 * 직접 prop 호출 test 는 이 통합 갭을 못 잡으므로 cutover 경로(toRacProps → spread)를 그대로 재현해 고정한다.
 */
describe("ProgressCircle — cutover DOM 경로 (toRacProps propPassthrough)", () => {
  function cutoverHtml(props: Record<string, unknown>) {
    const node = { id: "x", type: "ProgressCircle", props };
    const rest = toRacProps(node as never, progressCircleBinding);
    return renderToStaticMarkup(
      <ProgressCircle {...(rest as Record<string, never>)} />,
    );
  }

  it("toRacProps 가 size 를 prop + data-size 둘 다 emit (propPassthrough)", () => {
    const node = { id: "x", type: "ProgressCircle", props: { size: "L" } };
    const racProps = toRacProps(node as never, progressCircleBinding);
    expect(racProps.size).toBe("L"); // ← prop (회귀 방지 핵심)
    expect(racProps["data-size"]).toBe("L"); // ← data-* 도 보존
  });

  it("toRacProps 가 value 를 React prop 으로 통과 (number kind, data-attr 아님)", () => {
    const node = {
      id: "x",
      type: "ProgressCircle",
      props: { value: 60 },
    };
    const racProps = toRacProps(node as never, progressCircleBinding);
    expect(racProps.value).toBe(60); // React prop
    expect(racProps["data-value"]).toBeUndefined(); // data-attr 아님
  });

  it("cutover 경로에서 size 변경이 지름에 반영 (lg → 64px, default 32px 고정 아님)", () => {
    expect(cutoverHtml({ size: "L", value: 50 })).toContain("* 64 / 1)");
    // 버그였다면 size prop undefined → 항상 32px
    expect(cutoverHtml({ size: "L", value: 50 })).not.toContain("* 32 / 1)");
  });

  it("cutover 경로에서 value 변경이 indicator 에 반영", () => {
    const html = cutoverHtml({ size: "M", value: 75 });
    expect(html).toContain("stroke-dashoffset");
  });
});

/**
 * design-data 감사 §2-F "over background" (2026-08-21) — staticColor DOM leg.
 * S2 1.8.0 `ProgressCircle` (2026-10-10 사용자 「ProgressCircle 도 S2와 동일하게」): track =
 * static 색 0.17 (`transparent-overlay-300`) / indicator = 0.94 (`-900`) — Skia value_fill_arc 동일 상수.
 */
describe("ProgressCircle — staticColor over background (§2-F, 2026-08-21)", () => {
  function cutoverHtml(props: Record<string, unknown>) {
    const node = { id: "x", type: "ProgressCircle", props };
    const rest = toRacProps(node as never, progressCircleBinding);
    return renderToStaticMarkup(
      <ProgressCircle {...(rest as Record<string, never>)} />,
    );
  }

  it.each([
    ["white", "255 255 255"],
    ["black", "0 0 0"],
  ])("%s → track 0.17 + indicator 0.94 (S2)", (staticColor, rgb) => {
    const html = cutoverHtml({ value: 50, staticColor });
    expect(html).toContain(`rgb(${rgb} / 0.17)`);
    expect(html).toContain(`rgb(${rgb} / 0.94)`);
  });

  it("auto/미지정 → variant 경로 유지 (static 색 없음)", () => {
    const html = cutoverHtml({ value: 50, staticColor: "auto" });
    expect(html).not.toContain("/ 0.17)");
    expect(html).not.toContain("/ 0.94)");
  });

  /**
   * `role="progressbar"` 는 접근 가능한 이름이 필수인데 이 컴포넌트에는 보이는 label 이 없다.
   * 예전에는 `aria-label` 이 타입에 없어 호출부가 넘기면 TS 오류였고 (런타임은 통과시켰다),
   * 그래서 이름 없는 progressbar 가 나갔다 — ADR-205 후속 (2026-09-05).
   */
  it("aria-label 이 root progressbar 에 실린다", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProgressCircle, {
        value: 50,
        "aria-label": "업로드",
      }),
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="업로드"');
  });

  it("aria-labelledby 도 같이 실린다 (이름 참조 형태)", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProgressCircle, {
        value: 50,
        "aria-labelledby": "title-1",
      }),
    );
    expect(html).toContain('aria-labelledby="title-1"');
  });

  it("binding propPassthrough 로 staticColor 가 React prop + data-static-color 둘 다 emit", () => {
    const node = {
      id: "x",
      type: "ProgressCircle",
      props: { staticColor: "black" },
    };
    const racProps = toRacProps(node as never, progressCircleBinding);
    expect(racProps.staticColor).toBe("black");
    expect(racProps["data-static-color"]).toBe("black");
  });
});
