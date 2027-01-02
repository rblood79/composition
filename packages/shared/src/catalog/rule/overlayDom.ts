/**
 * ADR-345 — what the manual `Tooltip.css` · `Popover.css` · `overlays.css` gave a catalog Tooltip · Popover ·
 * Dialog, as those rules' root selector blocks (only the declarations that reached a catalog node — the ones
 * the generated sheet already overrode are not restated). The sheets keep theirs for the parts without a
 * catalog node (`:where(:not([data-catalog-id]))` — builder chrome · runtime popovers); their `@keyframes`
 * stay there and are shared.
 */
interface Entry {
  readonly styles?: Readonly<Record<string, string>>;
  readonly reducedMotion?: Readonly<Record<string, string>>;
  readonly forcedColors?: Readonly<Record<string, string>>;
}

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const NO_MOTION = {
  animation: "none !important",
  transition: "none !important",
} as const;

/** The side a Tooltip opens to: its distance from the trigger and the origin of its entry. */
const tooltipSide = (
  margin: string,
  origin: string,
  translate: string,
  x: string,
  y: string,
): Entry => ({
  styles: {
    [margin]: "8px",
    "--origin": origin,
    "--tooltip-translate": translate,
    "--tooltip-origin-x": x,
    "--tooltip-origin-y": y,
  },
});

const arrowTurn = (degrees: string): Entry => ({
  styles: { transform: `rotate(${degrees})` },
});

export const TOOLTIP_ROOT_SELECTORS: Record<string, Entry> = {
  "&": {
    styles: {
      "forced-color-adjust": "none",
      outline: "none",
      isolation: "isolate",
      transition: `transform 150ms ${EASE}, opacity 150ms ${EASE}`,
      "--tooltip-origin-x": "50%",
      "--tooltip-origin-y": "100%",
      "--tooltip-translate": "translate3d(0, 4px, 0)",
      "transform-origin": "var(--tooltip-origin-x) var(--tooltip-origin-y)",
    },
    reducedMotion: NO_MOTION,
    // (the sheet's `none` lost to the generated sheet's forced-colors block — this block follows both)
    forcedColors: { "forced-color-adjust": "auto" },
  },
  "&{entering}": {
    styles: {
      "will-change": "transform, opacity",
      animation: `tooltip-enter 150ms ${EASE}`,
    },
  },
  "&{exiting}": {
    styles: {
      "will-change": "transform, opacity",
      animation: "tooltip-exit 100ms ease-in",
    },
  },
  "&{placement=top}": tooltipSide(
    "margin-bottom",
    "translateY(4px)",
    "translate3d(0, 4px, 0)",
    "50%",
    "100%",
  ),
  "&{placement=bottom}": tooltipSide(
    "margin-top",
    "translateY(-4px)",
    "translate3d(0, -4px, 0)",
    "50%",
    "0%",
  ),
  "&{placement=right}": tooltipSide(
    "margin-left",
    "translateX(-4px)",
    "translate3d(-4px, 0, 0)",
    "0%",
    "50%",
  ),
  "&{placement=left}": tooltipSide(
    "margin-right",
    "translateX(4px)",
    "translate3d(4px, 0, 0)",
    "100%",
    "50%",
  ),
  // (the arrow's fill is its node's — the OverlayArrow record states it inline)
  "& @OverlayArrow svg": { styles: { display: "block" } },
  "&{placement=bottom} @OverlayArrow svg": arrowTurn("180deg"),
  "&{placement=right} @OverlayArrow svg": arrowTurn("90deg"),
  "&{placement=left} @OverlayArrow svg": arrowTurn("-90deg"),
};

/** The side a Popover opens to: the origin of its entry and, with an arrow, the arrow's room. */
const popoverSide = (
  origin: string,
  offset: string,
  x: string,
  y: string,
): Entry => ({
  styles: {
    "--origin": origin,
    "--popover-offset-y": offset,
    "--popover-origin-x": x,
    "--popover-origin-y": y,
  },
});

const arrowRoom = (margin: string): Entry => ({ styles: { [margin]: "6px" } });

