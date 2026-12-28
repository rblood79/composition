// radial.ts 와 radialLayers.ts 가 같이 쓰는 radial 표식 · 눈금 — radial.ts 에 두면 두 파일이 서로를 import 한다.
import { radarCurve, radarFillGradient } from "../../marks/radar";
import { circlePath } from "../../marks/dots";
import { polarPoint } from "../../polar";
import { r2 } from "../../scales";
import type { ChartProps, Mark, PathMark, Rect } from "../../types";
import {
  AREA_FILL_BASE_OPACITY,
  AREA_FILL_SOLID_AT,
} from "../../marks/gradientStops";
import { markSelectKeys } from "../../selectionPaint";

/** 점 반지름 (reaviz `RadialScatterPoint` `size`). */
export const RADIAL_POINT_RADIUS = 3;

/** 넓이 비례 반지름 척도 — reaviz `getRadialYScale`. */
export function radialValueScale(
  domain: [number, number],
  inner: number,
  outer: number,
): (v: number) => number {
  const [d0, d1] = domain[0] === 0 && domain[1] === 0 ? [0, 1] : domain;
  const a = inner * inner;
  const b = outer * outer;
  return (v) => {
    const t = d1 === d0 ? 0 : (v - d0) / (d1 - d0);
    return Math.sqrt(Math.max(0, a + (b - a) * t));
  };
}

/** 값 범위 (reaviz `getYDomain` scaled false — 음수가 있으면 0 을 가운데로). */
export function radialDomain(values: readonly number[]): [number, number] {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) return [0, 1];
  const lo = Math.min(...finite);
  const hi = Math.max(...finite);
  if (lo < 0) {
    const m = Math.max(-lo, hi);
    return [-m, m];
  }
  return [0, hi];
}

// ── Radial Area ─────────────────────────────────────────────────────────

/** 면 · 선 · 점 표식의 시리즈 하나 (radial area 의 시리즈 · ADR-328 레이어). */
export interface RadialAreaSeries {
  /** 범주 자리마다 값 (없으면 NaN — 0 자리에 놓는다). */
  values: readonly number[];
  color: number;
  /** 범주 k 의 선택 key (선택을 켠 Chart 만). */
  keyOf: (k: number) => string | undefined;
}

/**
 * Radial Area 의 표식 — 좌표 (`cx` · `cy` · `outer` · 값 척도 `y` · 범주 각도) 는 받는다 (ADR-328 — base scene 과 레이어가
 * 같은 함수로 그린다). 면 · 선은 시리즈 순서, 점은 그 뒤에 그린다.
 */
