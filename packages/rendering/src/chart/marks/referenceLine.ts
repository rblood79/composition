/**
 * ADR-217 — 값 축 기준선 (RSC `ReferenceLine` 의 값 축 부분집합).
 *
 * 위치는 `value(v)` 하나다 (RSC `getPositionEncoding` = `scale(value)`). domain 은 이미 값을
 * 포함하도록 넓어져 있어 (`valueExtent(…, referenceValues)`) 선은 항상 plot 안이다. 라벨은 선
 * 끝 **안쪽** (세로 차트 = 오른쪽 위, 수평 차트 = 위쪽 오른쪽) — RSC 의 "축 위 라벨 + 눈금
 * 숨김" 은 여백 재계산이 따라와 채택하지 않았다 (breakdown §2.2).
 *
 * `layer` 는 두 묶음으로 돌려준다 — scene 이 `back` 을 데이터 마크 앞에, `front` 를 값 라벨
 * 뒤에 끼운다 (두 consumer 가 `marks` 순서대로 그리므로 같은 겹침).
 */
import type { LinearScale } from "../scales";
import { r2 } from "../scales";
import { polarPoint, radiusScale } from "../polar";
import type { PolarCenter } from "../polarAxes";
import { radialValueAngle } from "./radial";
import type { ResolvedReferenceLine } from "../presentation";
import type {
  ChartLineType,
  ChartOrientation,
  LineMark,
  Mark,
  PathMark,
  Rect,
  TextMark,
} from "../types";

/** 기준선 토큰 fallback (rule `chart.reference` 미보유 spec) — RSC gray-800 상당. */
export const CHART_REFERENCE_FALLBACK_TOKEN = "{color.neutral}";

/** 파선 패턴 — Skia `strokeDasharray` · DOM `stroke-dasharray` 같은 배열. */
export const CHART_REFERENCE_DASH: Readonly<
  Record<ChartLineType, readonly number[] | undefined>
> = {
  solid: undefined,
  dashed: [6, 4],
  dotted: [2, 3],
};

export interface ReferenceLineInput {
  lines: readonly ResolvedReferenceLine[];
  /** 값 축 스케일 — 세로 차트는 y, 수평 차트는 x 로 푼다. */
  value: LinearScale;
  /**
   * scatter 의 숫자 x 축 스케일 (`axis: "x"` 세로선 — 5단계 D5a). 없으면 x 선은 그리지 않는다 (범주 · 시간 축).
   */
  position?: LinearScale;
  plot: Rect;
  orientation: ChartOrientation;
  fontSize: number;
}

export interface ReferenceLineMarks {
  back: Mark[];
  front: Mark[];
}

export function buildReferenceLineMarks(
  input: ReferenceLineInput,
): ReferenceLineMarks {
  const { lines, value, plot, orientation, fontSize } = input;
  const out: ReferenceLineMarks = { back: [], front: [] };
  if (lines.length === 0) return out;
  const horizontal = orientation === "horizontal";
  const gap = r2(fontSize * 0.3);
  const x0 = plot.x;
  const x1 = r2(plot.x + plot.w);
  const y0 = plot.y;
  const y1 = r2(plot.y + plot.h);
  for (const line of lines) {
    // x 선 (scatter) 은 x 스케일로 — 값 축 선과 직각 (세로 차트면 세로선, 수평 차트면 가로선).
    const xLine = line.axis === "x";
    if (xLine && !input.position) continue;
    const vertical = xLine !== horizontal;
    const at = r2(xLine ? input.position!(line.value) : value(line.value));
    const dash = CHART_REFERENCE_DASH[line.lineType];
    const mark: LineMark = vertical
      ? { kind: "line", x1: at, y1: y0, x2: at, y2: y1, role: "reference" }
      : { kind: "line", x1: x0, y1: at, x2: x1, y2: at, role: "reference" };
    if (dash) mark.dash = dash;
    if (line.thickness !== undefined) mark.width = line.thickness;
    const bucket = line.layer === "back" ? out.back : out.front;
    bucket.push(mark);
    if (line.label === undefined) continue;
    const label: TextMark = vertical
      ? {
          kind: "text",
          x: r2(at + gap),
          y: r2(y0 + gap),
          text: line.label,
          anchor: "start",
          baseline: "top",
          role: "reference",
        }
      : {
          kind: "text",
          x: r2(x1 - gap),
          y: r2(at - gap),
          text: line.label,
          anchor: "end",
          baseline: "bottom",
          role: "reference",
        };
    bucket.push(label);
  }
  return out;
}

