/**
 * ADR-295 Phase 2 — the DOM's token font sizes follow the device set.
 *
 * A record carries its font size as a number (the resolver reads the library token in the installed —
 * desktop — maps; the Canvas draws desktop, 사용자 결정 7). The generated sheets read the size by
 * `--catalog-token-*`, which the Preview · Publish root declares twice (desktop, and S2's touch set under
 * `@media not ((hover: hover) and (pointer: fine))` · the Preview touch view). An inline `14px` would stay
 * desktop on a touch device while the sheet's elements grow — so a font size the resolver read from a
 * typography token (`catalogResolvedTokenRef` — a definition value, a part rule, an authored token) goes
 * inline as that token's variable (the same value on desktop), and its paired line-height ratio as the
 * token's line-height variable. A literal (a part rule's px, the document's px) stays px — S2's fixed form.
 */
import type { CSSProperties } from "react";
import {
  catalogTokenVarName,
  DEVICE_TOUCH_REF,
  resolveToken,
  ruleLengthCss,
  ruleSizeLengthRef,
  scaledLengthRef,
  tokenToCSSVar,
  TYPOGRAPHY_STEPS,
  type TokenRef,
} from "@composition/rendering";
import { catalogResolvedTokenRef } from "../resolution/resolver";
import { catalogEngineLengthText } from "../document/engineLength";
import { installedTouchTypography } from "./themeMaps";
import { activeComponentRulesTable } from "../designSystem/active";

const TYPOGRAPHY_SIZE_REF = /^\{typography\.(text-[a-z0-9-]+)\}$/;
const LINE_HEIGHT_REF = /^\{typography\.(text-[a-z0-9-]+?)--line-height\}$/;
/** A typography step's CSS name — the token `text-md` is the variable `text-base`. */
const cssTextName = (name: string): string =>
  name === "text-md" ? "text-base" : name;

/**
 * The typography token (CSS name — `text-md` is `text-base`) a record's font size comes from, when the
 * value is still that token's installed value (a later non-token write would have changed it).
 */
export function catalogFontSizeToken(
  visual: Readonly<Record<string, unknown>>,
): string | undefined {
  const ref = catalogResolvedTokenRef(visual, "fontSize");
  const name = ref ? TYPOGRAPHY_SIZE_REF.exec(ref)?.[1] : undefined;
  if (!name || name.endsWith("--line-height")) return undefined;
  if (resolveToken(ref as TokenRef) !== visual.fontSize) return undefined;
  return cssTextName(name);
}

/**
 * Rewrites `style.fontSize` / `style.lineHeight` to the device-set variables of the font size's token.
 * `keepLine`: the document records the line (the Styles panel's ratio) — it is the author's, not the
 * token's, even when it is the token's number: it stays the ratio (Codex 종료 리뷰 2026-12-06).
 */
export function catalogDeviceTypographyCss(
  style: CSSProperties,
  visual: Readonly<Record<string, unknown>>,
  keepLine = false,
): void {
  if (typeof style.fontSize !== "number") return;
  const token = catalogFontSizeToken(visual);
  const name = token && visual.fontSize === style.fontSize ? token : undefined;
  const fontSize = style.fontSize;
  // (A line-height token of another step than the size — or over a literal px size: the record's ratio is
  //  the token's px over the size's; at touch both change apart. Codex 종료 리뷰 5회째 · 사용자 2026-12-06.)
  const lineRef = catalogResolvedTokenRef(visual, "lineHeight");
  const line = lineRef ? LINE_HEIGHT_REF.exec(lineRef)?.[1] : undefined;
  const lineName = line ? cssTextName(line) : undefined;
  if (
    !keepLine &&
    typeof style.lineHeight === "number" &&
    lineName &&
    lineName !== name
  ) {
    const desktop = resolveToken(
      `{typography.${lineName}--line-height}` as TokenRef,
    );
    if (
      typeof desktop === "number" &&
      Math.abs(style.lineHeight - desktop / fontSize) < 1e-4
    ) {
      const css = catalogDeviceLineTokenRatioCss(lineName, fontSize, name);
      if (css) style.lineHeight = css;
    }
  }
  if (!keepLine && typeof style.lineHeight === "number" && name && !lineName) {
    const css = catalogDeviceForeignStepRatioCss(style.lineHeight, name);
    if (css) style.lineHeight = css;
  }
  if (!name) return;
  style.fontSize = `var(${catalogTokenVarName(`--${name}`)})`;
  const lineHeight = resolveToken(
    `{typography.${name}--line-height}` as TokenRef,
  );
  if (
    !keepLine &&
    typeof style.lineHeight === "number" &&
    typeof lineHeight === "number" &&
    Math.abs(style.lineHeight - lineHeight / fontSize) < 1e-4
  )
    style.lineHeight = `var(${catalogTokenVarName(`--${name}--line-height`)})`;
}