export function radialAreaMarks(
  props: ChartProps,
  at: {
    cx: number;
    cy: number;
    outer: number;
    y: (v: number) => number;
    /** 가운데 글자의 자리 — 면을 칠하지 않는 원의 반지름. */
    hole?: number;
  },
  angleOf: (k: number) => number,
  series: readonly RadialAreaSeries[],
): { areas: Mark[]; dots: Mark[] } {
  const { cx, cy, outer, y } = at;
  const marks: Mark[] = [];
  // reaviz `RadialAreaSeries` 의 `area` · `line` · `symbols` 부품 (4단계 D4c): 면 끄기 = 기존 `fillArea` (radar 와 같은
  //   칸), 선 끄기 = `showLine`, 선 두께 = `lineWidth` (기본 2 — `RadialLine` `strokeWidth`), 점 = `showDots` · `dotPosition`
  //   (reaviz `RadialPointSeries` `show` — true · first · last. 기본 hover 점은 옮기지 않았다).
  const fill = props.fillArea !== false;
  const line = props.showLine !== false;
  const width =
    typeof props.lineWidth === "number" && Number.isFinite(props.lineWidth)
      ? Math.max(0, props.lineWidth)
      : 2;
  const dots: Mark[] = [];
  series.forEach(({ values: vals, color, keyOf }) => {
    const pts = vals.map((v, k) =>
      polarPoint(cx, cy, y(Number.isFinite(v) ? v : 0), angleOf(k)),
    );
    // reaviz `interpolation` 은 smooth · linear 둘 — Step 은 꺾은선으로 (닫힌 원 둘레에 계단 뜻이 없다).
    const curve = radarCurve(
      pts,
      props.curve !== "linear" && props.curve !== "step",
    );
    // 가운데가 비면 면을 고리로 뚫고 선은 따로 긋는다 — 면이 합계 글자를 덮지 않는다 (ADR-352 Phase 7).
    const pierced = fill && !!at.hole;
    const stroke =
      line && width > 0 ? { strokeSeries: color, strokeWidth: width } : null;
    if (fill || stroke)
      marks.push({
        kind: "path",
        d: pierced
          ? `${curve.d} Z ${circlePath(cx, cy, at.hole!)}`
          : `${curve.d} Z`,
        ...(pierced ? { fillRule: "evenodd" as const } : {}),
        bbox: curve.bbox,
        // (ADR-327 Phase 2-e — 면 · 선은 시리즈의 모든 칸을 잇는다.)
        ...markSelectKeys(
          props,
          vals.map((_, k) => keyOf(k)),
        ),
        ...(fill
          ? {
              fillSeries: color,
              fillGradient: radarFillGradient(
                { x: cx, y: cy, outer, inner: 0 },
                props.shapeGradient === false,
              ),
            }
          : {}),
        ...(pierced ? {} : stroke),
        colorKey: color,
      });
    if (pierced && stroke)
      marks.push({
        kind: "path",
        d: `${curve.d} Z`,
        bbox: curve.bbox,
        ...markSelectKeys(
          props,
          vals.map((_, k) => keyOf(k)),
        ),
        ...stroke,
        colorKey: color,
      });
    if (props.showDots === true) {
      const last = vals.length - 1;
      vals.forEach((v, k) => {
        if (!Number.isFinite(v)) return;
        if (props.dotPosition === "first" && k !== 0) return;
        if (props.dotPosition === "last" && k !== last) return;
        if (props.dotPosition === "ends" && k !== 0 && k !== last) return;
        const p = pts[k];
        dots.push({
          kind: "path",
          d: circlePath(p.x, p.y, RADIAL_POINT_RADIUS),
          bbox: {
            x: r2(p.x - RADIAL_POINT_RADIUS),
            y: r2(p.y - RADIAL_POINT_RADIUS),
            w: RADIAL_POINT_RADIUS * 2,
            h: RADIAL_POINT_RADIUS * 2,
          },
          ...markSelectKeys(props, [keyOf(k)]),
          fillSeries: color,
          fillOpacity: 1,
          colorKey: color,
        });
      });
    }
  });
  return { areas: marks, dots };
}

/** 띠의 채움 (직교 범위 띠 `RANGE_BAND_OPACITY` 와 같은 값) — 겹친 띠는 겹친 곳이 진하다. */
const RADIAL_BAND_OPACITY = 0.18;

/**
 * 두 경계 사이의 띠 (radialArea 레이어의 `valueLow` — ADR-352 Phase 7-B). 한 바퀴가 다 차면 고리, 아니면 둘 다 값이 있는
 * 구간마다 조각이다 — 빈 값을 0 자리에 모으는 면 (`radialAreaMarks`) 과 달리 띠는 끊는다.
 */
export function radialBandMark(
  props: ChartProps,
  { cx, cy, y }: { cx: number; cy: number; y: (v: number) => number },
  angleOf: (k: number) => number,
  /** 범주 하나의 각도 (도) — 범주 전부가 한 바퀴를 채우는가. */
  step: number,
  low: readonly number[],
  high: readonly number[],
  color: number,
): PathMark | null {
  const smooth = props.curve !== "linear" && props.curve !== "step";
  const n = high.length;
  const ok = (k: number) => Number.isFinite(low[k]) && Number.isFinite(high[k]);
  const full = step * n > 360 - 1e-6;
  const gap = high.findIndex((_, k) => !ok(k));
  const ring = full && gap < 0 && n > 2;
  // (한 바퀴면 끊긴 다음 범주부터 센다 — 마지막 범주와 첫 범주는 이웃이다.)
  const from = full && gap >= 0 ? gap + 1 : 0;
  const runs: number[][] = [[]];
  for (let i = 0; i < n; i++) {
    const k = (from + i) % n;
    if (ok(k)) runs[runs.length - 1]!.push(k);
    else runs.push([]);
  }
  const boxes: Rect[] = [];
  /** 한쪽 경계. 열린 구간은 양 끝 점을 겹쳐 두고 닫는 마디를 뗀다 (끝에서 접선이 0). */
  const edge = (run: readonly number[], pick: typeof Math.min) => {
    const pts = run.map((k) =>
      polarPoint(cx, cy, y(pick(low[k]!, high[k]!)), angleOf(k)),
    );
    const { d, bbox } = radarCurve(
      ring || !smooth ? pts : [pts[0]!, ...pts, pts[pts.length - 1]!],
      smooth,
    );
    boxes.push(bbox);
    return ring ? d : d.slice(0, d.lastIndexOf(smooth ? " C" : " Z"));
  };
  const d = runs
    .filter((run) => run.length > 1)
    .map((run) =>
      ring
        ? `${edge(run, Math.max)} ${edge(run, Math.min)}`
        : `${edge(run, Math.max)} L${edge([...run].reverse(), Math.min).slice(1)} Z`,
    )
    .join(" ");
  return d === ""
    ? null
    : {
        kind: "path",
        d,
        fillRule: "evenodd",
        bbox: unionRect(boxes),
        fillSeries: color,
        fillOpacity: RADIAL_BAND_OPACITY,
        colorKey: color,
      };
}

