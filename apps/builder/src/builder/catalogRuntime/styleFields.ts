import { set } from "./fieldWrite";
import type {
  AuthoredValue,
  LayoutField,
  SizingField,
  VisualField,
  WriteValue,
  TokenUse,
} from "../../../../../packages/shared/src/catalog/document/types";
import { panelTokenUse, panelTokenVar } from "./panelTokens";

/**
 * ADR-248 Phase 4e-4d: the Styles panel's CSS keys ↔ the catalog node's typed fields
 * (`visual` · `layout` · `sizing`). The old panel wrote CSS text into `props.style`; the catalog
 * document keeps each key in its typed field and unit — lengths the typed contract takes as numbers
 * become px numbers, `line-height` is a ratio to the font size, `gap` is the authored `visual.gap`
 * (the Canvas spacing handle writes the same field), a width/height in px is `sizing` and any other
 * CSS length text (`100%`, `fit-content`) is `visual`. The same precedent converted the reusable
 * origins' style (`reusableOriginConverter`, Phase 3).
 */

export interface CatalogStyleFieldWrites {
  visual?: Partial<Record<VisualField, WriteValue<AuthoredValue>>>;
  layout?: Partial<Record<LayoutField, WriteValue<string>>>;
  sizing?: Partial<Record<SizingField, WriteValue<number | null>>>;
}

/** The authored typed fields a CSS view reads (one node, one breakpoint layer merged). */
export interface CatalogStyleFields {
  visual: Readonly<Partial<Record<VisualField, unknown>>>;
  layout: Readonly<Partial<Record<LayoutField, unknown>>>;
  sizing: Readonly<Partial<Record<SizingField, unknown>>>;
}

const REMOVE = { kind: "remove" } as const;

/** ADR-298 Phase 3 — the visual color keys a theme color token may fill. */
const COLOR_KEYS = new Set<string>(["color", "backgroundColor", "borderColor"]);
/** A panel value's `{color.*}` token, else undefined (a literal · another axis' variable stays text). */
const panelColorTokenUse = (raw: string | number) => {
  const token = panelTokenUse(raw);
  return token?.tokenId.startsWith("lib:token:color_") ? token : undefined;
};
/** A panel value's length token (spacing · radius · border width · typography px), else undefined. */
const panelLengthTokenUse = (raw: string | number) => {
  const token = panelTokenUse(raw);
  return token && !/^lib:token:(?:color|shadow)_/.test(token.tokenId)
    ? token
    : undefined;
};

/** Visual fields whose CSS key and catalog key are the same and whose value is CSS text. */
const VISUAL_TEXT = new Set<string>([
  "color",
  "backgroundColor",
  "borderColor",
  "borderStyle",
  "overflow",
  "fontFamily",
  "fontStyle",
  "textAlign",
  "textTransform",
  "textDecoration",
  "whiteSpace",
  "wordBreak",
  "overflowWrap",
  "textOverflow",
  "boxShadow",
  "filter",
  "transform",
  "backgroundImage",
  "backgroundSize",
]);
/** Visual fields whose value is a px (or unitless) number; the CSS key is the catalog key. */
const VISUAL_NUMBER = new Set<string>([
  "fontSize",
  "fontWeight",
  "letterSpacing",
  "zIndex",
  "borderWidth",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "gap",
]);
/** CSS radius keys → catalog radius fields (px numbers). */
const RADIUS: Readonly<Record<string, VisualField>> = {
  borderRadius: "radius",
  borderTopLeftRadius: "radiusTopLeft",
  borderTopRightRadius: "radiusTopRight",
  borderBottomRightRadius: "radiusBottomRight",
  borderBottomLeftRadius: "radiusBottomLeft",
};
/** Layout fields: CSS text, same key; lengths given as numbers become `Npx`. */
const LAYOUT_TEXT = new Set<string>([
  "display",
  "flexDirection",
  "alignItems",
  "justifyContent",
  "flexWrap",
  "position",
  "alignSelf",
  "justifySelf",
  "verticalAlign",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "rowGap",
  "columnGap",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridAutoRows",
  "gridTemplateAreas",
  "gridColumnStart",
  "gridColumnEnd",
  "gridRowStart",
  "gridRowEnd",
]);
/** CSS inset keys → catalog inset fields (the stylesheet placement of a positioned box). */
const INSET: Readonly<Record<string, LayoutField>> = {
  left: "insetLeft",
  top: "insetTop",
  right: "insetRight",
  bottom: "insetBottom",
};
const SIZE_KEYS = new Set(["width", "height"]);
const MIN_KEYS = new Set(["minWidth", "minHeight"]);
/** A non-negative CSS length in a relative or viewport unit (a minimum the layout resolves). */
const CSS_RELATIVE_LENGTH =
  /^\d+(?:\.\d+)?(?:%|vw|vh|vmin|vmax|dvw|dvh|svw|svh|lvw|lvh|em|rem|ch)$/;