/**
 * A line-height token's line over a size it is not the pair of (another step's size, or a literal px size) as
 * the unitless ratio the record holds (line px ÷ size px — Canvas hands the ratio down, so the DOM keeps a
 * number): the desktop set's ratio, switched to the touch set's by the device flag
 * (`--catalog-token-size-device-touch`, desktop 0 · touch 1) — exact fractions. `fontToken`: the size's token
 * (its touch px from the installed touch table), else a literal px that stays at touch. `undefined` without an
 * installed theme, or when both sets give the same ratio.
 */
export function catalogDeviceLineTokenRatioCss(
  line: string,
  fontPx: number,
  fontToken: string | undefined,
): string | undefined {
  const touch = installedTouchTypography();
  const lineDesktop = resolveToken(
    `{typography.${line}--line-height}` as TokenRef,
  );
  const lineTouch = touch?.[`${line}--line-height`];
  const fontTouch = fontToken ? touch?.[fontToken] : fontPx;
  if (
    typeof lineDesktop !== "number" ||
    typeof lineTouch !== "number" ||
    typeof fontTouch !== "number" ||
    !(fontPx > 0) ||
    !(fontTouch > 0) ||
    lineDesktop * fontTouch === lineTouch * fontPx
  )
    return undefined;
  const desktop = `${lineDesktop} / ${fontPx}`;
  const touchRatio = `${lineTouch} / ${fontTouch}`;
  return `calc(${desktop} + (${touchRatio} - ${desktop}) * ${tokenToCSSVar(DEVICE_TOUCH_REF)})`;
}

/**
 * A step's own line ratio (its line px ÷ its size px) as the device-switched unitless ratio — desktop set's,
 * touch set's by the device flag. `undefined` without an installed theme or when both sets give the same.
 */
export function catalogDeviceStepRatioCss(step: string): string | undefined {
  const touch = installedTouchTypography();
  const lineDesktop = resolveToken(
    `{typography.${step}--line-height}` as TokenRef,
  );
  const fontDesktop = resolveToken(`{typography.${step}}` as TokenRef);
  const lineTouch = touch?.[`${step}--line-height`];
  const fontTouch = touch?.[step];
  if (
    typeof lineDesktop !== "number" ||
    typeof fontDesktop !== "number" ||
    typeof lineTouch !== "number" ||
    typeof fontTouch !== "number" ||
    !(fontDesktop > 0) ||
    !(fontTouch > 0) ||
    lineDesktop * fontTouch === lineTouch * fontDesktop
  )
    return undefined;
  const desktop = `${lineDesktop} / ${fontDesktop}`;
  const touchRatio = `${lineTouch} / ${fontTouch}`;
  return `calc(${desktop} + (${touchRatio} - ${desktop}) * ${tokenToCSSVar(DEVICE_TOUCH_REF)})`;
}

