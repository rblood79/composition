/**
 * ADR-306 — family 계약 (breakdown §4.2). family 모듈 하나가 자기 종류의 입력 검증 · 모델 · scene ·
 * sample 을 가진 순수 함수 묶음이고 chunk 하나다 (`registry.ts` 의 dynamic import).
 */
import type {
  ChartFamilyId,
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSize,
  ChartVisitView,
  FamilyChartType,
} from "../types";

import type { CartesianLayerHook } from "../layerModel";
import type { ChartTarget } from "../types";

export type ChartSceneOf = (
  props: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
) => ChartScene;

export interface ChartFamily {
  id: ChartFamilyId;
  /**
   * 순수 · 동기. 원본 행을 직접 읽는다 — `resolveChartModel` 의 시리즈 격자를 지나지 않는다.
   * 단계: 검증 → 모델 (크기 독립) → 예산 → 기하 (크기 의존).
   */
  buildScene(
    props: ChartProps,
    rows: readonly ChartRow[],
    size: ChartSize,
    metrics: ChartMetrics,
  ): ChartScene;
  /** 새 차트의 기본 행 (생성 경로가 명령 실행 전에 채운다). */
  sample(type: FamilyChartType): readonly ChartRow[];
  /** 새 차트의 기본 역할 · 옵션 (sample 행의 필드 이름). */
  sampleProps(type: FamilyChartType): Partial<ChartProps>;
  /** ADR-328 Phase 2 — 직교 base (bar · line · area · scatter) 의 레이어 조립 (`layers` 만). */
  cartesianLayers?: CartesianLayerHook;
  /**
   * ADR-328 Phase 3 — `!item` 의 레이어 항목 (breakdown §6.2). 레이어 표식 key 의 항목을 내고, base 가 읽을 key
   * (`[key, ["base"]]` 는 벗긴 것) 를 돌려준다.
   */
  layerItems?: ChartLayerItems;
  /** ADR-352 Phase 4 — 마지막 값 · 증감 색 · 바탕 무늬 · 주석 · 범위 띠 · 끝 이름표의 그림 (`look` 만). */
  look?: typeof import("../marks/live") &
    typeof import("../marks/annotationMarks") &
    typeof import("../marks/lineExtraMarks");
  /** 직교 family base (lollipop · waterfall · box · candlestick) · 극좌표 base 의 레이어 조립 (`layers` 만). */
  planFamilyLayers?: typeof import("./category/familyLayers").planFamilyLayers;
  planRadialLayers?: typeof import("./category/radialLayers").planRadialLayers;
  /** ADR-352 Phase 7-B — gauge 의 부품 (`dial` 만). */
  dial?: typeof import("./gaugeParts");
  /** ADR-352 Phase 7-B — 기본 종류에 얹는 모양 (`art` 만). */
  art?: typeof import("../marks/art");
  /** ADR-352 Phase 7 — 필드로 나눈 차트 (`facets` 만). 장면 계산은 부르는 쪽이 준다. */
  facets?: (
    compute: ChartSceneOf,
    props: ChartProps,
    rows: readonly ChartRow[],
    size: ChartSize,
    metrics: ChartMetrics,
  ) => ChartScene;
  /** ADR-352 Phase 7 — 데이터가 없는 차트의 자리 모양 (`skeleton` 만). 장면 계산은 부르는 쪽이 준다 — import 하면 순환한다. */
  skeleton?: (
    compute: ChartSceneOf,
    props: ChartProps,
    size: ChartSize,
    metrics: ChartMetrics,
  ) => ChartScene;
  /** ADR-352 Phase 6 — 방문자 조작의 계산 (`atlas` · `graph`). DOM 은 이것만 부르고 투영 · 배치를 다시 풀지 않는다. */
  visit?: ChartVisitKit;
}

/** 그림을 그린 것과 같은 입력 — `props.visit` 에 지금 자리가 들어 있다. */
export type ChartVisitInput = readonly [
  props: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
];
export type ChartCamera = NonNullable<ChartVisitView["camera"]>;
export type ChartTurn = NonNullable<ChartVisitView["turn"]>;

export interface ChartVisitKit {
  /** 평면 지도 — 처음 자리 (지역 맞춤). */
  home?: (...input: ChartVisitInput) => ChartCamera;
  /** 그림 px 만큼 끈 자리. */
  pan?: (dx: number, dy: number, ...input: ChartVisitInput) => ChartCamera;
  /** `at` (그림 px) 의 땅이 제자리에 남게 확대한 자리. 없으면 가운데. */
  zoom?: (
    factor: number,
    at: { x: number; y: number } | undefined,
    ...input: ChartVisitInput
  ) => ChartCamera;
  /** 대상 (나라 · 표식) 에 맞춘 자리. */
  focus?: (
    targetId: string,
    ...input: ChartVisitInput
  ) => ChartCamera | undefined;
  /** 지구본 — 그림 px 만큼 끌어 돌린 자리. */
  turn?: (dx: number, dy: number, ...input: ChartVisitInput) => ChartTurn;
  /** 관계망 — 노드마다 지금 자리 (그림 영역의 비율) 와 이름. */
  nodes?: (
    ...input: ChartVisitInput
  ) => readonly { key: string; label: string; at: readonly [number, number] }[];
  /** 트리 — 자식이 있는 노드 전부 (접혀 안 보이는 것도, 트리 순서) 와 지금 접혔는지. */
  branches?: (
    ...input: ChartVisitInput
  ) => readonly { key: string; label: string; closed: boolean }[];
  /** 그 px 자리의 비율 (그림 영역 안으로 묶는다). */
  nodeAt?: (
    x: number,
    y: number,
    ...input: ChartVisitInput
  ) => readonly [number, number];
}

export type ChartLayerItems = (
  props: ChartProps,
  rows: readonly ChartRow[],
  wanted: readonly string[] | "all",
  targets: readonly ChartTarget[] | undefined,
) => {
  items: Record<string, unknown>[];
  wanted: readonly string[] | "all";
  /** base 가 읽을 대상 — 레이어 대상 · 부분을 빼고 base 점의 key 를 벗긴 것. */
  targets: readonly ChartTarget[] | undefined;
};
