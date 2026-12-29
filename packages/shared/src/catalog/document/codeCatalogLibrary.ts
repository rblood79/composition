import {
  cellEditorParts,
  tableMenuKinds,
  tableMenuParts,
} from "./tableActionOrigins";
import {
  columnFilterDefinition,
  columnFilterParts,
  columnFilterSlot,
} from "./columnFilterOrigins";
import { eventDayListDefinition } from "./eventCalendarOrigins";
import { eventEditorDefinition } from "./eventEditorOrigins";
import {
  GANTT_EDITOR_DEFINITION,
  GANTT_TABLE_DEFINITION,
} from "./ganttOrigins";
import { manualBoxRule } from "./manualBoxRules";
import { catalogHasSlotContract } from "../racSlotContract";
import { selectionItemTemplates } from "./selectionItemTemplates";
import { withOriginSpacing } from "./originSpacing";
import { LIBRARY_CONTRACT_VERSION } from "./types";
import { addLibraryTokenScale } from "./libraryTokenScale";
import { scalarFitsType } from "./valueType";
import {
  cssVarToTokenRef,
  ICON_SIZE_TOKEN_REF,
  resolveToken,
  ruleSizeLengthRef,
  s2ControlPaddingY,
  type TokenRef,
} from "@composition/rendering";
import { primitiveRegistration } from "../componentCatalog";
import { activeComponentRulesTable } from "../designSystem/active";
import { codeExecutionVocabulary } from "./executionVocabulary";
import { buildCatalogLibrary } from "./library";
import {
  applyManualBox,
  disabledStateRules,
  PROP_KIND_VALUE_TYPE,
  registeredCatalogTypes,
  ruleRootBox,
  ruleTypeDefinition,
} from "./ruleDefinition";
export { PROP_KIND_VALUE_TYPE } from "./ruleDefinition";
import { compileRulePartRules } from "./rulePartRules";
import { CATALOG_DERIVED_VARIANT_PROPS } from "./derivedVariantProps";
import {
  evaluatePaintImage,
  paintAt,
  paintGradientCss,
} from "../rule/rulePaintTree";
import {
  evaluateConditionTree,
  type ConditionSet,
} from "../rule/conditionTree";
import {
  ruleInheritsFontSize,
  ruleInheritsFontWeight,
} from "../rule/inheritedFont";
import {
  originDefinitions,
  originLibraryTemplates,
  originTemplates,
} from "./originLibrarySource";
import type { ComponentRule } from "../../types/catalog-style.types";
import type {
  CatalogLibraryScope,
  LibraryValidationLists,
} from "../scope/libraryScope";
import type {
  CatalogLibrary,
  LibraryDefinition,
  LibraryDefinitionId,
  DefinitionId,
  TemplateId,
  LibraryToken,
  LibraryTokenId,
  LayoutValues,
  PartRule,
  ValueType,
  VisualValues,
} from "./types";

/** Native types whose typed definitions the test entry composes until their catalog port. */
const NATIVE_TEST_ENTRY_TYPES: ReadonlySet<string> = new Set(["frame", "Slot"]);

/** Text leaves with a source-derived visual contract and a shared Canvas text painter. */
export const CODE_CATALOG_SUPPORTED_TYPES = [
  "Text",
  "Heading",
  "Label",
  "Description",
  "Paragraph",
  "FieldError",
] as const;
export type CodeCatalogSupportedType =
  (typeof CODE_CATALOG_SUPPORTED_TYPES)[number];

/**
 * ADR-295 Phase 3b — a rule `iconSize`: px, or the S2 icon step `{size.icon.<S>}` as a token value (the
 * resolver remembers its ref and the DOM writes the device variable — `catalogDeviceGlyphCss`).
 */
function iconValue(
  value: unknown,
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
  block?: object,
): number | ReturnType<typeof sourceToken> {
  // (ADR-295 후속: an S2 `scaled(n)` glyph — an Illustration's 48 · 96 · 160 — is a token use of its length ref.)
  const ref = block ? ruleSizeLengthRef(block, "iconSize") : undefined;
  if (ref) return sourceToken(ref, "iconSize", theme, tokens);
  if (typeof value === "number") return value;
  return sourceToken(value, "iconSize", theme, tokens);
}

/** A size block's length: its relative form's token use (`ruleSizeLengthRef`), else the number. */
function relativeLength(
  block: object,
  key: "paddingX" | "gap",
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
) {
  const ref = ruleSizeLengthRef(block, key);
  return ref
    ? sourceToken(ref, key, theme, tokens)
    : (block as Record<string, number | undefined>)[key];
}

function sourceToken(
  value: unknown,
  field:
    | "color"
    | "fontSize"
    | "radius"
    | "borderWidth"
    | "minHeight"
    | "iconSize"
    | "paddingX"
    | "gap",
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
) {
  if (typeof value !== "string" || !/^\{[\w]+\.[^{}]+\}$/.test(value))
    throw new Error(`CODE_CATALOG_TOKEN_UNSUPPORTED:${field}:${String(value)}`);
  const resolved = resolveToken(value as TokenRef, theme);
  const numeric = field !== "color";
  const normalized = numeric
    ? typeof resolved === "number"
      ? resolved
      : typeof resolved === "string" && /^\d+(?:\.\d+)?px$/.test(resolved)
        ? Number.parseFloat(resolved)
        : NaN
    : resolved;
  if (numeric ? !Number.isFinite(normalized) : typeof normalized !== "string")
    throw new Error(`CODE_CATALOG_TOKEN_UNRESOLVED:${field}:${value}`);
  const id =
    `lib:token:${value.slice(1, -1).replace(/[^A-Za-z0-9_-]/g, "_")}_${theme}` as LibraryTokenId;
  const tokenType = field === "color" ? "color" : "number";
  const current = tokens.get(id);
  if (current && current.value !== normalized)
    throw new Error(`CODE_CATALOG_TOKEN_COLLISION:${id}`);
  tokens.set(id, {
    id,
    tokenType,
    value: normalized,
    source: "spec-token",
    ref: value as `{${string}}`,
  });
  return { kind: "token" as const, tokenId: id };
}

