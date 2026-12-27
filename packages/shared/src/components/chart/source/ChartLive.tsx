/**
 * ADR-352 Phase 4 — 실시간 차트가 보이는 판본. 이력을 쌓고, 멈추고, 다시 따라간다. 켠 차트만 받는 chunk 다.
 *
 * 그리기는 `View` (Chart 의 몸통) 하나가 하고 여기는 그것에 줄 행만 고른다 — 툴팁 · 범례 · 이름 붙인 상태 · 선택이 같은 판본을
 * 읽는다. 요청은 하지 않는다 (주기 읽기는 collection 의 것).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocalizedStringFormatter } from "@react-aria/i18n";
import {
  CHART_DEFAULT_PROPS,
  chartItemsOf,
  chartLiveMode,
  chartRowKeys,
  chartTimeParser,
  readField,
  resolveChartRoleDefaults,
  rowCategoryLabel,
  type ChartProps as SceneProps,
  type ChartRow,
} from "@composition/rendering";
import type { ChartViewComponent, ChartViewProps } from "./chartSource";
import { rememberChartShown } from "../drawnTargets";
import {
  acceptLiveRows,
  expiredRows,
  LIVE_COUNT,
  LIVE_SECONDS,
  liveLimit,
  namedWindow,
  refindOption,
  type LiveBuffer,
} from "./liveRows";

type Vars = Record<string, string | number | boolean> | undefined;
const STRINGS = {
  "en-US": {
    held: "Paused",
    counts: (v: Vars) =>
      ` · ${v?.missed} update${v?.missed === 1 ? "" : "s"} since${v?.expired ? ` · ${v.expired} expired` : ""}`,
    failed: (v: Vars) => `Update failed. Showing data from ${v?.at}.`,
    key: "History needs a unique key for each row. Showing the latest result.",
    time: "History needs a readable time in each row. Showing the latest result.",
    changed: "This row changed since you paused. Resume to use it.",
  },
  "ko-KR": {
    held: "멈춤",
    counts: (v: Vars) =>
      ` · 이후 갱신 ${v?.missed}회${v?.expired ? ` · 만료 ${v.expired}개` : ""}`,
    failed: (v: Vars) => `갱신하지 못했습니다. ${v?.at} 데이터를 보입니다.`,
    key: "이력을 쌓으려면 행마다 고유한 키가 필요합니다. 최신 결과만 보입니다.",
    time: "이력을 쌓으려면 행마다 읽을 수 있는 시각이 필요합니다. 최신 결과만 보입니다.",
    changed: "멈춘 뒤에 바뀐 행입니다. 다시 따라가면 쓸 수 있습니다.",
  },
};

// (게이지의 값은 이어 움직인다 — 구간을 넘으면 색도 이어 바뀐다. `@scope` = 이 style 이 든 차트.)
const GAUGE_SHIFT = (
  <style>{`@media (prefers-reduced-motion:no-preference){@scope{[data-chart-family=gauge]>*{transition:fill .4s,stroke .4s}}}`}</style>
);
const NO_ROWS: readonly ChartRow[] = [];

export function ChartLive({
  View,
  input,
}: {
  View: ChartViewComponent;
  input: ChartViewProps;
}) {
  const strings = useLocalizedStringFormatter(
    STRINGS,
    "@composition/chart-live",
  );
  const { data = NO_ROWS, dataKeys, dataNotice, dataSource, recordId } = input;
  const scene = input as unknown as SceneProps;
  // (`stale · failed\n신원` — 신원에는 줄바꿈이 없다.)
  const [state = "", source = ""] = (dataSource ?? "").split("\n");
  const {
    dimension,
    dimensionFormat,
    valueLocale,
    idKey,
    liveCount,
    liveSeconds,
  } = input;
  const mode = chartLiveMode(scene) ?? "latest";
  const keys = useMemo(
    () => chartRowKeys({ ...scene, dataKeys } as SceneProps, data),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 행 key 는 key 열과 원천의 key 만 읽는다
    [data, dataKeys, idKey],
  );
  const config = useMemo(() => {
    const parse = chartTimeParser({
      dimension,
      dimensionFormat,
      valueLocale,
    } as SceneProps);
    return {
      mode,
      count: liveLimit(liveCount, LIVE_COUNT),
      seconds: liveLimit(liveSeconds, LIVE_SECONDS),
      timeOf: (row: ChartRow) => parse(readField(row, dimension)),
    };
  }, [mode, liveCount, liveSeconds, dimension, dimensionFormat, valueLocale]);
  // (거절은 그대로 — 그 밖에는 읽지 못한 것이 먼저다: 「일부만」 이라는 앞 행을 새 답으로 받지 않는다.)
  const notice =
    state === "failed" && dataNotice !== "refused" ? "failed" : dataNotice;
  // 받아들인 것은 render 중에 상태로 옮긴다 — effect 로 미루면 한 frame 동안 빈 결과 (실패 · 읽는 중) 가 보인다.
  const [live, setLive] = useState<LiveBuffer | null>(null);
  const next = acceptLiveRows(
    live,
    {
      source: source,
      rows: data,
      keys,
      stale: state === "stale",
      ...(notice ? { notice } : {}),
    },
    config,
    Date.now(),
  );
  if (next !== live) setLive(next);
  // 아직 답을 받지 못한 질문이 한 번 실패했다 — 다시 묻는 동안 「읽는 중」 과 번갈아 보이지 않는다.
  const [lost, setLost] = useState<string | null>(null);
  const missing = next ? null : notice === "failed" ? source : lost;
  if (missing !== lost) setLost(missing);
  const [held, setHeld] = useState<LiveBuffer | null>(null);
  const paused =
    // (멈춘 판본도 묻는 것이 바뀌면 버린다 — 같은 질의를 다시 읽는 것은 그대로다.)
    held && next && held.source === source ? held : null;
  if (held && !paused) setHeld(null);
  const shown = paused ?? next;

  useEffect(() => {
    if (!recordId || !shown) return undefined;
    return rememberChartShown(recordId, {
      rows: shown.rows,
      dataKeys: shown.keys,
    });
  }, [recordId, shown]);

  const [blocked, setBlocked] = useState<number | null>(null);
  const { onAction } = input;
  // 멈춘 동안의 실행은 그 행이 지금도 같을 때만 — 규칙은 화면에 보이는 값으로 실행돼야 한다.
  const act = useCallback(
    (key: string) => {
      if (paused && next) {
        const read = (from: LiveBuffer) =>
          JSON.stringify(
            chartItemsOf(
              { ...scene, dataKeys: from.keys } as SceneProps,
              from.rows,
              key === "" ? [] : [key],
            ),
          );
        const now = read(next);
        if (now === "[]" || now !== read(paused)) {
          setBlocked(paused.revision);
          return;
        }
      }
      setBlocked(null);
      onAction?.(key);
    },
    [paused, next, scene, onAction],
  );
  const toggle = useCallback(() => {
    setBlocked(null);
    setHeld((current) => (current ? null : next));
  }, [next]);

  const shownRows = shown?.rows ?? NO_ROWS;
  const window = useMemo(() => {
    const read = resolveChartRoleDefaults(
      { ...CHART_DEFAULT_PROPS, ...scene },
      shownRows,
    );
    return namedWindow([
      ...new Set(shownRows.map((row) => rowCategoryLabel(row, read))),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 이름은 범주 역할과 그 형식만 읽는다
  }, [shownRows, config]);

  // (아직 보일 판본이 없다 — 받은 행을 지금 규칙대로 그리고, 멈춤 버튼의 자리만 지킨다. 다른 질문의 행은 그리지 않는다.)
  if (!shown)
    return (
      <View
        {...input}
        {...(state && notice !== "refused"
          ? {
              data: [],
              dataKeys: [],
              dataNotice: missing === source ? "failed" : "loading",
            }
          : {})}
        source={{ viewKey: source, hold: { held: false, toggle } }}
      />
    );
  const isBlocked = paused !== null && blocked === paused.revision;
  const said = isBlocked
    ? strings.format("changed")
    : paused
      ? strings.format("held")
      : shown.failed
        ? strings.format("failed", {
            at: new Date(shown.at).toLocaleTimeString(),
          })
        : shown.plain
          ? strings.format(shown.plain)
          : null;
  const { syncScope } = input;
  return (
    <View
      {...input}
      data={shown.rows}
      dataKeys={shown.keys}
      dataNotice={shown.incomplete ? "incomplete" : undefined}
      {...(onAction ? { onAction: act } : {})}
      // (멈춘 차트는 표와 다른 판본을 본다 — 행으로는 잇지 않는다. 같은 때를 가리키는 차트끼리는 그대로.)
      {...(syncScope && paused
        ? { syncScope: { page: syncScope.page, item: syncScope.item } }
        : {})}
      source={{
        rowsKey: `${source}\n${shown.revision}`,
        viewKey: source,
        window,
        ...(paused ? {} : { refind: refindOption }),
        still: shown.revision > 1,
        ...(input.chartType === "gauge" && input.isAnimationActive !== false
          ? { look: GAUGE_SHIFT }
          : {}),
        hold: { held: paused !== null, toggle },
        ...(said
          ? {
              says: (
                <>
                  {said}
                  {paused &&
                  next &&
                  !isBlocked &&
                  next.revision > paused.revision ? (
                    // (수는 갱신마다 바뀐다 — 낭독은 「멈춤」 한 번이다.)
                    <span aria-hidden="true">
                      {strings.format("counts", {
                        missed: next.revision - paused.revision,
                        expired: expiredRows(paused, next),
                      })}
                    </span>
                  ) : null}
                </>
              ),
            }
          : {}),
      }}
    />
  );
}
