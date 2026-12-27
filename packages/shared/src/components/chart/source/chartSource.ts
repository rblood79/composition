/** ADR-352 Phase 4 — Chart 의 몸통과 그 앞의 원천 (실시간 · 데이터 파일) 사이의 약속. 타입만 있다. */
import type {
  ComponentType,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
} from "react";
import type {
  ChartActivePoint,
  ChartLargeField,
  ChartLargeIndex,
  ChartProps as ChartSceneProps,
  ChartRange,
  ChartRangeAxis,
  ChartScene,
  ChartTarget,
  chartLargeField,
  chartOptions,
  computeChartScene,
} from "@composition/rendering";
import type { chartClearSelection, chartPress } from "../chartSelection";
import type {
  ChartTargetSelection,
  chartOptionName,
  useChartTargets,
} from "../chartTargets";
import type { ChartProps } from "../../Chart";

export interface ChartSourceView {
  /** 행의 내용을 대신하는 key — 갱신마다 행 전체를 글자로 만들지 않는다. 없으면 host 가 행에서 낸다. */
  rowsKey?: string;
  /** 보는 구간 (확대 · 창) 이 풀리는 key — 원천이 바뀔 때만 바뀐다. */
  viewKey: string;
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
}

/** 사라진 가리킴이 옮겨 갈 option — 없으면 -1. 포인터는 멈춰 선 자리의 새 대상, 키보드는 같은 이름의 대상이다. */
export type ChartRefind = (
  held: { token: string; by: "pointer" | "keys" },
  /** 포인터 자리의 option. */
  under: () => number,
  options: ReturnType<typeof chartOptions>,
  targets: readonly ChartTarget[],
) => number;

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