function sourcePixels(value: unknown, theme: "light" | "dark"): number {
  if (typeof value !== "string" || !/^\{[\w]+\.[^{}]+\}$/.test(value))
    throw new Error(`CODE_CATALOG_LENGTH_UNSUPPORTED:${String(value)}`);
  const resolved = resolveToken(value as TokenRef, theme);
  const pixels =
    typeof resolved === "number"
      ? resolved
      : typeof resolved === "string" && /^\d+(?:\.\d+)?px$/.test(resolved)
        ? Number.parseFloat(resolved)
        : NaN;
  if (!Number.isFinite(pixels))
    throw new Error(`CODE_CATALOG_LENGTH_UNRESOLVED:${value}`);
  return pixels;
}

function textDefinition(
  type: CodeCatalogSupportedType,
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): LibraryDefinition {
  const registration = primitiveRegistration(type);
  if (!registration || registration.kind !== "primitive")
    throw new Error(`CODE_CATALOG_REGISTRATION_MISSING:${type}`);
  const props = registration.binding.props.accepts;
  // A Heading also takes its S2 `level` (the heading element — `<h1>`~`<h6>`, no visual), a Text its
  // RAC `elementType` (its HTML tag — `textElementType.ts`, 사용자 결정 2026-11-25).
  const keys = [
    "children",
    "size",
    ...(type === "Heading" ? ["level"] : []),
    ...(type === "Text" ? ["elementType"] : []),
    ...(catalogHasSlotContract(type) ? ["slot"] : []),
  ]
    .sort()
    .join(",");
  if (
    registration.binding.source.kind !== "internal" ||
    registration.binding.source.renderer !== type.toLowerCase() ||
    Object.keys(props).sort().join(",") !== keys ||
    props.children.kind !== "string" ||
    props.size.kind !== "size" ||
    (type === "Heading" && props.level?.kind !== "number") ||
    (type === "Text" && props.elementType?.kind !== "enum")
  )
    throw new Error(`CODE_CATALOG_BINDING_UNSUPPORTED:${type}`);
  const rule = activeComponentRulesTable()[type];
  if (!rule || rule.defaultVariant !== "default" || rule.defaultSize !== "M")
    throw new Error(`CODE_CATALOG_RULE_UNSUPPORTED:${type}`);
  const variant = rule.variants.default;
  const text = variant && paintAt(variant.paint.color);
  if (!variant || !text || typeof variant.textWeight !== "number")
    throw new Error(`CODE_CATALOG_VISUAL_UNSUPPORTED:${type}`);
  const sizes: Record<string, VisualValues> = {};
  for (const [size, values] of Object.entries(rule.sizes)) {
    if (!values.fontSize || !values.lineHeight || !values.borderRadius)
      throw new Error(`CODE_CATALOG_SIZE_UNSUPPORTED:${type}:${size}`);
    sizes[size] = {
      fontSize: sourceToken(values.fontSize, "fontSize", theme, tokens),
      // The old table stores line height in px; the typed Canvas/Rust input is a ratio.
      lineHeight:
        sourcePixels(values.lineHeight, theme) /
        sourcePixels(values.fontSize, theme),
      radius: sourceToken(values.borderRadius, "radius", theme, tokens),
    };
  }
  return {
    id: catalogTypeDefinitionId(type),
    name: type,
    mode: "primitive",
    bindingId: registration.binding.source.renderer,
    accepts: {
      children: props.children.kind,
      size: "string",
      ...(props.level ? { level: "number" as const } : {}),
      ...(props.elementType ? { elementType: "string" as const } : {}),
    },
    // (S2 `Text` · `Heading` — `inheritsFont`: no size of its own (a Text no weight either); the
    //  parent's font reaches it.)
    defaults: ruleInheritsFontSize(rule) ? {} : { size: rule.defaultSize },
    propChoices: { size: Object.keys(sizes) },
    visual: {
      color: sourceToken(text, "color", theme, tokens),
      ...(ruleInheritsFontWeight(rule)
        ? {}
        : { fontWeight: variant.textWeight }),
    },
    propVisualRules: { size: sizes },
    stateRules: {},
    // S2 체크리스트 §9.3: a Heading's words may be a Text child beside a glyph (an AlertDialog's title
    //   — S2 `CenterBaseline`); the Text takes the Heading's type, as a Button's label takes its scale.
    ...(type === "Heading"
      ? {
          partRules: Object.entries(sizes).map(([size, values]): PartRule => ({
            child: { definitionId: catalogTypeDefinitionId("Text") },
            when: { size },
            visual: {
              fontSize: values.fontSize!,
              lineHeight: values.lineHeight!,
              fontWeight: variant.textWeight,
            },
          })),
        }
      : {}),
  };
}

