/**
 * ADR-352 Phase 7 — 장면 하나를 작은 그림으로 (프리셋 고르기). 그리기는 Preview 와 같은 함수이고, 색 변수는 문서 테마의
 * 값으로 이 자리에 준다 — 차트 변수는 사용자 컴포넌트 상자 안에서만 정의되고 빌더 문서는 그 시트를 싣지 않는다
 * (견본과 같은 길: `useChartPaletteChoices`).
 */
import { useMemo, type CSSProperties } from "react";
import {
  CHART_OTHERS_FALLBACK_TOKEN,
  CHART_PAINT_FALLBACK_TOKENS,
  CHART_REFERENCE_FALLBACK_TOKEN,
  chartPaintToken,
  resolveChartPalette,
  type ChartPaintRole,
  type ChartScene,
  type TokenRef,
} from "@composition/rendering";
import { resolveComponentRule } from "@composition/shared";
import { renderChartScene } from "@composition/shared/components/chart/svgDecorations";
import {
  useResolvedSkiaTheme,
  useThemeConfigVersion,
} from "../../../stores/themeConfigStore";
import { readThemeTokenValue } from "../../../../../../packages/shared/src/catalog/document/themedToken";
import { catalogFillColorOf } from "../../../../../../packages/shared/src/catalog/resolution/resolver";

/** 차트 색 변수 (`--chart-*`) → 지금 문서 테마의 색. */
export function useChartColorVars(palette: string | undefined): CSSProperties {
  const themeVersion = useThemeConfigVersion();
  const mode = useResolvedSkiaTheme();
  return useMemo(() => {
    void themeVersion; // 토큰 값은 제자리에서 바뀌는 맵에 있다 — 설치 신호로 다시 읽는다.
    const chart = resolveComponentRule("Chart")?.chart;
    const vars: Record<string, string> = {};
    const put = (name: string, token: string | undefined) => {
      if (!token) return;
      const color = catalogFillColorOf(
        readThemeTokenValue(token as TokenRef, "color", mode),
      );
      if (color) vars[name] = color;
    };
    resolveChartPalette(chart, palette).forEach((token, i) =>
      put(`--chart-series-${i + 1}`, token),
    );
    put("--chart-axis", chart?.axis);
    put("--chart-grid", chart?.grid);
    put("--chart-others", chart?.others ?? CHART_OTHERS_FALLBACK_TOKEN);
    put(
      "--chart-reference",
      chart?.reference ?? CHART_REFERENCE_FALLBACK_TOKEN,
    );
    put("--chart-spotlight-ring", chart?.spotlightRing);
    for (const role of Object.keys(
      CHART_PAINT_FALLBACK_TOKENS,
    ) as ChartPaintRole[])
      put(`--chart-paint-${role}`, chartPaintToken(chart, role));
    return vars as CSSProperties;
  }, [palette, themeVersion, mode]);
}

export function ChartScenePreview({
  scene,
  fontSize,
}: {
  scene: ChartScene;
  fontSize: number;
}) {
  const { width, height } = scene.size;
  return (
    <svg
      aria-hidden="true"
      className="chart-preset-picture"
      viewBox={`0 0 ${width} ${height}`}
      fontSize={fontSize}
    >
      {renderChartScene(scene)}
    </svg>
  );
}
