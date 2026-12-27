/**
 * ADR-352 Phase 5 — 차트의 표. 행 = 가리킬 수 있는 대상 하나 (`ChartTarget`), 열 = 툴팁 줄의 이름이다. 툴팁과 같은 함수가 낸
 * 글자라 표 · 툴팁 · 그림의 값과 서식이 갈리지 않는다.
 *
 * 크기에 맞춘 축약 (표시 예산 · 창 · 너무 작은 칸) 은 표에 없다: 모두 들어갈 만큼 큰 자리에 다시 배치한 장면에서 읽는다.
 * 작성자가 정한 집계 · 숨긴 계열 · 들어간 가지 · 확대한 구간은 그대로 따른다.
 */
import { computeChartScene } from "./computeChartScene";
import { fieldKey } from "./fieldRef";
import { resolveChartRoleDefaults } from "./roles";
import type {
  ChartDiagnostic,
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartSize,
  ChartTarget,
  ChartType,
} from "./types";

export interface ChartTableData {
  /** 첫 열의 이름 — 범주 열 (없으면 빈 글자). */
  head: string;
  columns: readonly string[];
  count: number;
  /** 행 하나 — 값이 없는 칸은 undefined. */
  row: (index: number) => {
    title: string;
    cells: readonly (string | undefined)[];
  };
  /** 값이 원래 행의 것이 아니라 계산한 것이다 (분포 · 통계). */
  computed: boolean;
  /** 모두 싣지 못했다 — 행 상한이나 그 종류 자체의 상한 (단어 200 · 집합 6 …) 을 넘었다. */
  partial: boolean;
}

/** 행의 값이 아니라 통계를 그리는 종류. */
const COMPUTED: ReadonlySet<ChartType> = new Set([
  "histogram",
  "box",
  "ridgeline",
  "ecdf",
  "hexbin",
]);

/** 행의 이름이 범주 열의 값이 아닌 종류 (선 하나 = 계열 · 지도의 점). */
const UNNAMED: ReadonlySet<ChartType> = new Set([
  "slope",
  "map",
  "ecdf",
  "hexbin",
  "density2d",
  "vectorField",
  "nodeTree",
  "nodeLink",
  "choropleth",
  "bubbleMap",
  "routeMap",
  "globe",
]);

/** 넣지 못한 것이 있다는 진단. */
const CUT: ReadonlySet<ChartDiagnostic["code"]> = new Set([
  "budget.rowsTruncated",
  "budget.tooManySeries",
  "budget.thinned",
  "budget.pointsThinned",
  "budget.groupsTruncated",
  "budget.cellsTruncated",
] as const);

/** 모든 것이 들어가는 자리 (px) — 범주 하나가 받을 폭에 행 수를 곱한다. */
const ROOM = 64;

/**
 * 툴팁 줄의 이름 — 한 대상 안에서 겹치면 순번을 단다. 줄 이름이 대상의 이름과 같으면 (원형의 조각) 그것은 열이 아니라 행이다 —
 * 값 열 하나로 모은다.
 */
function cellsOf(target: ChartTarget, value: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const { label: given, text } of target.entries) {
    const label = given === target.title ? value : given;
    let name = label;
    for (let n = 2; out.has(name); n++) name = `${label} (${n})`;
    out.set(name, text);
  }
  return out;
}

/** 대상 목록 → 표. 열은 처음 나온 순서다. */
export function chartTargetTable(
  props: ChartProps,
  rows: readonly ChartRow[],
  targets: readonly ChartTarget[],
): ChartTableData {
  const value = fieldKey(props.metric) ?? "Value";
  const cells = targets.map((own) => cellsOf(own, value));
  const columns = [...new Set(cells.flatMap((own) => [...own.keys()]))];
  return {
    ...tableHead(props, rows),
    columns,
    partial: false,
    count: targets.length,
    row: (i) => ({
      title: targets[i]!.title,
      cells: columns.map((name) => cells[i]!.get(name)),
    }),
  };
}

function tableHead(
  props: ChartProps,
  rows: readonly ChartRow[],
): Pick<ChartTableData, "head" | "computed"> {
  const path = (props.pathFields ?? []).flatMap((ref) => fieldKey(ref) ?? []);
  return {
    // (범주를 읽지 않는 종류에는 기본 열 이름만 있다 — 행에 있는 열일 때만.)
    head: path.length
      ? path.join(" › ")
      : rows[0] &&
          !UNNAMED.has(props.chartType) &&
          Object.hasOwn(rows[0], fieldKey(props.dimension) ?? "")
        ? fieldKey(props.dimension)!
        : "",
    computed: COMPUTED.has(props.chartType),
  };
}

export function chartTable(
  given: ChartProps,
  rows: readonly ChartRow[],
  metrics: ChartMetrics,
  hiddenSeries?: readonly string[],
  /** 화면의 크기 — 칸이 화면 px 로 정해지는 hexbin 만 읽는다 (칸을 줄이지 않는 종류라 표가 덜 싣지 않는다). */
  drawn?: ChartSize,
): ChartTableData {
  const side = Math.max(1200, Math.min(rows.length, metrics.rowCap) * ROOM);
  const scene = computeChartScene(
    {
      ...given,
      interactive: true,
      everyTarget: true,
      selectionMode: "none",
      cellWidth: undefined,
      ...(given.drill ? { drill: { ...given.drill, press: false } } : {}),
    },
    rows,
    given.chartType === "hexbin" && drawn
      ? drawn
      : { width: side, height: side },
    // (표식 · 점의 상한은 자리와 무관하게 줄인다 — 표는 그리지 않으므로 풀어 읽는다.)
    { ...metrics, markBudget: Infinity, pointBudget: Infinity },
    hiddenSeries ? { hiddenSeries } : {},
  );
  return {
    ...chartTargetTable(
      resolveChartRoleDefaults(given, rows),
      rows,
      scene.targets ?? [],
    ),
    partial: (scene.diagnostics ?? []).some((d) => CUT.has(d.code)),
  };
}

/** 대량 파일 — 원행을 미리 표로 펴지 않고 보이는 줄만 읽는다. 열은 그린 계열이다. */
export function chartFieldTable(
  props: ChartProps,
  rows: readonly ChartRow[],
  field: { count: number; target: (item: number) => ChartTarget },
  columns: readonly string[],
): ChartTableData {
  return {
    ...tableHead(props, rows),
    columns,
    partial: false,
    count: field.count,
    row: (i) => {
      const target = field.target(i);
      const own = cellsOf(target, "");
      return {
        title: target.title,
        cells: columns.map((name) => own.get(name)),
      };
    },
  };
}