/** Source-derived Button definition shared by the reusable template and both product consumers. */
function buttonDefinition(
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
  type: "Button" | "LinkButton" = "Button",
): LibraryDefinition {
  const registration = primitiveRegistration(type);
  if (
    registration?.kind !== "primitive" ||
    (type === "Button" &&
      (registration.binding.source.kind !== "rac" ||
        registration.binding.source.component !== "Button"))
  )
    throw new Error("CODE_CATALOG_BUTTON_BINDING_UNSUPPORTED");
  const rule = activeComponentRulesTable()[type];
  const accepts: Record<string, ValueType> = {};
  for (const [key, contract] of Object.entries(
    registration.binding.props.accepts,
  )) {
    const valueType = PROP_KIND_VALUE_TYPE[contract.kind];
    if (valueType) accepts[key] = valueType;
  }
  const sizes: Record<string, VisualValues> = {};
  for (const [size, values] of Object.entries(rule.sizes))
    sizes[size] = {
      fontSize: sourceToken(values.fontSize, "fontSize", theme, tokens),
      lineHeight:
        sourcePixels(values.lineHeight, theme) /
        sourcePixels(values.fontSize, theme),
      radius: sourceToken(values.borderRadius, "radius", theme, tokens),
      borderWidth: sourcePixels(values.borderWidth, theme),
      // `sizes.fontWeight` is what the generated CSS emits (`font-weight`) for the button box.
      ...(typeof values.fontWeight === "number"
        ? { fontWeight: values.fontWeight }
        : {}),
      // (A size without a floor writes none — the Button rule has no minWidth since 2026-10-14.)
      ...(values.minWidth !== undefined ? { minWidth: values.minWidth } : {}),
      // ADR-295 Phase 3: the S2 control height (`{size.height.<S>}` — the generated CSS `min-height`).
      ...(values.minHeight !== undefined
        ? {
            minHeight: sourceToken(
              values.minHeight,
              "minHeight",
              theme,
              tokens,
            ),
          }
        : {}),
      // ADR-295 Phase 3c-3: a relative padding · gap (`ofHeight` · `em` — S2 `pill` · `text-to-visual`) is a
      //   token use of its length ref, so the resolver remembers it (the DOM writes the device formula).
      paddingX: relativeLength(values, "paddingX", theme, tokens),
      // ADR-295 Phase 3: the S2 centring padding in the installed control height (desktop = the rule's).
      paddingY: s2ControlPaddingY(values) ?? values.paddingY,
      gap: relativeLength(values, "gap", theme, tokens),
    };
  const variants: Record<string, VisualValues> = {};
  const conditionalRules: NonNullable<
    LibraryDefinition["conditionalRules"]
  >[number][] = [];
  const childPartRules: PartRule[] = buttonChildScaleRules(
    Object.fromEntries(
      Object.entries(sizes).map(([size, values]) => [
        size,
        {
          ...values,
          ...(rule.sizes[size]?.iconSize !== undefined
            ? {
                iconSize: iconValue(
                  rule.sizes[size].iconSize,
                  theme,
                  tokens,
                  rule.sizes[size],
                ),
              }
            : {}),
        },
      ]),
    ),
  );
  // `utilities.css` `.button-base > :is(.react-aria-Icon, .react-aria-Text, .react-aria-Label)
  // { color: inherit }`: the Button's direct Icon / Text / Label children take its text color in
  // every variant, fill style and state (their own rule color is the dark `--fg`).
  const childColor = (
    color: VisualValues[keyof VisualValues],
    when: Record<string, string | boolean>,
    state?: "hover" | "pressed",
  ) => {
    for (const type of ["Icon", "Text", "Label"])
      childPartRules.push({
        child: { definitionId: catalogTypeDefinitionId(type) },
        when,
        ...(state ? { state } : {}),
        visual: { color },
      });
  };
  // ADR-297 Phase 3h: the definition is the variant's condition tree evaluated per resting input —
  //   fill style × static color × disabled (later rules win: the static and the disabled branch come
  //   after the plain one, as in the tree) — and per display state over each. The tree is S2's order
  //   (`Button.tsx`): pressed = the hover stop, disabled colors, the static overlays (`buttonPaint`).
  //   A literal color (a static overlay's `rgba(…)`) stays a literal; a token resolves as before.
  const outline = rule.fillStyleValues?.outline ?? "outline";
  const colorOf = (value: unknown, at: string) => {
    if (typeof value !== "string")
      throw new Error(`CODE_CATALOG_BUTTON_VARIANT_UNSUPPORTED:${at}`);
    return /^\{[\w]+\.[^{}]+\}$/.test(value)
      ? sourceToken(value, "color", theme, tokens)
      : value;
  };
  for (const [variant, { paint }] of Object.entries(rule.variants)) {
    const at = (conditions: ConditionSet, key: string) => ({
      fill: colorOf(
        evaluateConditionTree(paint.backgroundColor, conditions),
        `${variant}:${key}:fill`,
      ),
      color: colorOf(
        evaluateConditionTree(paint.color, conditions),
        `${variant}:${key}:color`,
      ),
      borderColor: colorOf(
        evaluateConditionTree(paint.borderColor, conditions),
        `${variant}:${key}:border`,
      ),
      // ADR-297 후속 ⑥: the gradient over the background (S2 premium · genai) — the Canvas paints it
      //   over the fill (`authoredPaintCanvas.ts`); the DOM leaves it to the sheet (`background-image`).
      ...(paint.backgroundImage === undefined
        ? {}
        : {
            backgroundImage: ((gradient) =>
              gradient ? paintGradientCss(gradient) : "none")(
              evaluatePaintImage(paint.backgroundImage, conditions),
            ),
          }),
    });
    variants[variant] = at({ variant, fillStyle: "fill" }, "rest");
    for (const fillStyle of ["fill", outline] as const)
      for (const staticColor of [undefined, "white", "black"] as const)
        for (const isDisabled of [false, true]) {
          const when: Record<string, string | boolean> = {
            variant,
            fillStyle: fillStyle === outline ? "outline" : "fill",
            ...(staticColor ? { staticColor } : {}),
            ...(isDisabled ? { isDisabled: true } : {}),
          };
          const conditions: ConditionSet = {
            variant,
            fillStyle,
            ...(staticColor ? { staticColor } : {}),
            ...(isDisabled ? { isDisabled: true } : {}),
          };
          const key = JSON.stringify(when);
          const rest = at(conditions, key);
          // (The plain fill rest is the variant's own visual — `propVisualRules.variant`.)
          if (fillStyle !== "fill" || staticColor || isDisabled)
            conditionalRules.push({ when, visual: rest });
          childColor(rest.color, when);
          // (Its overlay is open — the derived `_overlayOpen`: `catalogDerivedRestVisual` turns it on.)
          conditionalRules.push({
            when: { ...when, _overlayOpen: true },
            visual: at({ ...conditions, isExpanded: true }, `${key}:expanded`),
          });
          for (const state of ["hover", "pressed"] as const) {
            const visual = at(
              {
                ...conditions,
                isHovered: true,
                ...(state === "pressed" ? { isPressed: true } : {}),
              },
              `${key}:${state}`,
            );
            conditionalRules.push({ when, state, visual });
            childColor(visual.color, when, state);
          }
        }
  }
  // Compile the same border tree as CSS; the inset depends on that border width.
  const boxAt = (size: string, conditions: ConditionSet): VisualValues => {
    const border = evaluateConditionTree(
      rule.structure?.stateStyles?.borderWidth,
      conditions,
    );
    const borderWidth = Number.parseFloat(String(border));
    if (!Number.isFinite(borderWidth))
      throw new Error("CODE_CATALOG_BUTTON_BORDER_UNSUPPORTED");
    const sized = { ...rule.sizes[size], borderWidth };
    return {
      borderWidth,
      // (ADR-345 2f: a stated length — 0 included — is the box's own; only `center` is centred)
      paddingY: s2ControlPaddingY(sized) ?? sized.paddingY,
    };
  };
  for (const variant of Object.keys(variants))
    for (const fillStyle of ["fill", "outline"])
      for (const size of Object.keys(sizes)) {
        const when = { variant, fillStyle, size };
        conditionalRules.push({ when, visual: boxAt(size, when) });
      }
  // S2 Button is a pill (`sizes` `{radius.full}`); a field's own button keeps its size's corner —
  // the rule's `containerVariants["field-button"]` (the DOM's `[data-field-button]` blocks), turned
  // on by the derived `fieldButton` (`catalogDerivedRestVisual` — never an authored prop).
  const fieldButton = rule.containerVariants?.["field-button"];
  for (const [size, block] of Object.entries(fieldButton ?? {})) {
    const value = block.styles?.["border-radius"] ?? "";
    const cornerRef = cssVarToTokenRef(value);
    const corner = cornerRef?.startsWith("{radius.") ? cornerRef : undefined;
    const px = /^(\d+(?:\.\d+)?)px$/.exec(value)?.[1];
    if (!corner && px === undefined)
      throw new Error(`CODE_CATALOG_BUTTON_FIELD_CORNER_UNSUPPORTED:${size}`);
    // (ADR-295 후속: S2 field buttons draw no border — the block's `border-width`.)
    const borderWidth = block.styles?.["border-width"];
    // (S2 `inputButton`: the `sm` kinds are a `{size.field-button.<S>}` square — the block's width ·
    //  height, `min-*` 0 — as the DOM's `[data-field-button]` block draws it.)
    const squareRef = cssVarToTokenRef(block.styles?.width ?? "");
    const side = squareRef
      ? sourceToken(squareRef, "minHeight", theme, tokens)
      : undefined;
    conditionalRules.push({
      when: { fieldButton: size },
      visual: {
        radius: corner
          ? sourceToken(corner, "radius", theme, tokens)
          : Number(px),
        ...(borderWidth !== undefined
          ? { borderWidth: Number.parseFloat(borderWidth) }
          : {}),
        ...(side !== undefined
          ? { width: side, height: side, minWidth: 0, minHeight: 0 }
          : {}),
      },
    });
  }
  for (const fieldSize of Object.keys(fieldButton ?? {}))
    for (const size of Object.keys(sizes))
      conditionalRules.push({
        when: { fieldButton: fieldSize, size },
        visual: boxAt(size, { fieldButton: fieldSize, size }),
      });
  const defaults: Record<string, string> = {
    variant: rule.defaultVariant ?? "primary",
    size: rule.defaultSize ?? "M",
  };
  for (const key of ["fillStyle", "staticColor", "type"] as const) {
    const value = registration.binding.props.accepts[key]?.default;
    if (typeof value === "string") defaults[key] = value;
  }
  return {
    id: `lib:definition:type-${type}`,
    name: type,
    mode: "primitive",
    bindingId: type.toLowerCase(),
    ruleId: type,
    accepts,
    defaults,
    propChoices: {
      variant: Object.keys(variants),
      size: Object.keys(sizes),
      fillStyle: ["fill", "outline"],
    },
    visual: {},
    // withRuleBox splits the shared root box into typed layout and visual values.
    propVisualRules: { variant: variants, size: sizes },
    conditionalRules: [
      ...conditionalRules,
      ...disabledStateRules(rule, accepts),
    ],
    partRules: childPartRules,
    stateRules: {},
  };
}