const MAX_KEYS = new Set(["maxWidth", "maxHeight"]);
const LAYOUT_LENGTH = new Set([
  "rowGap",
  "columnGap",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "flexBasis",
]);

/** A px length (`12`, `"12"`, `"12px"`) as a number; undefined for other text. */
export function cssPx(value: string | number): number | undefined {
  if (typeof value === "number")
    return Number.isFinite(value) ? value : undefined;
  const match = /^(-?\d+(?:\.\d+)?)(px)?$/.exec(value.trim());
  return match ? Number(match[1]) : undefined;
}
const cssText = (value: string | number) =>
  typeof value === "number" ? String(value) : value.trim();
const lengthText = (value: string | number) => {
  const text = cssText(value);
  return /^-?\d+(?:\.\d+)?$/.test(text) && text !== "0" ? `${text}px` : text;
};

/** The CSS keys the table maps (the Styles panel's longhand keys and their shorthands). */
export function catalogStyleKeySupported(key: string): boolean {
  return (
    VISUAL_TEXT.has(key) ||
    VISUAL_NUMBER.has(key) ||
    key in RADIUS ||
    LAYOUT_TEXT.has(key) ||
    key in INSET ||
    SIZE_KEYS.has(key) ||
    MIN_KEYS.has(key) ||
    MAX_KEYS.has(key) ||
    key === "opacity" ||
    key === "lineHeight" ||
    key === "aspectRatio" ||
    key === "padding" ||
    key === "margin"
  );
}

export class CatalogStyleValueError extends Error {
  constructor(
    readonly key: string,
    readonly value: string | number,
  ) {
    super(`STYLE_VALUE_UNSUPPORTED: ${key} = ${String(value)}`);
    this.name = "CatalogStyleValueError";
  }
}

export const mergeStyleWrites = (
  into: CatalogStyleFieldWrites,
  from: CatalogStyleFieldWrites,
): CatalogStyleFieldWrites => ({
  visual: { ...into.visual, ...from.visual },
  layout: { ...into.layout, ...from.layout },
  sizing: { ...into.sizing, ...from.sizing },
});

/**
 * One CSS key's edit as typed field writes. An empty value clears every field the key maps to
 * (the old panel's `""` = remove). `fontSize` is the node's effective font size, for a px
 * `line-height`. Throws `CatalogStyleValueError` for a value the typed field cannot hold.
 */
