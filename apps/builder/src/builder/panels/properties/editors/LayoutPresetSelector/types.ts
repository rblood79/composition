/**
 * LayoutPresetSelector Types
 *
 * Phase 6: Layout 프리셋 시스템을 위한 타입 정의
 */

import type { CSSProperties } from "react";

/**
 * 프리셋 카테고리 (ADR-168).
 *
 * `PRESET_CATEGORIES` 가 `Record<PresetCategory, …>` 라 여기 추가하면 메타 선언 누락이
 * 컴파일 에러가 된다. 패널의 그룹 목록도 `PRESET_CATEGORIES` 에서 파생하므로, 카테고리
 * 추가 시 손댈 곳은 이 union 과 메타 한 쌍뿐이다.
 */
export type PresetCategory =
  | "appframe"
  | "content"
  | "navigation"
  | "list"
  | "feed"
  | "complex"
  | "dashboard";

/**
 * 프리셋이 놓일 수 있는 자리 (ADR-304).
 *
 * `frame` = layout 의 루트에서만 · `content` = 어느 컨테이너에서나 (콘텐츠 영역 안쪽 적용).
 */
export type PresetScope = "frame" | "content";

/**
 * breakpoint override 묶음 (ADR-168).
 *
 * desktop 은 base(`defaultStyle`/`containerStyle`)가 담당하므로 여기엔 없다 — 저장 형식이
 * desktop-first cascade 라 base 가 곧 desktop 값이고, 중복 선언은 두 소스를 만든다.
 * 작성 편의를 위해 **BP → 스타일** 형태로 쓰고, 저장 시 `toResponsiveConfig` 가
 * **키 → BP** (`ResponsiveValue`) 로 전치한다.
 */
export type ResponsiveStyleSet = {
  tablet?: CSSProperties;
  mobile?: CSSProperties;
};

/**
 * 슬롯 Frame 안에 처음부터 들어가는 노드 (Dashboard 의 접기 Button · 왼쪽 메뉴 패널).
 * `key` 는 같은 프리셋 안에서 `PresetWire` 가 가리키는 이름이다 — 문서 id 는 적용할 때 새로 만든다.
 */
export interface SlotContent {
  key: string;
  /** Library 원본 id — 이 원본의 instance 로 선다. */
  definitionId: string;
  /** 작성 값 (원본 기본값 위에 쓴다). */
  props?: Record<string, string | number | boolean>;
  /** 접근 가능한 이름 (`metadata.ariaLabel`) — 글자 없는 icon-only Button 에 필요하다. */
  ariaLabel?: string;
}

/**
 * 프리셋이 처음부터 걸어 두는 이벤트 — `from` 노드의 `trigger` 가 `target` 노드의 capability 를 실행한다.
 * 두 끝은 `슬롯이름.key` 로 적고, 둘 다 이번 적용에서 만들어질 때만 건다 (merge 로 한쪽이 없으면 생략).
 */
export interface PresetWire {
  from: string;
  trigger: string;
  target: string;
  capabilityId: string;
}

/**
 * Slot 정의
 */
export interface SlotDefinition {
  /** Slot 이름 (고유 식별자) */
  name: string;
  /** 필수 여부 */
  required: boolean;
  /** 설명 */
  description?: string;
  /**
   * 슬롯 노드가 이 원본 (Library definition id) 의 instance 로 선다 (ADR-304) — 없으면 빈 Frame.
   * 적용 판정 서명 (이름 · definitionId · display) 의 한 열이다.
   */
  instanceOf?: string;
  /** 슬롯 Frame 의 HTML 요소 — 없으면 이름이 곧 요소다 (`section` 이 둘이면 이름이 겹친다 — ADR-340). */
  element?: string;
  /** 슬롯 Frame 의 접근 가능한 이름 (`metadata.ariaLabel` — 이름 있는 영역). */
  ariaLabel?: string;
  /** 슬롯 Frame 이 처음부터 담는 노드 (`instanceOf` 슬롯에는 쓰지 않는다). */
  content?: readonly SlotContent[];
  /** 기본 스타일 (= desktop) */
  defaultStyle?: CSSProperties;
  /**
   * breakpoint 별 override (ADR-168).
   *
   * 슬롯은 grid 배치와 flex 크기를 **병기**한다 — grid 모드에서 `flex` 는 무시되고 flex
   * 모드에서 grid line 이 무시되므로, mobile 재배치가 대부분 컨테이너 `display` 한 줄로
   * 끝나고 슬롯 트리는 평면으로 유지된다.
   */
  responsiveStyle?: ResponsiveStyleSet;
}