/**
 * A button's Icon · Text children take its scale (the old read-time Button → Icon / Text
 * propagation, `buttonIconPx` / `buttonTextMetrics`): the Icon draws at the size's `iconSize`, the
 * label Text at the button's font size and line height — so an icon button keeps the plain
 * button's height. ADR-276: the Button · ToggleButton origins hold their words as a Text{label}
 * child, so both `buttonChildHost` types carry these (the ToggleButton's from its rule sizes).
 */
function buttonChildScaleRules(
  sizes: Readonly<Record<string, VisualValues>>,
): PartRule[] {
  const rules: PartRule[] = [];
  for (const [size, values] of Object.entries(sizes)) {
    if (values.iconSize !== undefined)
      rules.push({
        child: { definitionId: catalogTypeDefinitionId("Icon") },
        when: { size },
        visual: { iconSize: values.iconSize },
      });
    if (values.fontSize !== undefined)
      rules.push({
        child: { definitionId: catalogTypeDefinitionId("Text") },
        when: { size },
        visual: {
          fontSize: values.fontSize,
          ...(values.lineHeight !== undefined
            ? { lineHeight: values.lineHeight }
            : {}),
        },
      });
  }
  return rules;
}

/** ADR-276: a ToggleButton's rule definition with its Icon · Text children's scale (`buttonChildScaleRules`). */
function withButtonChildScale(
  definition: LibraryDefinition,
): LibraryDefinition {
  const sizes = definition.propVisualRules?.size;
  if (!sizes) return definition;
  const own = "partRules" in definition ? (definition.partRules ?? []) : [];
  return {
    ...definition,
    partRules: [...own, ...buttonChildScaleRules(sizes)],
  };
}

/** Shared Lucide glyph contract for Icon and Illustration source registrations. */
function glyphDefinition(
  type: "Icon" | "Illustration",
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): LibraryDefinition {
  const registration = primitiveRegistration(type);
  if (
    registration?.kind !== "primitive" ||
    registration.binding.source.kind !== "internal" ||
    registration.binding.source.renderer !== type.toLowerCase() ||
    registration.binding.skiaPrimitive !== "icon_font"
  )
    throw new Error(`CODE_CATALOG_GLYPH_BINDING_UNSUPPORTED:${type}`);
  const rule = activeComponentRulesTable()[type];
  const color = paintAt(rule.variants.default?.paint.color);
  if (!color) throw new Error(`CODE_CATALOG_GLYPH_COLOR_MISSING:${type}`);
  const sizes: Record<string, VisualValues> = {};
  for (const [size, values] of Object.entries(rule.sizes)) {
    if (values.iconSize === undefined)
      throw new Error(`CODE_CATALOG_GLYPH_SIZE_MISSING:${type}:${size}`);
    sizes[size] = {
      iconSize: iconValue(values.iconSize, theme, tokens, values),
    };
  }
  const accepts: Record<string, ValueType> = {};
  const defaults: Record<string, string | number> = {
    size: rule.defaultSize ?? "M",
  };
  for (const [key, contract] of Object.entries(
    registration.binding.props.accepts,
  )) {
    const valueType = PROP_KIND_VALUE_TYPE[contract.kind];
    if (valueType) accepts[key] = valueType;
    if (
      typeof contract.default === "string" ||
      typeof contract.default === "number"
    )
      defaults[key] = contract.default;
  }
  return {
    id: catalogTypeDefinitionId(type),
    name: type,
    mode: "primitive",
    bindingId: type.toLowerCase(),
    accepts,
    defaults,
    propChoices: { size: Object.keys(sizes) },
    visual: { color: sourceToken(color, "color", theme, tokens) },
    propVisualRules: { size: sizes },
    stateRules: {},
  };
}

