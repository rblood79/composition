import type { DataBinding } from "@composition/shared";

/**
 * Inspector에서 관리하는 선택된 요소
 */
export interface SelectedElement {
  id: string;
  customId?: string; // custom_id from database (user-defined ID)
  type: string;

  // PropertiesSection - tv() variants + 컴포넌트 고유 속성
  properties: {
    variant?: string;
    size?: string;
    [key: string]: unknown;
  };

  // StyleSection - Inline Styles + Computed Styles
  style?: React.CSSProperties; // Inline styles (사용자가 직접 설정)
  computedStyle?: Partial<React.CSSProperties>; // Computed styles (브라우저 계산값)

  // Size Mode (ADR-026) - 부모 레이아웃 컨텍스트
  parentDisplay?: string;
  parentFlexDirection?: string;

  // StyleSection - 의미 클래스 + CSS 변수 (deprecated - inline style로 마이그레이션 중)
  semanticClasses?: string[];
  cssVariables?: Record<string, string>;

  // DataSection - 데이터 바인딩
  dataBinding?: DataBinding;

  // `events` projection 은 ADR-158 Phase 4 에서 삭제됐다. 인터랙션 패널은
  // canonical `events` root collection 을 직접 구독한다
  // (`useInteractionRulesForElement`) — 선택 요소 스냅샷을 거치지 않는다.
}