export function catalogStyleWrites(
  key: string,
  raw: string | number,
  context: { fontSize?: number } = {},
): CatalogStyleFieldWrites {
  const empty = typeof raw === "string" && raw.trim() === "";
  const fail = () => {
    throw new CatalogStyleValueError(key, raw);
  };
  if (key === "padding" || key === "margin") {
    const parts = empty ? [""] : cssText(raw).split(/\s+/);
    const [top, right = top, bottom = top, left = right] = parts;
    return (["Top", "Right", "Bottom", "Left"] as const)
      .map((side, index) =>
        catalogStyleWrites(
          `${key}${side}`,
          [top, right, bottom, left][index],
          context,
        ),
      )
      .reduce(mergeStyleWrites, {});
  }
  if (VISUAL_TEXT.has(key)) {
    // ADR-298 D7: a shadow preset is the `{shadow.*}` token; Phase 3: a theme color's variable on a
    // color key is the `{color.*}` token.
    const token =
      key === "boxShadow"
        ? panelTokenUse(raw)
        : COLOR_KEYS.has(key)
          ? panelColorTokenUse(raw)
          : undefined;
    return {
      visual: { [key]: empty ? REMOVE : set(token ?? cssText(raw)) },
    };
  }
  if (VISUAL_NUMBER.has(key) || key in RADIUS) {
    const field = (RADIUS[key] ?? key) as VisualField;
    // 전체 너비 편집은 이전 변별 너비를 같은 transaction 에서 지운다.
    const clearedSides =
      key === "borderWidth"
        ? {
            borderTopWidth: REMOVE,
            borderRightWidth: REMOVE,
            borderBottomWidth: REMOVE,
            borderLeftWidth: REMOVE,
          }
        : {};
    if (empty) return { visual: { ...clearedSides, [field]: REMOVE } };
    // ADR-298 D4: a theme token's variable (`var(--spacing-md)`) is the node's token reference.
    const token = panelTokenUse(raw);
    if (token) return { visual: { ...clearedSides, [field]: set(token) } };
    const weight =
      key === "fontWeight"
        ? ({ normal: 400, bold: 700 } as Record<string, number>)[cssText(raw)]
        : undefined;
    const value = weight ?? cssPx(raw);
    return value === undefined
      ? fail()
      : { visual: { ...clearedSides, [field]: set(value) } };
  }
  if (key === "opacity") {
    if (empty) return { visual: { opacity: REMOVE } };
    const text = cssText(raw);
    const value = text.endsWith("%")
      ? Number(text.slice(0, -1)) / 100
      : Number(text);
    return Number.isFinite(value) && value >= 0 && value <= 1
      ? { visual: { opacity: set(value) } }
      : fail();
  }
  if (key === "lineHeight") {
    // `auto` (ADR-298 결정 5) = no authored line height: the font size token's pair or the rule's ratio.
    if (empty || cssText(raw) === "normal" || cssText(raw) === "auto")
      return { visual: { lineHeight: REMOVE } };
    // ADR-298 D4 ②: a line-height token — the resolver turns its px into the ratio.
    const token = panelTokenUse(raw);
    if (token) return { visual: { lineHeight: set(token) } };
    const text = cssText(raw);
    // Unitless = the ratio itself; px = a ratio to the node's own font size.
    const ratio = /^\d+(?:\.\d+)?$/.test(text)
      ? Number(text)
      : text.endsWith("px") && context.fontSize
        ? Number(text.slice(0, -2)) / context.fontSize
        : undefined;
    return ratio && ratio > 0 ? { visual: { lineHeight: set(ratio) } } : fail();
  }
  if (key === "aspectRatio") {
    if (empty || cssText(raw) === "auto")
      return { visual: { aspectRatio: REMOVE } };
    const text = cssText(raw);
    const value = /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : text;
    return { visual: { aspectRatio: set(value) } };
  }
  // ADR-298 Phase 3 — an inset side · a gap longhand takes a length token (`LayoutTokenField`).
  const layoutToken =
    !empty && (key in INSET || key === "rowGap" || key === "columnGap")
      ? panelLengthTokenUse(raw)
      : undefined;
  if (layoutToken) return { layout: { [INSET[key] ?? key]: set(layoutToken) } };
  if (key in INSET)
    return {
      layout: { [INSET[key]]: empty ? REMOVE : set(lengthText(raw)) },
    };
  if (LAYOUT_TEXT.has(key))
    return {
      layout: {
        [key]: empty
          ? REMOVE
          : set(LAYOUT_LENGTH.has(key) ? lengthText(raw) : cssText(raw)),
      },
    };
  if (SIZE_KEYS.has(key)) {
    const field = key as "width" | "height";
    // px = the node's fixed size; other CSS text (`100%`, `fit-content`) = its visual length;
    // `auto` / empty = neither (the definition's own sizing shows).
    if (empty || cssText(raw) === "auto")
      return { visual: { [field]: REMOVE }, sizing: { [field]: REMOVE } };
    const px = cssPx(raw);
    return px !== undefined
      ? { visual: { [field]: REMOVE }, sizing: { [field]: set(px) } }
      : { visual: { [field]: set(cssText(raw)) }, sizing: { [field]: REMOVE } };
  }
  if (MIN_KEYS.has(key)) {
    const field = key as "minWidth" | "minHeight";
    // px = the node's fixed minimum; other CSS lengths (`50%`, `10vw`) = its visual length, as
    // Width/Height take them (the old Min W/H accepted every unit). 0 is a minimum of 0, not a
    // clear: a flex item's `min-width: 0` is not its automatic (content) minimum, and it lifts a
    // rule floor (Chart min-width 320 — 2026-11-13; it used to clear back to that floor).
    if (empty || cssText(raw) === "auto")
      return { visual: { [field]: REMOVE }, sizing: { [field]: REMOVE } };
    const px = cssPx(raw);
    if (px !== undefined)
      return px >= 0
        ? { visual: { [field]: REMOVE }, sizing: { [field]: set(px) } }
        : fail();
    return CSS_RELATIVE_LENGTH.test(cssText(raw))
      ? { visual: { [field]: set(cssText(raw)) }, sizing: { [field]: REMOVE } }
      : fail();
  }
  if (MAX_KEYS.has(key)) {
    const field = key as "maxWidth" | "maxHeight";
    if (empty || cssText(raw) === "none")
      return { sizing: { [field]: REMOVE }, layout: { [field]: REMOVE } };
    const px = cssPx(raw);
    return px !== undefined
      ? { sizing: { [field]: set(px) }, layout: { [field]: REMOVE } }
      : { layout: { [field]: set(cssText(raw)) }, sizing: { [field]: REMOVE } };
  }
  return fail();
}