/** Parent-owned SelectValue text still has its own graph and Canvas identity. */
function selectValueDefinition(
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): LibraryDefinition {
  const registration = primitiveRegistration("SelectValue");
  if (
    registration?.kind !== "primitive" ||
    registration.binding.source.kind !== "internal" ||
    registration.binding.source.renderer !== "selectvalue"
  )
    throw new Error("CODE_CATALOG_SELECT_VALUE_BINDING_UNSUPPORTED");
  const rule = activeComponentRulesTable().SelectValue;
  const text = paintAt(rule.variants.default?.paint.color);
  if (!text) throw new Error("CODE_CATALOG_SELECT_VALUE_COLOR_MISSING");
  const sizes: Record<string, VisualValues> = {};
  for (const [size, values] of Object.entries(rule.sizes))
    sizes[size] = {
      fontSize: sourceToken(values.fontSize, "fontSize", theme, tokens),
      height: values.height,
    };
  return {
    id: catalogTypeDefinitionId("SelectValue"),
    name: "SelectValue",
    mode: "primitive",
    bindingId: "selectvalue",
    accepts: { children: "string", placeholder: "string", size: "string" },
    defaults: { children: "", placeholder: "", size: rule.defaultSize ?? "M" },
    propChoices: { size: Object.keys(sizes) },
    visual: { color: sourceToken(text, "color", theme, tokens) },
    propVisualRules: { size: sizes },
    stateRules: {},
  };
}

/**
 * The rule's layout box (`ruleRootBox`) on a hand-derived type definition that declares none:
 * every registered type reads its layout declaration from the same catalog rule.
 */
/**
 * Types that take a named slot (ADR-256 Decision 4): RAC's slot of the parent context they render
 * in (`Text slot="label"` in a ListBoxItem, `Button slot="increment"` in a NumberField, `Heading
 * slot="title"` in a Dialog), and the S2 item roles the stylesheets read (`Icon slot="icon"` …).
 * The value type `slot` keeps unset · a name · the explicit detach (`false`) apart.
 */
const ITEM_SLOT_CHILD_TYPES: ReadonlySet<string> = new Set([
  "Text",
  "Heading",
  "Description",
  "Icon",
  "Avatar",
  "Button",
  "ActionButton",
  "Link",
  "LinkButton",
  "Slider",
  "RangeSlider",
  "ActionBar",
  // (ADR-256 Phase 5f: a collection item's selection checkbox — `Checkbox slot="selection"`.)
  "Checkbox",
  "SegmentedControl",
  "SegmentedControlItem",
  "SelectBoxGroup",
]);

function withSlotContract(input: LibraryDefinition): LibraryDefinition {
  return ITEM_SLOT_CHILD_TYPES.has(input.name) ||
    catalogHasSlotContract(input.name)
    ? { ...input, accepts: { ...input.accepts, slot: "slot" as const } }
    : input;
}

function withRuleBox(
  input: LibraryDefinition,
  theme: "light" | "dark" = "light",
  tokens: Map<LibraryTokenId, LibraryToken> = new Map(),
): LibraryDefinition {
  const definition = withSlotContract(input);
  const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)[
    definition.name
  ];
  if (!rule || definition.mode === "composite") return definition;
  const box = ruleRootBox(definition.name, rule);
  const width = definition.visual.width ?? box.visual.width;
  // Only copy a declared root height. A size-derived default would pin hand-derived Icons
  // to M's height and override the owning field/button's icon size.
  const rootHeight = (rule.containerStyles ?? rule.structure?.containerStyles)
    ?.height;
  const height =
    definition.visual.height ??
    (rootHeight == null ? undefined : box.visual.height);
  const next: {
    -readonly [K in keyof LibraryDefinition]: LibraryDefinition[K];
  } = {
    ...definition,
    layout: definition.layout ?? (box.layout as LayoutValues),
    visual: {
      ...definition.visual,
      ...(width === undefined ? {} : { width }),
      ...(height === undefined ? {} : { height }),
    },
  };
  // Manual stylesheet box facts (idempotent over `ruleTypeDefinition`'s own application).
  const layout: Record<string, string> = { ...next.layout };
  const visual: Record<string, VisualValues[keyof VisualValues]> = {
    ...next.visual,
  };
  const sizes: Record<string, VisualValues> = {
    ...("propVisualRules" in next ? next.propVisualRules?.size : undefined),
  };
  applyManualBox(definition.name, next, layout, visual, sizes, theme, tokens);
  next.layout = layout as LayoutValues;
  next.visual = visual as VisualValues;
  if ("propVisualRules" in next && next.propVisualRules?.size)
    next.propVisualRules = { ...next.propVisualRules, size: sizes };
  return next;
}

/**
 * Part rules of every rule-backed definition, compiled from its rule's child-selector declarations
 * (`compileRulePartRules`) onto the library's child definitions. Per-size values follow the
 * owner's size choice; an owner without one keeps its default size. A part color authored as a
 * catalog token (`{color.neutral-subdued}` — a crumb label's Link color) resolves in the library's
 * theme like every definition's own paint.
 */
