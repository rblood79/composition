/**
 * ADR-352 Phase 2 — 가리키거나 고정한 대상의 상세 값 (툴팁 상세 행 · 비교 · 점유율). DOM host 의 상세 chunk 만 읽는다 —
 * 상세 설정을 켠 차트만 이 계산을 받는다. Canvas 에는 가리킴이 없다.
 *
 * - 비교: 직전값 = 같은 계열의 바로 앞 관측, 전일값 = 달력에서 하루 앞 날짜의 관측 하나. 둘은 서로 대신하지 않는다.
 *   증감률 = 차이 ÷ |이전 값|.
 * - 점유율: 같은 대상 안의 보이는 값 (원형은 조각 전체) 의 비음수 합을 분모로 한다.
 * - 상세 행: 그 대상이 덮는 원본 행에서 읽는다. 행마다 값이 다르면 고른 집계로 합치고, 집계가 없으면 계산하지 않는다.
 * - 분모 0 · 결측 · 하루 앞 관측이 둘 이상이면 `null` — 부르는 쪽이 「계산할 수 없음」 으로 적는다. 반올림은 표시에서만 한다.
 */
import { chartBandTargetIndex } from "./hoverGeometry";
import { fieldKey } from "./fieldRef";
import { resolveAnnotations } from "./marks/annotations";
import { timeLabelParser } from "./series";
import { toFiniteNumber } from "./finite";
import { chartValueFormatter, resolveNumberPresentation } from "./presentation";
import type {
  ChartPaintRole,
  ChartProps,
  ChartRow,
  ChartTarget,
  ChartTooltipField,
} from "./types";

export interface ChartDetailRow {
  label: string;
  text: string;
  series?: number;
  paint?: ChartPaintRole;
  /** 비교 (`tooltipCompare`) — 증감률. `null` = 계산할 수 없다. 없으면 비교 대상이 아닌 줄. */
  change?: number | null;
  /** 점유율 (`tooltipShare`) — 0 ~ 1. `null` = 계산할 수 없다. */
  share?: number | null;
}

export interface ChartTargetDetail {
  title: string;
  rows: ChartDetailRow[];
  /** 툴팁에만 나오는 상세 행 (`tooltipFields`) — `text` 가 `null` 이면 계산할 수 없다. */
  fields: { label: string; text: string | null }[];
  /** 이 날짜 · 범주의 사건 이름 (`groupEvents`). */
  events: string[];
}

export type ChartDetailOf = (target: ChartTarget) => ChartTargetDetail;

const DAY = 86_400_000;

/** 이전 값에서 바뀐 비율 — 이전 값이 없거나 0 이면 null. */
export function chartChangeRatio(
  value: number | undefined,
  before: number | undefined,
): number | null {
  if (value === undefined || before === undefined || before === 0) return null;
  const ratio = (value - before) / Math.abs(before);
  return Number.isFinite(ratio) ? ratio : null;
}

/** 점유율의 분모 — 비음수 합. 음수가 섞이거나 합이 0 이면 `null` (비율이 뜻을 잃는다). 툴팁 · 가운데 값이 같이 읽는다. */
export function chartShareWhole(
  entries: ChartTarget["entries"],
): number | null {
  let sum = 0;
  for (const { si, raw } of entries) {
    if (si === undefined || raw === undefined) continue;
    if (raw < 0) return null;
    sum += raw;
  }
  return sum > 0 ? sum : null;
}

/** 여러 행의 값 하나 — 모두 같으면 그 값, 다르면 고른 집계 (수만). 없으면 null. */
function foldField(
  values: readonly unknown[],
  aggregate: ChartTooltipField["aggregate"],
): unknown {
  const given = values.filter((v) => v !== null && v !== undefined && v !== "");
  if (given.length === 0) return null;
  if (!aggregate)
    return given.length === values.length && given.every((v) => v === given[0])
      ? given[0]
      : null;
  const numbers = given.map(toFiniteNumber);
  if (numbers.some((v) => v === null)) return null;
  const list = numbers as number[];
  const sum = list.reduce((a, b) => a + b, 0);
  return aggregate === "sum"
    ? sum
    : aggregate === "mean"
      ? sum / list.length
      : aggregate === "min"
        ? list.reduce((a, b) => Math.min(a, b))
        : list.reduce((a, b) => Math.max(a, b));
}

/** 저장 목록에서 읽을 수 있는 상세 행 — 필드가 없는 칸은 버린다. */
export function chartTooltipFieldsOf(
  props: Pick<ChartProps, "tooltipFields">,
): readonly ChartTooltipField[] {
  return Array.isArray(props.tooltipFields)
    ? props.tooltipFields.filter(
        (line) => !!line && typeof line.field === "string" && line.field !== "",
      )
    : [];
}