/**
 * The resolved values a Styles drag shows on the Canvas before it commits (`previewRecord`): the
 * set values of the writes. A remove has no resolved value to show (the library's) and an
 * unknown-unit value no typed one, so both wait for the commit. Tokens resolve in the
 * active theme before this boundary; layout lengths are px text, line heights ratios.
 */
export function catalogStylePreviewPatch(
  writes: CatalogStyleFieldWrites,
  context?: {
    tokenValue: (token: TokenUse) => string | number | boolean | undefined;
    fontSize?: number;
  },
): {
  visual?: Record<string, string | number | boolean>;
  sizing?: Record<string, number>;
  layout?: Record<string, string>;
} {
  const values = <T>(
    fields:
      Readonly<Record<string, WriteValue<unknown> | undefined>> | undefined,
    accept: (value: unknown) => value is T,
    layout = false,
  ): Record<string, T> | undefined => {
    const out: Record<string, T> = {};
    for (const [key, write] of Object.entries(fields ?? {})) {
      if (write?.kind !== "set") continue;
      let value = write.value;
      if (value && typeof value === "object" && "tokenId" in value) {
        value = context?.tokenValue(value as TokenUse);
        if (layout && typeof value === "number") value = `${value}px`;
        if (!layout && key === "lineHeight" && typeof value === "number") {
          const font = writes.visual?.fontSize;
          const size =
            font?.kind === "set"
              ? typeof font.value === "object" &&
                font.value &&
                "tokenId" in font.value
                ? context?.tokenValue(font.value as TokenUse)
                : font.value
              : context?.fontSize;
          value =
            typeof size === "number" && size > 0 ? value / size : undefined;
        }
      }
      if (accept(value)) out[key] = value;
    }
    return Object.keys(out).length ? out : undefined;
  };
  const visual = values(
    writes.visual,
    (value): value is string | number | boolean =>
      ["string", "number", "boolean"].includes(typeof value),
  );
  const sizing = values(
    writes.sizing,
    (value): value is number => typeof value === "number",
  );
  const layout = values(
    writes.layout,
    (value): value is string => typeof value === "string",
    true,
  );
  return {
    ...(visual ? { visual } : {}),
    ...(sizing ? { sizing } : {}),
    ...(layout ? { layout } : {}),
  };
}

/**
 * Several CSS keys' edits merged (later keys win on the same field). `visual` is the node's current
 * resolved visual: a border edit fills in the border axes it leaves unset (below).
 */
export function catalogStyleWritesOf(
  styles: Readonly<Record<string, string | number>>,
  context: {
    fontSize?: number;
    visual?: Readonly<Record<string, unknown>>;
  } = {},
): CatalogStyleFieldWrites {
  // A font size edited in the same batch is the one a px line height relates to.
  const fontSize = cssPx(styles.fontSize ?? "") ?? context.fontSize;
  const writes = Object.entries(styles)
    .map(([key, value]) => catalogStyleWrites(key, value, { fontSize }))
    .reduce(mergeStyleWrites, {});
  return catalogBorderCompanionWrites(writes, context.visual ?? {});
}

const BORDER_WIDTH_FIELDS = [
  "borderWidth",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
] as const;
const BORDER_FIELDS = new Set<string>([
  ...BORDER_WIDTH_FIELDS,
  "borderColor",
  "borderStyle",
]);
/** The companion defaults — the theme's border color (the token, so it follows dark and the design
 *  system), 1 px, solid. */
const BORDER_COMPANION_COLOR = "var(--border)";
const BORDER_COMPANION_WIDTH = 1;

/**
 * A border edit opens the border: CSS draws nothing until `border-style`, a width and a color are
 * all set, and the Canvas stroke needs a color for a width. The old store wrote the other axes'
 * defaults with the first one (`borderCompanionDefaults`, 2026-07-15); the catalog write does the
 * same against the node's resolved visual — only what is still unset after this edit is added, a
 * `none` style (hide the border) and removals add nothing, and a width edit by sides (longhands)
 * never adds the shorthand width.
 */