function withRuleParts(
  definitions: readonly LibraryDefinition[],
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): LibraryDefinition[] {
  const byId = new Map(
    definitions.map((definition) => [definition.id, definition]),
  );
  const typeId = (type: string): LibraryDefinitionId | undefined => {
    const id = catalogTypeDefinitionId(type);
    return byId.has(id) ? id : undefined;
  };
  const choicesOf = (childType: string, prop: string) => {
    const id = typeId(childType);
    const choices = id ? byId.get(id)?.propChoices?.[prop] : undefined;
    return choices?.map(String);
  };
  return definitions.map((definition) => {
    const ruleId =
      definition.ruleId ??
      (definition.name === "Label" ? "Label" : undefined) ??
      // (A rule-less part with a manual sheet's part rules — `CalendarMonth`, 2026-11-18.)
      (manualBoxRule(definition.name)?.parts?.length
        ? definition.name
        : undefined);
    if (definition.mode === "composite" || !ruleId) return definition;
    const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)[
      ruleId
    ];
    const sized = !!definition.propChoices?.size;
    const partRules: PartRule[] = compileRulePartRules(
      ruleId,
      choicesOf,
    ).flatMap((part): PartRule[] => {
      const child = typeId(part.childType);
      const via = part.via ? typeId(part.via) : undefined;
      if (!child || (part.via && !via)) return [];
      if (part.size && !sized && part.size !== rule?.defaultSize) return [];
      // A size the owner does not offer (a DOM style rule with more sizes — TextArea ← TextField).
      if (
        part.size &&
        sized &&
        !definition.propChoices!.size!.includes(part.size)
      )
        return [];
      const ownerAccepts = definition.accepts;
      // (A boolean axis's attribute value — `[data-quiet="true"]` — is the owner's boolean prop.)
      const ownerProps = Object.fromEntries(
        Object.entries(part.ownerProps ?? {}).map(([prop, value]) => [
          prop,
          (ownerAccepts[prop] === "boolean" || prop === "isEmpty") &&
          (value === "true" || value === "false")
            ? value === "true"
            : value,
        ]),
      );
      if (
        Object.entries(ownerProps).some(
          ([prop, value]) =>
            // (A derived condition prop — a Button's `fieldButton` — has no accept.)
            !CATALOG_DERIVED_VARIANT_PROPS.has(prop) &&
            !scalarFitsType(
              value,
              prop === "isEmpty" ? "boolean" : ownerAccepts[prop],
            ),
        )
      )
        return [];
      const when = {
        ...(part.size && sized ? { size: part.size } : {}),
        ...ownerProps,
      };
      const viaAccepts = via ? byId.get(via)!.accepts : {};
      if (
        Object.entries(part.viaProps ?? {}).some(
          ([prop, value]) => !scalarFitsType(value, viaAccepts[prop]),
        )
      )
        return [];
      const accepts = byId.get(child)!.accepts;
      if (
        Object.entries(part.childProps ?? {}).some(
          ([prop, value]) =>
            // (A derived condition prop — a notification Badge's digits — has no accept.)
            !CATALOG_DERIVED_VARIANT_PROPS.has(prop) &&
            !scalarFitsType(value, accepts[prop]),
        )
      )
        return [];
      return [
        {
          child: {
            definitionId: child,
            ...(part.childProps ? { props: part.childProps } : {}),
            ...(via ? { via } : {}),
            ...(via && part.viaProps ? { viaProps: part.viaProps } : {}),
          },
          ...(Object.keys(when).length ? { when } : {}),
          ...(Object.keys(part.layout).length
            ? { layout: part.layout as LayoutValues }
            : {}),
          // ADR-295 Phase 3c-3b: a margin's length ref (a SearchField glyph's · a field button's start) is a
          //   token value beside its px.
          ...(part.layoutRefs
            ? {
                layoutTokens: Object.fromEntries(
                  Object.entries(part.layoutRefs).map(([key, ref]) => [
                    key,
                    sourceToken(ref, "gap", theme, tokens),
                  ]),
                ),
              }
            : {}),
          ...(Object.keys(part.visual).length
            ? {
                visual: {
                  ...part.visual,
                  ...(typeof part.visual.color === "string" &&
                  /^\{color\.[^{}]+\}$/.test(part.visual.color)
                    ? {
                        color: sourceToken(
                          part.visual.color,
                          "color",
                          theme,
                          tokens,
                        ),
                      }
                    : {}),
                  // (A gap's length ref — a Tag's glyph gap — is a token value, as a radius's is.)
                  ...(typeof part.visual.gap === "string" &&
                  /^\{length\.[^{}]+\}$/.test(part.visual.gap)
                    ? {
                        gap: sourceToken(part.visual.gap, "gap", theme, tokens),
                      }
                    : {}),
                  // A radius step (`{radius.lg}` — S2 SegmentedControl's indicator) is a token value: the
                  //   theme's Radius scale reaches the part as it does the rule's own corner.
                  // (A length ref — an ActionButton badge's pill, half its S2 sizing height — too.)
                  ...(typeof part.visual.radius === "string" &&
                  /^\{(radius|length)\.[^{}]+\}$/.test(part.visual.radius)
                    ? {
                        radius: sourceToken(
                          part.visual.radius,
                          "radius",
                          theme,
                          tokens,
                        ),
                      }
                    : {}),
                  // A border width step (`{border.width.thick}` — S2 SegmentedControl's indicator) is a
                  //   token value: the theme's border axis (ADR-227) reaches the part as the DOM's variable.
                  //   (A raw token string is not a width — the Canvas would fall back to the thin default.)
                  ...(typeof part.visual.borderWidth === "string" &&
                  /^\{border\.width\.[^{}]+\}$/.test(part.visual.borderWidth)
                    ? {
                        borderWidth: sourceToken(
                          part.visual.borderWidth,
                          "borderWidth",
                          theme,
                          tokens,
                        ),
                      }
                    : {}),
                  // ADR-295 Phase 2: a typography token size (`compileDeclarations`) is a token value
                  ...(typeof part.visual.fontSize === "string" &&
                  /^\{typography\.[^{}]+\}$/.test(part.visual.fontSize)
                    ? {
                        fontSize: sourceToken(
                          part.visual.fontSize,
                          "fontSize",
                          theme,
                          tokens,
                        ),
                      }
                    : {}),
                  // ADR-295 Phase 3: an S2 control height (`compileDeclarations`) is a token value
                  //   (Phase 3c: as is an icon side of a font's line · font — S2 `1lh` · `1em`).
                  ...Object.fromEntries(
                    (["width", "height", "minHeight", "iconSize"] as const)
                      .filter(
                        (key) =>
                          typeof part.visual[key] === "string" &&
                          (/^\{size\.[^{}]+\}$/.test(
                            part.visual[key] as string,
                          ) ||
                            (key !== "minHeight" &&
                              ICON_SIZE_TOKEN_REF.test(
                                part.visual[key] as string,
                              ))),
                      )
                      .map((key) => [
                        key,
                        sourceToken(
                          part.visual[key],
                          "minHeight",
                          theme,
                          tokens,
                        ),
                      ]),
                  ),
                  // ADR-295 Phase 3c-3: a relative gap · padding side (`{length.…}` — S2 `text-to-control`, a field
                  //   button's room) is a token value.
                  //   (ADR-295 후속: as is a fixed S2 sizing number — `scaled(n)` side · minimum.)
                  ...Object.fromEntries(
                    (
                      [
                        "gap",
                        "paddingLeft",
                        "paddingRight",
                        // (S2 Disclosure trigger's `centerPadding()` — (height − 1lh) / 2.)
                        "paddingTop",
                        "paddingBottom",
                        "paddingX",
                        "paddingY",
                        "width",
                        "height",
                        "minWidth",
                        "minHeight",
                        // (A ui-icon's side — S2 Breadcrumbs' Chevron M `10 × --s2-scale`.)
                        "iconSize",
                      ] as const
                    )
                      .filter(
                        (key) =>
                          typeof part.visual[key] === "string" &&
                          /^\{length\.[^{}]+\}$/.test(
                            part.visual[key] as string,
                          ),
                      )
                      .map((key) => [
                        key,
                        sourceToken(part.visual[key], "gap", theme, tokens),
                      ]),
                  ),
                } as VisualValues,
              }
            : {}),
        },
      ];
    });
    // A definition's own part rules (Button children's inherited color) precede the compiled ones.
    const own = "partRules" in definition ? (definition.partRules ?? []) : [];
    return partRules.length
      ? { ...definition, partRules: [...own, ...partRules] }
      : definition;
  });
}

