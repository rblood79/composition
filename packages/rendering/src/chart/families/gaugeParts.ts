/**
 * ADR-352 Phase 7-B — gauge 의 부품 (바늘 · 눈금자 · 부채꼴 · 고리 · 점열 · 원판 · 경고 호 · 번짐 · 이어지는 색). 서로 섞어 켤 수 있게
 * 호의 안팎으로 차례로 쌓는다. 바깥 부품이 있으면 그 몫만큼 호를 줄여 늘 상자 안에 든다. 켠 것이 없으면 `gaugeParts` 가 null 이고
 * 그리는 쪽은 지금 그림 그대로다.
 */
import { CHART_GLOW_SIGMA, chartGlow } from "../marks/effects";
import { circlePath } from "../marks/dots";
import { rampGradient } from "../marks/itemLook";
import { roundedSlicePath } from "../marks/pie";
import { polarPoint } from "../polar";
import { approxTextWidth, r2 } from "../scales";
import { markSelectTargets } from "../selectionPaint";
import type {
  ChartPaintRole,
  ChartProps,
  Mark,
  PathMark,
  Rect,
  TextMark,
} from "../types";
import { numberOption } from "./fields";
import {
  type GaugeGeometry,
  type GaugeModel,
  isTickShape,
  rampColors,
  unitArcBox,
} from "./gaugeModel";
import { ticksFor } from "./niceScale";
import { fitText } from "./shapes";

/** 부품의 크기 — 모두 호 반지름에 대한 비율. */
const GAP = 0.05;
const RING = 0.022;
const BAND = 0.045;
const RULER = { major: 0.14, minor: 0.08, bold: 0.014, thin: 0.008 } as const;
const DOT = { step: 0.07, radius: 0.22, unlit: 0.12, fade: 0.6 } as const;
const NEEDLE = { line: 0.02, base: 0.055, waist: 0.045, length: 40 } as const;
/** 가운데 (글자 · 원판) 가 차지하는 몫 — 안쪽 부품의 안쪽 변에 대한 비율. */
const CORE = { min: 0.42, max: 0.55 } as const;
/** 부채꼴의 가장 진한 쪽 불투명도. */
const SECTOR_OPACITY = 0.6;

export interface GaugeParts {
  needle: "line" | "gradient" | "triangle" | "polygon" | null;
  tip: "inner" | "outer" | "edge";
  /** 바늘 길이 — 반지름의 비율 */
  length: number;
  scale: "inside" | "outside" | null;
  labels: "none" | "ends" | "all";
  sector: "conic" | "radial" | "stripes" | null;
  ring: boolean;
  /** 호가 없는 모양에서 호 두께를 정했다 — 고리가 그 두께다 */
  thick: boolean;
  dots: number;
  disc: boolean;
  /** 경고 구간이 시작하는 비율 (NaN = 없음) */
  band: number;
  glow: boolean;
  /** 이어지는 색의 팔레트 자리 */
  ramp: readonly number[] | null;
  /** 호를 그리지 않는다 (`shape: none`) */
  bare: boolean;
}

const oneOf = <T extends string>(
  value: unknown,
  all: readonly T[],
): T | null => (all.includes(value as T) ? (value as T) : null);

export function gaugeParts(
  props: ChartProps,
  model: GaugeModel,
  seriesCount: number,
): GaugeParts | null {
  const last = model.bands[model.bands.length - 1];
  const parts: GaugeParts = {
    needle: oneOf(props.needle, ["line", "gradient", "triangle", "polygon"]),
    tip: oneOf(props.needleTip, ["outer", "edge"]) ?? "inner",
    length: numberOption(props.needleLength, NEEDLE.length, 5, 100) / 100,
    scale: oneOf(props.gaugeScale, ["inside", "outside"]),
    labels: oneOf(props.scaleLabels, ["none", "all"]) ?? "ends",
    sector: oneOf(props.sectorFill, ["conic", "radial", "stripes"]),
    ring: props.outerRing === true,
    thick: model.shape === "none" && props.arcWidth !== undefined,
    dots: Math.round(numberOption(props.dotRings, 0, 0, 8)),
    disc: props.centerDisc === true,
    band:
      props.bandArc === true && last !== undefined
        ? (last - model.min) / (model.max - model.min)
        : NaN,
    glow: props.glow === true,
    ramp: props.colorRamp === true ? rampColors(seriesCount) : null,
    bare: model.shape === "none",
  };
  return parts.needle ||
    parts.scale ||
    parts.labels === "none" ||
    parts.sector ||
    parts.ring ||
    parts.dots > 0 ||
    parts.disc ||
    parts.band >= 0 ||
    parts.glow ||
    parts.ramp ||
    parts.bare
    ? parts
    : null;
}