/**
 * SVG 미리보기 영역.
 *
 * `derivePreviewAreas` 가 프리셋 정의에서 breakpoint 별로 파생한다 (ADR-168 P-1) — 손으로
 * 적는 배열이 아니다. 수동 배열이던 시절엔 레이아웃을 고쳐도 썸네일이 옛 모양을 계속 보여줬다.
 */
export interface PreviewArea {
  /** 영역 이름 (React key 겸용 — 유일해야 한다) */
  name: string;
  /** X 위치 (%) */
  x: number;
  /** Y 위치 (%) */
  y: number;
  /** 너비 (%) */
  width: number;
  /** 높이 (%) */
  height: number;
  /**
   * Slot 여부.
   *
   * `false` = 슬롯이 아닌 보조 사각형 (격자 슬롯 내부의 카드 셀). 이름표가 붙지 않고 배경도
   * 가장 안쪽 표면으로 낮춘다.
   */
  isSlot: boolean;
  /** 필수 여부 */
  required?: boolean;
}

/**
 * 레이아웃 프리셋
 */
export interface LayoutPreset {
  /** 프리셋 ID */
  id: string;
  /** 프리셋 이름 */
  name: string;
  /** 설명 */
  description: string;
  /** 카테고리 */
  category: PresetCategory;
  /** 놓일 수 있는 자리 (ADR-304) */
  scope: PresetScope;
  /** Slot 정의 목록 */
  slots: SlotDefinition[];
  /** 처음부터 걸어 두는 이벤트 (슬롯 `content` 끼리). */
  wires?: readonly PresetWire[];
  /** 컨테이너 스타일 (CSS Grid/Flexbox) = desktop */
  containerStyle?: CSSProperties;
  /**
   * 컨테이너의 breakpoint 별 override (ADR-168).
   *
   * 좁은 폭에서 사이드바를 **줄이는 게 아니라 형태를 바꾸는** 것이 레퍼런스 공통 원칙이라
   * (M3 canonical / Apple HIG split view / column drop), mobile 은 대개
   * `display: grid → flex` + `flexDirection: column` 로 세로 스택 전환이다.
   */
  responsiveContainerStyle?: ResponsiveStyleSet;
}

/**
 * 프리셋 적용 모드.
 *
 * `rearrange` (기본) = 이름이 같은 Slot 은 내용을 두고 자리만 새 프리셋으로 · `replace` = Slot 을 전부
 * 새로 · `merge` = 없는 이름만 추가 (있던 Slot 의 자리는 그대로).
 */
export type PresetApplyMode = "rearrange" | "replace" | "merge";

/** 새 프리셋에 자리가 없는, 내용이 있는 Slot — 재배치가 어디로 옮길지 묻는다. */
export interface PresetLeftoverSlot {
  nodeId: string;
  slotName: string;
  itemCount: number;
  /** 레이아웃이 직접 넣은 내용이 있다 · 페이지가 채운다 — 한 Slot 에 모이면 페이지 쪽이 레이아웃 쪽을 가린다. */
  own: boolean;
  filled: boolean;
  /** 내용을 받을 수 있는 새 프리셋의 Slot 이름 (옮기면 가려지는 곳은 빠진다). */
  targets: readonly string[];
}

/**
 * 기존 Slot 정보
 */
export interface ExistingSlotInfo {
  /** Slot 이름 */
  slotName: string;
  /** Element ID */
  elementId: string;
  /** 자식 요소 존재 여부 */
  hasChildren: boolean;
  /** 슬롯에 놓인 요소 수 (직계 + slot 이름으로 배정된 요소) — Slots 절 · 다이얼로그 행 표시용 */
  childCount: number;
}

/**
 * 프리셋 카테고리 메타데이터
 */
export interface PresetCategoryMeta {
  label: string;
  icon: string;
}