function formatterOf(
  props: ChartProps,
  { format, divideBy }: ChartTooltipField,
): (value: unknown) => string {
  const number = chartValueFormatter(
    resolveNumberPresentation(
      format === undefined || format === "auto"
        ? { ...props, valueFormat: "auto" }
        : {
            ...props,
            valueFormat: format,
            // 나눈 값은 비율이다. 필드 값은 차트에 정한 단위, 없으면 비율.
            valuePercentUnit: divideBy
              ? "ratio"
              : (props.valuePercentUnit ?? "ratio"),
          },
    ).numberFormat,
  );
  return (value) =>
    typeof value === "number"
      ? number(value)
      : format !== undefined && format !== "auto"
        ? number(toFiniteNumber(value) ?? NaN)
        : String(value);
}

/**
 * 한 판본 (행 · 대상) 의 상세 조회 — 이전 값 · 하루 앞 값의 색인은 여기서 한 번 만들고, 가리킬 때는 그 대상만 읽는다.
 */
export function chartTargetDetails(
  props: ChartProps,
  rows: readonly ChartRow[],
  targets: readonly ChartTarget[],
): ChartDetailOf {
  const compare = props.tooltipCompare;
  // (sparkline 은 점 하나가 대상이다.)
  const bands =
    props.chartType === "sparkline"
      ? targets
      : targets.filter((t) => chartBandTargetIndex(t.id) !== null);
  // 묶은 사건 (`groupEvents`) — 가리킨 날짜 · 범주의 사건을 모두 편다.
  const events = props.groupEvents
    ? resolveAnnotations(props.annotations).filter(
        (a) => a.type === "event" && a.label,
      )
    : [];
  const parseTime = timeLabelParser(props);
  const eventsAt = (target: ChartTarget) =>
    events.filter(({ x }) => {
      const at = String(x ?? "");
      return (
        at === (target.key ?? target.title) ||
        (target.time !== undefined && parseTime(at) === target.time)
      );
    });
  const before = new Map<string, Map<number, number>>();
  if (compare === "previous") {
    const last = new Map<number, number>();
    for (const target of bands) {
      const own = new Map<number, number>(last);
      before.set(target.id, own);
      for (const entry of target.entries)
        if (entry.si !== undefined && entry.raw !== undefined)
          last.set(entry.si, entry.raw);
    }
  } else if (compare === "previousDay") {
    // 하루 앞 날짜의 관측 하나 — 같은 날에 관측이 둘 이상이면 어느 것인지 정할 수 없다.
    const days = new Map<number, ChartTarget | null>();
    for (const target of bands) {
      if (target.time === undefined) continue;
      const day = Math.floor(target.time / DAY);
      days.set(day, days.has(day) ? null : target);
    }
    for (const target of bands) {
      if (target.time === undefined) continue;
      const own = new Map<number, number>();
      for (const entry of days.get(Math.floor(target.time / DAY) - 1)
        ?.entries ?? [])
        if (entry.si !== undefined && entry.raw !== undefined)
          own.set(entry.si, entry.raw);
      before.set(target.id, own);
    }
  }
  // 점유율의 분모 — 원형 (pie) 은 조각 전체, 나머지는 가리킨 대상 안의 계열 합.
  const whole =
    props.tooltipShare && props.chartType === "pie"
      ? chartShareWhole(targets.flatMap((t) => t.entries))
      : undefined;
  const fields = chartTooltipFieldsOf(props).map((line) => ({
    line,
    key: fieldKey(line.field),
    over: line.divideBy ? fieldKey(line.divideBy) : undefined,
    format: formatterOf(props, line),
  }));

  return (target) => {
    const own = before.get(target.id);
    const total =
      props.tooltipShare === true
        ? whole !== undefined
          ? whole
          : chartShareWhole(target.entries)
        : undefined;
    const covered = fields.length
      ? target.rows.flatMap((r) => (rows[r] ? [rows[r]!] : []))
      : [];
    return {
      title: target.title,
      rows: target.entries.map(({ si, raw, ...entry }) => ({
        ...entry,
        ...(own && si !== undefined
          ? { change: chartChangeRatio(raw, own.get(si)) }
          : {}),
        ...(total !== undefined && si !== undefined
          ? {
              share: total === null || raw === undefined ? null : raw / total,
            }
          : {}),
      })),
      events: eventsAt(target).map((a) => a.label!),
      fields: fields.map(({ line, key, over, format }) => {
        const read = (name: string | null) =>
          name === null
            ? null
            : foldField(
                covered.map((row) => row[name]),
                line.aggregate,
              );
        let value = read(key);
        if (over !== undefined) {
          const a = toFiniteNumber(value);
          const b = toFiniteNumber(read(over));
          value = a === null || b === null || b === 0 ? null : a / b;
        }
        return {
          label: line.label || key || line.field,
          text: value === null || value === undefined ? null : format(value),
        };
      }),
    };
  };
}