/** 고리 하나의 [안쪽, 바깥] 반지름. */
type Span = readonly [number, number];

export interface GaugeLayout {
  g: GaugeGeometry;
  /** 호의 안쪽 변 */
  inner: number;
  /** 가운데 글자가 비켜 둔 반지름 (원판 포함) 과 안쪽 부품이 쓸 수 있는 바깥 끝 */
  core: number;
  edge: number;
  /** 글자를 뺀 부품의 바깥 끝 */
  reach: number;
  band: Span | null;
  ring: Span | null;
  ruler: Span | null;
  majors: number[];
  minors: number[];
  texts: TextMark[];
  /** 가운데 숫자의 글자 크기 · 설명 */
  big: number;
  label: string;
  /** 설명의 자리 — 중심에서 아래로 (반원은 지름선 위라 쓰지 않는다) */
  labelAt: number;
  /** 그릴 부품 — 작은 게이지에서는 숫자와 겹칠 것이 빠진다 */
  parts: GaugeParts;
}

const gapOf = (radius: number) => Math.max(2, radius * GAP);
const at = (g: GaugeGeometry, radius: number, t: number) =>
  polarPoint(g.cx, g.cy, radius, g.start + g.sweep * t);
const isFull = (g: GaugeGeometry) => g.sweep >= 360;

/** 호 바깥에 차례로 쌓는 것 — 경고 호 · 고리 · 바깥 눈금자. */
function outward(p: GaugeParts, tick: boolean, g: GaugeGeometry) {
  const { radius } = g;
  let reach = radius;
  const add = (width: number): Span => {
    const from = reach + gapOf(radius);
    reach = from + width;
    return [from, reach];
  };
  const ringWidth = p.thick ? g.thickness : Math.max(1.5, radius * RING);
  // (눈금 모양은 경고 구간을 눈금 색으로 보인다.)
  const band = p.band >= 0 && !tick ? add(Math.max(2, radius * BAND)) : null;
  const ring: Span | null = !p.ring
    ? null
    : p.bare
      ? [radius - ringWidth, radius]
      : add(ringWidth);
  const ruler = p.scale === "outside" ? add(radius * RULER.major) : null;
  return { band, ring, ruler, reach };
}

/** 눈금자의 큰 눈금 · 작은 눈금 값 — 양 끝은 늘 큰 눈금이고, 그 옆에 바짝 붙는 눈금은 뺀다. */
function rulerValues(model: GaugeModel, arc: number, fontSize: number) {
  const { min, max } = model;
  const nice = ticksFor(
    min,
    max,
    Math.max(2, Math.min(12, Math.round(arc / (fontSize * 8)))),
  );
  const step = nice.length > 1 ? nice[1] - nice[0] : max - min;
  const majors = [
    min,
    ...nice.filter((v) => v - min > step * 0.4 && max - v > step * 0.4),
    max,
  ];
  // 큰 눈금 사이 — 2 단위는 넷, 1 · 5 단위는 다섯으로. 촘촘하면 둘, 더 좁으면 없다.
  const room = (arc * step) / (max - min);
  const lead = step / 10 ** Math.floor(Math.log10(step) + 1e-9);
  const cut =
    [Math.round(lead) === 2 ? 4 : 5, 2].find((n) => room / n >= 6) ?? 1;
  const minors: number[] = [];
  const sub = step / cut;
  for (let k = Math.ceil(min / sub + 0.01); k * sub < max - sub * 0.01; k++)
    if (majors.every((v) => Math.abs(v - k * sub) > sub * 0.4))
      minors.push(k * sub);
  return { majors, minors };
}

