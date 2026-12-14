import {
  resolveToken,
  ruleLengthCss,
  ruleLengthPx,
  scaledLengthRef,
  type TokenRef,
} from "@composition/rendering";

/**
 * (2026-11-14, 사용자 「ActionButton 에 Avatar · Badge — Badge 에 value」) S2 1.8.2 `ActionButton.tsx`
 * `NotificationBadgeContext` + `NotificationBadge.tsx`: the ActionButton's count badge — one table the
 * generated sheet (the ActionButton rule's `sizeSelectors`), the Canvas part rules (compiled from them ·
 * the corner, `manualBoxRules.ts`) and the badge's place (`catalogActionBadgeLayout` — both consumers)
 * read.
 *
 * - Size: the button's (S2 `size: props.size === 'XS' ? undefined : props.size` — XS takes the badge's
 *   default S). Height S 12 · M `1lh` (the `ui-xs` line) · L 16 · XL 18; font `ui-xs` · `ui-xs` · `ui-sm` ·
 *   `ui` (repository `text-2xs` · `text-2xs` · `text-xs` · `text-sm`), weight normal; a pill.
 * - Shape: one digit a square (`aspectRatio: square`, no padding), more (`99+` too) `edge-to-text`
 *   (the badge height × 3/8) on each side — `[data-notification]` (`catalogNotificationBadgeDigits`).
 * - Place: absolute, its centre on the icon's top-right corner — S2 `top: calc(self(height)/2 -
 *   var(--iconWidth)/2)` · `marginTop: -height/2` · `insetStart: --iconWidth` (the icon column) ·
 *   `marginStart: calc(var(--iconMargin) * 2 - height/4)`; a text-only button's on its top-right corner
 *   (`--badgeTop: 0` · `--badgePosition: full`).
 */
export type CatalogActionBadgeContent = "default" | "glyphOnly" | "textOnly";

const BUTTON_TEXT = {
  XS: "text-2xs",
  S: "text-xs",
  M: "text-sm",
  L: "text-base",
  XL: "text-lg",
} as const;
type ButtonSize = keyof typeof BUTTON_TEXT;

/** The badge's height (a px number or the `ui-xs` line ref) and font per button size. */
const BADGE = {
  XS: { height: 12, font: "text-2xs" },
  S: { height: 12, font: "text-2xs" },
  M: { height: "{typography.text-2xs--line-height}", font: "text-2xs" },
  L: { height: 16, font: "text-xs" },
  XL: { height: 18, font: "text-sm" },
} as const;

const px = (ref: string): number => {
  const value = resolveToken(ref as TokenRef, "light");
  if (typeof value !== "number")
    throw new Error(`CATALOG_ACTION_BADGE_TOKEN:${ref}`);
  return value;
};
const sizeOf = (size: unknown): ButtonSize =>
  typeof size === "string" && size in BUTTON_TEXT ? (size as ButtonSize) : "M";

