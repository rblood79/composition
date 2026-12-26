/**
 * S2 체크리스트 §4.1 Chart (2026-11-22) — S2 에는 Chart 가 없어 글자 단계와 Tooltip 값만 따른다:
 *   - hover 툴팁의 모서리 · 여백 · 글자는 S2 Tooltip (`Tooltip.tsx` — `borderRadius: 'default'` 8 ·
 *     `paddingX: 'edge-to-text'` (control S 높이 × 3/8) · `paddingY: centerPadding()` · `font: 'ui-sm'`) 값을
 *     rule `chart` 채널에 두고 생성 CSS 변수로 DOM 툴팁 셋 (막대 · scatter · family) 이 같이 읽는다;
 *   - 축 글자 11 은 리터럴이 아니라 글자 토큰 (`{typography.text-2xs}` — S2 `ui-xs` 단계 −2, desktop 11 ·
 *     터치 13) 이고, 장면 계산 (`resolveChartMetrics`) 이 그 토큰을 숫자로 풀어 두 consumer 에 준다.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveChartMetrics, typography } from "@composition/rendering";
import { COMPONENT_RULES_TABLE } from "../../../../../../packages/shared/src/catalog/generated/componentRulesTable";
import { CHART_TOOLTIP_SURFACE } from "../../../../../../packages/shared/src/components/chart/chartInteraction";

const REPO = resolve(__dirname, "../../../../../..");
const read = (path: string) => readFileSync(resolve(REPO, path), "utf8");
const chart = COMPONENT_RULES_TABLE.Chart!.chart!;

describe("S2 §4.1 Chart — 툴팁 값 = S2 Tooltip", () => {
  it("S2 Tooltip 의 모서리 · 여백 · 글자 식이 설치본 그대로다", () => {
    const s2 = read(
      "apps/builder/node_modules/@react-spectrum/s2/src/Tooltip.tsx",
    );
    expect(s2).toMatch(
      /borderRadius: 'default',\s*paddingX: 'edge-to-text',\s*paddingY: centerPadding\(\)/,
    );
    expect(s2).toMatch(
      /minHeight: 24,\s*boxSizing: 'border-box',\s*font: 'ui-sm'/,
    );
  });

  it("rule chart 채널이 툴팁 모서리 · 여백 · 글자를 토큰으로 갖는다", () => {
    expect(chart.tooltipRadius).toBe("{radius.md}");
    expect(chart.tooltipPaddingX).toBe("{length.size.height.S*3/8}");
    expect(chart.tooltipPaddingY).toBe(
      "{length.size.height.S*1/2+typography.text-xs--line-height*-1/2}",
    );
    expect(chart.tooltipFontSize).toBe("{typography.text-xs}");
    expect(chart.tooltipLineHeight).toBe("{typography.text-xs--line-height}");
  });

  it("생성 Chart.css 가 툴팁 변수를 catalog 토큰으로 낸다", () => {
    const css = read(
      "packages/shared/src/components/styles/generated/Chart.css",
    );
    expect(css).toContain(
      "--chart-tooltip-radius: var(--catalog-token-radius-md);",
    );
    expect(css).toContain(
      "--chart-tooltip-padding: calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2) calc(var(--catalog-token-size-height-S) * 3 / 8);",
    );
    expect(css).toContain(
      "--chart-tooltip-font-size: var(--catalog-token-text-xs);",
    );
    expect(css).toContain(
      "--chart-tooltip-line-height: var(--catalog-token-text-xs--line-height);",
    );
  });

  it("DOM 툴팁 셋이 같은 표면 style 하나를 읽는다 (리터럴 모서리 · 여백 · 글자 없음)", () => {
    expect(CHART_TOOLTIP_SURFACE).toMatchObject({
      borderRadius: "var(--chart-tooltip-radius)",
      padding: "var(--chart-tooltip-padding)",
      fontSize: "var(--chart-tooltip-font-size)",
      lineHeight: "var(--chart-tooltip-line-height)",
    });
    const recharts = read(
      "packages/shared/src/components/chart/RechartsChart.tsx",
    );
    const family = read(
      "packages/shared/src/components/chart/FamilySceneHost.tsx",
    );
    // 2026-11-30 — 셋 다 공용 `ChartTooltip` (표면 · 제목 · 색 띠 · 줄 수 상한) 을 그린다.
    const shared = read(
      "packages/shared/src/components/chart/chartInteraction.tsx",
    );
    expect(shared.match(/\.\.\.CHART_TOOLTIP_SURFACE/g)?.length).toBe(1);
    // ADR-327 Phase 2 — 두 host 가 공용 대상 툴팁 (`ChartTargetTooltip` — 안에서 `ChartTooltip` 하나) 을 그린다.
    const targets = read(
      "packages/shared/src/components/chart/chartTargets.tsx",
    );
    expect(targets.match(/<ChartTooltip\b/g)?.length).toBe(1);
    for (const source of [recharts, family]) {
      expect(source.match(/<ChartTooltip\b/g)).toBeNull();
      // ADR-352 Phase 2 — 입구 하나 (`ChartHoverTooltip` — 기본 툴팁 또는 상세 chunk 의 `ChartDetailTooltip`, 둘 다 공용
      //   `ChartTooltip`).
      expect(source.match(/<ChartHoverTooltip\b/g)?.length).toBe(1);
      expect(source.match(/<ChartTargetTooltip\b/g)).toBeNull();
    }
    expect(
      read("packages/shared/src/components/chart/ChartDetail.tsx").match(
        /<ChartTooltip\b/g,
      )?.length,
    ).toBe(1);
    for (const source of [recharts, family])
      expect(source).not.toMatch(/react-aria-Chart-tooltip/);
    for (const source of [recharts, family]) {
      expect(source).not.toMatch(/borderRadius: 6,/);
      expect(source).not.toMatch(/padding: "6px 8px"/);
    }
  });
});

describe("reaviz 대조 6차 (2026-11-30) — 툴팁 제목 · 범례 글자", () => {
  it("툴팁 제목은 값 줄보다 한 단계 큰 글자 토큰이고 생성 CSS 가 변수로 낸다", () => {
    expect(chart.tooltipTitleFontSize).toBe("{typography.text-sm}");
    expect(chart.tooltipTitleLineHeight).toBe(
      "{typography.text-sm--line-height}",
    );
    const css = read(
      "packages/shared/src/components/styles/generated/Chart.css",
    );
    expect(css).toContain(
      "--chart-tooltip-title-font-size: var(--catalog-token-text-sm);",
    );
    expect(css).toContain(
      "--chart-tooltip-title-line-height: var(--catalog-token-text-sm--line-height);",
    );
  });

  it("범례 글자는 축 글자보다 한 단계 큰 토큰 — 장면 계산은 그 px 를 쓴다", () => {
    expect(chart.metrics?.legendFontSize).toBe("{typography.text-xs}");
    expect(typography["text-xs"]).toBe(12);
    expect(resolveChartMetrics(chart).legendFontSize).toBe(12);
  });
});

describe("S2 §4.1 Chart — 축 글자 = 글자 토큰", () => {
  it("rule metrics 의 글자는 토큰이고 장면 계산은 그 토큰의 px 를 쓴다", () => {
    expect(chart.metrics?.fontSize).toBe("{typography.text-2xs}");
    expect(typography["text-2xs"]).toBe(11);
    expect(resolveChartMetrics(chart).fontSize).toBe(11);
  });
});

// ADR-352 Phase 1-C — 사용자 결정 2026-12-25 「오버시 하단의 axis — shadcn 과 같게」. 참조 배지 (`bkm-hov-pill-box`) 는
//   높이 32 · 여백 4 / 16 · 그림자 `shadow-lg` 다 — 값은 테마 토큰으로 싣는다.
describe("ADR-352 Chart — 범주 배지의 표면", () => {
  it("그림자 · 위아래 여백을 토큰으로 갖고 생성 CSS 가 변수로 낸다", () => {
    expect(chart.pillShadow).toBe("{shadow.lg}");
    expect(chart.pillPaddingY).toBe("{length.size.height.M*1/8}");
    expect(chart.pillPaddingX).toBe("{length.size.height.M*1/2}");
    const css = read(
      "packages/shared/src/components/styles/generated/Chart.css",
    );
    expect(css).toContain("--chart-pill-shadow: var(--shadow-lg);");
    expect(css).toContain(
      "--chart-pill-padding-y: calc(var(--catalog-token-size-height-M) * 1 / 8);",
    );
  });

  // 독립 확인 2026-12-25 — 다크 테마에서 막대 값 끝 점의 테두리가 흰색이었다 (점 고리 색 `halo` = 흰색 고정). 참조는
  //   차트 바탕색이다 — 차트 variant 의 바탕과 같은 토큰을 변수로 낸다.
  it("막대 값 끝 점의 테두리 색 = 차트 바탕 토큰", () => {
    const background = COMPONENT_RULES_TABLE.Chart!.variants!.default!.paint!
      .backgroundColor as { default: string };
    expect(chart.spotlightRing).toBe(background.default);
    expect(
      read("packages/shared/src/components/styles/generated/Chart.css"),
    ).toContain("--chart-spotlight-ring: var(--bg-overlay);");
  });
});