/** 눈금자의 숫자 — 반지름 `from` 에서 바깥 (`side` 1) 또는 안쪽 (−1) 으로 글자 상자가 닿지 않게. */
function rulerText(
  g: GaugeGeometry,
  t: number,
  text: string,
  from: number,
  side: 1 | -1,
  fontSize: number,
  role: TextMark["role"],
): TextMark {
  const a = ((g.start + g.sweep * t) * Math.PI) / 180;
  const half =
    (Math.abs(Math.sin(a)) * approxTextWidth(text, fontSize) +
      Math.abs(Math.cos(a)) * fontSize) /
    2;
  const p = at(g, from + side * (fontSize * 0.4 + half), t);
  return {
    kind: "text",
    x: p.x,
    y: p.y,
    text,
    anchor: "middle",
    baseline: "middle",
    role,
  };
}

const halfWidth = (mark: TextMark, fontSize: number) =>
  approxTextWidth(mark.text, fontSize) / 2;
const collide = (a: TextMark, b: TextMark, fontSize: number) =>
  Math.abs(a.x - b.x) <
    halfWidth(a, fontSize) + halfWidth(b, fontSize) + fontSize * 0.3 &&
  Math.abs(a.y - b.y) < fontSize * 1.1;

/** 겹치지 않을 때까지 고르게 솎는다 — 양 끝은 남긴다. */
function thinTexts(
  texts: TextMark[],
  taken: readonly TextMark[],
  fontSize: number,
): TextMark[] {
  const free = texts.filter((x) => !taken.some((o) => collide(x, o, fontSize)));
  const last = free[free.length - 1];
  for (let every = 1; every < free.length; every++) {
    const kept = free.filter(
      (x, i) => x === last || (i % every === 0 && !collide(x, last, fontSize)),
    );
    if (kept.every((x, i) => i === 0 || !collide(x, kept[i - 1], fontSize)))
      return kept;
  }
  return free.slice(0, 1);
}