export function unionRect(boxes: readonly Rect[]): Rect {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: r2(Math.max(...boxes.map((b) => b.x + b.w)) - x),
    h: r2(Math.max(...boxes.map((b) => b.y + b.h)) - y),
  };
}

/** 점 하나 (radial scatter 의 점 · ADR-328 레이어의 점) — 가리키면 그 대상 (`id`) 이 밝아진다. */
export function radialPointMark(
  at: { x: number; y: number },
  dotR: number,
  id: string,
  color: number,
): PathMark {
  return {
    kind: "path",
    brighten: [id],
    d: circlePath(at.x, at.y, dotR),
    bbox: {
      x: r2(at.x - dotR),
      y: r2(at.y - dotR),
      w: r2(dotR * 2),
      h: r2(dotR * 2),
    },
    fillSeries: color,
    fillOpacity: 1,
    colorKey: color,
  };
}

// ── Radial Column ───────────────────────────────────────────────────────
//
// reaviz `RadialBarChart` (5단계 D6 — 사용자 「Radial Bar 새 종류」): 범주 = 원 둘레의 칸, 값 = 안 반지름에서 바깥으로
//   뻗는 막대. 우리 `radial` (Recharts `RadialBar` — 범주 = 고리, 값 = 호 길이) 과 축이 반대라 새 종류다.
//
// reaviz 그대로 옮긴 것:
// - 칸 각도 = `scaleBand().range([startAngle, endAngle])` (기본 축 `RadialAxis` 의 `type: 'value'` 갈래 — 한 바퀴가
//   아니어도 band), 축 눈금 · 이름은 칸의 시작 (`RadialAxisTick` `scale(data)`).
// - 막대 (`curved` 끔, 기본): 안 호 = 칸 전체, 바깥 호 각도 = 안 호 길이 / 바깥 반지름 — 폭이 일정한 바큇살.
//   켜면 d3 `arc()` 고리 조각 (`padAngle` 0.01 · `padRadius` = 안 반지름).
// - 시리즈가 둘 이상이면 `grouped` — 칸을 범주 각도 가운데로 옮기고 (`rotateMid` 반 칸) 시리즈 수로 나눈다.
// - 반지름 = 넓이 비례 (`getRadialYScale`), 안 반지름 기본 10px (`innerRadius`), 막대는 늘 안 반지름에서 시작 (음수가
//   있어 값 범위가 [−m, m] 이어도).
// - 칠 = 막대 상자의 중심 → 바깥 gradient (`gradient` 기본 true — 0.3 → 80 % 1), 가리키면 그 칸의 막대가
//   밝아지고 (`brighten(0.5)`) 값 끝까지의 안내 막대 (`RadialGuideBar` 격자 색 0.2) 가 뒤에 보인다.
//
// 다르게 둔 것: `curved` 막대도 시리즈 수로 나눈다 (reaviz 는 나누지 않아 grouped 에서 겹친다). 한 바퀴가 아닌
//   grouped 는 칸을 옮기지 않는다 — reaviz `getArc` 의 첫 · 끝 갈래를 band 자리에 그대로 쓰면 첫 묶음이 반 칸으로
//   줄고 끝 묶음 앞에 한 칸 빈자리가 생긴다 (가운데로 옮기면 첫 묶음이 범위 밖으로 나간다).

/** radial column 안 반지름 기본 (reaviz `RadialBarChart` `innerRadius` 10). */
export const RADIAL_COLUMN_INNER = 10;

/** 고리 조각 막대의 칸 사이 각 (라디안 — reaviz `RadialBar` `padAngle` 0.01). */
export const RADIAL_COLUMN_PAD_ANGLE = 0.01;

export const DEG = Math.PI / 180;

/** 원 위 점 (라디안 — 12 시 0, 시계 방향), 반올림 없음. */
export function onCircle(cx: number, cy: number, r: number, a: number) {
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) };
}