export interface PolarReferenceLineInput {
  chartType: "radar" | "radial";
  lines: readonly ResolvedReferenceLine[];
  center: PolarCenter;
  /** 값 범위 (눈금 domain — 기준선 값이 이미 들어 있다). */
  domain: readonly [number, number];
  /** radial 의 값 각도 범위 (`ChartProps.startAngle` · `endAngle`). radar 는 읽지 않는다. */
  startAngle: number;
  endAngle: number;
  fontSize: number;
}

/**
 * radar · radial 기준선 (사용자 결정 2026-11-30 — reaviz 대조 7차 2번, reaviz `RadialValueMarker`). 값 축이
 * 반지름인 radar 는 그 반지름의 원, 값 축이 각도인 radial 은 그 각도의 방사선 (안쪽 → 바깥 반지름). 위치 식은
 * 데이터 마크와 같다 — radar `radiusScale` (격자 원과 같은 scale) · radial `radialValueAngle` (호와 같은 식).
 * 이름표: 원은 안쪽 12 시 바로 아래 오른쪽 (원 밖 12 시는 첫 범주 이름 자리), 방사선은 바깥 끝 (오른쪽 절반이면 오른쪽으로, 왼쪽 절반이면 왼쪽으로).
 */
export function buildPolarReferenceLineMarks(
  input: PolarReferenceLineInput,
): ReferenceLineMarks {
  const { lines, center, domain, fontSize } = input;
  const out: ReferenceLineMarks = { back: [], front: [] };
  if (lines.length === 0) return out;
  const gap = r2(fontSize * 0.3);
  // radar 원은 데이터와 같은 넓이 비례 반지름 (2026-12-01).
  const radius = radiusScale(
    domain,
    [center.inner, center.outer],
    input.chartType === "radar" ? "area" : "linear",
  );
  const angle = radialValueAngle(domain, input.startAngle, input.endAngle);
  // 값 범위 (극좌표는 0 아래가 없다 — `radiusScale` · `radialValueAngle` 과 같은 접기) 밖의 기준선은 그리지
  //   않는다. 두 scale 은 끝에 붙이므로 그리면 다른 값 (고정 끝 · 0) 자리에 놓인다 — 고정 `valueMax` 위 값 ·
  //   음수 (Codex 판독 2026-11-30).
  const lo = Math.max(0, domain[0]);
  const hi = Math.max(lo, domain[1]);
  const eps = (hi - lo) * 1e-9;
  for (const line of lines) {
    if (line.value < lo - eps || line.value > hi + eps) continue;
    const dash = CHART_REFERENCE_DASH[line.lineType];
    const bucket = line.layer === "back" ? out.back : out.front;
    let label: TextMark | null = null;
    if (input.chartType === "radar") {
      const r = radius(line.value);
      if (!(r > 0)) continue;
      const { x, y } = center;
      const mark: PathMark = {
        kind: "path",
        d: `M ${r2(x - r)} ${y} A ${r} ${r} 0 1 0 ${r2(x + r)} ${y} A ${r} ${r} 0 1 0 ${r2(x - r)} ${y} Z`,
        bbox: { x: r2(x - r), y: r2(y - r), w: r2(r * 2), h: r2(r * 2) },
        role: "reference",
      };
      if (dash) mark.dash = dash;
      if (line.thickness !== undefined) mark.strokeWidth = line.thickness;
      bucket.push(mark);
      if (line.label !== undefined)
        // 원 안쪽 12 시 바로 아래 — 원 밖 12 시는 첫 범주 이름 자리다 (live 2026-11-30 겹침).
        label = {
          kind: "text",
          x: r2(x + gap),
          y: r2(y - r + gap),
          text: line.label,
          anchor: "start",
          baseline: "top",
          role: "reference",
        };
    } else {
      const at = angle.originAngle + angle.toAngle(line.value);
      const from = polarPoint(center.x, center.y, center.inner, at);
      const to = polarPoint(center.x, center.y, center.outer, at);
      const mark: LineMark = {
        kind: "line",
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        role: "reference",
      };
      if (dash) mark.dash = dash;
      if (line.thickness !== undefined) mark.width = line.thickness;
      bucket.push(mark);
      if (line.label !== undefined) {
        const right = Math.sin((at * Math.PI) / 180) >= 0;
        label = {
          kind: "text",
          x: r2(to.x + (right ? gap : -gap)),
          y: r2(to.y - gap),
          text: line.label,
          anchor: right ? "start" : "end",
          baseline: "bottom",
          role: "reference",
        };
      }
    }
    if (label) bucket.push(label);
  }
  return out;
}