export function layoutGaugeParts(o: {
  parts: GaugeParts;
  model: GaugeModel;
  props: ChartProps;
  outer: Rect;
  fontSize: number;
  /** 큰 상자의 글자 배율 (`fontSize` 에 이미 곱한 값) */
  zoom: number;
  say: (value: number) => string;
  /** 이 상자에 든 호 — 글자 크기는 아래 끝 글자 자리다 (0 = 자리 없음) */
  fit: (outer: Rect, fontSize: number) => GaugeGeometry;
  /** 이 반지름의 가운데 숫자 글자 크기 */
  bigOf: (radius: number) => number;
  label: string;
}): GaugeLayout {
  const { model, fontSize, say } = o;
  let p = o.parts;
  const tick = isTickShape(model.shape);
  const semi = model.shape === "semi";
  const glow = p.glow
    ? Math.min(CHART_GLOW_SIGMA, chartGlow(o.props).sigma)
    : 0;
  const outer: Rect = {
    x: o.outer.x + glow,
    y: o.outer.y + glow,
    w: Math.max(0, o.outer.w - glow * 2),
    h: Math.max(0, o.outer.h - glow * 2),
  };
  const endRoom = p.scale || p.labels === "none" ? 0 : fontSize;
  const textsAt = (
    g: GaugeGeometry,
    majors: number[],
    radius: number,
    side: 1 | -1,
  ) => {
    const f = (v: number) => (v - model.min) / (model.max - model.min);
    const goal: TextMark[] =
      side > 0 &&
      o.props.showValueLabels &&
      !isFull(g) &&
      Number.isFinite(model.targetFrac)
        ? [
            rulerText(
              g,
              model.targetFrac,
              say(model.target),
              radius,
              1,
              fontSize,
              "reference",
            ),
          ]
        : [];
    // 한 바퀴면 두 끝이 한 자리라 첫 숫자만.
    const shown = (
      p.labels === "all"
        ? majors
        : p.labels === "ends"
          ? [model.min, model.max]
          : []
    ).filter((v) => !isFull(g) || v < model.max);
    const here = p.scale === (side > 0 ? "outside" : "inside") ? shown : [];
    return [
      ...goal,
      ...thinTexts(
        here.map((v) =>
          rulerText(g, f(v), say(v), radius, side, fontSize, "tick"),
        ),
        goal,
        fontSize,
      ),
    ];
  };
  const ruler = (g: GaugeGeometry) =>
    p.scale
      ? rulerValues(model, (g.radius * g.sweep * Math.PI) / 180, fontSize)
      : { majors: [], minors: [] };

  // 바깥 부품과 숫자의 몫을 상자에서 떼고 다시 맞춘다 — 몫이 반지름을 따라 바뀌어 몇 번 되풀이한다. 홀수 번이라 마지막은 늘 넉넉하게
  //   뗀 쪽이다.
  const solve = (labelled: boolean) => {
    let g = o.fit(outer, endRoom);
    for (let i = 0; i < 5 && g.radius > 0; i++) {
      const { reach } = outward(p, tick, g);
      const unit = unitArcBox(g.start, g.sweep);
      const texts = labelled ? textsAt(g, ruler(g).majors, reach, 1) : [];
      const past = (
        sign: 1 | -1,
        edge: number,
        side: (mark: TextMark) => number,
        /** 가운데 글자가 이쪽으로 나가는 길이 — 좁은 각도는 중심이 호의 가장자리다 */
        middle: number,
      ) =>
        Math.max(
          sign * edge * reach,
          Math.min(middle, g.radius),
          ...texts.map((m) => sign * side(m)),
        ) -
        sign * edge * g.radius;
      const big = o.bigOf(g.radius);
      const half = approxTextWidth(say(model.value), big) / 2;
      const left = past(
        -1,
        unit.x0,
        (m) => m.x - g.cx - halfWidth(m, fontSize),
        half,
      );
      const right = past(
        1,
        unit.x1,
        (m) => m.x - g.cx + halfWidth(m, fontSize),
        half,
      );
      const top = past(-1, unit.y0, (m) => m.y - g.cy - fontSize / 2, big / 2);
      const bottom = past(
        1,
        unit.y1,
        (m) => m.y - g.cy + fontSize / 2,
        semi ? 0 : big / 2 + (o.label ? fontSize / 2 : 0) - endRoom * 2,
      );
      g = o.fit(
        {
          x: outer.x + left,
          y: outer.y + top,
          w: Math.max(0, outer.w - left - right),
          h: Math.max(0, outer.h - top - bottom),
        },
        endRoom,
      );
    }
    return g;
  };
  // 작은 상자에서는 숫자를 버리고 그림을 살린다.
  let g = solve(true);
  const plain = solve(false);
  const labelled = g.radius >= plain.radius * 0.6;
  if (!labelled) g = plain;

  const { band, ring, ruler: outside, reach } = outward(p, tick, g);
  const { majors, minors } = ruler(g);
  const texts = labelled ? textsAt(g, majors, reach, 1) : [];
  const gap = gapOf(g.radius);
  const inner = Math.max(
    0,
    p.bare
      ? (ring?.[0] ?? g.radius)
      : g.radius - (tick ? g.thickness * 1.3 : g.thickness),
  );
  let edge = inner;
  let inside: Span | null = null;
  if (p.scale === "inside") {
    inside = [inner - gap - g.radius * RULER.major, inner - gap];
    edge = inside[0];
    const own = textsAt(g, majors, edge, -1);
    // 숫자가 안쪽을 반 넘게 차지하면 뺀다.
    const depth = Math.max(
      0,
      ...own.map(
        (m) =>
          edge - Math.hypot(m.x - g.cx, m.y - g.cy) + halfWidth(m, fontSize),
      ),
    );
    if (depth < edge * 0.45) {
      texts.push(...own);
      edge -= depth;
    }
  }

  // 가운데 글자 — 안쪽 부품이 있으면 그 자리를 남기고 줄인다. 반원은 글자가 지름선 위에 쌓인다.
  let big = o.bigOf(g.radius);
  const span = () =>
    Math.hypot(
      approxTextWidth(say(model.value), big) / 2,
      semi ? big + (o.label ? fontSize * 1.2 : big * 0.05) : big * 0.5,
    );
  const filled = () => p.disc || p.dots > 0 || p.sector !== null;
  let limit = Math.max(0, edge * (filled() || p.needle ? CORE.max : 0.95));
  while (big > fontSize * 0.8 && span() > limit) big *= 0.94;
  // 숫자가 그래도 들지 않는 작은 게이지는 숫자와 겹칠 부품을 뺀다.
  if ((filled() || p.needle) && span() > limit) {
    p = { ...p, disc: false, dots: 0, sector: null, needle: null };
    limit = edge * 0.95;
  }
  // 바늘은 한 방향만 쓰므로 설명은 더 넓게 두고, 바늘이 그 바깥에서 시작한다.
  const wide = filled()
    ? limit
    : Math.max(limit, Math.min(edge * 0.9, inner - gap - g.radius * 0.15));
  // 줄어든 숫자와 설명이 겹치지 않을 만큼 — 큰 숫자에서는 숫자 크기의 반.
  const labelAt = Math.max(big * 0.5, big * 0.2 + fontSize * 0.6);
  const labelY = semi ? fontSize * 1.1 : labelAt + fontSize * 0.5;
  const label = fitText(
    o.label,
    2 *
      Math.min(
        Math.sqrt(Math.max(0, wide * wide - labelY * labelY)),
        // (좁은 각도는 중심이 상자 옆 변에 가깝다.)
        g.cx - outer.x,
        outer.x + outer.w - g.cx,
      ),
    fontSize,
  );
  const core = Math.min(
    wide,
    Math.max(
      span() + fontSize * 0.3,
      edge * CORE.min,
      label ? Math.hypot(approxTextWidth(label, fontSize) / 2, labelY) : 0,
    ),
  );
  return {
    g,
    inner,
    core,
    edge,
    reach,
    band,
    ring,
    ruler: outside ?? inside,
    majors,
    minors,
    texts:
      o.zoom > 1
        ? texts.map((mark) => ({ ...mark, fontScale: r2(o.zoom) }))
        : texts,
    big,
    label,
    labelAt,
    parts: p,
  };
}

