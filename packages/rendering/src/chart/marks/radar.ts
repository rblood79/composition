/**
 * ADR-207 — radar 마크. **시리즈 하나 = 닫힌 다각형 하나**.
 *
 * 결측 규약이 line/area 와 갈린다 (R3): line/area 는 값 없는 범주에서 subpath 를
 * 끊어 선을 비우지만, radar 의 다각형은 **닫힌 도형**이라 끊으면 도형 자체가
 * 깨진다 (반쪽 다각형이 채워지면 사용자가 준 적 없는 면적이 화면에 생긴다).
 * 그래서 결측 꼭짓점은 **중심(반지름 0)으로 접는다** — 면적이 0 쪽으로 줄어드는
 * 것이 "값이 없다" 에 가장 가까운 시각 결과다.
 */
import { boundsOfPoints } from "../geometry";
import { polarPoint } from "../polar";
import type { AngleScale, RadiusScale } from "../polar";
import type { SeriesGrid } from "../series";
import { r2 } from "../scales";
import { uniformFillGradient } from "./gradientStops";
import type {
  ChartLabelFormatter,
  PathFillGradient,
  PathMark,
  TextMark,
} from "../types";
import { polarLabelAnchor } from "../polarAxes";
import type { PolarCenter } from "../polarAxes";

export interface RadarMarkInput {
  grid: SeriesGrid;
  angle: AngleScale;
  value: RadiusScale;
  center: PolarCenter;
  strokeWidth: number;
  /** 다각형을 채울지. false 면 선만 (shadcn `chart-radar-lines-only`) */
  fillArea: boolean;
  /** 균일 채움 (`shapeGradient: false` — `radarFillGradient` 의 `uniform`). */
  uniformFill?: boolean;
  /** 꼭짓점을 닫힌 곡선으로 잇는다 (`radarPath` — reaviz `RadialLine` 기본 smooth). false 면 다각형. */
  smooth?: boolean;
  showValueLabels: boolean;
  /** 레이블 텍스트 생성기 (값/범주명 판정은 `computeChartScene`) */
  labelText: ChartLabelFormatter;
  fontSize: number;
}

export interface RadarMarks {
  marks: PathMark[];
  labels: TextMark[];
  /** 시리즈별 꼭짓점 — 점 표시(`buildDotMarks`) 가 그대로 받는다 */
  vertices: Array<Array<{ x: number; y: number }>>;
}

/**
 * 꼭짓점을 잇는 닫힌 path 와 그 상자 — `smooth` 면 d3 `curveCardinalClosed` (tension 0: 꼭짓점 Pi 의 접선 =
 * (Pi+1 − Pi−1) / 6, 구간 Pi → Pi+1 의 제어점 = Pi + 접선i · Pi+1 − 접선i+1 — reaviz `RadialLine` 의 smooth),
 * 아니면 다각형. 접선 길이는 가까운 이웃까지 거리의 반으로 제한한다 — 이웃과 같은 자리의 꼭짓점 (연속된 0 값 —
 * 둘 다 중심) 은 접선 0 이라 그 사이 구간이 부풀지 않는다 (그대로 두면 값이 없는 곳에 면적이 생긴다 — 판독
 * 2026-11-30). 같은 자리를 문턱으로 가르면 좌표 반올림에 따라 모양이 뛰었다 (중심이 0.5px 옮겨지면 — 판독). 상자는 bezier 가 제어점의
 * 볼록 껍질 안에 있다는 성질로 꼭짓점 · 제어점의 범위 (곡선은 꼭짓점 · 원 밖으로도 나갈 수 있다). scene 과
 * DOM (Recharts `Radar` shape — animation 중 점도) 이 같은 함수를 부른다.
 */
export function radarCurve(
  points: readonly { x: number; y: number }[],
  smooth: boolean,
): { d: string; bbox: { x: number; y: number; w: number; h: number } } {
  const n = points.length;
  if (n === 0) return { d: "", bbox: { x: 0, y: 0, w: 0, h: 0 } };
  const hull: { x: number; y: number }[] = [...points];
  let d: string;
  if (!smooth || n < 3) {
    d = "";
    for (let i = 0; i < n; i++)
      d += `${i === 0 ? "M" : " L"} ${r2(points[i].x)} ${r2(points[i].y)}`;
  } else {
    const at = (i: number) => points[((i % n) + n) % n];
    const tangent = (i: number) => {
      const p = at(i);
      const prev = at(i - 1);
      const next = at(i + 1);
      const t = { x: (next.x - prev.x) / 6, y: (next.y - prev.y) / 6 };
      // 접선 길이 ≤ 가까운 이웃까지 거리의 반 — 이웃과 같은 자리면 0 (그 사이가 부풀지 않는다), 멀어질수록 d3 값.
      //   켜고 끄는 문턱이 아니라 이웃과의 거리 (차이) 만 읽어 연속이다 — 중심이 0.5px 옮겨져도 모양이 같다.
      const room =
        Math.min(
          Math.hypot(p.x - prev.x, p.y - prev.y),
          Math.hypot(next.x - p.x, next.y - p.y),
        ) / 2;
      const len = Math.hypot(t.x, t.y);
      return len > room && len > 0
        ? { x: (t.x * room) / len, y: (t.y * room) / len }
        : t;
    };
    d = `M ${r2(points[0].x)} ${r2(points[0].y)}`;
    for (let i = 0; i < n; i++) {
      const p1 = at(i);
      const p2 = at(i + 1);
      const t1 = tangent(i);
      const t2 = tangent(i + 1);
      const c1 = { x: p1.x + t1.x, y: p1.y + t1.y };
      const c2 = { x: p2.x - t2.x, y: p2.y - t2.y };
      hull.push(c1, c2);
      d += ` C ${r2(c1.x)} ${r2(c1.y)} ${r2(c2.x)} ${r2(c2.y)} ${r2(p2.x)} ${r2(p2.y)}`;
    }
  }
  const xs = hull.map((p) => p.x);
  const ys = hull.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    d: `${d} Z`,
    bbox: {
      x: r2(x),
      y: r2(y),
      w: r2(Math.max(...xs) - x),
      h: r2(Math.max(...ys) - y),
    },
  };
}

