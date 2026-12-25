/**
 * ADR-352 Phase 1-C — 가리킴 표시 (`hoverStyle` · `tooltipPlacement`) 를 읽는 종류와 그 판정. 옵션 목록 (`authoring.ts`
 * `withCommonOptions`) · scene (`computeChartScene`) · 두 DOM host 가 이 파일 하나를 읽는다.
 *
 * 두 키는 새 차트에만 싣는 값이라 (`initial`) 종류를 바꿔도 문서에 남는다 (숨은 값은 보존 — 되돌아오면 복원). 그래서
 * 읽는 쪽이 종류를 확인한다 — 키만 보면 대상이 아닌 종류 (radial · radar …) 에 적용된다.
 */
import type { ChartProps, ChartType } from "./types";

/** `hoverStyle` 을 읽는 종류 — 직교 line · area · bar · scatter 와 pie (donut 은 pie 의 프리셋). */
export const CHART_HOVER_STYLE_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "pie",
  "scatter",
]);

/**
 * `tooltipPlacement` 를 읽는 종류 — 범주 띠가 있는 직교 line · area · bar 와, 날짜로 묶어 가리키는 scatter
 * (`chartPointGroupsOn` — 점 하나를 가리키는 scatter 의 툴팁은 포인터 옆 그대로다).
 */
export const CHART_TOOLTIP_PLACEMENT_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "scatter",
]);

/**
 * 가리킴 강조를 그리는가 — 읽는 종류이고 `spotlight` 이며 툴팁을 켰을 때. 가리킴 표시 (활성점 · 안내선 · 밝기) 는 툴팁을
 * 켠 Chart 의 것이다 — 선택 · 범위 선택만 켠 Chart 도 대상을 내므로 (`chartPropsWantTargets`) 키만 보면 흐림만 걸린다.
 */
export function chartSpotlightOn(
  props: Pick<ChartProps, "chartType" | "hoverStyle" | "showTooltip">,
): boolean {
  return (
    props.hoverStyle === "spotlight" &&
    props.showTooltip === true &&
    CHART_HOVER_STYLE_TYPES.has(props.chartType)
  );
}

/**
 * 산점도의 날짜 묶음 (ADR-352 — 사용자 결정 2026-12-25 「scatter 도 shadcn 과 같게 날짜 묶음으로」, breakdown §4 「Scatter 의
 * 날짜별 비교」 를 Phase 1-C 로 당겼다): 가리킴 강조를 켠 **시간축** 산점도는 점 하나가 아니라 같은 시각의 점들을 한
 * 대상으로 가리킨다 — 안내선 · 날짜 배지 · 그 날짜의 계열 값이 같이 나온다 (참조 `scatter-default`).
 *
 * 묶지 않는 경우 (점 하나 그대로 — 가리킨 점의 표식만 커진다):
 * - 숫자 x 축 — 가까운 x 로 묶으면 점 구름에서 포인터 밑의 점이 아니라 x 가 조금 더 가까운 다른 점이 잡힌다.
 * - 레이어를 얹은 산점도 — 범주 레이어가 같은 자리에 자기 띠 대상을 내고 (`cartesianLayers` `hover`), base 점의 선택
 *   key 가 레이어 조합의 것 (`[표식 key, ["base"]]` — ADR-328 §6.2) 이라 날짜 대상과 합치려면 그 규약을 같이 바꿔야 한다.
 * - 미지정 · `default` — 지금 표시. 기존 저장본은 그대로다.
 */
export function chartPointGroupsOn(
  props: Pick<
    ChartProps,
    "chartType" | "hoverStyle" | "showTooltip" | "dimensionScale" | "layers"
  >,
): boolean {
  return (
    props.chartType === "scatter" &&
    props.dimensionScale === "time" &&
    !(props.layers && props.layers.length > 0) &&
    chartSpotlightOn(props)
  );
}

/**
 * 툴팁을 그림 영역 위쪽에 고정하는가 — 읽는 종류이고 `top` 이며 범주가 가로로 놓였을 때 (가로 방향 차트는 범주가 세로로
 * 놓여 위쪽 한 줄에 둘 수 없다 — 포인터를 따른다). scatter 는 날짜로 묶어 가리킬 때만 — 점 하나를 가리키는 툴팁은 그 점
 * 옆에 선다.
 */
export function chartTooltipOnTop(
  props: Pick<
    ChartProps,
    | "chartType"
    | "tooltipPlacement"
    | "orientation"
    | "hoverStyle"
    | "showTooltip"
    | "dimensionScale"
    | "layers"
  >,
): boolean {
  return (
    props.tooltipPlacement === "top" &&
    props.orientation !== "horizontal" &&
    CHART_TOOLTIP_PLACEMENT_TYPES.has(props.chartType) &&
    (props.chartType !== "scatter" || chartPointGroupsOn(props))
  );
}