export function catalogTypeDefinitionId(type: string): LibraryDefinitionId {
  if (["Label", "Description", "Paragraph", "FieldError"].includes(type))
    return `lib:definition:type-${type}`;
  return (CODE_CATALOG_SUPPORTED_TYPES as readonly string[]).includes(type)
    ? `lib:definition:${type.toLowerCase()}`
    : `lib:definition:type-${type}`;
}

/**
 * ADR-248 Phase 3 — accepts-only definition for a registered component type used by a reusable
 * origin template. Accepts come from the `componentCatalog` primitive binding (`string-array` and
 * `items-manager` as structured slots); `binding` and unregistered types accept nothing.
 * Visual/state values are not derived here (Text/Heading keep `textDefinition`).
 */
export function catalogTypeDefinition(type: string): LibraryDefinition {
  return withRuleBox(handOrRuleDefinition(type));
}
function handOrRuleDefinition(type: string): LibraryDefinition {
  if (type === "Button" || type === "LinkButton")
    return buttonDefinition(
      "light",
      new Map<LibraryTokenId, LibraryToken>(),
      type,
    );
  if (type === "Icon" || type === "Illustration")
    return glyphDefinition(
      type,
      "light",
      new Map<LibraryTokenId, LibraryToken>(),
    );
  // Supported text leaves keep their source-derived definition (accepts + visual).
  if ((CODE_CATALOG_SUPPORTED_TYPES as readonly string[]).includes(type))
    return textDefinition(
      type as CodeCatalogSupportedType,
      "light",
      new Map<LibraryTokenId, LibraryToken>(),
    );
  if (type === "SelectValue")
    return selectValueDefinition(
      "light",
      new Map<LibraryTokenId, LibraryToken>(),
    );
  // Every other registered type: registration props contract + D3 rule (`ruleDefinition.ts`).
  const definition = ruleTypeDefinition(
    type,
    "light",
    new Map<LibraryTokenId, LibraryToken>(),
  );
  return type === "ToggleButton" || type === "ActionButton"
    ? withButtonChildScale(definition)
    : definition;
}

/** Read-only code-derived definitions. Native fixture composition belongs to the test entry. */
export async function buildCodeCatalogLibrary(
  theme: "light" | "dark" = "light",
): Promise<CatalogLibrary> {
  return catalogLibraryFromInputs(codeCatalogLibraryInputs(theme));
}

/** What the code library is made of — read synchronously from the active set and installed maps. */
export interface CodeCatalogLibraryInputs {
  readonly theme: "light" | "dark";
  readonly sourceDefinitions: LibraryDefinition[];
  readonly templates: ReturnType<typeof selectionItemTemplates>;
  readonly tokens: Map<LibraryTokenId, LibraryToken>;
  readonly bindingIds: string[];
  readonly execution: ReturnType<typeof codeExecutionVocabulary>;
  readonly rules: Record<string, ComponentRule>;
}

/**
 * ADR-353 — a scoped read: the library holds `scope`'s definitions · templates only, and is
 * validated against the whole lists (Decision 4). `lists.tokens` is the whole token list of the
 * set being read, in its full-install order (Decision 7 — a scoped read adds no token of its own);
 * the binding ids and the execution vocabulary are the default set's (the same for every set).
 */
export interface ScopedLibraryRead {
  readonly scope: CatalogLibraryScope;
  readonly lists: LibraryValidationLists;
}

/**
 * The synchronous part of `buildCodeCatalogLibrary` (ADR-345): every read of the rule table and of
 * the token maps happens here, so a set's library can be read under that set's values in one turn
 * (`designSystem/library.ts` — nothing else runs between the switch and its restore).
 *
 * With `scoped` (ADR-353) only the scope's definitions are made — the loops below run over the
 * scope, not over every registered type — and the templates are cut to the scope's.
 */