/** 호 명령 — 반 바퀴씩 나눠 큰 호 깃발이 필요 없게 (한 칸이 한 바퀴여도 그린다). */
export function arcCommands(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
): string {
  const parts = Math.max(1, Math.ceil(Math.abs(to - from) / Math.PI - 1e-9));
  const sweep = to >= from ? 1 : 0;
  const rr = r2(r);
  let d = "";
  for (let i = 1; i <= parts; i++) {
    const p = onCircle(cx, cy, r, from + ((to - from) * i) / parts);
    d += ` A ${rr} ${rr} 0 0 ${sweep} ${r2(p.x)} ${r2(p.y)}`;
  }
  return d;
}

/** 호들의 상자 — 끝점과 범위 안의 3 · 6 · 9 · 12 시 점. */
export function arcsBounds(
  cx: number,
  cy: number,
  arcs: readonly [r: number, a0: number, a1: number][],
): Rect {
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (r: number, a: number) => {
    const p = onCircle(cx, cy, r, a);
    xs.push(p.x);
    ys.push(p.y);
  };
  for (const [r, a0, a1] of arcs) {
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    add(r, lo);
    add(r, hi);
    for (let k = Math.ceil(lo / (Math.PI / 2)); k * (Math.PI / 2) <= hi; k++)
      add(r, k * (Math.PI / 2));
  }
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x: r2(x),
    y: r2(y),
    w: r2(Math.max(...xs) - x),
    h: r2(Math.max(...ys) - y),
  };
}

/**
 * 막대 하나 — 각도 [a0, a1] (도), 안 반지름 `inner` → 바깥 `outer`. 바큇살 (기본): 안 호 전체 → 바깥 호는 안 호 길이
 * 만큼 가운데 (reaviz `getArc` 의 `path().arc` 둘). 고리 조각 (`curved`): d3 `arc()` 의 `padAngle` · `padRadius` 처리.
 */
export function radialColumnPath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  a0deg: number,
  a1deg: number,
  curved: boolean,
): { d: string; bbox: Rect } {
  const a0 = a0deg * DEG;
  const a1 = a1deg * DEG;
  if (!curved) {
    const span = a1 - a0;
    const half = outer > 0 ? (span - (inner * span) / outer) / 2 : 0;
    const p = onCircle(cx, cy, inner, a0);
    const q = onCircle(cx, cy, outer, a1 - half);
    const d =
      `M ${r2(p.x)} ${r2(p.y)}` +
      arcCommands(cx, cy, inner, a0, a1) +
      ` L ${r2(q.x)} ${r2(q.y)}` +
      arcCommands(cx, cy, outer, a1 - half, a0 + half) +
      " Z";
    return {
      d,
      bbox: arcsBounds(cx, cy, [
        [inner, a0, a1],
        [outer, a0 + half, a1 - half],
      ]),
    };
  }
  // d3 `arc()` — 반지름마다 칸 사이 각을 `asin(padRadius / r · sin(padAngle / 2))` 만큼 양쪽에서 뺀다.
  const ap = RADIAL_COLUMN_PAD_ANGLE / 2;
  const inset = (r: number): [number, number] => {
    if (!(r > 0)) return [(a0 + a1) / 2, (a0 + a1) / 2];
    const p = Math.asin(Math.min(1, (inner / r) * Math.sin(ap)));
    return a1 - a0 - p * 2 > 1e-12
      ? [a0 + p, a1 - p]
      : [(a0 + a1) / 2, (a0 + a1) / 2];
  };
  const [o0, o1] = inset(outer);
  const [i0, i1] = inset(inner);
  const start = onCircle(cx, cy, outer, o0);
  const corner = onCircle(cx, cy, inner, i1);
  const d =
    `M ${r2(start.x)} ${r2(start.y)}` +
    arcCommands(cx, cy, outer, o0, o1) +
    ` L ${r2(corner.x)} ${r2(corner.y)}` +
    arcCommands(cx, cy, inner, i1, i0) +
    " Z";
  return {
    d,
    bbox: arcsBounds(cx, cy, [
      [outer, o0, o1],
      [inner, i0, i1],
    ]),
  };
}

/** 점열 · 중앙 합계의 안 반지름 기본 (바깥 반지름의 비율 — shadcn `radial-default` 118 / 264). */
export const RADIAL_DOTS_INNER = 0.45;

/**
 * 무늬를 읽을 수 있는 큰 점의 간격 — 칸 하나에 한 줄 (참조 `radial-patterned-dots`: 바깥 반지름의 1/10), 칸이 좁으면 그 폭.
 * 바깥 반지름에 줄이 딱 맞게 나눈다.
 */