/** 이어지는 색을 45° 안쪽 조각으로 나눈다 — 조각마다 두 팔레트 색의 자리에 맞춘 gradient (원뿔 gradient 대신). */
function rampSlices(
  g: GaugeGeometry,
  radius: number,
  frac: number,
  colors: readonly number[],
) {
  const spans = colors.length - 1;
  const per = Math.max(1, Math.ceil((g.sweep * frac) / spans / 45));
  return Array.from({ length: spans * per }, (_, k) => {
    const t0 = (frac * k) / (spans * per);
    const t1 = (frac * (k + 1)) / (spans * per);
    const a = at(g, radius, t0);
    const b = at(g, radius, t1);
    const from = k % per;
    const on = (n: number): [number, number] => [
      r2(a.x + (b.x - a.x) * (n - from)),
      r2(a.y + (b.y - a.y) * (n - from)),
    ];
    const i = Math.floor(k / per);
    return {
      t0,
      t1,
      series: colors[i],
      gradient: rampGradient([colors[i], colors[i + 1]], on(0), on(per)),
    };
  });
}

const boxOf = (g: GaugeGeometry, radius: number): Rect => ({
  x: r2(g.cx - radius),
  y: r2(g.cy - radius),
  w: r2(radius * 2),
  h: r2(radius * 2),
});

/** 값까지의 호 — 한 색, 또는 이어지는 색의 조각들. 번짐은 색마다가 아니라 맨 아래 한 번만 건다. */
export function gaugeValueMarks(o: {
  g: GaugeGeometry;
  span: Span;
  frac: number;
  corner: number;
  paint: ChartPaintRole;
  parts: GaugeParts | null;
  id: string;
}): PathMark[] {
  const { g, parts } = o;
  const [r0, r1] = o.span;
  if (!(o.frac > 0.002)) return [];
  const arc = (t0: number, t1: number, fill: Partial<PathMark>): PathMark => ({
    kind: "path",
    // 값 호 — 차트 전체가 대상 하나 (`value`) 라 가리키면 값 호가 밝아진다 (hover 강조, 2026-11-30).
    brighten: [o.id],
    d: roundedSlicePath(
      g.cx,
      g.cy,
      r1,
      r0,
      g.start + g.sweep * t0,
      g.sweep * (t1 - t0),
      o.corner,
    ),
    bbox: boxOf(g, r1),
    ...fill,
    fillRule: "evenodd",
  });
  const glow = parts?.glow ? { glow: true } : {};
  const ramp = parts?.ramp;
  if (!ramp) return [arc(0, o.frac, { fillPaint: o.paint, ...glow })];
  const slices = rampSlices(g, (r0 + r1) / 2, o.frac, ramp);
  // 이웃 조각과 둥근 모서리만큼 겹친다 — 이음매가 비지 않고, 겹친 자리의 색은 같다.
  const lap =
    ((Math.min(o.corner, (r1 - r0) / 2) + 1) / Math.max(1, r0)) *
    (180 / Math.PI / g.sweep);
  return [
    ...(parts?.glow
      ? [arc(0, o.frac, { fillSeries: ramp[1], fillOpacity: 1, glow: true })]
      : []),
    ...slices.map(({ t0, t1, series, gradient }, k) =>
      arc(
        k === 0 ? 0 : Math.max(0, t0 - lap),
        k === slices.length - 1 ? o.frac : Math.min(o.frac, t1 + lap),
        { fillSeries: series, fillGradient: gradient },
      ),
    ),
  ];
}

