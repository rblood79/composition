/**
 * ADR-352 Phase 5 (G5) — 보이는 차트를 SVG · PNG 파일로. 누른 때의 `ChartMoment` 하나만 읽는다 — 저장하는 동안 새 데이터가 와도
 * 대상은 바뀌지 않는다. 처음 누를 때 받는 chunk 다.
 *
 * 화면의 DOM 을 베끼지 않는다: 같은 장면을 화면 밖에 한 번 그려 (차트 안이라 팔레트 · 글꼴이 그대로 풀린다) 허용한 요소와 속성만
 * 새 문서에 적는다 (`exportSvg.ts`). 가리킴 · 초점 · 팝업 · 도구 줄은 장면에 없어서 나가지 않는다.
 */
import { useEffect, useMemo, useRef } from "react";
import {
  chartCrumbBox,
  chartToolsOn,
  computeChartScene,
  CHART_RANGE_TOOLS_ROW,
  withChartPropMetrics,
  type ChartScene,
  type ChartSize,
  type TextMark,
} from "@composition/rendering";
import type { ChartMoment } from "../source/chartSource";
import { saveChartFile, type ChartExportFailure } from "./exportSvg";

export interface ChartExportJob {
  format: "svg" | "png";
  moment: ChartMoment;
  size: ChartSize;
  /** 화면에 적힌 일부 결과 · 멈춤의 글자와 그 자리 (차트 상자 기준). */
  notice: { text: string; x: number; y: number } | null;
}

/** 누른 때의 장면 — 숨긴 범례 항목은 빼고, 들어간 경로와 상태 글자를 더한다. */
function sceneOf({ moment, size, notice }: ChartExportJob): ChartScene {
  const { props, rows, metrics, view, large, range } = moment;
  const drawn = large
    ? large.scene(props, rows, size, metrics, view, range)
    : computeChartScene(props, rows, size, metrics, view);
  const crumb = chartCrumbBox(
    props,
    size,
    withChartPropMetrics(metrics, props),
  );
  const text = (own: Pick<TextMark, "x" | "y" | "text" | "baseline">) => ({
    kind: "text" as const,
    anchor: "start" as const,
    role: "tick" as const,
    ...own,
  });
  return {
    ...drawn,
    marks: [
      ...drawn.marks,
      ...(crumb && props.drill?.path.length
        ? [
            text({
              x: crumb.x,
              y: crumb.y + crumb.h / 2,
              text: ["All", ...props.drill.path].join(" › "),
              baseline: "middle",
            }),
          ]
        : []),
      ...(notice ? [text({ ...notice, baseline: "top" })] : []),
    ],
    legend: drawn.legend && {
      ...drawn.legend,
      items: drawn.legend.items.filter((item) => !item.hidden),
    },
  };
}

export function ChartExport({
  job,
  onDone,
}: {
  job: ChartExportJob;
  onDone: (failure: ChartExportFailure | null) => void;
}) {
  const stage = useRef<SVGSVGElement>(null);
  const { moment, size, format, notice } = job;
  const scene = useMemo(() => sceneOf(job), [job]);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  // 도구 줄만 있던 자리는 잘라 낸다 — 그림의 좌표는 화면과 같다.
  const top =
    chartToolsOn(moment.props) &&
    !moment.props.drill?.path.length &&
    !(notice && notice.y < CHART_RANGE_TOOLS_ROW)
      ? CHART_RANGE_TOOLS_ROW
      : 0;
  useEffect(() => {
    const stop = new AbortController();
    void saveChartFile({
      stage: stage.current!,
      empty: scene.empty,
      box: { x: 0, y: top, w: size.width, h: size.height - top },
      format,
      scale: moment.props.exportScale ?? 2,
      label: moment.label,
      kit: moment.kit,
      signal: stop.signal,
    }).then((failure) => {
      if (!stop.signal.aborted) done.current(failure);
    });
    return () => stop.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- job 하나 = 저장 한 번
  }, [job]);
  return (
    <svg
      ref={stage}
      aria-hidden="true"
      data-chart-export-stage=""
      width={size.width}
      height={size.height}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        visibility: "hidden",
        pointerEvents: "none",
        fontSize: moment.metrics.fontSize,
      }}
    >
      <moment.kit.Scene scene={scene} />
    </svg>
  );
}
