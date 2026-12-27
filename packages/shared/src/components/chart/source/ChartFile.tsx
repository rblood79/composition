/**
 * ADR-352 Phase 4 (G4c) — 데이터 파일 하나를 그리는 차트. 파일을 읽어 인덱스를 만들고, 줄인 그림과 원행 가리킴을 몸통 (`View`)
 * 에 넘긴다. 읽지 못하면 까닭을 적는다 — 표본 행으로 대신하지 않는다. 켠 차트만 받는 chunk 다.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useLocalizedStringFormatter } from "@react-aria/i18n";
import {
  chartLargeAxis,
  chartLargeField,
  computeLargeChartScene,
  largeChartProps,
  type ChartProps as SceneProps,
} from "@composition/rendering";
import { rememberChartShown } from "../drawnTargets";
import { CHART_FILE_TEXT } from "./fileText";
import { chartFileIndex, chartFileIndexKey } from "./fileIndex";
import {
  peekChartFile,
  retainChartFile,
  retryChartFile,
  subscribeChartFiles,
} from "./fileStore";
import type {
  ChartLargeSource,
  ChartViewComponent,
  ChartViewProps,
} from "./chartSource";
import { useLargePointing } from "./useLargePointing";

export function ChartFile({
  View,
  input,
  asset,
}: {
  View: ChartViewComponent;
  input: ChartViewProps;
  asset: string;
}) {
  const strings = useLocalizedStringFormatter(
    CHART_FILE_TEXT,
    "@composition/chart-file",
  );
  const file = useSyncExternalStore(
    subscribeChartFiles,
    () => peekChartFile(asset),
    () => peekChartFile(asset),
  );
  useEffect(() => retainChartFile(asset), [asset]);
  const rows = file.status === "ready" ? file.rows : null;
  const settings = input as unknown as Record<string, unknown>;
  const indexKey = chartFileIndexKey(settings);
  const index = useMemo(
    () => (rows ? chartFileIndex(settings, rows) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- indexKey: 읽는 설정의 내용
    [rows, indexKey],
  );
  const { recordId } = input;
  useEffect(
    () =>
      recordId && rows
        ? rememberChartShown(recordId, { rows, whole: true })
        : undefined,
    [recordId, rows],
  );
  const large = useMemo(
    (): ChartLargeSource | null =>
      index && typeof index !== "string"
        ? {
            scene: (props, _rows, size, metrics, view, range) =>
              computeLargeChartScene(props, index, size, metrics, {
                range,
                place: true,
                ...(view.hiddenSeries
                  ? { hiddenSeries: view.hiddenSeries }
                  : {}),
              }),
            axis: chartLargeAxis(index),
            field: chartLargeField,
            usePointing: useLargePointing,
            index,
          }
        : null,
    [index],
  );
  // (연결 · 표본은 읽지 않는다 — 원본의 표본이 물려 내려와도.)
  const own = {
    ...(largeChartProps(input as unknown as SceneProps) as ChartViewProps),
    dataAsset: undefined,
    dataBinding: undefined,
    dataKeys: undefined,
    dataNotice: undefined,
  };
  const view = { rowsKey: asset, viewKey: asset };
  if (!rows || !large) {
    const why =
      file.status === "failed"
        ? file.reason
        : typeof index === "string"
          ? index
          : "pending";
    return (
      <View
        {...own}
        data={[]}
        source={{
          ...view,
          wait: why === "pending" ? "loading" : "error",
          says: (
            <>
              {strings.format(why)}
              {why === "missing" || why === "network" ? (
                <>
                  {" "}
                  <button type="button" onClick={() => retryChartFile(asset)}>
                    {strings.format("retry")}
                  </button>
                </>
              ) : null}
            </>
          ),
        }}
      />
    );
  }
  return (
    <View
      {...own}
      data={rows}
      source={{
        ...view,
        large,
        ...(large.index.skipped > 0 ? { says: strings.format("skipped") } : {}),
      }}
    />
  );
}
