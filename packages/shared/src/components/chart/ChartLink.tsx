/**
 * ADR-352 Phase 3 — 차트가 묶음 (`syncId`) · 이름 붙인 상태와 주고받는 것. 그리지 않는다. 묶음에 든 차트 · 듣는 쪽이 있는
 * 차트만 받는 chunk 다. 받은 것은 다시 보내지 않는다.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  chartItemsOf,
  chartRangeRows,
  chartSyncGroup,
  fieldKey,
  readField,
  type ChartLargeField,
  type ChartProps,
  type ChartRangeAxis,
  type ChartRow,
  type ChartTarget,
} from "@composition/rendering";
import type { BrushRange, ChartReports, ChartView } from "./chartInteraction";
import {
  chartSyncKey,
  joinChartSync,
  sendChartSync,
  type ChartSyncActive,
  type ChartSyncRange,
  type ChartSyncScope,
} from "./chartSync";

export interface ChartLinkProps {
  view: ChartView;
  props: ChartProps;
  /** ADR-352 Phase 4 — 대량 파일: 대상을 목록으로 갖지 않는다. 받는 것의 id 는 시각이다. */
  field?: ChartLargeField;
  /** 지금 보는 행 (`target.rows` 가 가리키는 것). */
  rows: readonly ChartRow[];
  /** 맞춰 볼 대상 · 가리킨 (고정한) 대상. */
  targets: readonly ChartTarget[];
  target: ChartTarget | null;
  /** 개요의 구간. */
  shown: BrushRange | null;
  scope?: ChartSyncScope;
  reports?: ChartReports;
  /** 묶음의 다른 쪽이 가리킨 이 차트의 대상 (id). */
  onReceive: (target: string | null) => void;
}

/**
 * 받은 것이 이 차트의 어느 대상인가 — 표의 행은 행 key, 차트는 시각 · 범주 글자로 맞춘다. 맞는 것이 없으면 -1 (가까운
 * 대상으로 옮기지 않는다).
 */
function chartSyncIndex(
  received: ChartSyncActive | null,
  targets: readonly ChartTarget[],
  link: ChartRowLink | null,
  at: (target: ChartTarget) => number | null,
): number {
  if (!received) return -1;
  const { rows, time, label } = received;
  // 행 key 는 표가 보낸 것 (글자가 없다) 에만 쓴다 — 차원이 다른 두 차트가 행 하나를 나눠 가졌다고 이어지지 않는다.
  if (label === null) {
    if (!rows || !link || rows.source !== link.source) return -1;
    const keys = new Set(rows.keys);
    return targets.findIndex((t) =>
      t.rows.some((r) => keys.has(link.keys[r] ?? "")),
    );
  }
  if (time !== undefined) {
    const own = targets.map(at);
    if (own.some((v) => v !== null)) return own.indexOf(time);
  }
  return targets.findIndex((t) => t.key === label);
}

/** 시간 축 대상의 시각 (epoch) — 시간 축이 아니면 null. `rowIndexOf` = 보는 행 → 원본 행. */
function chartTargetTime(
  target: ChartTarget,
  axis: ChartRangeAxis | null,
  rowIndexOf: (row: number) => number,
): number | null {
  const first = target.rows[0];
  if (axis?.scale !== "time" || first === undefined) return null;
  const value = axis.values[rowIndexOf(first)];
  return typeof value === "number" ? value : null;
}

/** 가리킨 대상을 묶음에 보낼 형태로. */
function chartSyncActiveOf(
  target: ChartTarget,
  link: ChartRowLink | null,
  axis: ChartRangeAxis | null,
  rowIndexOf: (row: number) => number,
): ChartSyncActive {
  const time = chartTargetTime(target, axis, rowIndexOf);
  const keys = link
    ? target.rows.flatMap((r) => (link.keys[r] ? [link.keys[r]!] : []))
    : [];
  return {
    label: target.key ?? null,
    ...(time !== null ? { time } : {}),
    ...(link && keys.length ? { rows: { source: link.source, keys } } : {}),
  };
}