export function codeCatalogLibraryInputs(
  theme: "light" | "dark" = "light",
  scoped?: ScopedLibraryRead,
): CodeCatalogLibraryInputs {
  const inScope = (id: string) =>
    !scoped || scoped.scope.definitions.has(id as LibraryDefinitionId);
  let templates = originLibraryTemplates();
  const tokens = new Map<LibraryTokenId, LibraryToken>();
  const textDefinitions = CODE_CATALOG_SUPPORTED_TYPES.filter((type) =>
    inScope(catalogTypeDefinitionId(type)),
  ).map((type) => textDefinition(type, theme, tokens));
  // Reusable origins: typed composite definitions/templates (generated source of truth), and a
  // typed definition for every registered type (registration contract + D3 rule). The native
  // Frame/Group/Slot definitions are composed by the test entry until their catalog port.
  // (ADR-353 — a scoped read names its types itself: no walk over every registration and rule)
  const typeNames = scoped
    ? new Set(
        [...scoped.scope.definitions]
          .filter((id) => id.startsWith("lib:definition:type-"))
          .map((id) => id.slice("lib:definition:type-".length)),
      )
    : new Set([
        ...originTemplates()
          .map((template) => template.definitionId)
          .filter((id) => id.startsWith("lib:definition:type-"))
          .map((id) => id.slice("lib:definition:type-".length)),
        ...registeredCatalogTypes().filter(
          (type) => !NATIVE_TEST_ENTRY_TYPES.has(type),
        ),
      ]);
  const typeDefinitions = [...typeNames]
    .map((type) => catalogTypeDefinitionId(type))
    // (a text leaf out of the scope is not made by the rule path either — it has its own above)
    .filter((id) => id.startsWith("lib:definition:type-") && inScope(id))
    .filter((id) => !textDefinitions.some((definition) => definition.id === id))
    .sort()
    .map((id) => {
      const type = id.slice("lib:definition:type-".length);
      return type === "Button" || type === "LinkButton"
        ? buttonDefinition(theme, tokens, type)
        : type === "SelectValue"
          ? selectValueDefinition(theme, tokens)
          : type === "Icon" || type === "Illustration"
            ? glyphDefinition(type, theme, tokens)
            : type === "ToggleButton" || type === "ActionButton"
              ? withButtonChildScale(ruleTypeDefinition(type, theme, tokens))
              : ruleTypeDefinition(type, theme, tokens);
    });
  const sourceDefinitions = withRuleParts(
    [
      ...textDefinitions.map((definition) =>
        withRuleBox(definition, theme, tokens),
      ),
      ...typeDefinitions.map((definition) =>
        withRuleBox(definition, theme, tokens),
      ),
      ...[
        ...originDefinitions(),
        GANTT_TABLE_DEFINITION,
        GANTT_EDITOR_DEFINITION,
        eventEditorDefinition,
        eventDayListDefinition,
        columnFilterDefinition,
      ]
        .filter((definition) => inScope(definition.id))
        .map(withSlotContract),
    ],
    theme,
    tokens,
  );
  const definitionNames = new Map<DefinitionId, string>(
    sourceDefinitions.map((d) => [d.id, d.name]),
  );
  const templateMap = new Map<TemplateId, (typeof templates)[number]>(
    templates.map((template) => [template.id, template]),
  );
  for (const part of columnFilterParts) templateMap.set(part.id, part);
  for (const id of [
    "lib:template:component-table",
    "lib:template:component-gantt",
  ] as const) {
    // (ADR-353 — a document without a Table · Gantt holds neither host: nothing to hang the parts on)
    const host = templateMap.get(id);
    if (!host) continue;
    const slot = columnFilterSlot(id);
    templateMap.set(slot.id, slot);
    const menus = tableMenuKinds.map((kind) => {
      const parts = tableMenuParts(id, kind);
      for (const part of parts) templateMap.set(part.id, part);
      return parts[0]!.id;
    });
    const cell = cellEditorParts(id);
    for (const part of cell) templateMap.set(part.id, part);
    templateMap.set(id, {
      ...host,
      children: [...host.children, slot.id, ...menus, cell[0]!.id],
    });
  }
  for (const definition of originDefinitions()) {
    // (out of the scope: its tree's definition names are not all here — and its templates are cut)
    if (!inScope(definition.id)) continue;
    if (!catalogHasSlotContract(definition.name) || !definition.templateRootId)
      continue;
    const root = templateMap.get(definition.templateRootId);
    if (!root || definitionNames.get(root.definitionId) === definition.name)
      continue;
    const pending = [...root.children];
    while (pending.length) {
      const template = templateMap.get(pending.shift()!);
      if (!template) continue;
      if (definitionNames.get(template.definitionId) === definition.name) {
        templateMap.set(template.id, {
          ...template,
          props: { ...template.props, slot: "{slot}" },
        });
        break;
      }
      pending.push(...template.children);
    }
  }
  templates = scoped
    ? withOriginSpacing(
        [...templateMap.values()].filter((template) =>
          scoped.scope.templates.has(template.id),
        ),
        theme,
        new Set(sourceDefinitions.map((definition) => definition.name)),
      )
    : withOriginSpacing([...templateMap.values()], theme);
  const bindingIds = scoped
    ? [...scoped.lists.bindingIds]
    : [
        ...new Set(
          sourceDefinitions.flatMap((definition) =>
            definition.bindingId ? [definition.bindingId] : [],
          ),
        ),
      ];
  const rules: Record<string, ComponentRule> = {};
  for (const definition of sourceDefinitions)
    if (definition.ruleId)
      rules[definition.ruleId] = (
        activeComponentRulesTable() as Record<string, ComponentRule>
      )[definition.ruleId];
  // (ADR-353 — the rows the scope's code reads by a constant name: declared, held with the scope)
  for (const ruleId of scoped?.scope.rules ?? []) {
    const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)[
      ruleId
    ];
    if (rule) rules[ruleId] ??= rule;
  }
  // ADR-298 D2: the theme-agnostic scale node values reference (after the rule tokens).
  addLibraryTokenScale(tokens, theme);
  if (scoped)
    return {
      theme,
      sourceDefinitions,
      templates,
      tokens: scopedTokens(tokens, scoped.lists.tokens),
      bindingIds,
      execution: {
        triggerIds: [...scoped.lists.triggerIds],
        capabilityIds: [...scoped.lists.capabilityIds],
        actionOpCodes: [...scoped.lists.actionOpCodes],
      },
      rules,
    };
  const execution = codeExecutionVocabulary();
  return {
    theme,
    sourceDefinitions,
    templates,
    tokens,
    bindingIds,
    execution,
    rules,
  };
}

/**
 * ADR-353 Decision 7 — a scoped read's tokens are the set's whole list, in its order: the tokens
 * the scope's definitions made must already be in it with the same content (a list of another set
 * · another theme is refused here — the load goes back to the whole library).
 */
function scopedTokens(
  made: ReadonlyMap<LibraryTokenId, LibraryToken>,
  whole: readonly LibraryToken[],
): Map<LibraryTokenId, LibraryToken> {
  const tokens = new Map(whole.map((token) => [token.id, token]));
  for (const [id, token] of made) {
    const listed = tokens.get(id);
    if (
      !listed ||
      listed.value !== token.value ||
      listed.tokenType !== token.tokenType ||
      listed.ref !== token.ref
    )
      throw new Error(`CODE_CATALOG_SCOPE_TOKEN:${id}`);
  }
  return tokens;
}

/** The library of `inputs` — its revision is the digest of what it holds. */
export async function catalogLibraryFromInputs(
  inputs: CodeCatalogLibraryInputs,
): Promise<CatalogLibrary> {
  const {
    theme,
    sourceDefinitions,
    templates,
    tokens,
    bindingIds,
    execution,
    rules,
  } = inputs;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      JSON.stringify({
        contractVersion: LIBRARY_CONTRACT_VERSION,
        theme,
        definitions: sourceDefinitions,
        templates,
        tokens: [...tokens.values()],
        bindingIds,
        execution,
        rules,
      }),
    ),
  );
  const revision = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return buildCatalogLibrary({
    contractVersion: LIBRARY_CONTRACT_VERSION,
    revision,
    bindingIds,
    ...execution,
    definitions: sourceDefinitions,
    templates,
    tokens: [...tokens.values()],
    rules,
  });
}
