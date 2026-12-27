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
  FamilyChartType,
} from "../types";

import type { CartesianLayerHook } from "../layerModel";
import type { ChartTarget } from "../types";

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
  /** ADR-352 Phase 4 — 마지막 값 · 증감 색 · 바탕 무늬의 그림 (`look` 만). */
  look?: typeof import("../marks/live");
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
