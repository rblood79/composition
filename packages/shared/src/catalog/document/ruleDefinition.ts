import { catalogSizeRuleValue } from "./avatarSizeValue";
import { catalogCompositionUsesVariantPaint } from "../rule/compositionPaint";
import {
  catalogLabeledValueFits,
  catalogLabeledFormatFits,
} from "./labeledValue";
import { isRacColorString } from "./colorValue";
import { catalogNumberFormatFits } from "./numberFormatValue";
import { catalogNumberRangeFits } from "./numberRangeValue";
import { catalogValidationRulesFit } from "./validationRules";
import { catalogUnavailableDatesFit } from "./unavailableDates";
import { catalogFilterPresetsFit, catalogFilterQueryFits } from "./filterQuery";
import { catalogCalendarDurationFits, scalarFitsType } from "./valueType";
import { catalogChartLayersFit } from "./chartLayersValue";
import { catalogChartTooltipFieldsFit } from "./chartTooltipFieldsValue";
import {
  resolveToken,
  ruleSizeLengthRef,
  type LayoutToken,
  type TokenRef,
} from "@composition/rendering";
import { componentTypeSet } from "../../domain/componentTraits";
import {
  primitiveRegistration,
  primitiveRegistrationTypes,
} from "../componentCatalog";
import {
  catalogCompositionOwnsContainerBox,
  resolveCatalogRuleCanvasBox,
} from "../resolvers/resolveCatalogRuleCanvasBox";
import { manualBoxRule } from "./manualBoxRules";
import {
  CATALOG_DERIVED_VARIANT_PROPS,
  catalogContainerVariantRootRules,
} from "./rulePartRules";
import { RULE_TYPE_PROP_CONTRACTS } from "./itemLinks";
import { activeComponentRulesTable } from "../designSystem/active";
import { evaluateConditionTree } from "../rule/conditionTree";
import { ruleInheritsFontWeight } from "../rule/inheritedFont";
import { paintAt } from "../rule/rulePaintTree";
import type { InspectorFieldKind } from "../types";
import type {
  ComponentRule,
  ComponentRuleSize,
} from "../../types/catalog-style.types";
import type {
  ConditionalRule,
  LayoutField,
  LayoutValues,
  LibraryDefinition,
  LibraryDefinitionId,
  LibraryToken,
  LibraryTokenId,
  AuthoredValue,
  Scalar,
  ValueType,
  VisualValues,
} from "./types";

/**
 * ADR-248 Phase 3 — typed library definition derived from a registered component type: the
 * `componentCatalog` primitive binding (props contract) and its `COMPONENT_RULES_TABLE` rule.
 *
 * The rule itself stays the D3 source (`ruleId`): variant/state paint and sub-part structure are
 * read by the binding executors from `CatalogLibrary.rules`. What layout needs from the rule is
 * declared here as typed values, following the generated CSS for the rule's root box
 * (`CSSGenerator` base/container/size emission), so the Rust input and the class CSS read the
 * same declarations.
 */

/**
 * Value type of a registered prop contract. `string-array` and `items-manager` carry structured
 * values (Phase 4b); `binding` (data binding) has no typed prop slot.
 */
export const PROP_KIND_VALUE_TYPE: Readonly<
  Partial<Record<InspectorFieldKind, ValueType>>
> = {
  boolean: "boolean",
  number: "number",
  enum: "string",
  string: "string",
  icon: "string",
  variant: "string",
  size: "string",
  "avatar-size": "avatarSize",
  "avatar-group-size": "avatarGroupSize",
  fillStyle: "string",
  "string-array": "string[]",
  "items-manager": "items",
  "column-size": "columnSize",
  "column-static-size": "columnStaticSize",
  "calendar-duration": "calendarDuration",
  "rac-color": "racColor",
  color: "string",
  "named-color": "string",
  "number-format": "numberFormat",
  "labeled-value": "labeledValue",
  "labeled-format": "labeledFormat",
  "selection-count": "selectionCount",
  "selection-keys": "selectionKeys",
  "selection-value": "selectionValue",
  date: "string",
  time: "string",
  "date-range": "dateRange",
  "date-list": "calendarValue",
  "auto-focus": "autoFocus",
  "number-range": "numberRange",
  "validation-rules": "validationRules",
  "unavailable-dates": "unavailableDates",
  "filter-query": "filterQuery",
  "filter-presets": "filterPresets",
  "chart-layers": "chartLayers",
  "chart-tooltip-fields": "chartTooltipFields",
  "asset-ref": "assetRef",
};