/**
 * A unitless line ratio that is another step's own pair (its line px ÷ its size px) under a node whose
 * size is `ownStep`'s (a Text sized by its field and lined by the Text's size block — a DateRangePicker's
 * dash): Canvas multiplies the touch set's pair ratio by the node's size, so the DOM switches the ratio
 * the same way. Only when exactly one step has that ratio — a ratio shared by steps that diverge at touch
 * is not told apart (`undefined`, the number stays).
 */
export function catalogDeviceForeignStepRatioCss(
  ratio: number,
  ownStep: string,
): string | undefined {
  const steps = Object.keys(TYPOGRAPHY_STEPS).filter((step) => {
    if (step === ownStep) return false;
    const font = resolveToken(`{typography.${step}}` as TokenRef);
    const line = resolveToken(`{typography.${step}--line-height}` as TokenRef);
    return (
      typeof font === "number" &&
      typeof line === "number" &&
      font > 0 &&
      Math.abs(ratio - line / font) < 1e-4
    );
  });
  const own = resolveToken(`{typography.${ownStep}--line-height}` as TokenRef);
  const ownFont = resolveToken(`{typography.${ownStep}}` as TokenRef);
  // (The node's own pair keeps its token variable — `catalogDeviceTypographyCss` handles it.)
  if (
    typeof own === "number" &&
    typeof ownFont === "number" &&
    Math.abs(ratio - own / ownFont) < 1e-4
  )
    return undefined;
  const css = new Set(steps.map((step) => catalogDeviceStepRatioCss(step)));
  return steps.length && css.size === 1 ? [...css][0] : undefined;
}

const SIZE_HEIGHT_REF = /^\{size\.height\.([A-Z]+)\}$/;
/**
 * A length of the S2 size map (ADR-295 Phase 3 · 3b · 3c-2): a control height or icon step, a small control
 * (`height-sm`), a field button square, the bar minimum — `{size.<family>.<key>}`.
 */
const SIZE_SIDE_REF = /^\{size\.([a-z-]+)\.([A-Za-z-]+)\}$/;
const TYPOGRAPHY_LENGTH_REF =
  /^\{typography\.(text-[a-z0-9-]+?)(--line-height)?\}$/;

/**
 * ADR-295 Phase 3b · 3c — the device-set CSS length of a token a record's side · glyph came from: an S2
 * size-map length (`var(--catalog-token-size-<family>-<key>)`), a font size (S2 `1em` — the font variable)
 * or a font's line (S2 `1lh` — font × the unitless line ratio), a rule length ref (`scaled(n)` — its formula).
 * `undefined` for any other.
 */
export function catalogDeviceLength(ref: string): string | undefined {
  // (ADR-295 후속: a rule length ref — `scaled(n)`'s `{length.size.unit*n/1}` — is its device formula.)
  if (ref.startsWith("{length.")) return ruleLengthCss(ref);
  const side = SIZE_SIDE_REF.exec(ref);
  if (side) return `var(--catalog-token-size-${side[1]}-${side[2]})`;
  const text = TYPOGRAPHY_LENGTH_REF.exec(ref);
  if (!text) return undefined;
  const name = cssTextName(text[1]!);
  const font = `var(${catalogTokenVarName(`--${name}`)})`;
  return text[2]
    ? `calc(${font} * var(${catalogTokenVarName(`--${name}--line-height`)}))`
    : font;
}

/**
 * A rule block's length as the DOM writes it inline: its device formula when the block states a length
 * (`ruleSizeLengthRef`), else `px` (the number the Canvas reads).
 */
export function catalogRuleLengthCss<Px extends string | number>(
  block: object | undefined,
  key: string,
  px: Px,
): string | Px {
  const ref = block ? ruleSizeLengthRef(block, key) : undefined;
  return (ref && ruleLengthCss(ref)) || px;
}

/**
 * ADR-295 후속 — an S2 fixed sizing number (`size(n)`) the DOM writes inline from a desktop px (a thick
 * Slider bar · its row margins, a precise thumb): `calc(var(--catalog-token-size-unit) * n)` — the Canvas
 * reads the same number as `catalogScaledPx`.
 */
