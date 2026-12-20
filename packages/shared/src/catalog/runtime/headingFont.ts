/**
 * The browser's font size of a heading element, as a multiple of its parent's (HTML 「Rendering」
 * §15.3.7 Sections and headings — `h1` 2em · `h2` 1.5em · `h3` 1.17em · `h4` 1em · `h5` 0.83em ·
 * `h6` 0.67em). RAC's `Heading` is a bare `h{level}` (default 3) and S2's adds only its `styles`, so a
 * Heading without a size step of its own is drawn at this scale of the parent's font (2026-11-24,
 * 사용자 「1과2 모두」 — the browser's rule under, the owner's · author's values over). The Canvas reads
 * it; the DOM gets it from the browser.
 */
export const HTML_HEADING_FONT_SCALE: Readonly<Record<number, number>> = {
  1: 2,
  2: 1.5,
  3: 1.17,
  4: 1,
  5: 0.83,
  6: 0.67,
};

/** The scale of a Heading of `level` (unset or out of range = RAC's 3). */
export function catalogHeadingFontScale(level: unknown): number {
  return HTML_HEADING_FONT_SCALE[Number(level)] ?? HTML_HEADING_FONT_SCALE[3]!;
}

/**
 * The level a Heading renders at: its own `level`, else the one a RAC context gives it — RAC
 * `Dialog`'s `HeadingContext` makes its `slot="title"` Heading an `h2` (`private/Dialog.mjs`
 * `slots.title.level: 2`) — else RAC's 3. The Canvas reads it for the h rule's scale, as the DOM's
 * element is that tag (`.claude/rules/text-font.md` §1).
 */
export function catalogHeadingLevel<
  T extends {
    readonly props: Readonly<Record<string, unknown>>;
    readonly parentId: string;
  },
>(
  record: T,
  get: (id: string) => T | undefined,
  typeOf: (record: T) => string,
): number | undefined {
  if (record.props.level !== undefined) return Number(record.props.level);
  if (record.props.slot !== "title") return undefined;
  for (let parent = get(record.parentId); parent; parent = get(parent.parentId))
    if (typeOf(parent) === "Dialog") return 2;
  return undefined;
}

/**
 * The derived-prop markers of a record whose font size · line height are its parent's by CSS inheritance
 * (`compositionRoot.ts` `inheritedFontOf`). The record still carries the value as a number (the Canvas draws
 * it); the DOM leaves it to the cascade — an inline px is the desktop value, which a touch device would keep
 * while the parent's token variable grows (ADR-295 후속). A heading's scale is the browser's h rule.
 */
export const INHERITED_SIZE = "_inheritedFontSize";
export const INHERITED_LINE = "_inheritedLineHeight";