/** A registered prop default that fits its typed slot (structured kinds: an array of that shape). */
function propDefaultMatches(value: unknown, type: ValueType): boolean {
  if (type === "labeledValue") return catalogLabeledValueFits(value);
  if (type === "labeledFormat") return catalogLabeledFormatFits(value);
  if (["slot", "avatarSize", "avatarGroupSize"].includes(type))
    return scalarFitsType(value, type);
  if (type === "calendarDuration") return catalogCalendarDurationFits(value);
  if (type === "numberFormat") return catalogNumberFormatFits(value);
  if (type === "numberRange") return catalogNumberRangeFits(value);
  if (type === "validationRules") return catalogValidationRulesFit(value);
  if (type === "unavailableDates") return catalogUnavailableDatesFit(value);
  if (type === "filterQuery") return catalogFilterQueryFits(value);
  if (type === "filterPresets") return catalogFilterPresetsFit(value);
  if (type === "chartLayers") return catalogChartLayersFit(value);
  if (type === "chartTooltipFields") return catalogChartTooltipFieldsFit(value);
  if (type === "racColor") return isRacColorString(value);
  if (type === "string[]")
    return (
      Array.isArray(value) && value.every((item) => typeof item === "string")
    );
  if (type === "items")
    return (
      Array.isArray(value) &&
      value.every(
        (item) =>
          !!item &&
          typeof item === "object" &&
          !Array.isArray(item) &&
          Object.values(item).every((cell) =>
            ["string", "number", "boolean"].includes(typeof cell),
          ),
      )
    );
  return typeof value === type;
}