export const POPOVER_ROOT_SELECTORS: Record<string, Entry> = {
  "&": {
    styles: {
      isolation: "isolate",
      "-webkit-font-smoothing": "antialiased",
      "-moz-osx-font-smoothing": "grayscale",
      "--popover-origin-x": "50%",
      "--popover-origin-y": "0%",
      "transform-origin": "var(--popover-origin-x) var(--popover-origin-y)",
    },
    reducedMotion: NO_MOTION,
  },
  "& @OverlayArrow svg": { styles: { display: "block" } },
  "&{entering}": { styles: { "will-change": "transform, opacity" } },
  "&{exiting}": { styles: { "will-change": "transform, opacity" } },
  "&{open}": { styles: { opacity: "1" } },
  "&{placement=top}": popoverSide(
    "translateY(8px)",
    "var(--spacing-sm)",
    "50%",
    "100%",
  ),
  "&{placement=bottom}": popoverSide("translateY(-8px)", "-8px", "50%", "0%"),
  "&{placement=right}": popoverSide("translateX(-8px)", "0", "0%", "50%"),
  "&{placement=left}": popoverSide("translateX(8px)", "0", "100%", "50%"),
  "&{placement=top}:has(@OverlayArrow)": arrowRoom("margin-bottom"),
  "&{placement=bottom}:has(@OverlayArrow)": arrowRoom("margin-top"),
  "&{placement=right}:has(@OverlayArrow)": arrowRoom("margin-left"),
  "&{placement=left}:has(@OverlayArrow)": arrowRoom("margin-right"),
  "&{placement=bottom} @OverlayArrow svg": arrowTurn("180deg"),
  "&{placement=right} @OverlayArrow svg": arrowTurn("90deg"),
  "&{placement=left} @OverlayArrow svg": arrowTurn("-90deg"),
  "&{size=S}": { styles: { "font-size": "var(--text-sm)" } },
  "&{size=M}": { styles: { "font-size": "var(--text-base)" } },
  "&{size=L}": { styles: { "font-size": "var(--text-lg)" } },
  // S2 Popover's catalog surface: RAC's entering · exiting life cycle stays.
  "&{catalog-id}": {
    styles: { transition: "opacity 200ms, translate 200ms" },
    reducedMotion: { ...NO_MOTION, translate: "none" },
  },
  "&{catalog-id}{entering}": {
    styles: { animation: "catalog-popover-enter 200ms ease-out" },
  },
  "&{catalog-id}{exiting}": {
    styles: {
      animation: "catalog-popover-exit 200ms ease-in",
      "pointer-events": "none",
    },
  },
  "&{catalog-id}{placement=top}": {
    styles: { "--popover-s2-y": "4px" },
  },
  "&{catalog-id}{placement=bottom}": {
    styles: { "--popover-s2-y": "-4px" },
  },
  "&{catalog-id}{placement=left}": {
    styles: { "--popover-s2-x": "4px" },
  },
  "&{catalog-id}{placement=right}": {
    styles: { "--popover-s2-x": "-4px" },
  },
  "&{catalog-id}{trigger=SubmenuTrigger}": {
    styles: { "--popover-s2-x": "0", "--popover-s2-y": "0" },
  },
  "&{catalog-id} @OverlayArrow svg": {
    styles: {
      fill: "var(--popover-background)",
      stroke: "var(--popover-outline)",
      "stroke-width": "1px",
    },
  },
};

// (The sheet's title `line-height` · `margin-top` are not restated: a catalog title's record states both inline,
//  and its shape is the Heading's — ADR-253.)
export const DIALOG_ROOT_SELECTORS: Record<string, Entry> = {
  "&": { styles: { outline: "none", "max-height": "inherit" } },
};

/**
 * The footer's room over a Dialog's own ButtonGroup, per size — the slot a design-system set writes (the
 * default's is one spacing step at every size, the `staticSelectors` value).
 */
export const DIALOG_SIZE_SELECTORS = Object.fromEntries(
  ["XS", "S", "M", "L", "XL"].map((size) => [
    size,
    { "> @ButtonGroup": { "margin-top": "var(--spacing-lg)" } },
  ]),
);
