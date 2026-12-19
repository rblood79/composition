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
  "&[data-entering]": {
    styles: {
      "will-change": "transform, opacity",
      animation: `tooltip-enter 150ms ${EASE}`,
    },
  },
  "&[data-exiting]": {
    styles: {
      "will-change": "transform, opacity",
      animation: "tooltip-exit 100ms ease-in",
    },
  },
  '&[data-placement="top"]': tooltipSide(
    "margin-bottom",
    "translateY(4px)",
    "translate3d(0, 4px, 0)",
    "50%",
    "100%",
  ),
  '&[data-placement="bottom"]': tooltipSide(
    "margin-top",
    "translateY(-4px)",
    "translate3d(0, -4px, 0)",
    "50%",
    "0%",
  ),
  '&[data-placement="right"]': tooltipSide(
    "margin-left",
    "translateX(-4px)",
    "translate3d(-4px, 0, 0)",
    "0%",
    "50%",
  ),
  '&[data-placement="left"]': tooltipSide(
    "margin-right",
    "translateX(4px)",
    "translate3d(4px, 0, 0)",
    "100%",
    "50%",
  ),
  // (the arrow's fill is its node's — the OverlayArrow record states it inline)
  "& .react-aria-OverlayArrow svg": { styles: { display: "block" } },
  '&[data-placement="bottom"] .react-aria-OverlayArrow svg':
    arrowTurn("180deg"),
  '&[data-placement="right"] .react-aria-OverlayArrow svg': arrowTurn("90deg"),
  '&[data-placement="left"] .react-aria-OverlayArrow svg': arrowTurn("-90deg"),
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
  "& .react-aria-OverlayArrow svg": { styles: { display: "block" } },
  "&[data-entering]": { styles: { "will-change": "transform, opacity" } },
  "&[data-exiting]": { styles: { "will-change": "transform, opacity" } },
  "&[data-open]": { styles: { opacity: "1" } },
  '&[data-placement="top"]': popoverSide(
    "translateY(8px)",
    "var(--spacing-sm)",
    "50%",
    "100%",
  ),
  '&[data-placement="bottom"]': popoverSide(
    "translateY(-8px)",
    "-8px",
    "50%",
    "0%",
  ),
  '&[data-placement="right"]': popoverSide(
    "translateX(-8px)",
    "0",
    "0%",
    "50%",
  ),
  '&[data-placement="left"]': popoverSide(
    "translateX(8px)",
    "0",
    "100%",
    "50%",
  ),
  '&[data-placement="top"]:has(.react-aria-OverlayArrow)':
    arrowRoom("margin-bottom"),
  '&[data-placement="bottom"]:has(.react-aria-OverlayArrow)':
    arrowRoom("margin-top"),
  '&[data-placement="right"]:has(.react-aria-OverlayArrow)':
    arrowRoom("margin-left"),
  '&[data-placement="left"]:has(.react-aria-OverlayArrow)':
    arrowRoom("margin-right"),
  '&[data-placement="bottom"] .react-aria-OverlayArrow svg':
    arrowTurn("180deg"),
  '&[data-placement="right"] .react-aria-OverlayArrow svg': arrowTurn("90deg"),
  '&[data-placement="left"] .react-aria-OverlayArrow svg': arrowTurn("-90deg"),
  '&[data-size="S"]': { styles: { "font-size": "var(--text-sm)" } },
  '&[data-size="M"]': { styles: { "font-size": "var(--text-base)" } },
  '&[data-size="L"]': { styles: { "font-size": "var(--text-lg)" } },
  // S2 Popover's catalog surface: RAC's entering · exiting life cycle stays.
  "&[data-catalog-id]": {
    styles: { transition: "opacity 200ms, translate 200ms" },
    reducedMotion: { ...NO_MOTION, translate: "none" },
  },
  "&[data-catalog-id][data-entering]": {
    styles: { animation: "catalog-popover-enter 200ms ease-out" },
  },
  "&[data-catalog-id][data-exiting]": {
    styles: {
      animation: "catalog-popover-exit 200ms ease-in",
      "pointer-events": "none",
    },
  },
  '&[data-catalog-id][data-placement="top"]': {
    styles: { "--popover-s2-y": "4px" },
  },
  '&[data-catalog-id][data-placement="bottom"]': {
    styles: { "--popover-s2-y": "-4px" },
  },
  '&[data-catalog-id][data-placement="left"]': {
    styles: { "--popover-s2-x": "4px" },
  },
  '&[data-catalog-id][data-placement="right"]': {
    styles: { "--popover-s2-x": "-4px" },
  },
  '&[data-catalog-id][data-trigger="SubmenuTrigger"]': {
    styles: { "--popover-s2-x": "0", "--popover-s2-y": "0" },
  },
  "&[data-catalog-id] .react-aria-OverlayArrow svg": {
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
    { "> .react-aria-ButtonGroup": { "margin-top": "var(--spacing-lg)" } },
  ]),
);