/** `{token}` / number / `Npx` → px number; anything else (auto, %, var) → undefined. */
function pixels(value: unknown, theme: "light" | "dark"): number | undefined {
  if (typeof value === "number")
    return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string") return undefined;
  if (/^\{[\w]+\.[^{}]+\}$/.test(value))
    return pixels(resolveToken(value as TokenRef, theme), theme);
  const match = /^(-?\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match ? Number(match[1]) : undefined;
}

/** Theme token use for a `{token}` source value, else the resolved px number. */
function lengthValue(
  value: unknown,
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): VisualValues[keyof VisualValues] | undefined {
  const resolved = pixels(value, theme);
  if (resolved === undefined) return undefined;
  if (typeof value !== "string" || !value.startsWith("{")) return resolved;
  const id =
    `lib:token:${value.slice(1, -1).replace(/[^A-Za-z0-9_-]/g, "_")}_${theme}` as LibraryTokenId;
  const current = tokens.get(id);
  if (current && current.value !== resolved)
    throw new Error(`CODE_CATALOG_TOKEN_COLLISION:${id}`);
  tokens.set(id, {
    id,
    tokenType: "number",
    value: resolved,
    source: "spec-token",
    ref: value as `{${string}}`,
  });
  return { kind: "token", tokenId: id };
}

export interface RootBox {
  layout: Record<string, string>;
  visual: Record<string, Scalar>;
  skipBorderRadius: boolean;
  /** Root border width at a size (px), or undefined for no border. */
  borderAt(sizeName: string | undefined): number | undefined;
}

/**
 * Rules whose root border the manual stylesheet removes over the generated one (the visible line
 * is the background): `Separator.css` `border: none` for both orientations.
 */
const MANUAL_BORDERLESS_RULES: ReadonlySet<string> = new Set(["Separator"]);

/** Rules drawn as a circle whose diameter is the size's `height` (`renderAvatar` · ProgressCircle). */
const CIRCLE_LEAF_RULES: ReadonlySet<string> = new Set([
  "Avatar",
  "ProgressCircle",
]);

const BOX_LAYOUT_KEYS: ReadonlySet<string> = new Set<LayoutField>([
  "contain",
  "containIntrinsicWidth",
  "display",
  "flexGrow",
  "flexShrink",
  "alignSelf",
  "justifySelf",
  "flexDirection",
  "alignItems",
  "justifyContent",
  "flexWrap",
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridTemplateAreas",
  "maxWidth",
  "maxHeight",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  // CSS `vertical-align` of an inline-level root (Button `middle`): the engine's line box reads it.
  "verticalAlign",
]);

/**
 * ADR-295 후속 — a box side the rule states as a length ref (a container `width` · `height` of
 * `scaledLengthRef(n)` — S2 `size(n)`) is a token use of the ref: the Canvas reads its px, the resolver
 * remembers it and the DOM writes the device formula.
 */
function withLengthTokens(
  visual: Record<string, VisualValues[keyof VisualValues]>,
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): void {
  for (const [key, value] of Object.entries(visual))
    if (typeof value === "string" && /^\{length\.[^{}]+\}$/.test(value))
      visual[key] = lengthValue(value, theme, tokens)!;
}

/** Each length ref in a declaration (`{length.…}`) → its desktop px (`resolveToken`). */
function withLengthPixels(value: string): string {
  return value.replace(/\{length\.[^{}]+\}/g, (ref) => {
    const px = resolveToken(ref as TokenRef);
    return typeof px === "number" ? `${px}px` : ref;
  });
}

/** A length ref (`{length.…}` — an S2 sizing number's `scaledLengthRef`). */
function lengthRef(value: unknown): value is string {
  return typeof value === "string" && /^\{length\.[^{}]+\}$/.test(value);
}

/** `12` / `"12px"` → 12; other values (auto, %, var) → undefined. */
function boxPixels(value: string | number | undefined): number | undefined {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return undefined;
  const match = /^(-?\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match ? Number(match[1]) : undefined;
}

/**
 * Typed split of a rule's Canvas box (`resolveCatalogRuleCanvasBox`): container declarations as
 * `layout`, box metrics as `visual` (the box model's fields). The legacy border axis is not read
 * here — the typed border follows the generated CSS border (`RootBox.border`).
 */
export function typedCanvasBox(
  box: Readonly<Record<string, string | number>>,
): {
  layout: Record<string, string>;
  visual: Record<string, Scalar>;
} {
  const layout: Record<string, string> = {};
  const visual: Record<string, Scalar> = {};
  for (const [key, value] of Object.entries(box)) {
    // (An S2 sizing number's length ref on a layout side — ActionBar `maxWidth: 960`, a SelectBoxGroup's
    //  track `minmax(<ref>, <ref>)` — is the engine's desktop px; the generated sheet writes its device
    //  formula.)
    if (BOX_LAYOUT_KEYS.has(key)) layout[key] = withLengthPixels(String(value));
    else if (key === "position") {
      // `sticky` stays in flow; the engine gives its constraints (ADR-267 — the renderer moves
      // it by its scroll container's position).
      if (value === "relative" || value === "sticky") layout.position = value;
    } else if (key === "flex") {
      if (value === "1" || value === 1) {
        layout.flexGrow = "1";
        layout.flexShrink = "1";
        layout.flexBasis = "0%";
      }
    } else if (key === "width") visual.width = value;
    else if (key === "height") visual.height = boxPixels(value) ?? value;
    else if (key === "overflow") visual.overflow = String(value);
    else if (key === "whiteSpace") visual.whiteSpace = String(value);
    // (A rule's own word breaking — a TokenInput's `anywhere`: the measure and the paragraph read
    //  it from the record, as the DOM its sheet. Dropped here, a long word kept the Canvas box one
    //  line tall where the DOM's wrapped to four — 2026-12-24.)
    else if (key === "overflowWrap") visual.overflowWrap = String(value);
    else if (key === "aspectRatio") visual.aspectRatio = String(value);
    else if (key === "minWidth") visual.minWidth = boxPixels(value) ?? value;
    // (An S2 sizing number's length ref — `scaledLengthRef(n)` — stays the ref: the definition makes it a
    //  token use (`withLengthTokens`), the Canvas reads its desktop number, the DOM its device formula.)
    else if (lengthRef(value)) {
      // (A far side equal to its near one is the axis value alone — `paddingY` · `paddingX` — as a px string's
      //  is: a density's paddingY then moves both sides, and a box model's own end padding stays.)
      if (key === "paddingBottom" && box.paddingTop === value) continue;
      if (key === "paddingRight" && box.paddingLeft === value) continue;
      visual[
        key === "paddingTop"
          ? "paddingY"
          : key === "paddingLeft"
            ? "paddingX"
            : key
      ] = value;
    } else if (key === "minHeight" || key === "padding") {
      const px = boxPixels(value);
      if (px !== undefined) visual[key] = px;
    } else if (key === "gap") {
      const px = boxPixels(value);
      if (px !== undefined) visual.gap = px;
    } else if (key === "paddingTop") visual.paddingY = boxPixels(value) ?? 0;
    else if (key === "paddingLeft") visual.paddingX = boxPixels(value) ?? 0;
  }
  if (box.rowGap !== undefined || box.columnGap !== undefined) {
    const row = boxPixels(box.rowGap);
    const column = boxPixels(box.columnGap);
    if (row !== undefined && row === column) visual.gap = row;
    else {
      if (row !== undefined) layout.rowGap = `${row}px`;
      if (column !== undefined) layout.columnGap = `${column}px`;
    }
  }
  // No display declaration: the CSS initial box of the rule's element (ADR-223 neutral box).
  layout.display ??= "block";
  return { layout, visual };
}

/** The generated size block's `max-width` (`CSSGenerator.generateSizeStyles`). */
function withSizeLimit(
  box: { layout: Record<string, string>; visual: Record<string, Scalar> },
  size: ComponentRuleSize | undefined,
): { layout: Record<string, string>; visual: Record<string, Scalar> } {
  const layout = { ...box.layout };
  const visual =
    typeof size?.width === "number"
      ? { ...box.visual, width: size.width }
      : box.visual;
  if (typeof size?.maxWidth === "number")
    layout.maxWidth = `${size.maxWidth}px`;
  return { layout, visual };
}

/**
 * Root box of a rule at its default size (`typedCanvasBox`) and the generated-CSS border axis:
 * the default variant border (not for toggle indicators or composition-owned boxes) or a
 * `structure.containerStyles.border`, with `size.borderWidth` (thin by default).
 */
export function ruleRootBox(type: string, rule: ComponentRule): RootBox {
  const structure = rule.structure;
  const composition = structure?.composition as
    | {
        layout?: LayoutToken;
        containerStyles?: Record<string, string>;
        containerVariants?: unknown;
        rootPaint?: "variant";
      }
    | undefined;
  const { layout, visual } = typedCanvasBox(
    resolveCatalogRuleCanvasBox(type, rule.defaultSize),
  );
  const container = (structure?.containerStyles ?? {}) as Record<
    string,
    unknown
  >;
  const ownsContainerBox = catalogCompositionOwnsContainerBox(composition);
  const defaultVariant =
    rule.defaultVariant !== undefined
      ? rule.variants[rule.defaultVariant]
      : undefined;
  const colorContainer = !!(
    container.background ||
    container.text ||
    container.border
  );
  const variantBorder =
    !colorContainer &&
    catalogCompositionUsesVariantPaint(composition, ownsContainerBox) &&
    structure?.archetype !== "toggle-indicator" &&
    !!paintAt(defaultVariant?.paint.borderColor);
  const variantColor = paintAt(defaultVariant?.paint.borderColor);
  const thin = pixels("{border.width.thin}", "light");
  // DOM border of the root: a container border shorthand (with its width), else the generated
  // per-size `border-width` (`resolveCatalogRuleCanvasBox`), else the default variant border when
  // it paints (a transparent variant border has no stylesheet box in the DOM).
  const borderAt = (sizeName: string | undefined): number | undefined => {
    if (MANUAL_BORDERLESS_RULES.has(type)) return undefined;
    if (container.border)
      return pixels(container.borderWidth ?? "{border.width.thin}", "light");
    const sized = resolveCatalogRuleCanvasBox(type, sizeName).borderWidth;
    if (typeof sized === "number") return sized;
    return variantBorder && variantColor !== "{color.transparent}"
      ? thin
      : undefined;
  };
  return {
    layout,
    visual,
    skipBorderRadius: container.borderRadius != null,
    borderAt,
  };
}

/** Per-size geometry of `CSSGenerator.generateSizeStyles` as typed values. */
function sizeVisual(
  sizeName: string,
  size: ComponentRuleSize,
  box: RootBox,
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): VisualValues {
  const visual: Record<string, VisualValues[keyof VisualValues]> = {};
  const set = (key: keyof VisualValues, value: unknown) => {
    if (value !== undefined)
      visual[key] = value as VisualValues[keyof VisualValues];
  };
  const fontSize = pixels(size.fontSize, theme);
  set("fontSize", lengthValue(size.fontSize, theme, tokens));
  if (!box.skipBorderRadius)
    set("radius", lengthValue(size.borderRadius, theme, tokens));
  const lineHeight = pixels(size.lineHeight, theme);
  if (lineHeight !== undefined && fontSize)
    set("lineHeight", lineHeight / fontSize);
  if (typeof size.fontWeight === "number") set("fontWeight", size.fontWeight);
  set("borderWidth", box.borderAt(sizeName));
  // (A floor stated as the control height — an ActionButton's square minimum — stays a token use too.)
  set("minWidth", lengthValue(size.minWidth, theme, tokens));
  // ADR-295 Phase 3: a `{size.height.<S>}` minimum stays a token use — the resolver remembers it and
  //   the DOM writes the device variable (`catalogDeviceControlCss`), as for a token font size.
  set("minHeight", lengthValue(size.minHeight, theme, tokens));
  // ADR-295 Phase 3b: an S2 icon step (`{size.icon.<S>}`) is a token use, as the minimum above.
  set("iconSize", lengthValue(size.iconSize, theme, tokens));
  // ADR-295 Phase 3c-3: a relative icon gap (`em` — S2 `text-to-visual`) is a token use of its length ref.
  const iconGapRef = ruleSizeLengthRef(size, "iconGap");
  set(
    "iconGap",
    iconGapRef
      ? lengthValue(iconGapRef, theme, tokens)
      : pixels(size.iconGap, theme),
  );
  return visual as VisualValues;
}

/**
 * Collection keys the old element props carried outside the registration props contract: an
 * item's RAC key (`id` — a static collection item, `resolveStaticItemKey`; a TreeItem, the tree's
 * expansion key), a TabPanel's pairing key (`itemId`), a table column's key (`key`, ADR-241), and
 * the owners' selection / expansion keys (RAC `selectedKey(s)` · `expandedKeys`). The Phase 4b
 * item commands write them.
 */
const ITEM_KEY_TYPES: ReadonlySet<string> = new Set([
  ...componentTypeSet("staticCollectionItem"),
  "TreeItem",
  "SideNavItem",
  // ADR-308 Phase 1: the other selection · expansion items' RAC key (S2 `id`) — a Table's Row, a
  // CardView's Card, a ToggleButtonGroup's ToggleButton, an Accordion's Disclosure.
  "Row",
  "Card",
  "ToggleButton",
  "Disclosure",
]);
const SELECTION_KEYS: Readonly<Record<string, ValueType>> = {
  selectedKeys: "string[]",
  defaultSelectedKeys: "string[]",
};
const COLLECTION_KEY_ACCEPTS: Readonly<
  Record<string, Readonly<Record<string, ValueType>>>
> = {
  TabPanel: { itemId: "string" },
  // ADR-321 Phase 3: a StepPanel's pairing key (its Step's `id`).
  StepPanel: { itemId: "string" },
  Column: { key: "string" },
  Tabs: { selectedKey: "string", defaultSelectedKey: "string" },
  ListBox: SELECTION_KEYS,
  GridList: SELECTION_KEYS,
  TagGroup: SELECTION_KEYS,
  Menu: SELECTION_KEYS,
  // (S2 체크리스트 §9.2 — a MenuSection with its own selection mode holds its items' keys.)
  MenuSection: SELECTION_KEYS,
  Table: SELECTION_KEYS,
  Tree: {
    ...SELECTION_KEYS,
    expandedKeys: "string[]",
    defaultExpandedKeys: "string[]",
  },
  // ADR-300: RAC NavigationTree has no selection (its `selectedRoute` is a binding prop).
  SideNav: { expandedKeys: "string[]", defaultExpandedKeys: "string[]" },
};

function definitionId(type: string): LibraryDefinitionId {
  return `lib:definition:type-${type}`;
}

/**
 * Typed definition for a registered type (primitive registration and/or rule). `ruleId` is set
 * when the type has a D3 rule; `bindingId` is the lower-case execution key.
 */
export function ruleTypeDefinition(
  type: string,
  theme: "light" | "dark",
  tokens: Map<LibraryTokenId, LibraryToken>,
): LibraryDefinition {
  const registration = primitiveRegistration(type);
  const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)[
    type
  ];
  const accepts: Record<string, ValueType> = {};
  const defaults: Record<string, AuthoredValue> = {};
  if (registration?.kind === "primitive")
    for (const [key, contract] of Object.entries(
      registration.binding.props.accepts,
    )) {
      const valueType = PROP_KIND_VALUE_TYPE[contract.kind];
      if (!valueType) continue;
      accepts[key] = valueType;
      // A field's `necessityIndicator` falls back to the nearest Form's (RSP): no definition default
      // takes its place (the Properties panel shows the contract default while it is unset).
      if (key === "necessityIndicator" && type !== "Form") continue;
      if (propDefaultMatches(contract.default, valueType))
        defaults[key] = contract.default as AuthoredValue;
    }
  // A rule-only type's own contracts (ADR-259 Phase 1 — a MenuItem's link).
  if (registration?.kind !== "primitive")
    for (const [key, contract] of Object.entries(
      RULE_TYPE_PROP_CONTRACTS[type] ?? {},
    )) {
      const valueType = PROP_KIND_VALUE_TYPE[contract.kind];
      if (valueType) accepts[key] = valueType;
    }
  for (const [key, valueType] of Object.entries({
    ...(ITEM_KEY_TYPES.has(type) ? { id: "string" as const } : {}),
    ...COLLECTION_KEY_ACCEPTS[type],
  }))
    accepts[key] ??= valueType;
  // Older action groups inherited Toolbar's menu flags. Keep these values valid on load
  // without advertising menu navigation in the group's editing or interaction contracts.
  if (type === "ActionButtonGroup") {
    accepts.catalogMenubar = "boolean";
    accepts.menubarLoop = "boolean";
  }
  const definition: {
    -readonly [K in keyof LibraryDefinition]: LibraryDefinition[K];
  } = {
    id: definitionId(type),
    name: type,
    mode: registration?.kind === "primitive" ? "primitive" : "native",
    bindingId: type.toLowerCase(),
    accepts,
    defaults,
    visual: {},
    stateRules: {},
  };
  if (!rule) {
    // (A part without a D3 rule whose box a manual stylesheet states — a calendar's heading group,
    //  CalendarMonth.)
    if (manualBoxRule(type)) {
      const layout: Record<string, string> = {};
      const visual: Record<string, VisualValues[keyof VisualValues]> = {};
      applyManualBox(type, definition, layout, visual, {}, theme, tokens);
      if (Object.keys(layout).length)
        definition.layout = layout as LayoutValues;
      definition.visual = visual as VisualValues;
    }
    return definition;
  }
  definition.ruleId = type;
  const box = ruleRootBox(type, rule);
  const layout: Record<string, string> = { ...box.layout };
  const visual: Record<string, VisualValues[keyof VisualValues]> = {
    ...box.visual,
  };
  withLengthTokens(visual, theme, tokens);
  // (ADR-295 후속: a box side every size shares — a SliderTrack's `scaled(4)` bar — stays on the definition:
  //   a token use of the default size's length ref while it is still that ref's value.)
  const defaultBlock = rule.defaultSize
    ? rule.sizes[rule.defaultSize]
    : undefined;
  if (defaultBlock)
    for (const key of ["height", "width", "minHeight", "minWidth"] as const) {
      const ref = ruleSizeLengthRef(defaultBlock, key);
      if (
        ref &&
        visual[key] !== undefined &&
        visual[key] === pixels(ref, theme)
      )
        visual[key] = lengthValue(ref, theme, tokens)!;
    }
  const defaultVariant =
    rule.defaultVariant !== undefined
      ? rule.variants[rule.defaultVariant]
      : undefined;
  // (…not one the words inherit: the sheet writes no weight, the root derives the parent's —
  //  `compositionRoot.ts` `inheritedFontOf`)
  if (
    typeof defaultVariant?.textWeight === "number" &&
    !ruleInheritsFontWeight(rule)
  )
    visual.fontWeight = defaultVariant.textWeight;
  // (the variant's own family — Code · Kbd's code font: the record carries it as it carries the weight, so the
  //  Canvas measures, loads and draws the face the DOM draws, and no inherited family stands over it)
  if (typeof defaultVariant?.fontFamily === "string")
    visual.fontFamily = defaultVariant.fontFamily;
  const choices: Record<string, Scalar[]> = {};
  const choose = (
    prop: "variant" | "size" | "density",
    keys: string[],
    fallback?: string,
  ) => {
    if (accepts[prop] !== "string" || !keys.length) return;
    const current = defaults[prop] ?? fallback;
    if (current === undefined || !keys.includes(String(current))) return;
    defaults[prop] = current;
    choices[prop] = keys;
  };
  choose("variant", Object.keys(rule.variants), rule.defaultVariant);
  // (S2 Modal: `size` is its box per S2 size — a container variant, unset by default — not the rule's
  //   size axis, whose one block is the Modal's base.)
  if (!CONTAINER_VARIANT_SIZE_TYPES.has(type))
    choose("size", Object.keys(rule.sizes), rule.defaultSize);
  // Density axis (`[data-density]` in the generated CSS): item spacing without a font change.
  const densities: Record<string, VisualValues> = {};
  for (const [name, values] of Object.entries(rule.densities ?? {}))
    densities[name] = {
      ...(typeof values.gap === "number" ? { gap: values.gap } : {}),
      // (a density's padding a design system set states as a length is a token use of its ref)
      ...(typeof values.paddingY === "number"
        ? {
            paddingY: ruleSizeLengthRef(values, "paddingY")
              ? lengthValue(
                  ruleSizeLengthRef(values, "paddingY"),
                  theme,
                  tokens,
                )!
              : values.paddingY,
          }
        : {}),
      // (ADR-295 후속: an S2 cell minimum — `scaled(n)` — is a token use of its length ref.)
      ...(typeof values.minHeight === "number"
        ? {
            minHeight: ruleSizeLengthRef(values, "minHeight")
              ? lengthValue(
                  ruleSizeLengthRef(values, "minHeight"),
                  theme,
                  tokens,
                )!
              : values.minHeight,
          }
        : {}),
    } as VisualValues;
  if (rule.densities)
    choose("density", Object.keys(densities), rule.defaultDensity ?? "compact");
  if (Object.keys(choices).length) definition.propChoices = choices;
  const sizes: Record<string, VisualValues> = {};
  for (const [name, size] of Object.entries(rule.sizes))
    sizes[name] = sizeVisual(name, size, box, theme, tokens);
  // Circle leaves: the DOM renderer draws a square box of the size's height (Avatar also keeps it
  // from shrinking in a row). The height is set here too — a ProgressCircle's `progress`
  // archetype drops the size axis' height (a bar's track row), its DOM root is the diameter square.
  if (CIRCLE_LEAF_RULES.has(type)) {
    for (const [name, size] of Object.entries(rule.sizes)) {
      const height = pixels(size.height, theme);
      if (height !== undefined && height > 0)
        sizes[name] = { ...sizes[name], width: height, height };
    }
    if (type === "Avatar") layout.flexShrink = "0";
  }
  const sizeChoices = ["avatarSize", "avatarGroupSize"].includes(accepts.size)
    ? Object.keys(rule.sizes)
    : choices.size;
  if (sizeChoices) {
    // Box values that vary by size (height · padding · gap) follow the size choice; the rest
    // stays on the definition.
    const boxes = Object.fromEntries(
      sizeChoices.map((name) => [
        String(name),
        withSizeLimit(
          typedCanvasBox(resolveCatalogRuleCanvasBox(type, String(name))),
          rule.sizes[String(name)],
        ),
      ]),
    );
    const varying = (pick: "layout" | "visual") => {
      const keys = new Set(
        Object.values(boxes).flatMap((entry) => Object.keys(entry[pick])),
      );
      return [...keys].filter(
        (key) =>
          new Set(
            Object.values(boxes).map((entry) =>
              JSON.stringify(entry[pick][key] ?? null),
            ),
          ).size > 1,
      );
    };
    for (const key of varying("visual")) delete visual[key];
    const layoutVarying = varying("layout");
    for (const key of layoutVarying) delete layout[key];
    // Size-block values shared by every size (e.g. one `max-width`) stay on the definition.
    for (const entry of Object.values(boxes).slice(0, 1))
      for (const [key, value] of Object.entries(entry.layout))
        if (!layoutVarying.includes(key)) layout[key] ??= value;
    for (const [name, entry] of Object.entries(boxes)) {
      const own: Record<string, VisualValues[keyof VisualValues]> = {};
      for (const key of varying("visual"))
        if (entry.visual[key] !== undefined) own[key] = entry.visual[key];
      // ADR-295 Phase 3c-3: a box padding · gap still at its rule form's value (`ofHeight` · `em`) is a token
      //   use of the length ref — the resolver remembers it, the DOM writes the device formula.
      //   (ADR-295 후속: a fixed S2 sizing number — `scaled(n)` height · width — the same way.)
      const merged = { ...own, ...sizes[name] } as Record<
        string,
        VisualValues[keyof VisualValues]
      >;
      for (const key of [
        "paddingX",
        "paddingY",
        "gap",
        "height",
        "width",
        "minHeight",
        "minWidth",
      ] as const) {
        const ref = ruleSizeLengthRef(
          rule.sizes[name] ?? {},
          // (A circle leaf's width is its height — `CIRCLE_LEAF_RULES`.)
          key === "width" && CIRCLE_LEAF_RULES.has(type) ? "height" : key,
        );
        if (
          ref &&
          merged[key] !== undefined &&
          merged[key] === pixels(ref, theme)
        )
          merged[key] = lengthValue(ref, theme, tokens)!;
      }
      withLengthTokens(merged, theme, tokens);
      sizes[name] = merged as VisualValues;
    }
    if (layoutVarying.length)
      definition.conditionalRules = Object.entries(boxes).flatMap(
        ([name, entry]) => {
          const own: Record<string, string> = {};
          for (const key of layoutVarying)
            if (entry.layout[key] !== undefined) own[key] = entry.layout[key];
          return Object.keys(own).length
            ? [
                {
                  when: { size: catalogSizeRuleValue(type, "size", name) },
                  layout: own as LayoutValues,
                },
              ]
            : [];
        },
      );
    definition.propVisualRules = { size: sizes };
  } else {
    const fallback = rule.defaultSize ?? Object.keys(rule.sizes)[0];
    if (fallback && sizes[fallback]) Object.assign(visual, sizes[fallback]);
    if (fallback)
      Object.assign(
        layout,
        withSizeLimit({ layout: {}, visual: {} }, rule.sizes[fallback]).layout,
      );
  }
  if (choices.density)
    definition.propVisualRules = {
      ...definition.propVisualRules,
      density: densities,
    };
  else if (rule.densities)
    Object.assign(visual, densities[rule.defaultDensity ?? "compact"] ?? {});
  applyManualBox(type, definition, layout, visual, sizes, theme, tokens);
  const disabled = disabledStateRules(rule, accepts);
  if (disabled.length)
    definition.conditionalRules = [
      ...(definition.conditionalRules ?? []),
      ...disabled,
    ];
  // Prop-driven container variants (`[data-label-position="side"]`): the root's own values.
  const variantRules: ConditionalRule[] = catalogContainerVariantRootRules(type)
    .filter((variant) =>
      // (`slot` holds a slot name too — ADR-256: `[slot="description"]` rules key on it. A
      // boolean prop's block is its `true` · `false` — ADR-257 Cell `showDivider`.)
      Object.entries(variant.when).every(
        ([prop, value]) =>
          accepts[prop] === "string" ||
          accepts[prop] === "avatarGroupSize" ||
          CATALOG_DERIVED_VARIANT_PROPS.has(prop) ||
          accepts[prop] === "slot" ||
          (accepts[prop] === "boolean" &&
            (value === "true" || value === "false")),
      ),
    )
    .map((variant) => ({
      when: Object.fromEntries(
        Object.entries(variant.when).map(([prop, value]) => [
          prop,
          accepts[prop] === "boolean"
            ? value === "true"
            : catalogSizeRuleValue(type, prop, value),
        ]),
      ),
      ...(Object.keys(variant.layout).length
        ? { layout: variant.layout as LayoutValues }
        : {}),
      // (ADR-295 후속: a length ref the layout px came from — a `scaled` max width — is a token use.)
      ...(variant.layoutRefs
        ? {
            layoutTokens: Object.fromEntries(
              Object.entries(variant.layoutRefs).map(([key, ref]) => [
                key,
                lengthValue(ref, theme, tokens),
              ]),
            ) as ConditionalRule["layoutTokens"],
          }
        : {}),
      // (ADR-295 후속: a variant's `scaled` side — a vertical ColorSlider's height — is a token use too.)
      ...(Object.keys(variant.visual).length
        ? {
            visual: (() => {
              const values: Record<string, VisualValues[keyof VisualValues]> = {
                ...variant.visual,
              };
              withLengthTokens(values, theme, tokens);
              return values as VisualValues;
            })(),
          }
        : {}),
    }));
  if (variantRules.length)
    definition.conditionalRules = [
      ...(definition.conditionalRules ?? []),
      ...variantRules,
    ];
  if (Object.keys(layout).length) definition.layout = layout as LayoutValues;
  definition.visual = visual as VisualValues;
  return definition;
}

/**
 * The rule's disabled dimming — its state tree's `opacity` under `isDisabled` (`structure.stateStyles`, ADR-297
 * Phase 3b: the generated `:where([data-disabled]) { opacity }` compiles the same tree): an accepted
 * `isDisabled` or the disabled resolution state sets it. Opacity 1 (Breadcrumbs) is no dimming.
 */
export function disabledStateRules(
  rule: Readonly<ComponentRule>,
  accepts: Readonly<Record<string, ValueType>>,
): ConditionalRule[] {
  const raw = evaluateConditionTree(rule.structure?.stateStyles?.opacity, {
    isDisabled: true,
  });
  const opacity = typeof raw === "string" ? Number.parseFloat(raw) : raw;
  if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity >= 1)
    return [];
  return [
    ...(accepts.isDisabled === "boolean"
      ? [{ when: { isDisabled: true }, visual: { opacity } }]
      : []),
    { when: {}, state: "disabled" as const, visual: { opacity } },
  ];
}

