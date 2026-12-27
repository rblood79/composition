/**
 * ADR-352 Phase 3 — 차트가 묶음 (`syncId`) · 이름 붙인 상태와 주고받는 것. 그리지 않는다. 묶음에 든 차트 · 듣는 쪽이 있는
 * 차트만 받는 chunk 다. 받은 것은 다시 보내지 않는다.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  chartSyncGroup,
  fieldKey,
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

/** 가리킨 값 · 보이는 구간을 밖 (이름 붙인 상태) 에 알린다. 같은 내용은 다시 알리지 않는다. */
function useChartReports(
  { onActiveChange, onVisibleRangeChange }: ChartReports,
  chartType: string,
  target: ChartTarget | null,
  targets: readonly ChartTarget[],
  shown: BrushRange | null,
  count = targets.length,
): void {
  const said = useRef(["", ""]);
  useEffect(() => {
    const say = (
      at: number,
      fn: ChartReports["onActiveChange"],
      value: Readonly<Record<string, unknown>>,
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
          }
        : {},
    );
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
  useChartReports(
    reports ?? {},
    props.chartType,
    target,
    ends,
    shown,
    field?.count,
  );
  return null;
}