export function catalogDeviceScaledCss(px: number): string {
  return ruleLengthCss(scaledLengthRef(px))!;
}

/**
 * ADR-295 후속 — the device-set CSS length of a record value the resolver read from a token (a Tree row's
 * `scaled(40)` minimum), while the value is still that token's installed value; else `undefined`.
 */
export function catalogDeviceValueCss(
  values: Readonly<Record<string, unknown>>,
  key: string,
): string | undefined {
  const ref = catalogResolvedTokenRef(values, key);
  if (!ref || resolveToken(ref as TokenRef) !== values[key]) return undefined;
  return catalogDeviceLength(ref);
}

const px = (value: unknown): number | undefined =>
  typeof value === "number"
    ? value
    : typeof value === "string" && /^-?\d+(?:\.\d+)?px$/.test(value)
      ? Number.parseFloat(value)
      : undefined;

/**
 * ADR-295 Phase 3 — the DOM's S2 control box follows the device set. A minimum the resolver read from
 * `{size.height.<S>}` goes inline as `var(--catalog-token-size-height-<S>)`; and when the box's
 * paddingY is the S2 centring of its line in that height ((height − font × line − border × 2) / 2 — the
 * generated sheet's `controlPaddingBlock`), the padding goes inline as the same formula over the device
 * variables, so the touch set (× 1.25 height, 17 base font) reaches an inline box as it reaches the
 * generated sheets. A box whose padding is anything else (an authored padding) keeps its px. Run after
 * `catalogDeviceTypographyCss` (the formula reads the font and line variables it wrote).
 */
export function catalogDeviceControlCss(
  style: CSSProperties,
  visual: Readonly<Record<string, unknown>>,
  /** The document records the line — `catalogDeviceTypographyCss` keeps it. */
  keepLine = false,
  /** `paddingXEdge: "outer"` — the record's `paddingX` measures to the outer edge (the border comes off it). */
  paddingXOuter = false,
): void {
  catalogDeviceSpacingCss(style, visual, paddingXOuter);
  // A square of the control height (a NumberField stepper — `--nf-btn-size`) or of an S2 icon step
  //   (a Button's · Disclosure trigger's Icon — Phase 3b): its sides.
  for (const key of ["width", "height"] as const) {
    const sideRef = catalogResolvedTokenRef(visual, key);
    const side = sideRef ? catalogDeviceLength(sideRef) : undefined;
    if (side && resolveToken(sideRef as TokenRef) === px(style[key]))
      style[key] = side;
  }
  // (A corner of a length ref — an ActionButton badge's pill, half its S2 sizing height — goes inline as
  //  its formula.)
  const cornerRef = catalogResolvedTokenRef(visual, "radius");
  if (
    cornerRef?.startsWith("{length.") &&
    resolveToken(cornerRef as TokenRef) === px(style.borderRadius)
  )
    style.borderRadius = ruleLengthCss(cornerRef);
  // (ADR-295 후속: a fixed S2 minimum — `scaled(n)`'s length ref — goes inline as its formula.)
  for (const key of ["minWidth", "minHeight"] as const) {
    const lengthRef = catalogResolvedTokenRef(visual, key);
    if (
      lengthRef?.startsWith("{length.") &&
      resolveToken(lengthRef as TokenRef) === px(style[key])
    )
      style[key] = ruleLengthCss(lengthRef);
  }
  // (A floor of the control height — an ActionButton's square minimum — is the same device variable.)
  const widthRef = catalogResolvedTokenRef(visual, "minWidth");
  const widthSize = widthRef ? SIZE_HEIGHT_REF.exec(widthRef)?.[1] : undefined;
  if (widthSize && resolveToken(widthRef as TokenRef) === px(style.minWidth))
    style.minWidth = `var(${CATALOG_SIZE_HEIGHT_VAR}${widthSize})`;
  const ref = catalogResolvedTokenRef(visual, "minHeight");
  const size = ref ? SIZE_HEIGHT_REF.exec(ref)?.[1] : undefined;
  const height = px(style.minHeight);
  if (!size || height === undefined || resolveToken(ref as TokenRef) !== height)
    return;
  const heightVar = `var(${CATALOG_SIZE_HEIGHT_VAR}${size})`;
  style.minHeight = heightVar;
  const top = px(style.paddingTop);
  const fontSize = Number(visual.fontSize);
  const lineHeight = Number(visual.lineHeight);
  if (
    top === undefined ||
    px(style.paddingBottom) !== top ||
    !Number.isFinite(fontSize) ||
    !Number.isFinite(lineHeight)
  )
    return;
  const border = px(style.borderWidth) ?? 0;
  if (Math.abs((height - fontSize * lineHeight - border * 2) / 2 - top) > 1e-3)
    return;
  // (A box whose words are its sheet's — a LinkButton — carries no inline font: the same device
  //  variables from its resolved values. Read as `style.fontSize` the formula held `undefined` and the
  //  padding fell to 0 at computed time, 2026-11-25.)
  const text: CSSProperties = {
    fontSize: style.fontSize ?? fontSize,
    lineHeight: style.lineHeight ?? lineHeight,
  };
  if (style.fontSize === undefined)
    catalogDeviceTypographyCss(text, visual, keepLine);
  const font =
    typeof text.fontSize === "number" ? `${text.fontSize}px` : text.fontSize;
  const line = String(text.lineHeight);
  const block = `calc((${heightVar} - ${font} * ${line} - ${border * 2}px) / 2)`;
  style.paddingTop = block;
  style.paddingBottom = block;
}

