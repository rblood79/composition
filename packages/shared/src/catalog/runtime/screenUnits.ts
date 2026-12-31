/**
 * Compare Mode's Preview iframe is as tall as the page (`followCatalogPageFrame`), so its viewport is
 * not the breakpoint's screen: a `100vh` box there grew with the page, while the Canvas reads the
 * screen (`setViewport`). With `CatalogRootOptions.screenUnits` the DOM's inline lengths are written
 * in the screen's px. Publish and the Preview window keep the units — their viewport is the screen.
 */
const VIEWPORT_LENGTH =
  /(?<![\w.#-])([-+]?(?:\d+\.?\d*|\.\d+))[dsl]?(vw|vh|vmin|vmax)\b/gi;
const PERCENT = /^\s*(\d+(?:\.\d+)?)%\s*$/;
/** (A url · a quoted string — `gridTemplateAreas` — holds no length.) */
const NOT_LENGTH = /url\(|["']/i;

interface Screen {
  readonly width: number;
  readonly height: number;
}

function screenLength(value: string, screen: Screen): string {
  return value.replace(
    VIEWPORT_LENGTH,
    (_all, amount: string, unit: string) => {
      const side = {
        vw: screen.width,
        vh: screen.height,
        vmin: Math.min(screen.width, screen.height),
        vmax: Math.max(screen.width, screen.height),
      }[unit.toLowerCase() as "vw" | "vh" | "vmin" | "vmax"];
      return `${(Number(amount) * side) / 100}px`;
    },
  );
}

/**
 * Write `style`'s viewport lengths in the screen's px, in place. `pageRoot`: a page body's `%` size is
 * of the screen too (the Canvas's `catalogPageFrameHeight` · `viewportPercentWidth`).
 */
export function catalogScreenUnitsCss(
  style: object,
  screen: Screen | undefined,
  pageRoot: boolean,
): void {
  if (!screen) return;
  const out = style as Record<string, unknown>;
  for (const [key, value] of Object.entries(out))
    if (typeof value === "string" && !NOT_LENGTH.test(value))
      out[key] = screenLength(value, screen);
  if (!pageRoot) return;
  for (const [key, side] of [
    ["width", screen.width],
    ["height", screen.height],
    ["minHeight", screen.height],
  ] as const) {
    const percent = PERCENT.exec(String(out[key] ?? ""));
    if (percent) out[key] = `${(Number(percent[1]) * side) / 100}px`;
  }
}
