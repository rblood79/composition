/**
 * ADR-345 — what the manual `Breadcrumbs.css` held, as the Breadcrumbs rule's selector blocks (the sheet's
 * selectors class for class — `&` is the one root class, so the specificity is the sheet's).
 *
 * S2 `Breadcrumbs.tsx` (2026-11-13): a crumb is RAC's `Breadcrumb` (`li`) holding its content (the label Text) in
 * `.breadcrumb-link` (RAC Link — a crumb that is not the current one) or `.breadcrumb-current` (the current crumb),
 * then the separator Icon (an authored node — S2's Chevron). The crumb rule's own generated sheet is not loaded
 * (`UNLOADED_GENERATED_CSS`), so the crumb's box is stated here; its values equal the Breadcrumb rule's (`sizes` ·
 * `variants.default` — the Canvas reads those).
 */
interface Entry {
  readonly styles?: Readonly<Record<string, string>>;
  readonly forcedColors?: Readonly<Record<string, string>>;
}

const LINK_TEXT = {
  "font-size": "inherit",
  // (the Link sheet's default-size line ratio — the Canvas `manualBoxRules` `linkLineHeightRatio`)
  "line-height": "var(--catalog-token-text-sm--line-height)",
  "font-family": "inherit",
} as const;

/** A crumb's link: a plain `.breadcrumb-link` or an authored Link node standing as the crumb's link. */
const LINK_STYLES = {
  ...LINK_TEXT,
  position: "relative",
  color: "var(--fg-muted)",
  "text-decoration": "none",
  "border-radius": "var(--radius-sm)",
  outline: "none",
  cursor: "pointer",
  transition: "color 150ms",
} as const;

/** The box a crumb's content stands in: S2's crumb is one row (`breadcrumbStyles` — flex, centred). */
export const CRUMB_CONTENT = {
  display: "inline-flex",
  "align-items": "center",
  gap: "inherit",
} as const;

/** S2 `chevronStyles` `marginStart: 'text-to-visual'` — 6/14 em (touch 8/17 em). */
const CRUMB_GAP =
  "calc(1em * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)))";

/**
 * The crumb's content ↔ separator gap per Breadcrumbs size — the DOM's slot of the Breadcrumb rule's
 * `sizes[*].gap` (that rule's sheet is not loaded), so a design-system set can write it. The default's three
 * sizes are the one em length.
 */
export const BREADCRUMBS_SIZE_SELECTORS = Object.fromEntries(
  ["S", "M", "L"].map((size) => [
    size,
    { "> .react-aria-Breadcrumb": { gap: CRUMB_GAP } },
  ]),
);

export const BREADCRUMBS_ROOT_SELECTORS: Record<string, Entry> = {
  "&": {
    styles: { "list-style": "none", margin: "0", padding: "0" },
    forcedColors: { "forced-color-adjust": "auto" },
  },
  // S2 `breadcrumbStyles`: a crumb is a horizontal flex; its gap = content ↔ separator = S2 `chevronStyles`
  // `marginStart: 'text-to-visual'` (the Breadcrumb rule's `sizes[*].gap` — 6/14 em, touch 8/17 em), and it keeps
  // its width in a full row (`flexShrink: 0` — the Breadcrumb rule's).
  "& .react-aria-Breadcrumb": {
    styles: {
      display: "inline-flex",
      "align-items": "center",
      "flex-shrink": "0",
      gap: CRUMB_GAP,
    },
  },
  // The separator Icon = S2 `<ChevronIcon size="M" />`'s place — 10 whatever the size (× `--s2-scale`, the
  // Breadcrumb rule's `iconSize`), S2 `neutral` (`trailingIcon.color`). The SVG's width · height attributes yield.
  "& .react-aria-Breadcrumb > .react-aria-Icon": {
    styles: {
      display: "inline-flex",
      width: "calc(var(--catalog-token-size-unit, 1px) * 10)",
      height: "calc(var(--catalog-token-size-unit, 1px) * 10)",
      color: "var(--fg)",
    },
  },
  "& .react-aria-Breadcrumb > .react-aria-Icon svg": {
    styles: { width: "100%", height: "100%" },
  },
  // S2 `linkStyles` · `currentStyles`: the words are the crumb's size font; a link is `neutral-subdued`, the current
  // crumb `neutral` 700 (the Breadcrumb rule's `currentTextWeight`). The link's hover underline · disabled look
  // are `partStateStyles`; its keyboard focus ring too.
  "& .react-aria-Breadcrumb > .react-aria-Link": { styles: LINK_STYLES },
  // The crumb's own link · current box holds all its content (the label, and what the author adds — an Icon, a Text,
  // a Button) on the crumb's one line, the crumb's gap apart, before the separator (the Canvas:
  // `presence.ts` `catalogComposedParts`). An authored Link is its own box.
  "& .breadcrumb-link": {
    styles: { ...LINK_STYLES, ...CRUMB_CONTENT },
  },
  "& .breadcrumb-current": {
    styles: {
      ...LINK_TEXT,
      ...CRUMB_CONTENT,
      color: "var(--fg)",
      "font-weight": "700",
    },
  },
  // The label Text follows the link · current box's font (size · weight · line · colour) — `.react-aria-Text`
  // declares its own values, which breaks the inheritance, so it is restored.
  "& :is(.breadcrumb-link, .breadcrumb-current, .react-aria-Breadcrumb > .react-aria-Link) .react-aria-Text":
    {
      styles: {
        "font-size": "inherit",
        "font-weight": "inherit",
        "line-height": "inherit",
        color: "inherit",
      },
    },
  // Breadcrumbs `isDisabled`: RAC gives each crumb Link `data-disabled` (the S2 `disabled` colour — the state leaves
  // above); the root's own flag also stops pointer events. The current crumb stays `neutral` (S2 `currentStyles`).
  "&[data-disabled] :is(.breadcrumb-link, .react-aria-Breadcrumb > .react-aria-Link)":
    { styles: { "pointer-events": "none" } },
};

/** A crumb link's states: the hover underline · the disabled look (S2 `linkStyles` `isDisabled`) · the focus ring. */
export const BREADCRUMBS_LINK_STATE_STYLES = {
  color: { isDisabled: "var(--fg-disabled)" },
  cursor: { isDisabled: "default" },
  // (hovered, then disabled — none wins — then the keyboard-focus underline: the sheet's order)
  textDecoration: {
    isHovered: "underline",
    isDisabled: "none",
    isFocusVisible: "underline",
  },
  // S2 `linkStyles` `focusRing()` — a crumb link's keyboard focus box is the outline (2 · offset 2,
  //   `focus-ring` color) around its `sm` corner (2026-11-13 S2 구조 — 전에는 accent `::after` 테두리).
  outline: {
    isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
  },
  outlineOffset: { isFocusVisible: "var(--focus-ring-offset)" },
} as const;
