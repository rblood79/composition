/**
 * ADR-345 Phase 3 — read the shadcn/ui source's Tailwind classes as px (gate · skill use only; the
 * runtime never imports this module — `design-system-bundle-gate`).
 *
 * The registry items hold class strings (`h-9 px-2.5 rounded-md`). Their px follow from two pinned
 * inputs, both copied from the shadcn docs / Tailwind v4 defaults at `manifest.json`'s fetch date:
 * the spacing unit (`--spacing: 0.25rem` = 4px) and the radius scale (`--radius: 0.625rem`, the
 * `--radius-*` multipliers of https://ui.shadcn.com/docs/theming). A class this table does not know is
 * not guessed: `classDims` ignores it and the gate lists what the set claims about it.
 */

/** `--spacing` — one Tailwind spacing step in px. */
export const TAILWIND_SPACING_UNIT = 4;

/** `--radius` of the shadcn theme (docs/theming: `:root { --radius: 0.625rem }`). */
export const SHADCN_RADIUS_BASE = 10;

/** `--radius-*` = `--radius` × factor (docs/theming `@theme inline`). */
export const SHADCN_RADIUS_FACTORS: Readonly<Record<string, number>> = {
  sm: 0.6,
  md: 0.8,
  lg: 1,
  xl: 1.4,
  "2xl": 1.8,
  "3xl": 2.2,
  "4xl": 2.6,
};

/** Tailwind v4 `--text-*` (rem × 16) and the line height its `--text-*--line-height` gives. */
export const TAILWIND_TEXT: Readonly<
  Record<string, { readonly size: number; readonly line: number }>
> = {
  xs: { size: 12, line: 16 },
  sm: { size: 14, line: 20 },
  base: { size: 16, line: 24 },
  lg: { size: 18, line: 28 },
  xl: { size: 20, line: 28 },
  "2xl": { size: 24, line: 32 },
};

export interface ClassDims {
  height?: number;
  width?: number;
  minHeight?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  gap?: number;
  radius?: number;
  fontSize?: number;
  borderWidth?: number;
  /** `[&_svg:not([class*='size-'])]:size-N` — the icon a control draws by default. */
  iconSize?: number;
}

/** A spacing step (`2.5`) or an arbitrary length (`[3px]` · `[1.15rem]`) as px, else `undefined`. */
export function tailwindLength(value: string): number | undefined {
  const arbitrary = /^\[(-?[\d.]+)(px|rem)\]$/.exec(value);
  if (arbitrary)
    return Number(arbitrary[1]) * (arbitrary[2] === "rem" ? 16 : 1);
  if (/^\d+(\.\d+)?$/.test(value)) return Number(value) * TAILWIND_SPACING_UNIT;
  return undefined;
}

function radiusOf(value: string): number | undefined {
  if (value === "full") return 9999;
  if (value === "none") return 0;
  const factor = SHADCN_RADIUS_FACTORS[value];
  if (factor !== undefined) return SHADCN_RADIUS_BASE * factor;
  // `rounded-[min(var(--radius-md),8px)]` — the smaller of the theme step and the px
  const capped = /^\[min\(var\(--radius-(\w+)\),(\d+)px\)\]$/.exec(value);
  if (capped) return Math.min(radiusOf(capped[1])!, Number(capped[2]));
  const arbitrary = /^\[(\d+(?:\.\d+)?)px\]$/.exec(value);
  return arbitrary ? Number(arbitrary[1]) : undefined;
}

/**
 * The px a class string states for the element itself, desktop: classes with a variant prefix
 * (`hover:` · `data-…:` · `has-…:` · `in-…:` · `dark:`) are conditional and skipped — except `md:`,
 * which is the desktop width. Later classes win over earlier ones (as a `cn` merge does).
 */
