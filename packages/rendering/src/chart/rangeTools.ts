/**
 * ADR-352 Phase 3 — 구간 도구 줄 (기간 버튼 · 확대 · 축소 · 이동) 의 자리. 그림 위에 한 줄을 비우고, DOM 은 그 자리에 RAC
 * 버튼을, Canvas 는 같은 자리에 같은 모양을 정지 상태로 그린다 (창 트랙과 같은 방식 — 빌더는 조작 표면이 아니다).
 */
import {
  chartDrillOn,
  chartExportFormats,
  chartHoldOn,
  chartRangeToolsOn,
  chartToolsOn,
  chartVisitMode,
  chartSyncRangeRole,
  CHART_RANGE_TOOLS_ROW,
  type ChartToolProps,
  type ChartVisitMode,
} from "./brushKinds";
import { roundRectPath } from "./families/shapes";
import { r2 } from "./scales";
import type {
  ChartMetrics,
  ChartProps,
  ChartScene,
  ChartSize,
  ChartTarget,
  Mark,
  Rect,
} from "./types";

/** 기간 버튼의 수 — 양수만, 적힌 순서. */
export function chartRangePresets(
  props: Pick<ChartProps, "rangePresets">,
): number[] {
  const given = Array.isArray(props.rangePresets) ? props.rangePresets : [];
  return [
    ...new Set(
      given
        .map((v) => Math.floor(Number(v)))
        .filter((v) => Number.isFinite(v) && v > 0),
    ),
  ];
}

export type ChartRangeTool =
  | "preset"
  | "all"
  | "in"
  | "out"
  | "pan"
  | "prev"
  | "next"
  | "hold"
  | "table"
  | "svg"
  | "png"
  // ADR-352 Phase 6 — 방문자가 그림을 옮기는 도구.
  | "home"
  | "menu"
  | "move"
  | "west"
  | "east"
  | "north"
  | "south";

export interface ChartRangeToolBox extends Rect {
  tool: ChartRangeTool;
  /** 기간 버튼의 수. */
  last?: number;
  text: string;
}

/** 버튼 높이 (데스크톱 누르기 자리 24px) · 버튼 사이 · 그림과의 간격. */
const TOOL_H = 24;
const TOOL_GAP = 4;
export const CHART_RANGE_TOOL_RADIUS = 4;

const GLYPHS: readonly (readonly [ChartRangeTool, string])[] = [
  ["out", "−"],
  ["in", "+"],
  ["prev", "‹"],
  ["next", "›"],
  ["pan", "↔"],
];

type ToolProps = ChartToolProps &
  Pick<ChartProps, "dimensionScale" | "tooltipPin" | "showTooltip">;

const toolWidth = (text: string, fontSize: number) =>
  Math.max(TOOL_H, Math.round(text.length * fontSize * 0.62) + 14);

/** 도구 줄의 버튼 자리 — 오른쪽 정렬. 자리가 모자라면 긴 기간 버튼부터 뺀다 (전체 · 확대 버튼은 남긴다). */
export function chartRangeToolBoxes(
  props: ToolProps,
  size: ChartSize,
  metrics: Pick<ChartMetrics, "padding" | "fontSize">,
): ChartRangeToolBox[] {
  if (!chartToolsOn(props)) return [];
  const ranged = chartRangeToolsOn(props);
  const p = metrics.padding;
  const pad =
    typeof p === "number" ? { top: p, right: p, bottom: p, left: p } : p;
  // (`padding.top` 에는 이 줄이 이미 들어 있다 — `withChartPropMetrics`.)
  const y = Math.max(0, pad.top - CHART_RANGE_TOOLS_ROW);
  // (상세 고정 버튼이 오른쪽 위 모서리에 선다 — 그만큼 비킨다.)
  const right =
    props.tooltipPin === true && props.showTooltip
      ? Math.max(pad.right, TOOL_H + TOOL_GAP)
      : pad.right;
  const room = size.width - pad.left - right;
  const wide = (text: string) => toolWidth(text, metrics.fontSize);
  const unit =
    props.dimensionScale === "time" || props.chartType === "candlestick"
      ? "D"
      : "";
  const presets = (ranged ? chartRangePresets(props) : []).map((last) => ({
    tool: "preset" as const,
    last,
    text: `${last}${unit}`,
  }));
  const fixed: { tool: ChartRangeTool; text: string; last?: number }[] = [
    ...(ranged ? [{ tool: "all" as const, text: "All" }] : []),
    ...(ranged && props.zoomControls === true
      ? GLYPHS.map(([tool, text]) => ({ tool, text }))
      : []),
    // (글자가 아니라 그린 글리프다 — `chartHoldGlyph`.)
    ...(chartHoldOn(props) ? [{ tool: "hold" as const, text: "" }] : []),
    // ADR-352 Phase 5 — 표 · 내려받기.
    ...(props.tableView === true
      ? [{ tool: "table" as const, text: "Table" }]
      : []),
    ...chartExportFormats(props).map((tool) => ({
      tool,
      text: tool.toUpperCase(),
    })),
  ];
  const widthOf = (list: readonly { text: string }[]) =>
    list.reduce((sum, own) => sum + wide(own.text) + TOOL_GAP, -TOOL_GAP);
  while (presets.length > 0 && widthOf([...presets, ...fixed]) > room)
    presets.pop();
  const list = [...presets, ...fixed];
  let x = size.width - right - widthOf(list);
  return list.map((own) => {
    const w = wide(own.text);
    const box = { ...own, x: r2(x), y: r2(y), w, h: TOOL_H };
    x += w + TOOL_GAP;
    return box;
  });
}