const CATALOG_SIZE_HEIGHT_VAR = "--catalog-token-size-height-";

/** The inline properties of a record's relative length keys (`catalogBoxModel` · `catalogDomStyle`). */
const RELATIVE_LENGTH_PROPERTIES = {
  paddingX: ["paddingLeft", "paddingRight"],
  paddingLeft: ["paddingLeft"],
  paddingRight: ["paddingRight"],
  paddingY: ["paddingTop", "paddingBottom"],
  paddingTop: ["paddingTop"],
  paddingBottom: ["paddingBottom"],
  gap: ["rowGap", "columnGap"],
} as const;

/**
 * ADR-295 Phase 3c-3 — a padding · gap the resolver read from a rule's relative form (`{length.…}` — S2
 * `edge-to-text` · `pill` · `text-to-visual` · `text-to-control`) goes inline as the form's formula over
 * the device variables, while the inline px is still that form's installed value — a side the box model
 * changed (an authored padding, a field button's room) keeps its px.
 */
function catalogDeviceSpacingCss(
  style: CSSProperties,
  visual: Readonly<Record<string, unknown>>,
  paddingXOuter = false,
): void {
  const inline = style as Record<string, unknown>;
  for (const [key, properties] of Object.entries(RELATIVE_LENGTH_PROPERTIES)) {
    const ref = catalogResolvedTokenRef(visual, key);
    if (!ref?.startsWith("{length.")) continue;
    const value = resolveToken(ref as TokenRef);
    const css = ruleLengthCss(ref);
    if (typeof value !== "number" || !css || visual[key] !== value) continue;
    // (`paddingXEdge: "outer"` — the box model's side is the form's value less the record's border: the device
    //  formula less the same border.)
    const border =
      key === "paddingX" && paddingXOuter ? Number(visual.borderWidth) || 0 : 0;
    for (const property of properties) {
      const current = px(inline[property]);
      if (current !== undefined && Math.abs(current - (value - border)) < 1e-3)
        inline[property] = border > 0 ? `calc(${css} - ${border}px)` : css;
    }
  }
}

