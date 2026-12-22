/**
 * S2 `fieldInput()` (`style-utils.ts` `--defaultWidth`): a text field's width when nothing states one — its box,
 * padding and border inside. Sizing numbers (touch × 1.25). XS is ours (S2 has none): the ladder's step 16 down
 * (사용자 결정 2026-12-22). **Why**: with no value the DOM took the browser's `<input size=20>` and the Canvas
 * the box's edges alone (Fit content M: 178 – 218 against 38 – 68).
 */
export const FIELD_DEFAULT_WIDTHS: Readonly<
  Record<"XS" | "S" | "M" | "L" | "XL", number>
> = { XS: 176, S: 192, M: 208, L: 224, XL: 240 };
