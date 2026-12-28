/**
 * ADR-306 Phase 4 — candlestick (breakdown §2.2 #31). 뜻은 ztd-charts 0.5.0 (`3c4376c`, MIT —
 * `src/charts/candlestick.tsx` · `toCandles` · `mergeCandles` · `movingAverage` · `maPeriods`) 을 따른다:
 * 날짜면 시점 순, 종가 없는 행은 빼고 시가 · 고가 · 저가가 비면 이웃 값, 봉이 그림 폭 / 4 를 넘으면
 * 이웃 봉을 합친다 (시가 = 첫 봉 · 종가 = 끝 봉 · 고저 = 끝값 · 거래량 = 합), 상승 positive · 하락 negative (참조 실측),
 * 이동평균은 합치기 전 종가로.
 *
 * 편차: ztd 의 brush (구간 선택) · 주석 · 마지막 값 표는 Phase 6 (공통 상호작용) 몫이다. 가격 축 범위
 * 고정은 `valueMin` · `valueMax` (ztd `yDomain`).
 */
import { areaFillGradient } from "../../marks/area";
import {
  annotationValues,
  buildAnnotationMarks,
  resolveAnnotations,
} from "../../marks/annotations";
import { gridLineStroke } from "../../gridLine";
import { hasHighlight, highlightIndex } from "../../highlight";
import { chartEmphasisOn } from "../../hoverKinds";
import { chartItemLooks, withItemLook } from "../../marks/itemLook";
import { chartSignIdentity } from "../../presentation";
import { approxTextWidth, linearScale, r2 } from "../../scales";
import type {
  AxisScene,
  ChartPaintRole,
  ChartTarget,
  LineMark,
  Mark,
  PathMark,
  TextMark,
} from "../../types";
import {
  categoryLabels,
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
  withLayerExtent,
} from "../category/common";
import { chartLayerParts } from "../registry";
import {
  fieldKey,
  numberList,
  numberOption,
  readLabel,
  readNumber,
  requireField,
} from "../fields";
import { fitDomain, ticksFor } from "../niceScale";
import { roundRectPath } from "../shapes";
import { chartTimeParser } from "../../series";

export interface Candle {
  /** 정렬 뒤 첫 봉 인덱스 */
  i: number;
  /** 합친 봉 수 */
  span: number;
  label: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  rows: number[];
}

/** 축에 적는 이름 — 합친 봉은 첫 기간. */
const dayOf = (q: Candle) => q.label.split(" ~ ")[0]!;

/** 심지 두께 (참조 `candlestick-default` 실측). */
const WICK_WIDTH = 1.5;

/** 이웃 봉을 묶어 max 개 이하로. */
export function mergeCandles(cs: readonly Candle[], max: number): Candle[] {
  if (cs.length <= max || max < 2) return [...cs];
  const size = Math.ceil(cs.length / max);
  const out: Candle[] = [];
  for (let a = 0; a < cs.length; a += size) {
    const g = cs.slice(a, a + size);
    const first = g[0];
    const last = g[g.length - 1];
    let h = -Infinity;
    let l = Infinity;
    let v = 0;
    let hasV = false;
    for (const q of g) {
      h = Math.max(h, q.h);
      l = Math.min(l, q.l);
      if (Number.isFinite(q.v)) {
        v += q.v;
        hasV = true;
      }
    }
    out.push({
      i: first.i,
      span: g.reduce((s, q) => s + q.span, 0),
      label: g.length > 1 ? `${first.label} ~ ${last.label}` : first.label,
      o: first.o,
      h,
      l,
      c: last.c,
      v: hasV ? v : NaN,
      rows: g.flatMap((q) => q.rows),
    });
  }
  return out;
}

/** 단순 이동평균 — 앞쪽 period − 1 개는 NaN. */
export function movingAverage(
  values: readonly number[],
  period: number,
): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  if (period < 1) return out;
  let sum = 0;
  for (let k = 0; k < values.length; k++) {
    sum += values[k];
    if (k >= period) sum -= values[k - period];
    if (k >= period - 1) out[k] = sum / period;
  }
  return out;
}

/** 그릴 이동평균 기간 — 2 이상 · 봉 수 미만 · 앞의 3 개. */
export function maPeriods(ma: readonly number[], count: number): number[] {
  return ma
    .map((d) => Math.round(d))
    .filter((d) => d >= 2 && d < count)
    .slice(0, 3);
}

export interface CandlestickModel {
  candles: Candle[];
  hasVolume: boolean;
}