const VISIT_TOOLS: Readonly<
  Record<ChartVisitMode, readonly (readonly [ChartRangeTool, string])[]>
> = {
  map: [
    ["home", "All"],
    ["out", "−"],
    ["in", "+"],
    ["pan", "↔"],
    ["menu", ""],
  ],
  turn: [
    ["home", "Reset"],
    ["west", "←"],
    ["east", "→"],
    ["north", "↑"],
    ["south", "↓"],
  ],
  nodes: [
    ["home", "Reset"],
    ["move", "Move"],
  ],
  tree: [["menu", ""]],
};

/** ADR-352 Phase 6 — 그림을 옮기는 도구의 자리: 도구 줄의 왼쪽 끝부터. */
export function chartVisitToolBoxes(
  props: ToolProps,
  metrics: Pick<ChartMetrics, "padding" | "fontSize">,
): ChartRangeToolBox[] {
  const mode = chartVisitMode(props);
  if (!mode) return [];
  const p = metrics.padding;
  const { top, left } = typeof p === "number" ? { top: p, left: p } : p;
  let x = left;
  return VISIT_TOOLS[mode].map(([tool, text]) => {
    const w = toolWidth(text, metrics.fontSize);
    const box = {
      tool,
      text,
      x: r2(x),
      y: r2(Math.max(0, top - CHART_RANGE_TOOLS_ROW)),
      w,
      h: TOOL_H,
    };
    x += w + TOOL_GAP;
    return box;
  });
}

/**
 * ADR-352 Phase 5 — 경로 표시줄의 자리: 도구 줄의 왼쪽, 버튼들 앞까지. 드릴다운을 켜지 않았으면 없다.
 */
export function chartCrumbBox(
  props: ToolProps,
  size: ChartSize,
  metrics: Pick<ChartMetrics, "padding" | "fontSize">,
): Rect | null {
  if (!chartDrillOn(props)) return null;
  const p = metrics.padding;
  const { top, left, right } =
    typeof p === "number" ? { top: p, left: p, right: p } : p;
  const first = chartRangeToolBoxes(props, size, metrics)[0];
  return {
    x: left,
    y: Math.max(0, top - CHART_RANGE_TOOLS_ROW),
    w: Math.max(0, (first ? first.x - TOOL_GAP : size.width - right) - left),
    h: TOOL_H,
  };
}

/** 멈춤 (세로 둘) · 따라가기 (세모) 의 글리프 — 가운데가 (x, y). DOM 버튼도 같은 path 를 긋는다. */
export const chartHoldGlyph = (x: number, y: number, held = false): string =>
  held
    ? `M${r2(x - 2.5)},${r2(y - 4)} L${r2(x + 4)},${y} L${r2(x - 2.5)},${r2(y + 4)} Z`
    : `M${r2(x - 2.5)},${r2(y - 4)} V${r2(y + 4)} M${r2(x + 2.5)},${r2(y - 4)} V${r2(y + 4)}`;

/** 전체를 볼 때 쓸 수 없는 도구 (축소 · 양옆 이동) — 흐린 글리프. */
const REST_OFF: Partial<
  Record<ChartRangeTool, (x: number, y: number) => string>
> = {
  out: (x, y) => `M${r2(x - 3)},${y} H${r2(x + 3)}`,
  prev: (x, y) =>
    `M${r2(x + 1)},${r2(y - 3)} L${r2(x - 2)},${y} L${r2(x + 1)},${r2(y + 3)}`,
  next: (x, y) =>
    `M${r2(x - 1)},${r2(y - 3)} L${r2(x + 2)},${y} L${r2(x - 1)},${r2(y + 3)}`,
};

/** 펼침 (아래 꺾쇠) 글리프. */
export const chartMenuGlyph = (x: number, y: number): string =>
  `M${r2(x - 3)},${r2(y - 1.5)} L${r2(x)},${r2(y + 1.5)} L${r2(x + 3)},${r2(y - 1.5)}`;

/** 옮기지 않은 그림에서 눌린 모양인 도구. */
const atRest = (tool: ChartRangeTool) => tool === "all" || tool === "home";