/** 켜진 눈금 (번짐 · 이어지는 색) — 색마다 path 하나로 모은다: 눈금마다 번지면 이웃 눈금을 덮는다. */
export function gaugeTickMarks(o: {
  g: GaugeGeometry;
  parts: GaugeParts;
  ticks: readonly { t: number; d: string }[];
  frac: number;
  width: number;
  /** 눈금 가운데의 반지름 */
  radius: number;
  paint: ChartPaintRole;
  id: string;
}): PathMark[] {
  const { g, parts } = o;
  const path = (
    ticks: readonly { d: string }[],
    look: Partial<PathMark>,
  ): PathMark[] =>
    ticks.length === 0
      ? []
      : [
          {
            kind: "path",
            brighten: [o.id],
            d: ticks.map((tick) => tick.d).join(" "),
            bbox: boxOf(g, g.radius),
            strokeWidth: o.width,
            ...look,
          },
        ];
  const glow = parts.glow ? { glow: true } : {};
  const alert = o.ticks.filter((tick) => tick.t >= parts.band);
  const calm = o.ticks.filter((tick) => !(tick.t >= parts.band));
  return [
    ...(parts.ramp
      ? [
          ...(parts.glow
            ? path(calm, { strokeSeries: parts.ramp[1], glow: true })
            : []),
          ...rampSlices(g, o.radius, o.frac, parts.ramp).flatMap(
            ({ t0, t1, series, gradient }, k, all) =>
              path(
                calm.filter(
                  ({ t }) =>
                    (k === 0 || t >= t0) && (k === all.length - 1 || t < t1),
                ),
                { strokeSeries: series, strokeGradient: gradient },
              ),
          ),
        ]
      : path(calm, { strokePaint: o.paint, ...glow })),
    ...path(alert, { strokePaint: "negative", ...glow }),
  ];
}

const openArc = (g: GaugeGeometry, radius: number) => {
  const a = at(g, radius, 0);
  const b = at(g, radius, 1);
  return `M ${a.x} ${a.y} A ${r2(radius)} ${r2(radius)} 0 ${+(g.sweep > 180)} 1 ${b.x} ${b.y}`;
};
const line = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  `M ${a.x} ${a.y} L ${b.x} ${b.y}`;