/**
 * A layout value of S2 sizing numbers a rule writes as length refs inside a declaration — a SelectBoxGroup's
 * `repeat(auto-fit, minmax(<ref>, min(<ref>, 100%)))` per orientation, a SelectBox's `max-width: min(100%,
 * <ref>)`: the record holds the engine's desktop px (`catalogEngineLengthText`) and the DOM inlines a
 * prop-driven block's layout over the sheet — so the inline value goes out as the rule's declaration over
 * the device variables (touch × 1.25, and the S2 viewport bound) when it is that engine value. An authored
 * key stays as written.
 */
const RULE_LENGTH_KEYS = {
  "grid-template-columns": "gridTemplateColumns",
  "grid-template-rows": "gridTemplateRows",
  "max-width": "maxWidth",
  "max-height": "maxHeight",
} as const;
type RuleLengthKey = (typeof RULE_LENGTH_KEYS)[keyof typeof RULE_LENGTH_KEYS];
const ruleLengthValues = new Map<
  Readonly<Record<string, unknown>> | undefined,
  ReadonlyMap<RuleLengthKey, ReadonlyMap<string, string>>
>();
function ruleLengthDeclarations(
  rule: Readonly<Record<string, unknown>> | undefined,
): ReadonlyMap<RuleLengthKey, ReadonlyMap<string, string>> {
  const cached = ruleLengthValues.get(rule);
  if (cached) return cached;
  const out = new Map<RuleLengthKey, Map<string, string>>();
  const visit = (value: unknown, depth: number) => {
    if (depth > 8 || typeof value !== "object" || value === null) return;
    for (const [key, item] of Object.entries(value)) {
      const field = RULE_LENGTH_KEYS[key as keyof typeof RULE_LENGTH_KEYS];
      if (field && typeof item === "string" && item.includes("{length.")) {
        const engine = catalogEngineLengthText(item);
        if (engine === undefined) continue;
        const css = item.replace(
          /\{length\.[^{}]+\}/g,
          (ref) => ruleLengthCss(ref) ?? ref,
        );
        const map = out.get(field) ?? new Map<string, string>();
        map.set(engine, css);
        out.set(field, map);
      } else visit(item, depth + 1);
    }
  };
  visit(rule, 0);
  ruleLengthValues.set(rule, out);
  return out;
}
export function catalogDeviceTrackCss(
  style: CSSProperties,
  rule: Readonly<Record<string, unknown>> | undefined,
  authored?: Readonly<Record<string, unknown>>,
): void {
  const declarations = ruleLengthDeclarations(rule);
  if (!declarations.size) return;
  const inline = style as Record<string, unknown>;
  for (const [key, values] of declarations) {
    if (authored?.[key] !== undefined || typeof inline[key] !== "string")
      continue;
    const css = values.get(inline[key] as string);
    if (css) inline[key] = css;
  }
}

/**
 * ADR-295 Phase 3c-3b — a margin the resolver read from a part rule's length ref (a SearchField glyph's
 * start, a field button's overlap — `PartRule.layoutTokens`) goes inline as the ref's formula over the
 * device variables, while the inline px is still that ref's installed value (an authored margin keeps it).
 */
export function catalogDeviceLayoutCss(
  style: CSSProperties,
  layout: Readonly<Record<string, unknown>>,
): void {
  const inline = style as Record<string, unknown>;
  for (const key of [
    "marginLeft",
    "marginRight",
    "marginTop",
    "marginBottom",
    // (ADR-345: a set's origin spacing — `originSpacing.ts`.)
    "rowGap",
    "columnGap",
    // (ADR-295 후속: a fixed S2 maximum — `scaled(n)`.)
    "maxWidth",
    "maxHeight",
  ] as const) {
    const ref = catalogResolvedTokenRef(layout, key);
    if (!ref?.startsWith("{length.")) continue;
    const value = resolveToken(ref as TokenRef);
    const css = ruleLengthCss(ref);
    const current = px(inline[key]);
    if (
      typeof value === "number" &&
      css &&
      current !== undefined &&
      Math.abs(current - value) < 1e-3
    )
      inline[key] = css;
  }
}

