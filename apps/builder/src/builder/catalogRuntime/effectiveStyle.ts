import {
  catalogBoxModel,
  catalogGlyphSize,
  catalogTextTypography,
} from "./boxModel";
import type { CatalogConsumerNode } from "./compositionRoot";
import { catalogIsGlyphRecord } from "./glyphSize";
import { catalogStyleView } from "./styleFields";

/**
 * The CSS view of a drawn record's effective typed fields — what the Canvas and the DOM read:
 * the resolved record (definition · rule sizes · parent part rules · size propagation · authored
 * layers at the session breakpoint) through the same box model (`catalogBoxModel`) the layout
 * input and the DOM binding project from, plus the layout longhands (`rowGap` · margins · max)
 * and typography the record carries. Lengths are px text, `lineHeight` is px against the
 * record's font size. The Design panel shows these where nothing is authored; dirty and reset
 * stay on the authored fields (`styleDirty.ts`).
 *
 * Why (2026-10-09): the panel re-derived its defaults from the node's own type rule
 * (`specPresetResolver`), so a part placed by its parent's rule (CheckboxButton · RadioButton ·
 * SwitchButton — `inline-flex`, gap 8) showed Block · 0, a Label under a size-xl Checkbox showed
 * 14px for 18px, and a TextField root showed its input's padding 12 that no consumer applies.
 * Paint (variant colors) stays with the panel's paint adapter; it is not in this view.
 */
export function catalogEffectiveStyle(
  record: CatalogConsumerNode,
): Record<string, string | number> {
  // Label 본문 등은 부모가 해석한 typography를 derivedProps로 받는다. 자기 Text
  // 기본값을 보여주면 렌더링(14/21)과 패널(16/20), px 편집의 기준이 달라진다.
  const visual = { ...record.visual };
  for (const key of ["fontSize", "fontWeight", "lineHeight"] as const) {
    const value = record.derivedProps?.[key];
    if (typeof value === "number") visual[key] = value;
  }
  // A glyph leaf's one size (`glyphSize.ts`): its Font Size is the drawn square — the authored box,
  // the authored font size or the size step — as its Width · Height are where none is authored.
  const glyph = catalogIsGlyphRecord(record)
    ? catalogGlyphSize(record)
    : undefined;
  if (glyph !== undefined) visual.fontSize = glyph;
  const fontSize =
    typeof visual.fontSize === "number" ? visual.fontSize : undefined;
  // Read projected placement without exposing fill sizing as an authored layout.
  const layout = { ...record.layout };
  if (record.fillLayout) {
    for (const [key, value] of Object.entries(record.fillLayout)) {
      if (
        key === "position" ||
        key.startsWith("inset") ||
        key.startsWith("margin")
      )
        layout[key] = typeof value === "number" ? `${value}px` : value;
    }
  }
  const style = catalogStyleView(
    { visual, layout, sizing: record.sizing },
    { fontSize },
  );
  const box = catalogBoxModel(record);
  // Font Family 선택창도 renderer와 같은 부모·locale·테마 서체를 표시한다.
  const family = catalogTextTypography(record).fontFamily;
  if (family !== undefined) style.fontFamily = family;
  const px = (value: number | string) =>
    typeof value === "number" ? `${value}px` : value;
  style.display = box.display;
  if (box.flexDirection) style.flexDirection = box.flexDirection;
  if (box.alignItems) style.alignItems = box.alignItems;
  if (box.justifyContent) style.justifyContent = box.justifyContent;
  if (box.flexWrap) style.flexWrap = box.flexWrap;
  if (box.gap !== undefined) style.gap = px(box.gap);
  if (box.padding) {
    style.paddingTop = px(box.padding.top);
    style.paddingRight = px(box.padding.right);
    style.paddingBottom = px(box.padding.bottom);
    style.paddingLeft = px(box.padding.left);
  }
  for (const key of ["width", "height", "minWidth", "minHeight"] as const) {
    const value =
      box[key] ??
      (glyph !== undefined && (key === "width" || key === "height")
        ? glyph
        : undefined);
    if (value !== undefined) style[key] = px(value);
  }
  if (box.borderWidth !== undefined) style.borderWidth = px(box.borderWidth);
  return style;
}
