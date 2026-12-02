/**
 * Layout 스타일/핸들 타입 정의 (구 taffyLayout.ts 에서 이전)
 *
 * ADR-916 Taffy 완전 제거 (2026-07-06): TaffyLayout wrapper 삭제 후에도
 * 엔진 입력 스키마의 순수 TypeScript 타입만 본 파일에 보존한다 (parity 하니스 engine leg ·
 * `gridStyleAdapter` · `persistentLayoutTree` 가 소비 — 옛 style 어댑터와 `fullTreeLayout` 은 2026-10-05 삭제).
 * 타입 접두는 ADR-923 Phase 6 (2026-09-03) 에서 `Taffy*` → `Engine*` 로 개명 — 스키마 자체는
 * 자체 엔진 (engine) 의 Rust `StyleInput` (Taffy 0.9 계보) 과 1:1 대응한다.
 */

/**
 * 엔진 경계 display 운반 union — **CSS display 값 그대로** (ADR-923 Phase 5, 2026-09-02).
 * outer/inner 해석은 엔진 `display.rs` 가 맡는다 (line item 은 atomic inline-level — inline-block ·
 * inline-flex · inline-grid — 만, 순수 inline 은 S4 까지 block 격상; inner 는 solver);
 * TS 는 값을 지우지 않는다 (종전 union `flex | grid | block | none` 은 inline-* 의 outer 를 잃었다 — S9).
 * 미인식 값은 `normalizeCssDisplay` 가 `block` 으로 폴백 (엔진 `parse_display` 와 동일).
 */
export type EngineDisplay =
  | "block"
  | "flow-root"
  | "inline"
  | "inline-block"
  | "flex"
  | "inline-flex"
  | "grid"
  | "inline-grid"
  | "contents"
  | "none";
export type EnginePosition = "relative" | "absolute";
export type EngineOverflow = "visible" | "hidden" | "clip" | "scroll";
export type EngineFlexDirection =
  "row" | "column" | "row-reverse" | "column-reverse";
export type EngineFlexWrap = "nowrap" | "wrap" | "wrap-reverse";
export type EngineJustifyContent =
  | "flex-start"
  | "flex-end"
  | "center"
  | "space-between"
  | "space-around"
  | "space-evenly"
  | "start"
  | "end"
  | "stretch";
export type EngineAlignItems =
  | "flex-start"
  | "flex-end"
  | "center"
  | "stretch"
  | "baseline"
  | "start"
  | "end";
export type EngineAlignContent =
  | "flex-start"
  | "flex-end"
  | "center"
  | "stretch"
  | "space-between"
  | "space-around"
  | "space-evenly"
  | "start"
  | "end";
export type EngineAlignSelf =
  | "auto"
  | "flex-start"
  | "flex-end"
  | "center"
  | "stretch"
  | "baseline"
  | "start"
  | "end";
export type EngineGridAutoFlow =
  "row" | "column" | "row-dense" | "column-dense";
export type EngineJustifyItems =
  | "start"
  | "end"
  | "center"
  | "stretch"
  | "baseline"
  | "flex-start"
  | "flex-end";
export type EngineJustifySelf =
  | "auto"
  | "start"
  | "end"
  | "center"
  | "stretch"
  | "baseline"
  | "flex-start"
  | "flex-end";

/** CSS-like dimension value: "100px", "50%", "auto", plain number (treated as px). */
export type EngineDimensionValue = string | number;

/** Grid track definition: "1fr", "100px", "auto", "minmax(100px, 1fr)". */
export type EngineTrackValue = string;

/** Grid placement: "1", "span 2", "auto", or a number. */
export type EngineGridPlacement = string | number;

/** Opaque handle to a layout node. (구 EngineNodeHandle — 자체 엔진 handle 과 동일 규약) */
export type EngineNodeHandle = number;
