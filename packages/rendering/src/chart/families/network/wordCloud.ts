/**
 * Word Cloud — 값이 큰 낱말일수록 큰 글자로 서로 겹치지 않게 모은다 (reaviz `WordCloud` — 사용자 「새 종류 추가」
 * 2026-12-01). reaviz 의 배치는 d3-cloud (canvas 로 글자 화소를 그려 충돌을 잰다 · `Math.random` 시작점 · 회전) 다.
 *
 * 옮긴 것: 글자 크기 = `scaleLinear().domain([0, max]).range(fontSizeRange)` (기본 12 ~ 50), 낱말 사이 3px
 * (`padding`), 큰 낱말부터 가운데에서 아르키메데스 나선 (d3-cloud `archimedeanSpiral` — 그림 비율 `e = w / h`,
 * `t × 0.1`) 으로 빈자리를 찾고 자리가 없으면 뺀다, 낱말마다 팔레트 색 (`colorScheme` 의 `getColor(index)`).
 *
 * 다르게 둔 것 (Canvas · DOM 이 같은 배치를 내야 한다): 충돌은 글자 화소가 아니라 글자 상자 (`approxTextWidth` ×
 * 글자 높이) 로, 시작점은 가운데 · 나선 방향은 늘 같게 (무작위 없음), 회전은 없음 (reaviz `rotations={0}` 과 같다 —
 * Canvas 글자 shape 에 회전이 없다). 가장 큰 글자는 그림 높이의 1/3 을 넘지 않는다 (작은 상자에서 한 낱말이 다 차지하지
 * 않게).
 */
import { moreText, roomScale } from "../shapes";
import { highlightSet } from "../../highlight";
import { approxTextWidth, r2 } from "../../scales";
import type { ChartTarget, Mark, TextMark } from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import { readLabel, readNumber, requireField } from "../fields";
import { pct } from "./tree";
import { markSelectTargets } from "../../selectionPaint";

/** 글자 크기 범위 · 낱말 사이 (reaviz `WordCloud` `fontSizeRange` · `padding`). */
export const WORD_CLOUD_FONT_RANGE: readonly [number, number] = [12, 50];
export const WORD_CLOUD_PADDING = 3;
/** 글자 상자 높이 = 글자 크기 × 이 값 (낱말의 위 · 아래 여백). */
const LINE = 1.1;

export interface WordItem {
  row: number;
  text: string;
  value: number;
}

export interface PlacedWord extends WordItem {
  /** 글자 가운데 (그림 영역 기준 px) */
  x: number;
  y: number;
  size: number;
  w: number;
  h: number;
  /** 원래 순서 (색 · 강조) */
  index: number;
}

/** 가운데 (x, y) · 폭 · 높이. */
export type WordBox = Pick<PlacedWord, "x" | "y" | "w" | "h">;

const boxesHit = (a: WordBox, b: WordBox) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