/**
 * ADR-295 Phase 3b · 3c — a glyph's icon square follows the device set: when the record's `iconSize` is
 * still the installed value of its token — an S2 icon step (`{size.icon.<S>}`, the touch set × 1.25) or a
 * control's font line · font (S2 `1lh` · `1em` — the touch font and line) — and no authored font size
 * overrides it, that token's device length (`catalogDeviceLength`), else `undefined`.
 */
export function catalogDeviceGlyphSize(
  visual: Readonly<Record<string, unknown>>,
): string | undefined {
  if (typeof visual.fontSize === "number" && visual.fontSize > 0)
    return undefined;
  const ref = catalogResolvedTokenRef(visual, "iconSize");
  if (!ref || resolveToken(ref as TokenRef) !== visual.iconSize)
    return undefined;
  return catalogDeviceLength(ref);
}

/**
 * ADR-295 Phase 3 — a TextArea's `<textarea>` rows box (`catalogTextAreaInputHeight` — rows × line +
 * the S2 centring padding × 2 + border × 2 = (rows − 1) × line + the control height). The Input's
 * height goes inline as that sum over the device variables when it is still the desktop value.
 * In a field box (the Group draws the padding and border — `textAreaPartRules`) the `<textarea>` is the rows
 * box less them: rows × line, written the same way.
 */
export function catalogDeviceRowsHeightCss(
  style: CSSProperties,
  visual: Readonly<Record<string, unknown>>,
  rows: number,
): void {
  const height = px(style.height);
  const fontSize = Number(visual.fontSize);
  const lineHeight = Number(visual.lineHeight);
  if (
    height === undefined ||
    !Number.isFinite(fontSize) ||
    !Number.isFinite(lineHeight)
  )
    return;
  const name = catalogFontSizeToken(visual);
  const font = name
    ? `var(${catalogTokenVarName(`--${name}`)})`
    : `${fontSize}px`;
  const line =
    name &&
    Math.abs(
      Number(resolveToken(`{typography.${name}--line-height}` as TokenRef)) /
        fontSize -
        lineHeight,
    ) < 1e-4
      ? `var(${catalogTokenVarName(`--${name}--line-height`)})`
      : String(lineHeight);
  if (Math.abs(rows * fontSize * lineHeight - height) < 1e-3) {
    style.height = `calc(${rows} * ${font} * ${line})`;
    return;
  }
  const ref = catalogResolvedTokenRef(visual, "minHeight");
  const size = ref ? SIZE_HEIGHT_REF.exec(ref)?.[1] : undefined;
  const control = ref ? resolveToken(ref as TokenRef) : undefined;
  if (
    !size ||
    typeof control !== "number" ||
    Math.abs((rows - 1) * fontSize * lineHeight + control - height) > 1e-3
  )
    return;
  style.height = `calc(${rows - 1} * ${font} * ${line} + var(${CATALOG_SIZE_HEIGHT_VAR}${size}))`;
}

/**
 * A field's own button (derived `fieldButton`, `<family>-<size>`) whose Button-rule `field-button` block states a
 * square (S2 `inputButton`, `{size.field-button.<S>}`): its width · height go inline as the block's own device
 * variable, over the desktop px the rest value wrote — the Canvas reads the square from the same block's token.
 */
export function catalogFieldButtonSquareCss(
  style: CSSProperties,
  kind: unknown,
): void {
  if (typeof kind !== "string") return;
  const styles =
    activeComponentRulesTable().Button.containerVariants?.["field-button"]?.[
      kind
    ]?.styles;
  const width = styles?.width;
  const height = styles?.height ?? width;
  if (
    typeof width !== "string" ||
    typeof height !== "string" ||
    !width.startsWith("var(") ||
    px(style.width) === undefined ||
    px(style.height) === undefined
  )
    return;
  style.width = width;
  style.height = height;
}