export function candlestickModel(
  ctx: CategoryContext,
): CandlestickModel | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Date", props.dimension);
  // ADR-312 Decision 3 — 주 값 (종가) 은 `metric`.
  const close = requireField(input, "Close", props.metric);
  if (!input.ok || dimension === null || close === null) return null;
  const open = fieldKey(props.openField);
  const high = fieldKey(props.highField);
  const low = fieldKey(props.lowField);
  const volume = fieldKey(props.volumeField);
  // 시점 → epoch ms (정렬 키). ztd `toCandles` 처럼 시각 전체로 — 날짜만 자르면 같은 날의 시간봉 순서가 데이터
  //   순서로 남는다. ADR-312 Decision 9 — 해석은 시간 축 · calendar 와 같은 `chartTimeParser`.
  const parse = chartTimeParser(props);
  const raw = rows.map((row, i) => {
    const t = parse(row[dimension]);
    return {
      i,
      label: readLabel(row, dimension),
      t,
      c: readNumber(row, close),
      o: readNumber(row, open),
      h: readNumber(row, high),
      l: readNumber(row, low),
      v: readNumber(row, volume),
    };
  });
  const dated = raw.length > 0 && raw.every((r) => r.t !== null);
  const kept = raw.filter((r) => Number.isFinite(r.c));
  if (dated) kept.sort((a, b) => a.t! - b.t!);
  const candles: Candle[] = [];
  let prev = NaN;
  kept.forEach((r, k) => {
    const o = Number.isFinite(r.o) ? r.o : Number.isFinite(prev) ? prev : r.c;
    const h = Math.max(o, r.c, Number.isFinite(r.h) ? r.h : -Infinity);
    const l = Math.min(o, r.c, Number.isFinite(r.l) ? r.l : Infinity);
    candles.push({
      i: k,
      span: 1,
      label: r.label,
      o,
      h,
      l,
      c: r.c,
      v: r.v,
      rows: [r.i],
    });
    prev = r.c;
  });
  return {
    candles,
    hasVolume: volume !== null && candles.some((q) => Number.isFinite(q.v)),
  };
}