/** Types whose `size` prop picks a container variant (`[data-size]`) with no default — S2 Modal. */
const CONTAINER_VARIANT_SIZE_TYPES: ReadonlySet<string> = new Set(["Modal"]);

const BOX_VISUAL_KEYS = [
  "width",
  "height",
  "minHeight",
  "padding",
  "paddingX",
  "paddingY",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "gap",
  "borderWidth",
  "overflow",
] as const;

/**
 * Manual stylesheet / renderer box facts (`manualBoxRule`) over the rule box: a replacing entry
 * drops the rule's box values first. Conditions keep only accepted props (of the declared choice).
 */
export function applyManualBox(
  type: string,
  definition: {
    -readonly [K in keyof LibraryDefinition]: LibraryDefinition[K];
  },
  layout: Record<string, string>,
  visual: Record<string, VisualValues[keyof VisualValues]>,
  sizes: Record<string, VisualValues>,
  theme: "light" | "dark" = "light",
  tokens: Map<LibraryTokenId, LibraryToken> = new Map(),
): void {
  const manual = manualBoxRule(type);
  if (!manual) return;
  if (manual.replace) {
    for (const key of Object.keys(layout)) delete layout[key];
    for (const key of BOX_VISUAL_KEYS) delete visual[key];
    for (const [name, values] of Object.entries(sizes)) {
      const kept: Record<string, unknown> = { ...values };
      for (const key of BOX_VISUAL_KEYS) delete kept[key];
      sizes[name] = kept as VisualValues;
    }
    delete definition.conditionalRules;
  }
  if (manual.rootSizeAttribute !== undefined) {
    const fallback = sizes[String(definition.defaults.size)];
    if (fallback)
      for (const name of Object.keys(sizes)) sizes[name] = { ...fallback };
  }
  for (const key of manual.omit ?? []) {
    delete visual[key];
    for (const [name, values] of Object.entries(sizes)) {
      const kept: Record<string, unknown> = { ...values };
      delete kept[key];
      sizes[name] = kept as VisualValues;
    }
  }
  Object.assign(layout, manual.layout);
  Object.assign(visual, manual.visual);
  // (ADR-295 후속: a manual sheet's S2 sizing number — a Tree row's `scaledLengthRef(40)` — is a token use.)
  withLengthTokens(visual, theme, tokens);
  const accepted = (when: Readonly<Record<string, Scalar>>) =>
    Object.entries(when).every(
      ([prop, value]) =>
        scalarFitsType(value, definition.accepts[prop]) &&
        (!definition.propChoices?.[prop] ||
          definition.propChoices[prop].includes(value)),
    );
  const conditional = (manual.conditional ?? [])
    .filter((rule) => accepted(rule.when))
    .map((rule) => {
      // (A conditional S2 sizing number — an icon-only Tab's `scaledLengthRef(6)` — is a token use as
      //  the base visual's: the DOM writes its device formula, not the desktop px.)
      const visual = rule.visual ? { ...rule.visual } : undefined;
      if (visual)
        withLengthTokens(
          visual as Record<string, VisualValues[keyof VisualValues]>,
          theme,
          tokens,
        );
      return {
        when: rule.when,
        ...(rule.layout ? { layout: rule.layout as LayoutValues } : {}),
        ...(visual ? { visual: visual as VisualValues } : {}),
      };
    });
  const present = new Set(
    (definition.conditionalRules ?? []).map((rule) => JSON.stringify(rule)),
  );
  const added = conditional.filter(
    (rule) => !present.has(JSON.stringify(rule)),
  );
  if (added.length)
    definition.conditionalRules = [
      ...(definition.conditionalRules ?? []),
      ...added,
    ];
}

/** Every registered type with a primitive registration or a D3 rule. */
export function registeredCatalogTypes(): string[] {
  const types = new Set<string>(Object.keys(activeComponentRulesTable()));
  for (const type of primitiveRegistrationTypes()) types.add(type);
  return [...types].sort();
}