/** 큰 값부터 · 가운데에서 나선으로 · 상자가 겹치지 않는 첫 자리. 자리가 없는 낱말은 빠진다. */
export function layoutWords(
  items: readonly WordItem[],
  width: number,
  height: number,
  fontSize: (value: number) => number,
  /** 낱말 사이 여백 px (`wordPadding` — reaviz `WordCloud` `padding`, 5단계 D5d). */
  padding = WORD_CLOUD_PADDING,
  /** 비워 둘 상자 (「+N」 자리). */
  reserved?: WordBox,
): PlacedWord[] {
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.value - a.item.value || a.index - b.index);
  const placed: PlacedWord[] = [];
  const e = width / Math.max(1, height);
  // 나선의 점 (x / e, y) 은 반지름 t × 0.1 의 원 위 — 그림 상자 (정규화하면 높이 h 의 정사각형) 의 모서리 거리
  //   h / √2 를 넘으면 어디도 상자 안이 아니다 (d3-cloud 는 상자 대각선 끝에서 멈춘다).
  const maxT = Math.ceil((height / Math.SQRT2) * 10) + 1;
  const hits = (a: PlacedWord) =>
    (reserved !== undefined && boxesHit(a, reserved)) ||
    placed.some((b) => boxesHit(a, b));
  for (const { item, index } of order) {
    const size = fontSize(item.value);
    // 한글 · CJK 는 1em (`approxTextWidth`). 0.55em 하나로 재면 50px 한글 여덟 자 (실제 ≈ 400px) 가 226px 상자에
    //   들어간다고 판정해 잘리거나 겹쳤다 (Codex 판독 2026-12-01).
    const w = approxTextWidth(item.text, size) + padding * 2;
    const h = size * LINE + padding * 2;
    if (w > width || h > height) continue;
    for (let t = 0; t < maxT; t += 1) {
      // d3-cloud `archimedeanSpiral(size)(t)` — `[e * t * cos t, t * sin t]` (t × 0.1).
      const s = t * 0.1;
      const x = width / 2 + e * s * Math.cos(s);
      const y = height / 2 + s * Math.sin(s);
      const word: PlacedWord = { ...item, x, y, size, w, h, index };
      if (
        x - w / 2 < 0 ||
        x + w / 2 > width ||
        y - h / 2 < 0 ||
        y + h / 2 > height
      )
        continue;
      if (hits(word)) continue;
      placed.push(word);
      break;
    }
  }
  return placed;
}

/** 놓아 볼 낱말 수 상한 — 큰 값부터 (나머지는 진단). 나선 탐색이 낱말마다 그려 둔 낱말 수만큼 걸리는 동기 계산이라
 *  큰 표에서 Canvas 를 멈추지 않게 한다. */
export const WORD_CLOUD_MAX_WORDS = 200;

export interface WordCloudModel {
  /** 놓아 볼 낱말 (큰 값부터 상한 — 원래 순서) */
  items: WordItem[];
  /** 유효한 모든 행의 합 — Share 의 분모 (상한으로 자르기 전) */
  total: number;
  /** 유효한 낱말 수 (상한으로 자르기 전) — 「+N」 의 기준 */
  count: number;
}