/** Canvas 의 정지 상태 — 전체를 보고 있다 (「All」 이 눌린 모양). */
export function chartRangeToolMarks(
  boxes: readonly ChartRangeToolBox[],
): Mark[] {
  return boxes.flatMap((box): Mark[] => {
    const { x, y, w, h } = box;
    return [
      {
        kind: "path",
        d: roundRectPath(
          x + 0.5,
          y + 0.5,
          w - 1,
          h - 1,
          CHART_RANGE_TOOL_RADIUS,
        ),
        bbox: { x, y, w, h },
        role: atRest(box.tool) ? "axis" : "grid",
        strokeWidth: 1,
        ...(atRest(box.tool) ? { fillRole: "grid" as const } : {}),
      },
      ...(box.tool === "hold" || box.tool === "menu"
        ? [
            {
              kind: "path" as const,
              d: (box.tool === "menu" ? chartMenuGlyph : chartHoldGlyph)(
                x + w / 2,
                y + h / 2,
              ),
              bbox: { x, y, w, h },
              role: "axis" as const,
              strokeWidth: box.tool === "menu" ? 1 : 1.5,
            },
          ]
        : REST_OFF[box.tool]
          ? [
              {
                kind: "path" as const,
                d: REST_OFF[box.tool]!(x + w / 2, y + h / 2),
                bbox: { x, y, w, h },
                strokePaint: "neutral" as const,
                strokeWidth: 1,
                strokeOpacity: 0.5,
              },
            ]
          : [
              {
                kind: "text" as const,
                x: r2(x + w / 2),
                y: r2(y + h / 2),
                text: box.text,
                anchor: "middle" as const,
                baseline: "middle" as const,
                role: "tick" as const,
              },
            ]),
    ];
  });
}

/** 경로 표시줄의 정지 상태 — 하위 가지 버튼과 「All」 (전체를 보고 있다). */
function chartCrumbMarks(box: Rect | null): Mark[] {
  if (!box) return [];
  const { x, y, h } = box;
  const bbox = { x, y, w: h, h };
  const mid = r2(y + h / 2);
  return [
    {
      kind: "path",
      d: roundRectPath(x + 0.5, y + 0.5, h - 1, h - 1, CHART_RANGE_TOOL_RADIUS),
      bbox,
      role: "grid",
      strokeWidth: 1,
    },
    {
      kind: "path",
      d: chartMenuGlyph(x + h / 2, mid),
      bbox,
      role: "axis",
      strokeWidth: 1,
    },
    {
      kind: "text",
      x: r2(x + h + 6),
      y: mid,
      text: "All",
      anchor: "start",
      baseline: "middle",
      role: "tick",
    },
  ];
}

/** 개요 손잡이의 그린 막대 — 두께 · 길이 (px). DOM 의 RAC Slider 손잡이와 Canvas 가 같이 쓴다. */
export const CHART_OVERVIEW_HANDLE = { thick: 6, long: 24, radius: 3 };

/** 개요의 두 손잡이가 양 끝에 선 정지 상태 (Canvas) — 범주 대상의 첫 · 끝 자리. */
export function chartOverviewHandleMarks(
  targets: readonly Pick<ChartTarget, "key" | "x" | "y">[],
  plot: Rect,
  horizontal: boolean,
): Mark[] {
  const at = targets.flatMap((t) =>
    t.key === undefined ? [] : [horizontal ? t.y : t.x],
  );
  if (at.length < 2) return [];
  const { thick, long, radius } = CHART_OVERVIEW_HANDLE;
  return [Math.min(...at), Math.max(...at)].map((along) => {
    const w = horizontal ? long : thick;
    const h = horizontal ? thick : long;
    const x = r2((horizontal ? plot.x + plot.w / 2 : along) - w / 2);
    const y = r2((horizontal ? along : plot.y + plot.h / 2) - h / 2);
    return {
      kind: "path",
      d: roundRectPath(x, y, w, h, radius),
      bbox: { x, y, w, h },
      fillPaint: "neutral",
    };
  });
}

/**
 * 구간 조작의 정지한 모양을 scene 에 더한다 — Canvas 만 부른다 (DOM 은 같은 자리에 RAC 요소를 얹는다). `metrics` 는
 * `withChartPropMetrics` 를 지난 것. 설정 오류 · 로드 전에는 그리지 않는다.
 */
export function withRangeControlMarks(
  scene: ChartScene,
  props: ChartProps,
  metrics: ChartMetrics,
): ChartScene {
  const overview = chartSyncRangeRole(props) === "overview";
  if (scene.empty || !(overview || chartToolsOn(props))) return scene;
  return {
    ...scene,
    marks: [
      ...scene.marks,
      ...(overview
        ? chartOverviewHandleMarks(
            scene.targets ?? [],
            scene.plot,
            props.orientation === "horizontal" && props.chartType === "bar",
          )
        : []),
      ...chartRangeToolMarks([
        ...chartVisitToolBoxes(props, metrics),
        ...chartRangeToolBoxes(props, scene.size, metrics),
      ]),
      ...chartCrumbMarks(chartCrumbBox(props, scene.size, metrics)),
    ],
  };
}
