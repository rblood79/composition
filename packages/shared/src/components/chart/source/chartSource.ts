/** ADR-352 Phase 4 — Chart 의 몸통과 그 앞의 원천 (실시간 · 데이터 파일) 사이의 약속. 타입만 있다. */
import type {
  ComponentType,
  CSSProperties,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
} from "react";
import type {
  ChartActivePoint,
  ChartDrillView,
  ChartLargeField,
  ChartLargeIndex,
  ChartMetrics,
  ChartPlace,
  ChartProps as ChartSceneProps,
  ChartRange,
  ChartRangeAxis,
  ChartRow,
  ChartScene,
  ChartSize,
  ChartTarget,
  ChartVisitView,
  Rect,
  chartLargeField,
  chartOptions,
  computeChartScene,
} from "@composition/rendering";
import type { chartScenePoint } from "../chartInteraction";
import type { chartClearSelection, chartPress } from "../chartSelection";
import type {
  ChartTargetSelection,
  chartOptionName,
  useChartTargets,
} from "../chartTargets";
import type { ChartProps } from "../../Chart";

export interface ChartSourceView {
  /** 앞의 겹 (실시간 · 드릴다운) 이 도착하기 전의 그림이다 — 곧 새로 그리므로 표 · 내려받기를 아직 누를 수 없다. */
  early?: boolean;
  /** 행의 내용을 대신하는 key — 갱신마다 행 전체를 글자로 만들지 않는다. 없으면 host 가 행에서 낸다. */
  rowsKey?: string;
  /** 보는 구간 (확대 · 창) 이 풀리는 key — 원천이 바뀔 때만 바뀐다. 없으면 행의 내용. */
  viewKey?: string;
  /** 가리킨 자리를 새 그림에서 다시 찾는다 (따라가는 중에만). */
  refind?: ChartRefind;
  /** 창을 자리가 아니라 범주 이름으로 붙든다 — 손대지 않은 창은 끝에 선다. */
  window?: ChartNamedWindow;
  /** 진입 animation 을 되풀이하지 않는다. */
  still?: boolean;
  /** 멈춤 버튼. */
  hold?: ChartHold;
  /** 차트 안에만 듣는 style. */
  look?: ReactNode;
  /** 상태 한 줄. */
  says?: ReactNode;
  /** 그릴 것이 아직 (또는 끝내) 없다 — 그림 대신 `says`. */
  wait?: "loading" | "error";
  /** 대량 파일 — 줄인 그림과 원행 조회. */
  large?: ChartLargeSource;
  /** 드릴다운 (ADR-352 Phase 5) — 보는 가지와 경로 표시줄. */
  drill?: { view: ChartDrillView; bar: ChartDrillBar };
  /** 방문자가 옮긴 자리 (ADR-352 Phase 6). */
  visit?: ChartVisitSource;
}

export interface ChartVisitSource {
  view: ChartVisitView;
  /** 옮기는 도구 — 그림 영역 밖의 형제로 그린다. */
  bar: (input: ChartVisitBarInput) => ReactNode;
  /** 한 단계 돌아간다 (Escape) — 돌아갈 것이 없으면 false. */
  back: () => boolean;
  /** 가리킨 자리 — 그림 영역 가운데가 0, 양 끝이 ±0.5. 벗어나면 null. */
  track?: (at: { x: number; y: number } | null) => void;
  touch?: CSSProperties["touchAction"];
}

export interface ChartVisitBarInput {
  scene: ChartScene;
  props: ChartSceneProps;
  rows: readonly ChartRow[];
  size: ChartSize;
  /** 도구 줄 자리가 든 metrics. */
  metrics: ChartMetrics;
  surface: HTMLElement | null;
  /** (host 가 준다 — import 하면 host 의 chunk 가 나뉜다.) */
  pointOf: typeof chartScenePoint;
}

/** 경로 표시줄 · 가지 범례의 버튼 — 그림 영역 밖의 형제로 그린다. */
export type ChartDrillBar = (input: {
  scene: ChartScene;
  props: ChartSceneProps;
  size: ChartSize;
  /** 도구 줄 자리가 든 metrics. */
  metrics: ChartMetrics;
  /** 범례 버튼의 모양 · 흐리기 표시 (host 의 것 — import 하면 host 의 chunk 가 나뉜다). */
  legend: {
    hit: (hit: Rect, focused: boolean) => CSSProperties;
    note: (event: PointerEvent<Element>) => void;
  };
}) => ReactNode;