export function wordCloudModel(ctx: CategoryContext): WordCloudModel | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || metric === null) return null;
  const items: WordItem[] = [];
  let excluded = 0;
  rows.forEach((row, i) => {
    const value = readNumber(row, metric);
    const text = readLabel(row, dimension);
    if (!(Number.isFinite(value) && value > 0) || text.trim() === "") {
      excluded++;
      return;
    }
    items.push({ row: i, text, value });
  });
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no word or a value of 0 or less`,
      String(excluded),
    );
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const count = items.length;
  if (count <= WORD_CLOUD_MAX_WORDS || props.everyTarget)
    return { items, total, count };
  input.warning(
    "budget.rowsTruncated",
    `showing the ${WORD_CLOUD_MAX_WORDS} largest of ${items.length} words`,
    String(items.length),
  );
  // 큰 값부터 상한만 — 원래 순서 (색 · 강조 번호) 는 남긴다.
  const keep = new Set(
    items
      .map((item, i) => ({ v: item.value, i }))
      .sort((a, b) => b.v - a.v || a.i - b.i)
      .slice(0, WORD_CLOUD_MAX_WORDS)
      .map((x) => x.i),
  );
  return { items: items.filter((_, i) => keep.has(i)), total, count };
}

export function wordCloudScene(ctx: CategoryContext) {
  const model = wordCloudModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { items, total, count } = model;
  const { outer, fontSize } = ctx.frame;
  if (items.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const max = Math.max(...items.map((item) => item.value));
  const k = roomScale(outer);
  const [lo, hi0] = WORD_CLOUD_FONT_RANGE.map((size) => size * k);
  const hi = Math.max(lo!, Math.min(hi0!, outer.h / 3));
  const sizeOf = (v: number) => lo! + ((hi - lo!) * v) / (max || 1);
  const wordPadding =
    typeof props.wordPadding === "number" && Number.isFinite(props.wordPadding)
      ? Math.min(20, Math.max(0, props.wordPadding))
      : WORD_CLOUD_PADDING;
  // (표가 읽는 장면은 자리를 찾지 않는다 — 큰 값부터의 순서만 같다.)
  let placed: PlacedWord[] = props.everyTarget
    ? items
        .map((item, index) => ({
          ...item,
          index,
          x: 0,
          y: 0,
          size: 1,
          w: 0,
          h: 0,
        }))
        .sort((a, b) => b.value - a.value || a.index - b.index)
    : layoutWords(items, outer.w, outer.h, sizeOf, wordPadding);
  // 빠진 낱말이 있으면 아래 구석에 「+N」 — 오른쪽 · 왼쪽 가운데 빈 곳, 둘 다 찼으면 오른쪽을 비우고 다시 놓는다.
  let more: WordBox | null = null;
  if (placed.length < count) {
    const w = approxTextWidth(`+${count}`, lo!) + WORD_CLOUD_PADDING * 2;
    const h = lo! * LINE;
    const y = outer.h - h / 2;
    const right: WordBox = { x: outer.w - w / 2, y, w, h };
    const corners = [right, { ...right, x: w / 2 }];
    const free = (box: WordBox) => !placed.some((word) => boxesHit(word, box));
    more = corners.find(free) ?? null;
    if (more === null) {
      const again = layoutWords(
        items,
        outer.w,
        outer.h,
        sizeOf,
        wordPadding,
        right,
      );
      if (again.length > 0) {
        placed = again;
        more = right;
      }
    }
  }
  if (placed.length < items.length)
    input.warning(
      "budget.rowsTruncated",
      `${items.length - placed.length} words do not fit`,
      String(items.length - placed.length),
    );
  const palette = Math.max(1, ctx.metrics.seriesCount);
  // 강조 = 고른 낱말 전부 (`highlightSet`).
  const picked = highlightSet(
    props.highlight,
    items.map((item) => item.text),
    items.map((item) => item.value),
  );
  const marks: Mark[] = [];
  const targets: ChartTarget[] = [];
  for (const word of placed) {
    const id = `word-${word.index}`;
    const color = word.index % palette;
    const dim = picked !== null && !picked.has(word.index);
    const cx = outer.x + word.x;
    const cy = outer.y + word.y;
    marks.push({
      kind: "text",
      x: r2(cx),
      y: r2(cy),
      text: word.text,
      anchor: "middle",
      baseline: "middle",
      role: "value",
      fontScale: r2(word.size / fontSize),
      // (ADR-327 Phase 2-e — 낱말 = 대상 하나.)
      ...markSelectTargets(props, [id]),
      ...(dim ? { paint: "neutral" as const } : { fillSeries: color }),
    } satisfies TextMark);
    targets.push({
      id,
      x: r2(cx),
      y: r2(cy - word.h / 2),
      // 히트 = 낱말 상자 (낱말끼리 겹치지 않는다).
      rect: {
        x: r2(cx - word.w / 2),
        y: r2(cy - word.h / 2),
        w: r2(word.w),
        h: r2(word.h),
      },
      rows: [word.row],
      title: word.text,
      entries: [
        { label: "Value", text: input.formatValue(word.value), series: color },
        {
          label: "Share",
          text: pct(total > 0 ? (word.value / total) * 100 : 0),
        },
      ],
    });
  }
  if (more && placed.length < count) {
    const atRight = more.x > outer.w / 2;
    marks.push(
      moreText(
        count - placed.length,
        outer.x + (atRight ? outer.w : 0),
        outer.y + more.y,
        { anchor: atRight ? "end" : "start", fontScale: lo! / fontSize },
      ),
    );
  }
  return sceneOf(ctx, { marks, targets });
}