/** 원천의 행 key — 행과 나란하다. 겹치는 key 와 행 번호로 만든 key 는 뺀다 (`undefined` — 한 행을 가리키지 못한다). */
interface ChartRowLink {
  source: string;
  keys: readonly (string | undefined)[];
}

function chartRowLink(
  props: Pick<ChartProps, "idKey" | "dataKeys">,
  rows: readonly ChartRow[],
  scope: ChartSyncScope | undefined,
): ChartRowLink | null {
  const field = fieldKey(props.idKey) ?? scope?.keyField;
  if (!scope?.source || !field) return null;
  const seen = new Map<string, number>();
  const keys = rows.map((row) => {
    const value = row[field];
    const key =
      typeof value === "string" && value !== ""
        ? value
        : typeof value === "number"
          ? String(value)
          : undefined;
    if (key !== undefined) seen.set(key, (seen.get(key) ?? 0) + 1);
    return key;
  });
  return {
    source: `${scope.source}\n${field}`,
    keys: keys.map((key) =>
      key !== undefined && seen.get(key) === 1 ? key : undefined,
    ),
  };
}

/** 가리키지 않으면 마지막 값을 말하는 종류 — 진행축이 있다. */
const LATEST_TYPES = new Set(["line", "area", "candlestick", "sparkline"]);

const activeReport = (
  target: ChartTarget | null | undefined,
  active: boolean,
) =>
  target
    ? {
        active,
        title: target.axisLabel ?? target.title,
        label: target.entries[0]?.label ?? "",
        value: target.entries[0]?.text ?? "",
        values: Object.fromEntries(
          target.entries.map((e) => [e.label, e.text]),
        ),
      }
    : {};

/**
 * 달 · 해만 적은 날짜 (「2026-09」) — 축은 범주로 읽지만 날짜 필드의 값이다. 끝은 그 기간의 마지막 날이라, 날 단위 목록이
 * 1일에서 잘리지 않는다.
 */
const PERIOD = /^((?:19|20)\d{2})(?:-(\d{2}))?$/;
const periodOf = (value: unknown) =>
  typeof value === "string" ? PERIOD.exec(value) : null;
function chartRangeEnd(value: unknown): unknown {
  const period = periodOf(value);
  return period
    ? new Date(Date.UTC(Number(period[1]), Number(period[2] ?? 12), 0))
        .toISOString()
        .slice(0, 10)
    : value;
}

/**
 * 좁힌 구간의 축 값 (ADR-352 G7) — 목록의 조건이 읽는다. 화면 글자 (「Sep 3」) 는 날짜 필드와 맞지 않아, 구간 안 행의
 * 원본 값에서 처음 · 끝 (`start` · `end`) 과 서로 다른 값 (`values`) 을 낸다. 전체를 보면 빈 값이라 거르지 않는다.
 */