export function candlestickScene(given: CategoryContext) {
  // ADR-328 Phase 4 — 레이어 (선 · 점): 가격 축에 그린다. 합친 봉의 선 값은 그 봉에 든 시점들의 평균. 없으면 지금 그대로.
  const layers = chartLayerParts()?.planFamilyLayers?.(given) ?? null;
  const ctx = layers?.ctx ?? given;
  const model = candlestickModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (model.candles.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const all = model.candles;
  const plotW0 = Math.max(40, outer.w - 56);
  const cs = mergeCandles(all, Math.max(8, Math.round(plotW0 / 4)));
  if (cs.length < all.length)
    input.warning(
      "budget.rowsTruncated",
      `${all.length} candles merged into ${cs.length}`,
      String(all.length),
    );
  const n = cs.length;
  let lo = Infinity;
  let hi = -Infinity;
  let vmax = 0;
  for (const q of cs) {
    lo = Math.min(lo, q.l);
    hi = Math.max(hi, q.h);
    if (Number.isFinite(q.v)) vmax = Math.max(vmax, q.v);
  }
  // ADR-306 Phase 6 — 주석 (값 구간은 가격 축 범위에 넣는다 — 시리즈 종류와 같은 규칙).
  const notes = resolveAnnotations(props.annotations);
  for (const v of annotationValues(notes)) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  [lo, hi] = withLayerExtent(
    layers,
    lo,
    hi,
    cs.map((q) => q.rows),
  );
  const top = outer.y + 10;
  // 숨긴 쪽 눈금 글자의 자리도 없앤다 (`tickLabelAxis`, ADR-352 Phase 7-B).
  const showX = props.tickLabelAxis !== "y";
  const showY = props.tickLabelAxis !== "x";
  const bottomRoom = showX ? fontSize + 10 : 4;
  const base = outer.y + outer.h - bottomRoom;
  // 작은 상자 (Library 표본 칸 · 좁은 카드) 는 가격 봉만 — 거래량 띠 · 이동평균 이름이 그림을 덮는다.
  const roomy = outer.h >= fontSize * 14;
  const showVolume = model.hasVolume && roomy;
  const volH = showVolume ? Math.max(28, (base - top) * 0.18) : 0;
  const priceBottom = base - (showVolume ? volH + 8 : 0);
  if (priceBottom - top < 8) return sceneOf(ctx, { marks: [] });
  const yCount = Math.max(2, Math.round((priceBottom - top) / 60));
  // 가격 축 범위 고정 (ztd `yDomain`) — 한쪽만 주면 그쪽만 고정하고 나머지는 자동.
  const auto = fitDomain(lo, hi, yCount, { zero: false });
  const fixedMin =
    typeof props.valueMin === "number" && Number.isFinite(props.valueMin)
      ? props.valueMin
      : auto[0];
  const fixedMax =
    typeof props.valueMax === "number" && Number.isFinite(props.valueMax)
      ? props.valueMax
      : auto[1];
  const dom: [number, number] =
    fixedMin < fixedMax ? [fixedMin, fixedMax] : auto;
  const yTicks = ticksFor(dom[0], dom[1], yCount);
  const right =
    Math.max(
      showY
        ? Math.max(...yTicks.map((t) => approxTextWidth(fx(t), fontSize)), 8) +
            8
        : 0,
      // (강조한 봉의 가격 글자는 눈금을 숨겨도 이 자리에 선다.)
      showY || hasHighlight(props.highlight)
        ? approxTextWidth(fx(hi), fontSize) + 14
        : 0,
    ) + 4;
  // 가격 축의 자리 — 기본 오른쪽 (ADR-352 Phase 7-B 의 `yAxisPosition: start` 는 왼쪽).
  const left = props.yAxisPosition === "start";
  const x0 = outer.x + (left ? right : 4);
  const x1 = outer.x + outer.w - (left ? 4 : right);
  const priceX = (gap: number) => r2(left ? x0 - gap : x1 + gap);
  const priceAnchor = left ? "end" : "start";
  if (x1 - x0 < 8) return sceneOf(ctx, { marks: [] });
  const step = (x1 - x0) / n;
  const padding = numberOption(props.barPadding, -1, 0, 90);
  const bodyW = Math.max(
    1,
    padding < 0 ? Math.min(18, step * 0.64) : step * (1 - padding / 100),
  );
  const cx = (k: number) => x0 + step * (k + 0.5);
  const y = linearScale(dom, [priceBottom, top]);
  const vy = (v: number) =>
    base - (vmax > 0 && Number.isFinite(v) ? (v / vmax) * volH : 0);

  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const grid: LineMark[] = [];
  const ticks: TextMark[] = [];
  const stroke = gridLineStroke(props.gridLine, ctx.metrics.gridDash);
  for (const t of yTicks) {
    const ty = r2(y(t));
    if (ty < top - 0.5 || ty > priceBottom + 0.5) continue;
    if (stroke)
      grid.push({
        kind: "line",
        x1: r2(x0),
        y1: ty,
        x2: r2(x1),
        y2: ty,
        role: "grid",
        ...stroke,
      });
    if (!showY) continue;
    ticks.push({
      kind: "text",
      x: priceX(6),
      y: ty,
      text: fx(t),
      anchor: priceAnchor,
      baseline: "middle",
      role: "tick",
    });
  }
  const axes: AxisScene[] = [{ axis: "y", line: null, grid, ticks }];
  if (showVolume)
    marks.push({
      kind: "line",
      x1: r2(x0),
      y1: r2(base),
      x2: r2(x1),
      y2: r2(base),
      role: "grid",
    });

  // ADR-352 Phase 2 — 봉 방향 색의 안내선 (`guideLine` 을 정한 차트만) · 몸통의 세로 색 변화 (`shapeGradient`).
  const guided = props.guideLine !== undefined && props.guideLine !== "auto";
  const emphasis = chartEmphasisOn(props);
  const dateY = base + fontSize * 0.5 + 5;
  const looks = chartItemLooks(props, ctx.metrics.seriesCount);
  cs.forEach((q, k) => {
    const rising = q.c >= q.o;
    const paint: ChartPaintRole = rising ? "positive" : "negative";
    // ADR-352 Phase 7-B — 상승 · 하락에 적은 색은 몸통 · 심지 · 거래량 · 툴팁이 같이 따르고 무늬는 몸통에만.
    const look = looks.get(chartSignIdentity(rising ? "up" : "down"));
    const color = look?.paletteIndex;
    const stroke =
      color === undefined ? { strokePaint: paint } : { strokeSeries: color };
    const xx = cx(k);
    // 가리킨 봉의 거래량 막대 · 심지 · 몸통이 밝아진다 (사용자 2026-12-01).
    const brighten = [`candle-${k}`];
    if (showVolume && Number.isFinite(q.v)) {
      const vTop = vy(q.v);
      marks.push({
        kind: "rect",
        brighten,
        x: r2(xx - bodyW / 2),
        y: r2(vTop),
        w: r2(bodyW),
        h: r2(Math.max(0, base - vTop)),
        ...(color === undefined
          ? { seriesIndex: 0, fillPaint: paint }
          : { seriesIndex: color }),
        fillOpacity: 0.32,
      });
    }
    const bodyTop = Math.min(y(q.o), y(q.c));
    const bodyH = Math.max(1, Math.abs(y(q.c) - y(q.o)));
    const [highY, lowY] = [r2(y(q.h)), r2(y(q.l))];
    marks.push(
      look?.pattern || color !== undefined
        ? {
            kind: "path",
            brighten,
            // 무늬의 틈으로 심지가 비치지 않게 몸통 위 · 아래만 긋는다.
            d: look?.pattern
              ? `M${r2(xx)},${highY}L${r2(xx)},${r2(bodyTop)}M${r2(xx)},${r2(bodyTop + bodyH)}L${r2(xx)},${lowY}`
              : `M${r2(xx)},${highY}L${r2(xx)},${lowY}`,
            bbox: { x: r2(xx - 0.5), y: highY, w: 1, h: r2(lowY - highY) },
            ...stroke,
            strokeWidth: WICK_WIDTH,
            strokeCap: "butt" as const,
          }
        : {
            kind: "line",
            brighten,
            x1: r2(xx),
            y1: highY,
            x2: r2(xx),
            y2: lowY,
            role: "axis",
            paint,
            width: WICK_WIDTH,
          },
    );
    const body: PathMark = {
      kind: "path",
      brighten,
      d: roundRectPath(
        xx - bodyW / 2,
        bodyTop,
        bodyW,
        bodyH,
        bodyW >= 6 ? 1.5 : 0,
      ),
      bbox: {
        x: r2(xx - bodyW / 2),
        y: r2(bodyTop),
        w: r2(bodyW),
        h: r2(bodyH),
      },
      ...(color === undefined
        ? { fillPaint: paint }
        : { fillSeries: color, fillOpacity: 1 }),
      ...(look?.pattern ? { ...stroke, strokeWidth: 1 } : {}),
      ...(props.shapeGradient === true
        ? {
            fillGradient: areaFillGradient(
              {
                x: r2(xx - bodyW / 2),
                y: r2(bodyTop),
                w: r2(bodyW),
                h: r2(bodyH),
              },
              "vertical",
              r2(y(q.o)),
            ),
          }
        : {}),
    };
    marks.push(
      withItemLook(
        body,
        look,
        color ?? paint,
        [r2(xx), r2(bodyTop)],
        [r2(xx), r2(bodyTop + bodyH)],
      ),
    );
    const prevClose = k > 0 ? cs[k - 1].c : NaN;
    const change =
      Number.isFinite(prevClose) && prevClose !== 0
        ? ((q.c - prevClose) / Math.abs(prevClose)) * 100
        : null;
    targets.push({
      id: `candle-${k}`,
      key: q.label,
      value: q.c,
      x: r2(xx),
      y: r2(y(q.h)),
      rect: {
        x: r2(x0 + step * k),
        y: r2(top),
        w: r2(step),
        h: r2(base - top),
      },
      rows: q.rows,
      // 가리킴 강조 — 안내선 · 종가의 점 · 날짜 배지.
      ...(emphasis
        ? {
            points: [
              {
                x: r2(xx),
                y: r2(y(q.c)),
                si: 0,
                series: color ?? 0,
                ...(color === undefined ? { paint } : {}),
              },
            ],
            ...(showX ? { pill: r2(dateY), axisLabel: dayOf(q) } : {}),
          }
        : {}),
      ...(guided || emphasis
        ? {
            guide: {
              y0: r2(top),
              y1: r2(base),
              // (팔레트 색을 적은 봉의 안내선은 축 색 — 뜻 있는 색은 그 색. 강조만 켠 차트도 축 색.)
              ...(!guided
                ? {}
                : color === undefined
                  ? { paint }
                  : look?.paint
                    ? { paint: look.paint }
                    : {}),
            },
          }
        : {}),
      title: q.label,
      entries: [
        { label: "Open", text: fx(q.o) },
        { label: "High", text: fx(q.h) },
        { label: "Low", text: fx(q.l) },
        {
          label: "Close",
          text: fx(q.c),
          ...(color === undefined ? { paint } : { series: color }),
        },
        ...(change !== null
          ? [
              {
                label: "Change",
                text: `${change >= 0 ? "+" : ""}${Math.round(change * 100) / 100}%`,
              },
            ]
          : []),
        ...(Number.isFinite(q.v) ? [{ label: "Volume", text: fx(q.v) }] : []),
      ],
    });
  });

  // 이동평균 — 합치기 전 종가로 내고 합친 봉의 끝 자리 값을 쓴다.
  const closes = all.map((q) => q.c);
  const periods = maPeriods(numberList(props.movingAverages), closes.length);
  let maX = x0 + 2;
  periods.forEach((d, mi) => {
    const full = movingAverage(closes, d);
    const vals = cs.map((q) => full[q.i + q.span - 1]);
    let path = "";
    vals.forEach((v, k) => {
      if (Number.isFinite(v))
        path += `${path ? "L" : "M"}${r2(cx(k))},${r2(y(v))}`;
    });
    if (path) {
      const mark: PathMark = {
        kind: "path",
        d: path,
        bbox: {
          x: r2(x0),
          y: r2(top),
          w: r2(x1 - x0),
          h: r2(priceBottom - top),
        },
        strokeWidth: mi === 0 ? 1.4 : 1.2,
        // ztd 색 순서 ink · muted · dim → 축 · 중립 · 격자 토큰.
        ...(mi === 0
          ? { role: "axis" as const }
          : mi === 1
            ? { strokePaint: "neutral" as const }
            : { role: "grid" as const }),
      };
      marks.push(mark);
    }
    if (!roomy) return;
    const lastV = vals[vals.length - 1];
    const text = `MA${d} ${Number.isFinite(lastV) ? fx(lastV) : "-"}`;
    const wide = approxTextWidth(text, fontSize);
    // (상자 밖으로 나가는 이름부터는 적지 않는다 — 잘린 숫자는 다른 값으로 읽힌다.)
    if (maX + wide > outer.x + outer.w) {
      maX = Infinity;
      return;
    }
    texts.push({
      kind: "text",
      x: r2(maX),
      y: r2(top + 2),
      text,
      anchor: "start",
      baseline: "middle",
      role: "legend",
    });
    maX += wide + 10;
  });

  // 날짜 글자는 상자 안에 들 때만 (가장자리 봉의 가운데 정렬 글자가 상자 밖으로 나가 잘린다).
  const dateAxis = categoryLabels(
    ctx,
    // 합친 봉의 축 글자는 첫 기간 — 「a ~ b」 범위는 툴팁 제목에 둔다.
    showX ? cs.map(dayOf) : [],
    cs.map((_, k) => cx(k)),
    dateY,
  );
  dateAxis.ticks = dateAxis.ticks.filter((t) => {
    const half = approxTextWidth(t.text, fontSize) / 2;
    return t.x - half >= outer.x && t.x + half <= outer.x + outer.w;
  });
  axes.push(dateAxis);
  // 주석 — 봉 칸 (범주 이름 = 봉 이름, 칸 절반 = step / 2, 예측은 칸 왼쪽 끝부터 — ztd edge). 주말 음영은
  //   시간 축이 아니라 그리지 않는다 (봉 x 는 범주 칸).
  const annotated = buildAnnotationMarks({
    list: notes,
    axis: {
      at: (v) => {
        const k = cs.findIndex((q) => q.label === v);
        return k < 0 ? null : cx(k);
      },
      half: step / 2,
      lo: x0,
      hi: x1,
    },
    value: y,
    plot: { x: x0, y: top, w: x1 - x0, h: priceBottom - top },
    orientation: "vertical",
    fontSize,
    trendPoints: cs.map((q, k) => ({ along: cx(k), across: y(q.c) })),
    edge: true,
    groupEvents: props.groupEvents === true,
  });
  marks.unshift(...annotated.under);
  marks.push(...annotated.over);
  // ADR-306 Phase 6 — `highlight` (ztd candlestick 기본 last): 고른 봉의 종가 파선 · 가격 글자 (오른쪽 끝).
  const markK = highlightIndex(
    props.highlight,
    cs.map((q) => q.label),
    cs.map((q) => q.c),
    -1,
  );
  if (markK >= 0 && Number.isFinite(cs[markK].c)) {
    const yc = r2(y(cs[markK].c));
    marks.push({
      kind: "line",
      x1: r2(left ? x0 : cx(markK)),
      y1: yc,
      x2: r2(left ? cx(markK) : x1),
      y2: yc,
      role: "reference",
      dash: [3, 3],
    });
    texts.push({
      kind: "text",
      x: priceX(4),
      y: yc,
      text: fx(cs[markK].c),
      anchor: priceAnchor,
      baseline: "middle",
      role: "reference",
    });
  }
  const over = layers?.draw({
    orientation: "vertical",
    slots: cs.map((q, k) => ({ rows: q.rows, center: cx(k) })),
    value: y,
    targets,
  });
  return sceneOf(ctx, {
    marks: [...marks, ...(over?.marks ?? []), ...texts],
    axes,
    targets: over?.targets ?? targets,
    legend: layers?.legend,
  });
}