/**
 * ADR-352 Phase 5 — 지금 보이는 것. 두 host 가 같은 모양으로 내고 표 · 내려받기가 이것만 읽는다: 확대 · 숨김 · 가지 · 멈춘
 * 판본을 지난 행이라 화면과 다른 판본이 섞일 자리가 없다.
 */
export interface ChartMoment {
  label: string;
  props: ChartSceneProps;
  /** 보는 구간의 행. */
  rows: readonly ChartRow[];
  /** 도구 줄 자리를 넣기 전. */
  metrics: ChartMetrics;
  view: NonNullable<Parameters<typeof computeChartScene>[4]>;
  /** 대량 파일. */
  large?: ChartLargeSource;
  range: ChartRange | null;
  field?: ChartLargeField | null;
  place?: ChartPlace;
  early?: boolean;
  kit: ChartExportKit;
}

/** 내려받기가 host 에서 빌리는 것 (import 하면 host 의 chunk 가 나뉜다). */
export interface ChartExportKit {
  Scene: ComponentType<{ scene: ChartScene }>;
  rgbaOf: (css: string) => [number, number, number, number] | null;
  backdropOf: (from: Element) => [number, number, number, number];
}

/** 사라진 가리킴이 옮겨 갈 option — 없으면 -1. 포인터는 멈춰 선 자리의 새 대상, 키보드는 같은 이름의 대상이다. */
export interface ChartRefind {
  (
    held: { token: string; by: "pointer" | "keys" },
    /** 포인터 자리의 option. */
    under: () => number,
    options: ReturnType<typeof chartOptions>,
    targets: readonly ChartTarget[],
  ): number;
  /** 초점이 들어오면 이어서 설 자리가 있다 (한 번 물으면 지운다). */
  landing?: (options: ReturnType<typeof chartOptions>) => number;
}

export interface ChartNamedWindow {
  /** 붙든 이름의 지금 자리 — 없거나 다 사라졌으면 끝. */
  at: (seen?: { first?: string; last?: string }) => {
    start: number;
    end?: number;
  };
  names: (start: number, end: number) => { first?: string; last?: string };
}

/** 두 묶음을 나누지 않으려고 host 가 부를 함수를 값으로 넘긴다. */
export interface ChartLargeSource {
  index: ChartLargeIndex;
  axis: ChartRangeAxis;
  /** `computeChartScene` 의 자리에 선다 — 창 · 선택은 읽지 않고 구간과 숨긴 계열만 본다. */
  scene: (
    ...args: [
      ...Required<Parameters<typeof computeChartScene>>,
      range: ChartRange | null,
    ]
  ) => ChartScene;
  field: typeof chartLargeField;
  /** 원행을 가리키는 host 의 몫 전부 — 그린 것이 아니라 원행에서 찾는다. */
  usePointing: (input: LargePointingInput) => LargePointing;
}

export interface LargePointing {
  field: ChartLargeField | null;
  pointing: ReturnType<typeof useChartTargets>;
  /** 고른 점 — 줄인 그림에 없을 수 있어 위에 따로 그린다. */
  chosen: readonly ChartActivePoint[];
  /** 툴팁 · 고정 상세가 읽는 대상 (바로 앞 원행과 가리킨 것). */
  near: readonly ChartTarget[];
}

export interface LargePointingInput {
  large: ChartLargeSource;
  props: ChartSceneProps;
  scene: ChartScene;
  range: ChartRange | null;
  radius: number;
  /** 먼저 받는 키 (확대 되돌리기) — 소비했으면 true. */
  keys: (event: KeyboardEvent<HTMLElement>) => boolean;
  select?: ChartTargetSelection;
  selectedKeys?: readonly string[];
  pinnable: boolean;
  press: typeof chartPress;
  clear: typeof chartClearSelection;
  pointerOf: (event: PointerEvent<Element>) => { x: number; y: number };
  nameOf: typeof chartOptionName;
}

export interface ChartHold {
  held: boolean;
  toggle: () => void;
}

export type ChartViewProps = ChartProps & { source?: ChartSourceView };
export type ChartViewComponent = ComponentType<ChartViewProps>;
