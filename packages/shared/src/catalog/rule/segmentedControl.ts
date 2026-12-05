/** S2 SegmentedControl's selected surface: shared authored part and generated selector. */
export const SEGMENTED_GROUP_CONTAINER = {
  display: "flex",
  gap: "var(--spacing-xs)",
  width: "fit-content",
  height: "fit-content",
} as const;
export const SEGMENTED_ITEM_CONTAINER = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  position: "relative",
  width: "fit-content",
  flexShrink: "0",
  whiteSpace: "nowrap",
} as const;
export const SEGMENTED_INDICATOR_BOX = {
  position: "absolute",
  insetLeft: "0px",
  insetTop: "0px",
} as const;
export const SEGMENTED_INDICATOR_BORDER = {
  default: "var(--neutral-content-hover)",
  isDisabled: "var(--border-disabled)",
} as const;
export const SEGMENTED_INDICATOR_VISUAL = {
  width: "100%",
  height: "100%",
  fill: "var(--bg)",
  // S2 `SegmentedControl.tsx:138` `borderWidth: 2` — the theme's thick width (ADR-227 border axis).
  borderWidth: "{border.width.thick}",
  borderColor: SEGMENTED_INDICATOR_BORDER.default,
  // S2 `SegmentedControl.tsx:147` `borderRadius: 'lg'` — the theme's Radius scale moves it with the
  //   control's own corner (`'default'` = `{radius.md}`; 사용자 결정 2026-12-05 「작은 차이 전부 S2」).
  radius: "{radius.lg}",
} as const;

// S2 SelectionIndicator: RAC supplies the shared-element translate and width snapshots.
export const SEGMENTED_INDICATOR_MOTION = {
  contain: "strict",
  "transition-property": "translate, width",
  "transition-duration": "200ms",
  "transition-timing-function": "cubic-bezier(0, 0, 0.4, 1)",
} as const;