export function classDims(classes: string, variant?: string): ClassDims {
  const dims: ClassDims = {};
  // (later classes win, as in a `cn` merge — the size's `size-3` over the base's `size-4`)
  const icons = [
    ...classes.matchAll(/\[&_svg:not\(\[class\*='size-'\]\)\]:size-(\S+)/g),
  ];
  if (icons.length > 0)
    dims.iconSize = tailwindLength(icons[icons.length - 1][1]);
  // (`variant` = a prefix whose classes apply, e.g. `data-[size=default]` — taken as plain)
  const tokens = classes
    .split(/\s+/)
    .filter(Boolean)
    .map((token) =>
      variant && token.startsWith(`${variant}:`)
        ? token.slice(variant.length + 1)
        : token,
    );
  const plain = tokens.filter((token) => !token.includes(":"));
  const desktop = tokens
    .filter((token) => token.startsWith("md:") && !token.slice(3).includes(":"))
    .map((token) => token.slice(3));
  for (const token of [...plain, ...desktop]) {
    let match: RegExpExecArray | null;
    if ((match = /^h-(.+)$/.exec(token))) {
      const px = tailwindLength(match[1]);
      if (px !== undefined) dims.height = px;
    } else if ((match = /^size-(.+)$/.exec(token))) {
      const px = tailwindLength(match[1]);
      if (px !== undefined) dims.height = dims.width = px;
    } else if ((match = /^w-(.+)$/.exec(token))) {
      const px = tailwindLength(match[1]);
      if (px !== undefined) dims.width = px;
    } else if ((match = /^min-h-(.+)$/.exec(token))) {
      const px = tailwindLength(match[1]);
      if (px !== undefined) dims.minHeight = px;
    } else if ((match = /^(p|px|py|pl|pr|pt|pb)-(.+)$/.exec(token))) {
      const px = tailwindLength(match[2]);
      if (px === undefined) continue;
      const side = match[1];
      if (side === "p" || side === "px")
        dims.paddingLeft = dims.paddingRight = px;
      if (side === "p" || side === "py")
        dims.paddingTop = dims.paddingBottom = px;
      if (side === "pl") dims.paddingLeft = px;
      if (side === "pr") dims.paddingRight = px;
      if (side === "pt") dims.paddingTop = px;
      if (side === "pb") dims.paddingBottom = px;
    } else if ((match = /^gap-(.+)$/.exec(token))) {
      const px = tailwindLength(match[1]);
      if (px !== undefined) dims.gap = px;
    } else if ((match = /^rounded-(.+)$/.exec(token))) {
      const px = radiusOf(match[1]);
      if (px !== undefined) dims.radius = px;
    } else if (token === "rounded") {
      dims.radius = 4;
    } else if ((match = /^text-(xs|sm|base|lg|xl|2xl)$/.exec(token))) {
      dims.fontSize = TAILWIND_TEXT[match[1]].size;
    } else if (token === "border") {
      dims.borderWidth = 1;
    }
  }
  return dims;
}

/** The string literals of a source file (`"…"`), in order — the class strings of `cva(…)` · `cn(…)`. */
export function stringLiterals(content: string): string[] {
  return [...content.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map(
    (match) => match[1],
  );
}

/**
 * The `key: "classes"` pairs inside one named object of a `cva` call (`size: { … }` ·
 * `variant: { … }`) — the object ends at its matching brace.
 */
export function cvaGroup(
  content: string,
  group: string,
): Record<string, string> {
  const start = new RegExp(`\\b${group}:\\s*\\{`).exec(content);
  if (!start) return {};
  let depth = 1;
  let index = start.index + start[0].length;
  const begin = index;
  while (index < content.length && depth > 0) {
    if (content[index] === "{") depth++;
    if (content[index] === "}") depth--;
    index++;
  }
  const body = content.slice(begin, index - 1);
  const out: Record<string, string> = {};
  for (const match of body.matchAll(
    /(?:^|[\s,])(?:"([^"]+)"|([A-Za-z][\w-]*)):\s*"((?:[^"\\\n]|\\.)*)"/g,
  )) {
    out[match[1] ?? match[2]] = match[3];
  }
  return out;
}