function chartRangeValues(
  { axis, range, role, rowIndexOf }: ChartView,
  rows: readonly ChartRow[],
  dimension: ChartProps["dimension"],
  large: boolean,
): Readonly<Record<string, unknown>> {
  if (!axis || !range) return {};
  const inside = large
    ? []
    : role === "overview"
      ? chartRangeRows(axis, range).map((at) => [rows[at], at] as const)
      : rows.map((row, r) => [row, rowIndexOf(r)] as const);
  const values = new Set<unknown>();
  let [low, high] = [Infinity, -Infinity];
  let start: unknown;
  let end: unknown;
  for (const [row, at] of inside) {
    if (!row) continue;
    const raw = readField(row, dimension);
    if (raw === undefined || raw === null) continue;
    values.add(raw);
    const own = axis.values[at];
    const v =
      typeof own === "number"
        ? own
        : periodOf(raw)
          ? Date.parse(`${raw}`)
          : NaN;
    if (Number.isNaN(v)) continue;
    if (v < low) [low, start] = [v, raw];
    if (v > high) [high, end] = [v, raw];
  }
  if (values.size)
    return {
      ...(start !== undefined ? { start, end: chartRangeEnd(end) } : {}),
      values: [...values],
    };
  // 구간 안에 행이 없거나 (다른 차트가 고른 기간) 행을 넘겨받지 않는다 (대량 파일) — 구간 그 자체를 말한다. 비우면 목록이
  //   「전체」 로 읽는다.
  if (range.scale === "category")
    return { values: range.keys.map((key) => key.slice(2)) };
  const [from, to] = [range.from, range.to].map((v) =>
    range.scale === "time" ? new Date(v).toISOString() : v,
  );
  return { start: from, end: to, ...(large ? {} : { values: [from, to] }) };
}

const NO_VALUES: readonly unknown[] = [];

/**
 * 고른 표식의 차원 값 (ADR-352 G7) — 목록의 조건이 읽는다. 선택 key 는 표식의 이름이라 필드 값과 맞지 않아, 규칙의
 * `!item` 과 같은 항목 (`chartItemsOf`) 에서 차원 값을 낸다. 고른 것이 없거나 모두면 비워 거르지 않는다.
 * (좁힌 구간 밖의 고른 표식도 남게, 좁혔으면 전체 행에서 읽는다. 대량 파일은 행을 넘겨받지 않는다.)
 */
function chartSelectedDimension(
  props: ChartProps,
  { selected, rows: all }: ChartReports,
  shown: { rows: readonly ChartRow[]; targets: readonly ChartTarget[] },
  zoomed: boolean,
): readonly unknown[] {
  if (!selected || selected === "all" || selected.size === 0) return NO_VALUES;
  const keys = [...selected];
  const items =
    zoomed && all
      ? chartItemsOf(props, all, keys)
      : chartItemsOf(props, shown.rows, keys, shown.targets);
  const values = new Set<unknown>();
  for (const item of items) {
    const value = readField(item as ChartRow, props.dimension);
    if (value !== undefined && value !== null) values.add(value);
  }
  return [...values];
}

/** 가리킨 값 · 보이는 구간 · 고른 값을 밖 (이름 붙인 상태) 에 알린다. 같은 내용은 다시 알리지 않는다. */
function useChartReports(
  {
    onActiveChange,
    onVisibleRangeChange,
    onSelectedValuesChange,
  }: ChartReports,
  chartType: string,
  target: ChartTarget | null,
  targets: readonly ChartTarget[],
  shown: BrushRange | null,
  inside: Readonly<Record<string, unknown>>,
  picked: readonly unknown[],
  count = targets.length,
): void {
  const said = useRef(["", "", ""]);
  useEffect(() => {
    const say = <T,>(
      at: number,
      fn: ((value: T) => void) | undefined,
      value: T,
    ) => {
      const text = JSON.stringify(value);
      if (!fn || said.current[at] === text) return;
      said.current[at] = text;
      fn(value);
    };
    const last = targets[targets.length - 1];
    say(
      0,
      onActiveChange,
      activeReport(
        target ?? (LATEST_TYPES.has(chartType) ? last : null),
        !!target,
      ),
    );
    const from = targets[shown?.from ?? 0];
    const to = targets[shown?.to ?? targets.length - 1];
    say(
      1,
      onVisibleRangeChange,
      from && to
        ? {
            from: from.axisLabel ?? from.title,
            to: to.axisLabel ?? to.title,
            count: shown ? shown.to - shown.from + 1 : count,
            ...inside,
          }
        : inside,
    );
    say(2, onSelectedValuesChange, picked);
  });
}

