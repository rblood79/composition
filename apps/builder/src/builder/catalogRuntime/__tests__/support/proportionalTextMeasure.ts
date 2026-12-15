import type { CatalogTextMeasure } from "../../../../../../../packages/shared/src/catalog/runtime/compositionRoot";

/**
 * A text measure close to a browser's (the Node layout tests have no fonts): a glyph is 0.56 of
 * the font size wide, a line `lineHeight` (1.3 when unset) tall, and the text wraps at the width
 * it is given. The plain test measure gives every text no height at all.
 */
const ADVANCE = 0.56;
export const proportionalTextMeasure = ((
  value: string,
  font: { fontSize: number; lineHeight: number },
  maxWidth?: number,
) => {
  const full = value.length * font.fontSize * ADVANCE;
  const lineHeight = font.fontSize * (font.lineHeight || 1.3);
  const wraps = maxWidth !== undefined && maxWidth > 0;
  const lines = wraps ? Math.max(1, Math.ceil(full / maxWidth)) : 1;
  const width = wraps ? Math.min(full, maxWidth) : full;
  return {
    width,
    exactWidth: width,
    minWidth: Math.min(full, font.fontSize * 4),
    height: lines * lineHeight,
  };
}) as CatalogTextMeasure;
