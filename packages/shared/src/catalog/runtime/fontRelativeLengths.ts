/**
 * `em` · `ch` · `ex` in a box's own lengths are relative to the box's own computed font size (CSS Values 4
 * §6.1.1 — for `font-size` itself the parent's, which the engine never reads). The layout engine has no font
 * size: it resolved every one against 16. The composition root knows each record's computed size (`domFont`
 * — its declared size, else the nearest declaring ancestor's, else the document's), so it writes these
 * units as px before the style reaches the engine — one place for every key, `calc()` · `min()` · `max()` ·
 * `clamp()` text and grid track lists included. `ch` · `ex` keep the engine's half-em approximation (the
 * `0` advance · the x-height); `rem` stays the root's.
 */

/** A number with a font-relative unit, not inside an identifier (a grid area name). */
const FONT_RELATIVE =
  /(?<![\w.#-])(-?(?:\d+(?:\.\d+)?|\.\d+))(em|ch|ex)(?![\w-])/g;
/** Keys whose text is not a length. */
const NOT_LENGTH: ReadonlySet<string> = new Set([
  "gridTemplateAreas",
  "fontFamily",
]);

const FACTOR: Readonly<Record<string, number>> = { em: 1, ch: 0.5, ex: 0.5 };

const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** `text` with its `em` · `ch` · `ex` numbers in px at `fontSize` (a transform · any CSS value text). */
export function catalogResolveFontRelativeText(
  text: string,
  fontSize: number,
): string {
  return hasFontRelative(text) ? resolveText(text, fontSize) : text;
}

function resolveText(text: string, fontSize: number): string {
  return text.replace(
    FONT_RELATIVE,
    (_, number: string, unit: string) =>
      `${round(Number(number) * fontSize * FACTOR[unit])}px`,
  );
}

const hasFontRelative = (value: unknown): boolean => {
  if (typeof value === "string") {
    // (Every record's style passes here — most values hold none of the three units.)
    if (
      value.indexOf("em") < 0 &&
      value.indexOf("ch") < 0 &&
      value.indexOf("ex") < 0
    )
      return false;
    FONT_RELATIVE.lastIndex = 0;
    return FONT_RELATIVE.test(value);
  }
  return Array.isArray(value) && value.some(hasFontRelative);
};

/** Whether any length of `style` is font-relative (the caller reads the font size only then). */
export function catalogStyleHasFontRelative(
  style: Readonly<Record<string, unknown>>,
): boolean {
  for (const key in style)
    if (!NOT_LENGTH.has(key) && hasFontRelative(style[key])) return true;
  return false;
}

/** `style` with its `em` · `ch` · `ex` lengths in px at `fontSize`. */
export function catalogResolveFontRelative(
  style: Readonly<Record<string, unknown>>,
  fontSize: number,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key in style) {
    const value = style[key];
    out[key] =
      NOT_LENGTH.has(key) || !hasFontRelative(value)
        ? value
        : typeof value === "string"
          ? resolveText(value, fontSize)
          : (value as readonly unknown[]).map((each) =>
              typeof each === "string" ? resolveText(each, fontSize) : each,
            );
  }
  return out;
}