/** `radarCurve` 의 path 만 (DOM shape). */
export function radarPath(
  points: readonly { x: number; y: number }[],
  smooth: boolean,
): string {
  return radarCurve(points, smooth).d;
}

/** 균일 채움의 불투명도 (참조 `radar-default`) — 가리킨 계열은 DOM 이 0.35 로 올린다 (`ChartShapeFocus`). */
const RADAR_UNIFORM_FILL = 0.15;

/** 꼭짓점 점의 바탕색 테두리 (참조 2px) — 도형 선과 점이 갈라져 읽힌다. */
export const withRadarDotRing = (mark: PathMark): PathMark => ({
  ...mark,
  fillOpacity: 1,
  strokePaint: "surface",
  strokeWidth: 1.5,
  ...(mark.fillSeries !== undefined ? { colorKey: mark.fillSeries } : {}),
});

/**
 * radar 채우기 — 중심에서 바깥으로 옅게 → 진하게 (reaviz `RadialGradient` — 0 % 0.2 · 80 % 0.7, 반지름 = 원
 * 반지름, 사용자 결정 2026-11-30). 그전에는 0.85 단색이라 격자 고리가 가려졌다.
 */
export function radarFillGradient(
  center: PolarCenter,
  /**
   * 균일 채움 (ADR-352 Phase 1-B — `shapeGradient: false`) — 면 전체를 중심 쪽 불투명도로. 계열이 겹쳐도 뒤 계열의
   * 선과 격자가 보인다.
   */
  uniform = false,
): PathFillGradient {
  const gradient: PathFillGradient = {
    shape: "radial",
    x1: r2(center.x),
    y1: r2(center.y),
    x2: r2(center.x + center.outer),
    y2: r2(center.y),
    stops: [
      { offset: 0, opacity: 0.2 },
      { offset: 0.8, opacity: 0.7 },
    ],
  };
  return uniform ? uniformFillGradient(gradient, RADAR_UNIFORM_FILL) : gradient;
}

export function buildRadarMarks(input: RadarMarkInput): RadarMarks {
  const {
    grid,
    angle,
    value,
    center,
    strokeWidth,
    fillArea,
    showValueLabels,
    labelText,
    fontSize,
  } = input;
  const marks: PathMark[] = [];
  const labels: TextMark[] = [];
  const vertices: Array<Array<{ x: number; y: number }>> = [];

  // 꼭짓점 3개 미만이면 다각형이 아니다 — 선 하나를 채우면 면적 0 의 마크가 남는다.
  if (grid.categories.length < 3 || center.outer <= 0) {
    return { marks, labels, vertices };
  }

  for (const series of grid.series) {
    const points: Array<{ x: number; y: number }> = [];
    for (let ci = 0; ci < grid.categories.length; ci++) {
      const raw = series.values.get(ci);
      // 결측은 중심으로 접는다 (R3) — `radiusScale` 이 비수치를 안쪽 반지름으로
      //   보내므로 결과는 언제나 유한하다.
      const radius = raw === undefined ? center.inner : value(raw);
      points.push(polarPoint(center.x, center.y, radius, angle(ci)));
    }

    const curve = radarCurve(points, input.smooth === true);
    marks.push({
      kind: "path",
      d: curve.d,
      // 곡선은 꼭짓점 밖으로 나간다 — 컬링 bbox 는 상위집합 (R9): 다각형은 꼭짓점 범위, 곡선은 제어점까지.
      bbox: input.smooth === true ? curve.bbox : boundsOfPoints(points),
      // 채우기를 끄면 `fillSeries` 자체를 싣지 않는다 — 두 consumer 가 "없으면 안
      //   칠한다" 로 이미 합의돼 있어 알파 0 을 따로 운반할 필요가 없다.
      ...(fillArea
        ? {
            fillSeries: series.seriesIndex,
            fillGradient: radarFillGradient(center, input.uniformFill === true),
          }
        : {}),
      strokeSeries: series.seriesIndex,
      strokeWidth,
    });
    vertices.push(points);

    if (!showValueLabels) continue;
    for (let ci = 0; ci < grid.categories.length; ci++) {
      const raw = series.values.get(ci);
      if (raw === undefined) continue;
      const deg = angle(ci);
      // 레이블은 꼭짓점보다 조금 바깥에 — 다각형 선 위에 글자가 앉지 않게.
      const at = polarPoint(
        center.x,
        center.y,
        value(raw) + fontSize * 0.4,
        deg,
      );
      const { anchor, baseline } = polarLabelAnchor(deg);
      labels.push({
        kind: "text",
        x: at.x,
        y: at.y,
        text: labelText(ci, raw),
        anchor,
        baseline,
        role: "value",
        colorKey: series.seriesIndex,
      });
    }
  }

  return { marks, labels, vertices };
}