export function catalogBorderCompanionWrites(
  writes: CatalogStyleFieldWrites,
  visual: Readonly<Record<string, unknown>>,
): CatalogStyleFieldWrites {
  const edits = Object.entries(writes.visual ?? {}).filter(
    ([key, write]) => BORDER_FIELDS.has(key) && write?.kind === "set",
  );
  if (!edits.length) return writes;
  const after = (key: string): unknown => {
    const write = writes.visual?.[key as VisualField];
    if (write?.kind === "set") return write.value;
    if (write?.kind === "remove") return undefined;
    return visual[key];
  };
  if (after("borderStyle") === "none") return writes;
  const companions: Partial<Record<VisualField, WriteValue<AuthoredValue>>> =
    {};
  if (after("borderStyle") == null) companions.borderStyle = set("solid");
  if (BORDER_WIDTH_FIELDS.every((key) => after(key) == null))
    companions.borderWidth = set(BORDER_COMPANION_WIDTH);
  if (after("borderColor") == null)
    companions.borderColor = set(panelTokenUse(BORDER_COMPANION_COLOR)!);
  return Object.keys(companions).length
    ? { ...writes, visual: { ...companions, ...writes.visual } }
    : writes;
}

/** Authored write maps (`{kind:"set", value}` per key) → the set values (removes and masks drop). */
export function catalogAuthoredValues(
  writes: Readonly<Record<string, unknown>> | undefined,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, write] of Object.entries(writes ?? {}))
    if (
      write &&
      typeof write === "object" &&
      (write as { kind?: string }).kind === "set"
    )
      values[key] = (write as { value: unknown }).value;
  return values;
}

const px = (value: unknown) =>
  typeof value === "number"
    ? `${value}px`
    : typeof value === "string"
      ? value
      : undefined;

/**
 * The CSS view of a node's authored typed fields (what the old panel read from `props.style`):
 * lengths as px text, `line-height` in px when the font size is known, `gap` from `visual.gap`
 * unless a row/column gap is authored. A library token use is the token's variable (`var(--spacing-md)`,
 * ADR-298 D4 — the text the panel's presets write); project tokens and structured values are left out.
 */
export function catalogStyleView(
  fields: CatalogStyleFields,
  context: { fontSize?: number } = {},
): Record<string, string | number> {
  const style: Record<string, string | number> = {};
  const { visual, layout, sizing } = fields;
  for (const [key, value] of Object.entries(visual)) {
    const token = panelTokenVar(value);
    if (
      token &&
      (VISUAL_NUMBER.has(key) ||
        key === "boxShadow" ||
        key === "lineHeight" ||
        COLOR_KEYS.has(key))
    ) {
      style[key] = token;
      continue;
    }
    if (value === undefined || (typeof value === "object" && value !== null))
      continue;
    if (VISUAL_TEXT.has(key) && typeof value === "string") style[key] = value;
    else if (VISUAL_NUMBER.has(key) && typeof value === "number")
      style[key] =
        key === "fontWeight" || key === "zIndex" ? value : `${value}px`;
  }
  for (const [cssKey, field] of Object.entries(RADIUS)) {
    const value = visual[field];
    const token = panelTokenVar(value);
    if (token) style[cssKey] = token;
    else if (typeof value === "number") style[cssKey] = `${value}px`;
  }
  if (typeof visual.opacity === "number") style.opacity = visual.opacity;
  if (typeof visual.lineHeight === "number") {
    const fontSize =
      typeof visual.fontSize === "number" ? visual.fontSize : context.fontSize;
    style.lineHeight = fontSize
      ? `${Math.round(visual.lineHeight * fontSize * 100) / 100}px`
      : visual.lineHeight;
  }
  if (visual.aspectRatio !== undefined) {
    const ratio = visual.aspectRatio;
    if (typeof ratio === "number" || typeof ratio === "string")
      style.aspectRatio = String(ratio);
  }
  for (const [key, raw] of Object.entries(layout)) {
    // (ADR-298 Phase 3 — a layout token reads back as its variable.)
    const value = typeof raw === "string" ? raw : panelTokenVar(raw);
    if (typeof value !== "string") continue;
    const inset = Object.entries(INSET).find(([, field]) => field === key)?.[0];
    if (inset) style[inset] = value;
    else if (LAYOUT_TEXT.has(key) || MAX_KEYS.has(key)) style[key] = value;
  }
  for (const key of ["width", "height"] as const) {
    const value = px(sizing[key]) ?? px(visual[key]);
    if (value !== undefined) style[key] = value;
  }
  for (const key of ["minWidth", "minHeight"] as const) {
    const value = px(sizing[key]) ?? px(visual[key]);
    if (value !== undefined) style[key] = value;
  }
  for (const key of ["maxWidth", "maxHeight"] as const) {
    const value = px(sizing[key]);
    if (value !== undefined) style[key] = value;
  }
  return style;
}