export function radialDotPitch(inner: number, outer: number, cell: number) {
  const length = outer - inner;
  const fit = Math.max(6, Math.min(outer / 10, cell * DEG * inner));
  return length / Math.max(1, Math.ceil(length / fit));
}

/**
 * 점열 막대 (`shape: "dots"` — ADR-352, shadcn `radial-default`): 막대 칸 [a0, a1] (도) 을 같은 간격의 점으로 채운다.
 * 막대 하나 = path 하나 (점은 subpath). 간격은 원 크기에 비례하고 (바닥 6px), 줄 수는 안 호 길이로 정한다 — 칸이
 * 간격보다 좁으면 한 줄이고 점이 칸을 넘지 않게 작아진다. 칠은 안쪽이 옅고 막대 끝이 진하다.
 */
export function radialColumnDotsMark(
  { cx, cy, outer }: { cx: number; cy: number; outer: number },
  inner: number,
  radius: number,
  a0: number,
  a1: number,
  gradient: boolean,
  color: number,
  id: string,
  /** 큰 점 (`radialDotPitch`) — 줄 [from, to) 만 그린다 (쌓은 계열은 앞 계열이 끝난 줄부터). */
  large?: { pitch: number; from: number; to: number },
): PathMark | null {
  if (!(radius > inner)) return null;
  const pitch = large?.pitch ?? Math.max(6, outer / 30);
  const arc = (a1 - a0) * DEG * inner;
  const columns = Math.max(1, (large ? Math.floor : Math.round)(arc / pitch));
  const rows = large?.to ?? Math.max(1, Math.round((radius - inner) / pitch));
  const r = Math.max(
    0.5,
    Math.min(pitch * (large ? 0.45 : 0.24), (arc / columns) * 0.45),
  );
  let d = "";
  for (let i = large?.from ?? 0; i < rows; i++)
    for (let c = 0; c < columns; c++) {
      const p = onCircle(
        cx,
        cy,
        inner + pitch * (i + 0.5),
        (a0 + ((a1 - a0) * (c + 0.5)) / columns) * DEG,
      );
      d += circlePath(p.x, p.y, r);
    }
  // (쌓은 계열이 바깥 끝까지 찼으면 남은 줄이 없다.)
  if (d === "") return null;
  return {
    kind: "path",
    brighten: [id],
    d,
    bbox: arcsBounds(cx, cy, [
      [inner, a0 * DEG, a1 * DEG],
      [inner + pitch * rows, a0 * DEG, a1 * DEG],
    ]),
    fillSeries: color,
    ...(gradient
      ? { fillGradient: radialBarGradient({ cx, cy }, inner, radius, 1) }
      : {}),
    colorKey: color,
  };
}

/**
 * 막대 칠의 농담 — 중심에서 바깥으로 옅게 → 진하게 (`solidAt` = 막대 길이의 몇 할에서 다 진해지는지). 막대 상자의
 * 세로 농담은 아래쪽 막대에서 방향이 뒤집혀 값과 무관한 차이로 읽힌다 (ADR-352 G-Visual).
 */
function radialBarGradient(
  { cx, cy }: { cx: number; cy: number },
  inner: number,
  radius: number,
  solidAt: number,
): NonNullable<PathMark["fillGradient"]> {
  return {
    shape: "radial",
    x1: r2(cx),
    y1: r2(cy),
    x2: r2(cx + radius),
    y2: r2(cy),
    stops: [
      { offset: r2(inner / radius), opacity: AREA_FILL_BASE_OPACITY },
      { offset: r2((inner + (radius - inner) * solidAt) / radius), opacity: 1 },
    ],
  };
}

/** 막대 하나 (radial column 의 막대 · ADR-328 레이어의 막대) — 가리키면 그 범주 대상 (`id`) 의 막대가 밝아진다. */
export function radialColumnBarMark(
  center: { cx: number; cy: number },
  inner: number,
  radius: number,
  a0: number,
  a1: number,
  curved: boolean,
  gradient: boolean,
  color: number,
  id: string,
): PathMark {
  const bar = radialColumnPath(
    center.cx,
    center.cy,
    inner,
    radius,
    a0,
    a1,
    curved,
  );
  return {
    kind: "path",
    brighten: [id],
    d: bar.d,
    bbox: bar.bbox,
    fillSeries: color,
    ...(gradient && radius > 0
      ? {
          fillGradient: radialBarGradient(
            center,
            inner,
            radius,
            AREA_FILL_SOLID_AT,
          ),
        }
      : {}),
    colorKey: color,
  };
}
