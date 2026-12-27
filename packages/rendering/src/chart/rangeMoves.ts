/** ADR-352 Phase 3 — 구간의 확대 · 이동 · 기간. 도구를 켠 차트만 쓴다 (`range.ts` 와 나눠 둔다 — Publish 첫 로드). */
import {
  chartRangeSlots,
  chartSlotRange,
  type ChartRange,
  type ChartRangeAxis,
} from "./range";

/** 가장 좁은 확대 — 값 두 개. */
const MIN_SLOTS = 2;

/**
 * 확대 (`factor` < 1) · 축소. `anchor` = 보이는 폭 안의 자리 (0 ~ 1 — 포인터) 가 그대로 남는다. 전체를 덮으면 null
 * (확대 해제). 더 좁힐 수 없으면 지금 구간 그대로다.
 */
export function chartZoomRange(
  axis: ChartRangeAxis,
  range: ChartRange | null,
  factor: number,
  anchor: number,
): ChartRange | null {
  const n = axis.slots.length;
  if (n <= MIN_SLOTS) return null;
  const live = (range && chartRangeSlots(axis, range)) ?? {
    from: 0,
    to: n - 1,
  };
  const size = live.to - live.from + 1;
  // (한 번에 적어도 한 칸 — 반올림으로 멈추지 않게.)
  const wanted =
    factor < 1
      ? Math.min(size - 1, Math.round(size * factor))
      : Math.max(size + 1, Math.round(size * factor));
  const next = Math.max(MIN_SLOTS, wanted);
  if (next >= n) return null;
  if (factor < 1 && size <= MIN_SLOTS) return range;
  const at = live.from + Math.min(1, Math.max(0, anchor)) * (size - 1);
  const from = Math.min(
    n - next,
    Math.max(0, Math.round(at - Math.min(1, Math.max(0, anchor)) * (next - 1))),
  );
  return chartSlotRange(axis, from, from + next - 1);
}

/** 이동 — 칸 수를 유지하고 끝에서 멈춘다. */
export function chartPanRange(
  axis: ChartRangeAxis,
  range: ChartRange,
  by: number,
): ChartRange {
  const live = chartRangeSlots(axis, range);
  if (!live) return range;
  const step = Math.max(
    -live.from,
    Math.min(axis.slots.length - 1 - live.to, Math.round(by)),
  );
  return step === 0
    ? range
    : (chartSlotRange(axis, live.from + step, live.to + step) ?? range);
}

const DAY = 86_400_000;

/** 마지막 값에서 거슬러 센 구간 — 시간 축은 `last` 일, 그 밖은 `last` 개. 전체를 덮으면 null. */
export function chartLastRange(
  axis: ChartRangeAxis,
  last: number,
): ChartRange | null {
  const n = axis.slots.length;
  if (!(last > 0) || n === 0) return null;
  if (axis.scale !== "time")
    return last >= n
      ? null
      : chartSlotRange(axis, n - Math.max(1, Math.floor(last)), n - 1);
  let first = Infinity;
  let to = -Infinity;
  for (const v of axis.values)
    if (typeof v === "number") {
      if (v < first) first = v;
      if (v > to) to = v;
    }
  const from = to - (last - 1) * DAY;
  return from <= first ? null : { scale: "time", from, to };
}