export function ChartLink({
  view,
  props,
  rows,
  targets,
  target,
  shown,
  scope,
  reports,
  onReceive,
  field,
}: ChartLinkProps): null {
  const [self] = useState(() => ({}));
  const [received, setReceived] = useState<ChartSyncActive | null>(null);
  const group = chartSyncGroup(props);
  const key = group ? chartSyncKey(scope, group) : "";
  const item = scope?.item ?? "";
  const { axis, role, range, rowIndexOf } = view;
  const rangeField =
    axis?.scale === "time"
      ? "time"
      : `${scope?.source ?? ""}\n${fieldKey(props.dimension) ?? ""}`;
  const onRange = useRef<(value: ChartSyncRange) => void>(() => {});
  useLayoutEffect(() => {
    onRange.current = (value) => {
      if (role && axis && value.field === rangeField) view.receive(value.range);
    };
  });
  const said = useRef("");
  const latest = useRef(view);
  useLayoutEffect(() => {
    latest.current = view;
  });
  useEffect(() => {
    if (!key) return undefined;
    said.current = "";
    const leave = joinChartSync(key, self, item, (message) => {
      if (message.kind === "active") setReceived(message.value);
      else onRange.current(message.value);
    });
    return () => {
      leave();
      setReceived(null);
      // 받은 구간도 두고 나온다 — 다시 들어가면 지금 것을 받는다 (먼저 나간 쪽은 정한 쪽의 해제를 듣지 못한다).
      if (!latest.current.own) latest.current.receive(null);
    };
  }, [key, item, self]);

  const link = useMemo(
    () => (group ? chartRowLink(props, rows, scope) : null),
    [group, props, rows, scope],
  );
  useEffect(() => {
    if (!key) return;
    const value = target && chartSyncActiveOf(target, link, axis, rowIndexOf);
    const text = value ? JSON.stringify(value) : "";
    if (said.current === text) return;
    said.current = text;
    sendChartSync(key, self, { kind: "active", value });
  }, [key, self, target, link, axis, rowIndexOf]);

  // 이 차트가 정한 것만 보낸다 — 고른 구간, 전체로 되돌리기, 데이터가 바뀌어 스스로 풀린 것.
  const ownKey = view.own ? JSON.stringify(range) : "";
  useEffect(() => {
    if (key && role && ownKey)
      sendChartSync(key, self, {
        kind: "range",
        value: { range, field: rangeField },
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, self, role, ownKey, rangeField]);

  const time = received?.time;
  const at = field
    ? time !== undefined && axis?.scale === "time"
      ? field.indexOf(time)
      : -1
    : chartSyncIndex(received, targets, link, (t) =>
        chartTargetTime(t, axis, rowIndexOf),
      );
  // (대량 파일의 항목 번호는 구간이 바뀌면 다른 것이다 — 시각으로 넘긴다.)
  const id = at < 0 ? null : field ? String(time) : targets[at]!.id;
  useEffect(() => {
    onReceive(id);
    return () => onReceive(null);
  }, [id, onReceive]);

  // (대량 파일은 양 끝만 있으면 된다 — 말하는 수는 전체다.)
  const ends = useMemo(
    () =>
      field && field.count > 0
        ? [field.target(0), field.target(field.count - 1)]
        : targets,
    [field, targets],
  );
  const inside = useMemo(
    () =>
      reports?.onVisibleRangeChange
        ? chartRangeValues(view, rows, props.dimension, !!field)
        : {},
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reports, axis, range, role, rowIndexOf, rows, props.dimension, field],
  );
  const picked = useMemo(
    () =>
      reports?.onSelectedValuesChange && !field
        ? chartSelectedDimension(
            props,
            reports,
            { rows, targets },
            range !== null,
          )
        : NO_VALUES,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reports, range, rows, targets, props.dimension, field],
  );
  useChartReports(
    reports ?? {},
    props.chartType,
    target,
    ends,
    shown,
    inside,
    picked,
    field?.count,
  );
  return null;
}