/** The badge height (px) at a button size. */
export function catalogActionBadgeHeight(size: unknown): number {
  const height = BADGE[sizeOf(size)].height;
  return typeof height === "number" ? height : px(height);
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * The badge height × a / b as a length ref over the device set: S2 sizing numbers (S 12 · L 16 · XL 18 —
 * touch × 1.25) or the `ui-xs` line (M `1lh` — the touch font's line). The sheet and the part rules write
 * it; the Canvas reads its desktop number.
 */
function badgeLength(size: ButtonSize, a = 1, b = 1): string {
  const height = BADGE[size].height;
  return typeof height === "number"
    ? b === 1
      ? scaledLengthRef((height * a) / b)
      : `{length.size.unit*${height * a}/${b}}`
    : `{length.${height.slice(1, -1)}*${a}/${b}}`;
}

/**
 * The ActionButton rule's `sizeSelectors` badge blocks — the generated sheet, and (compiled) the Canvas
 * part rules: box, font, line and the double-digit padding, as length refs (`badgeLength` — touch × 1.25
 * in the DOM, the desktop number on the Canvas).
 */
export function catalogActionBadgeSizeSelectors(): Record<
  string,
  Record<string, Record<string, string>>
> {
  return Object.fromEntries(
    (Object.keys(BADGE) as ButtonSize[]).map((size) => {
      const height = badgeLength(size);
      return [
        size,
        {
          ".react-aria-Badge": {
            height,
            "min-height": height,
            "min-width": height,
            padding: "0px",
            "border-width": "0px",
            "border-radius": badgeLength(size, 1, 2),
            "font-size": `var(--${BADGE[size].font})`,
            "line-height": height,
            "font-weight": "400",
          },
          '.react-aria-Badge[data-notification="double"]': {
            padding: `0px ${badgeLength(size, 3, 8)}`,
          },
        },
      ];
    }),
  );
}

/**
 * The Canvas side of the badge corner (`border-radius` is paint — the part-rule compiler leaves it): read
 * from the rule's own `sizeSelectors` (`selectors` — the active ActionButton rule's), so a design system
 * set that changes the corner moves the Canvas with the sheet.
 * (A pill — half the badge height, as its length ref: the Canvas reads the desktop number, the DOM's
 * inline corner the device formula — `catalogDeviceControlCss`.)
 */
export function catalogActionBadgeCornerParts(
  selectors:
    | Readonly<
        Record<
          string,
          Readonly<Record<string, Readonly<Record<string, string>>>>
        >
      >
    | undefined,
): Array<{
  childType: string;
  size: string;
  layout: Record<string, string>;
  visual: Record<string, string>;
}> {
  return Object.entries(selectors ?? {}).flatMap(([size, blocks]) => {
    const radius = blocks[".react-aria-Badge"]?.["border-radius"];
    return radius === undefined
      ? []
      : [{ childType: "Badge", size, layout: {}, visual: { radius } }];
  });
}

/**
 * The badge's place in its ActionButton (padding-box coordinates — the button is `position: relative`,
 * no border) as length refs over the button's height · icon line · font and the badge height (S2 sizing
 * numbers and font lines): `catalogActionBadgeLayout` reads them as the Canvas engine's desktop px, the
 * DOM's inline place as the device formulas (`catalogActionBadgeLayoutCss` — touch × 1.25 moves the badge
 * with the button and the badge it grew).
 */
function badgeLayoutRefs(
  size: unknown,
  content: CatalogActionBadgeContent,
): Record<string, string> {
  const name = sizeOf(size);
  const text = BUTTON_TEXT[name];
  const H = `size.height.${name}`;
  const I = `typography.${text}--line-height`;
  const F = `typography.${text}`;
  const badge = BADGE[name].height;
  // (The badge height × a / b — a sizing number on the size unit, or the M badge's `ui-xs` line.)
  const B = (a: number, b: number) =>
    typeof badge === "number"
      ? `size.unit*${badge * a}/${b}`
      : `${badge.slice(1, -1)}*${a}/${b}`;
  const ref = (...terms: string[]) => `{length.${terms.join("+")}}`;
  const marginTop = ref(B(-1, 2));
  if (content === "textOnly")
    // (S2 `--badgeTop: 0` · `--badgePosition: full`; `marginStart: calc(var(--iconMargin) * 2 - height/4)`
    //  from the content edge back over the padding — paddingX = height × 3/8, iconMargin = fontRelative(-2).)
    return {
      position: "absolute",
      insetTop: "0px",
      insetLeft: "100%",
      marginTop,
      marginLeft: ref(`${H}*-3/8`, `${F}*-4/14`, B(-1, 4)),
    };
  // (Our icon starts at the content edge — S2's own start margin is the one `iconMargin` the badge keeps
  //   past it; a glyph-only button is a square with its glyph centred.)
  const iconTop = ref(`${H}*1/2`, `${I}*-1/2`);
  return content === "glyphOnly"
    ? {
        position: "absolute",
        insetTop: iconTop,
        insetLeft: iconTop,
        marginTop,
        marginLeft: ref(`${I}*1/1`, B(-1, 4)),
      }
    : {
        position: "absolute",
        insetTop: iconTop,
        insetLeft: ref(`${H}*3/8`),
        marginTop,
        marginLeft: ref(`${I}*1/1`, `${F}*-2/14`, B(-1, 4)),
      };
}

/** The badge's place as the Canvas engine's desktop px (`badgeLayoutRefs`). */
export function catalogActionBadgeLayout(
  size: unknown,
  content: CatalogActionBadgeContent,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(badgeLayoutRefs(size, content)).map(([key, value]) => {
      const px = value.startsWith("{length.")
        ? ruleLengthPx(value, (ref) => resolveToken(ref, "light"))
        : undefined;
      if (value.startsWith("{length.") && px === undefined)
        throw new Error(`CATALOG_ACTION_BADGE_TOKEN:${value}`);
      return [key, px === undefined ? value : `${round(px)}px`];
    }),
  );
}

/** The badge's place as the DOM's inline formulas over the device variables (`badgeLayoutRefs`). */
export function catalogActionBadgeLayoutCss(
  size: unknown,
  content: CatalogActionBadgeContent,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(badgeLayoutRefs(size, content)).map(([key, value]) => [
      key,
      value.startsWith("{length.") ? (ruleLengthCss(value) ?? value) : value,
    ]),
  );
}