/** 호 아래 (부채꼴) 와 위 (나머지 부품) 의 표식, 값이 보이는 반지름 범위 (호가 없을 때의 가리킴 자리). */
export function drawGaugeParts(o: {
  layout: GaugeLayout;
  props: ChartProps;
  model: GaugeModel;
  outer: Rect;
  paint: ChartPaintRole;
  id: string;
}): { under: Mark[]; over: Mark[]; lit: Span | null } {
  const { layout: l, model, paint, id } = o;
  const p = l.parts;
  const { g } = l;
  const { cx, cy, radius, start, sweep } = g;
  const { frac } = model;
  const has = frac > 0.002;
  const gap = gapOf(radius);
  const under: Mark[] = [];
  const over: Mark[] = [];
  const litSpans: Span[] = [];
  const brighten = [id];
  // 값이 아닌 데이터 색 — 고르지 않으면 같이 빠지지만, 가리켜도 밝아지지 않는다.
  const idle = markSelectTargets(o.props, brighten);
  const slice = (span: Span, t0: number, t1: number) => ({
    kind: "path" as const,
    d: roundedSlicePath(
      cx,
      cy,
      span[1],
      span[0],
      start + sweep * t0,
      sweep * (t1 - t0),
      0,
    ),
    bbox: boxOf(g, span[1]),
    fillRule: "evenodd" as const,
  });

  // 원판 — 가운데 글자를 두른다. 아래가 모자라면 (반원 · 좁은 각도) 호와 같은 각도만.
  const discWidth = Math.max(1.5, radius * (p.bare ? 0.026 : 0.016));
  const from = l.core + (p.disc ? discWidth / 2 + gap / 2 : 0);
  if (p.disc) {
    const round =
      cy + l.core + discWidth <= o.outer.y + o.outer.h &&
      cy - l.core - discWidth >= o.outer.y &&
      cx + l.core + discWidth <= o.outer.x + o.outer.w &&
      cx - l.core - discWidth >= o.outer.x;
    over.push({
      kind: "path",
      d: round ? circlePath(cx, cy, l.core) : openArc(g, l.core),
      bbox: boxOf(g, l.core),
      strokeWidth: r2(discWidth),
      // 호가 있으면 값의 색, 없으면 글자 색.
      ...(p.bare
        ? { role: "reference" as const, strokeOpacity: 0.75 }
        : { brighten, strokePaint: paint }),
    });
  }

  // 부채꼴 — 원뿔 gradient 가 없어 끝을 맞춘 옅은 호를 겹쳐 값 쪽으로 짙어지게 한다 (이웃한 조각의 이음매가 없다).
  if (p.sector && has) {
    const span: Span = [from, l.edge - (p.sector === "stripes" ? gap : 0)];
    if (p.sector === "conic") {
      const n = Math.max(2, Math.ceil((sweep * frac) / 6));
      const each = 1 - (1 - SECTOR_OPACITY) ** (1 / n);
      for (let k = 0; k < n; k++)
        under.push({
          ...slice(span, (frac * k) / n, frac),
          brighten,
          fillPaint: paint,
          fillOpacity: each,
        });
    } else
      under.push({
        ...slice(span, 0, frac),
        brighten,
        fillPaint: paint,
        ...(p.sector === "stripes"
          ? { fillPattern: "stripes" as const }
          : {
              fillGradient: {
                shape: "radial" as const,
                x1: cx,
                y1: cy,
                x2: r2(cx + span[1]),
                y2: cy,
                stops: [
                  { offset: r2(span[0] / span[1]), opacity: 0 },
                  { offset: 1, opacity: SECTOR_OPACITY + 0.2 },
                ],
              },
            }),
      });
    litSpans.push(span);
  }

  if (l.ring) {
    over.push(
      { ...slice(l.ring, 0, 1), fillRole: "axis" },
      ...gaugeValueMarks({
        g,
        span: l.ring,
        frac,
        corner: 0,
        paint,
        // 번짐 · 이어지는 색은 값을 보이는 주된 호에만 — 호가 없으면 고리가 그것이다.
        parts: p.bare ? p : null,
        id,
      }),
    );
    if (has) litSpans.push(l.ring);
  }
  if (l.band)
    over.push({
      ...slice(l.band, p.band, 1),
      ...idle,
      fillPaint: "negative",
    });

  if (p.dots > 0) {
    const top = l.edge - gap;
    const room = top - from - radius * DOT.step * DOT.radius;
    // 점이 뭉개질 만큼 좁으면 줄 수를 줄인다.
    const count = Math.min(p.dots, Math.max(1, Math.floor(room / 3) + 1));
    const step = Math.max(
      2,
      Math.min(radius * DOT.step, room / Math.max(1, count - 1)),
    );
    const size = Math.max(0.6, step * DOT.radius);
    for (let k = 0; k < count; k++) {
      const r = top - size - k * step;
      if (r <= size) break;
      const turns = Math.max(2, Math.round((r * sweep * Math.PI) / 180 / step));
      const on: string[] = [];
      const off: string[] = [];
      for (let i = 0; i < turns + (isFull(g) ? 0 : 1); i++) {
        const c = at(g, r, i / turns);
        (has && i / turns <= frac + 1e-6 ? on : off).push(
          circlePath(c.x, c.y, size),
        );
      }
      const opacity = 1 - (DOT.fade * k) / Math.max(1, count - 1);
      for (const [list, alpha, link] of [
        [off, opacity * DOT.unlit, idle],
        [on, opacity, { brighten }],
      ] as const)
        if (list.length > 0)
          over.push({
            kind: "path",
            ...link,
            d: list.join(" "),
            bbox: boxOf(g, r + size),
            fillPaint: paint,
            fillOpacity: r2(alpha),
          });
      if (has) litSpans.push([r - size, r + size]);
    }
  }

  if (l.ruler) {
    const [r0, r1] = l.ruler;
    const outside = p.scale === "outside";
    const short = radius * RULER.minor;
    const f = (v: number) => (v - model.min) / (model.max - model.min);
    // 값까지는 진하게 — 큰 눈금은 글자 색, 작은 눈금은 축 색.
    for (const [values, span, width, look] of [
      [
        l.minors,
        outside ? [r0, r0 + short] : [r1 - short, r1],
        Math.max(1, radius * RULER.thin),
        [{ role: "axis", strokeOpacity: 0.35 }, { role: "axis" }],
      ],
      [
        l.majors.filter((v) => !isFull(g) || v < model.max),
        [r0, r1],
        Math.max(1.5, radius * RULER.bold),
        [{ role: "axis", strokeOpacity: 0.6 }, { role: "reference" }],
      ],
    ] as const)
      [false, true].forEach((passed, i) => {
        const marks = values.filter((v) => v <= model.value === passed);
        if (marks.length > 0)
          over.push({
            kind: "path",
            d: marks
              .map((v) => line(at(g, span[0], f(v)), at(g, span[1], f(v))))
              .join(" "),
            bbox: boxOf(g, r1),
            strokeWidth: r2(width),
            ...look[i],
          });
      });
  }

  if (p.needle) {
    const width = Math.max(1.5, radius * NEEDLE.line);
    const reach =
      p.tip === "inner"
        ? l.inner - gap / 2
        : p.tip === "outer"
          ? radius
          : l.reach;
    const tipR = reach - width / 2;
    const tailR = Math.min(
      tipR - width,
      Math.max(from + width / 2, tipR - radius * p.length),
    );
    const tip = at(g, tipR, frac);
    const tail = at(g, tailR, frac);
    if (p.needle === "line" || p.needle === "gradient")
      over.push({
        kind: "line",
        x1: tail.x,
        y1: tail.y,
        x2: tip.x,
        y2: tip.y,
        role: "reference",
        width: r2(width),
        ...(p.needle === "gradient"
          ? {
              fade: {
                x1: tail.x,
                y1: tail.y,
                x2: tip.x,
                y2: tip.y,
                stops: [
                  { offset: 0, opacity: 0 },
                  { offset: 1, opacity: 1 },
                ],
              },
            }
          : {}),
      });
    else {
      // 글자 색은 선으로만 그을 수 있어, 끝에서 넓은 변까지 부채처럼 그은 가는 선 하나로 속을 채운다.
      const kite = p.needle === "polygon";
      const half = Math.max(2, radius * (kite ? NEEDLE.waist : NEEDLE.base));
      const waist = kite ? tailR + (tipR - tailR) * 0.25 : tailR;
      const mid = at(g, waist, frac);
      const a = ((start + sweep * frac) * Math.PI) / 180;
      const n = Math.ceil(half * 2);
      const rays = Array.from({ length: n + 1 }, (_, i) => {
        const s = half * ((2 * i) / n - 1);
        const p1 = {
          x: r2(mid.x + Math.cos(a) * s),
          y: r2(mid.y + Math.sin(a) * s),
        };
        return `${kite ? `${line(tail, p1)} L` : `M ${p1.x} ${p1.y} L`} ${tip.x} ${tip.y}`;
      });
      over.push({
        kind: "path",
        d: rays.join(" "),
        bbox: boxOf(g, tipR),
        role: "reference",
        strokeWidth: 1.5,
      });
    }
  }
  return {
    under,
    over: [...over, ...l.texts],
    lit:
      litSpans.length > 0
        ? [
            Math.min(...litSpans.map((s) => s[0])),
            Math.max(...litSpans.map((s) => s[1])),
          ]
        : null,
  };
}
