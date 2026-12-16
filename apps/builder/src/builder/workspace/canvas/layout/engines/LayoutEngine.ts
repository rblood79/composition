/**
 * Layout Engine 인터페이스
 *
 * 각 display 타입별로 구현하는 레이아웃 엔진의 공통 인터페이스
 *
 * @since 2026-01-28 Phase 2 - 하이브리드 레이아웃 엔진
 */

/**
 * 계산된 레이아웃 결과
 */
export interface ComputedLayout {
  /** 부모 기준 x 좌표 */
  x: number;
  /** 부모 기준 y 좌표 */
  y: number;
  /** 계산된 너비 */
  width: number;
  /** 계산된 높이 */
  height: number;
  /** 요소 ID (추적용) */
  elementId: string;
  /** 마진 정보 (collapse 계산용) */
  margin?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    /** collapse된 상단 마진 */
    collapsedTop?: number;
    /** collapse된 하단 마진 */
    collapsedBottom?: number;
  };
  /**
   * W3-5: 자식 콘텐츠의 전체 크기 (overflow:scroll/auto의 maxScroll 계산용)
   *
   * 부모 요소에 대한 자식들의 총 콘텐츠 영역 크기.
   * containerSize - contentSize = maxScroll.
   * 이 값이 undefined이면 스크롤 불필요.
   */
  contentSize?: {
    contentWidth: number;
    contentHeight: number;
  };
}