/** A record's badge place (its derived `_actionBadge` · `_actionBadgeSize`, `presence.ts`), or none. */
export function catalogActionBadgeNodeLayout(
  derived: Readonly<Record<string, unknown>> | undefined,
): Record<string, string> {
  const content = derived?._actionBadge;
  return content === "default" ||
    content === "glyphOnly" ||
    content === "textOnly"
    ? catalogActionBadgeLayout(derived?._actionBadgeSize, content)
    : {};
}

/** `catalogActionBadgeNodeLayout` as the DOM's device formulas (`catalogActionBadgeLayoutCss`). */
export function catalogActionBadgeNodeLayoutCss(
  derived: Readonly<Record<string, unknown>> | undefined,
): Record<string, string> {
  const content = derived?._actionBadge;
  return content === "default" ||
    content === "glyphOnly" ||
    content === "textOnly"
    ? catalogActionBadgeLayoutCss(derived?._actionBadgeSize, content)
    : {};
}

/**
 * The badge's line over the device set — S2 `NotificationBadge` `lineHeight` is its height (the sizing
 * number · `ui-xs` `1lh`), so the DOM's inline line is the height's formula. The record's line is a
 * ratio of the desktop font (S 12 / 11), which under the touch font missed the touch height.
 */
export function catalogActionBadgeLineCss(
  derived: Readonly<Record<string, unknown>> | undefined,
  visual: Readonly<Record<string, unknown>>,
): { lineHeight: string } | undefined {
  if (typeof derived?._actionBadge !== "string") return undefined;
  const size = sizeOf(derived._actionBadgeSize);
  // (Only a line as tall as the badge — the rule's; the caller keeps a line the document records.)
  const line = Number(visual.lineHeight) * Number(visual.fontSize);
  if (!(Math.abs(line - catalogActionBadgeHeight(size)) < 1e-3))
    return undefined;
  const css = ruleLengthCss(badgeLength(size));
  return css ? { lineHeight: css } : undefined;
}

/**
 * S2 NotificationBadge `isStaticColor` (`NotificationBadge.tsx`): `backgroundColor:
 * 'transparent-overlay-1000'` (the static color, opaque) · `color: 'auto'` (its contrast) — the last
 * branch of every Badge variant's paint, so it wins over the fill style.
 */
export function catalogBadgeStaticVariants<
  T extends Record<
    string,
    {
      paint: { backgroundColor: object; color: object } & Record<
        string,
        unknown
      >;
    }
  >,
>(variants: T): T {
  return Object.fromEntries(
    Object.entries(variants).map(([name, variant]) => [
      name,
      {
        ...variant,
        paint: {
          ...variant.paint,
          backgroundColor: {
            ...variant.paint.backgroundColor,
            staticColor: { white: "{color.white}", black: "{color.black}" },
          },
          color: {
            ...variant.paint.color,
            staticColor: { white: "{color.black}", black: "{color.white}" },
          },
        },
      },
    ]),
  ) as T;
}
