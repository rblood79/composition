/** Catalog와 renderer가 공유하는 실행 기능. 컴포넌트 spec registry는 포함하지 않는다. */
export type {
  ComponentSpec,
  ComponentState,
  VariantRestPaint,
  SizeSpec,
  RenderSpec,
  ContainerVariantStyles,
  PropertySchema,
  SectionDef,
  FieldDef,
  BaseFieldDef,
  VisibilityCondition,
  VariantField,
  SizeField,
  BooleanField,
  EnumField,
  StringField,
  NumberField,
  IconField,
  CustomField,
  ChildrenManagerField,
  DerivedUpdateFn,
  CustomFieldComponentProps,
  PropagationRule,
  PropagationSpec,
  Shape,
  ShapeBase,
  RectShape,
  RoundRectShape,
  CircleShape,
  TextShape,
  ShadowShape,
  BorderShape,
  BorderStyleValue,
  ContainerShape,
  ContainerLayout,
  GradientShape,
  ImageShape,
  LineShape,
  IconFontShape,
  ColorValue,
  TokenRef,
  ColorTokenRef,
  SpacingTokenRef,
  TypographyTokenRef,
  RadiusTokenRef,
  ShadowTokenRef,
  StrictTokenRef,
  TokenCategories,
  ColorTokens,
  SpacingTokens,
  TypographyTokens,
  RadiusTokens,
  ControlRadiusTokens,
  ShadowTokens,
  BorderWidthTokens,
  BorderWidthTokenRef,
  StateStyles,
  StateEffect,
  StoredMenuItem,
  StoredMenuSection,
  StoredMenuSeparator,
  StoredMenuEntry,
  RuntimeMenuItem,
  ItemsManagerField,
  ItemsManagerFieldItemSchema,
  StoredSelectItem,
  StoredComboBoxItem,
  StoredListBoxItem,
  StoredListBoxSection,
  StoredListBoxEntry,
  RuntimeListBoxItem,
  StoredTagItem,
  RuntimeTagItem,
  StoredBreadcrumbItem,
  RuntimeBreadcrumbItem,
  StoredGridListItem,
  StoredGridListSection,
  StoredGridListEntry,
  RuntimeGridListItem,
} from "./types";

export {
  toRuntimeListBoxItem,
  isListBoxSectionEntry,
} from "./types/listbox-items";

export { toRuntimeTagItem } from "./types/taggroup-items";

export {
  toRuntimeGridListItem,
  isGridListSectionEntry,
} from "./types/gridlist-items";

export { isMenuSectionEntry, isMenuSeparatorEntry } from "./types/menu-items";

export { isValidTokenRef } from "./types";

export {
  getIconData,
  LUCIDE_ICON_NAMES,
  ICON_NAMES,
  LUCIDE_ALIASES,
} from "./icons/lucideIcons";
export type { LucideIconData } from "./icons/lucideIcons";

export { racStateAttrs, type RacStateInput } from "./utils/racStateAttrs";

export {
  setSpecWrappedTextHeightMeasurer,
  measureSpecWrappedTextHeight,
  type SpecWrappedTextHeightMeasurer,
} from "./renderers/utils/measureText";

export {
  lightColors,
  TAILWIND_PALETTE,
  CHART_CATEGORICAL_HEX,
  CHART_CATEGORICAL_COUNT,
  CHART_CATEGORICAL_TOKENS,
  CHART_ACCENT_TOKENS,
  chartCategoricalCssVar,
  darkColors,
  getColorToken,
  getColorTokens,
  spacing,
  S2_SPACING_SCALE,
  getSpacingToken,
  normalizeBreadcrumbRspSizeKey,
  typography,
  DEFAULT_SANS_FAMILY,
  DEFAULT_SANS_STACK,
  SPECTRUM_SANS_FAMILY,
  SPECTRUM_SANS_STACK,
  SPECTRUM_SANS_FONT,
  SPECTRUM_SANS_FONT_CSS,
  cssFontVariations,
  SPECTRUM_SERIF_FAMILY,
  SPECTRUM_SERIF_STACK,
  SPECTRUM_CODE_FAMILY,
  SPECTRUM_CODE_STACK,
  SPECTRUM_FONT_FACES,
  spectrumFontFacesFor,
  spectrumLocaleFont,
  fontFamily,
  fontWeight,
  lineHeight,
  getTypographyToken,
  S2_FONT_SIZE_BASE,
  S2_FONT_RATIO,
  s2FontSize,
  s2LineHeight,
  s2TypographyTokens,
  TYPOGRAPHY_STEPS,
  getLabelLineHeight,
  getTextLineHeight,
  getDescriptionLineHeight,
  radius,
  getRadiusToken,
  CONTROL_RADIUS_KEYS,
  CONTROL_RADIUS_STEPS,
  controlRadiusPx,
  controlRadiusToken,
  controlRadiusVar,
  type ControlRadiusKind,
  type ControlRadiusSize,
  S2_DEVICE,
  S2_TOUCH_MEDIA,
  S2_CONTROL_HEIGHT,
  S2_ICON_SIZE,
  S2_CONTROL_HEIGHT_SM,
  S2_FIELD_BUTTON_SIZE,
  S2_BAR_MIN_WIDTH,
  S2_TABLE_SELECTION_COLUMN_WIDTH,
  S2_TOAST_EDGE,
  s2ControlHeights,
  s2SizeTokens,
  size,
  borderWidth,
  DEFAULT_BORDER_WIDTH_TOKEN,
  getBorderWidthToken,
  setBorderSnapRatio,
  snapBorderWidth,
  snapBorderWidthAt,
  lightShadows,
  darkShadows,
  getShadowToken,
  parseShadow,
  mapShadowLayers,
  stripShadowInset,
  applyShadowInset,
  matchShadowPreset,
  normalizeShadowForTheme,
  shadowLiteralToCssVar,
  HTML_PRIMITIVE_DEFAULT_WIDTHS,
  HTML_PRIMITIVE_DEFAULT_HEIGHTS,
  parsePxValue,
  parsePxOnlyValue,
  parsePadding4Way,
  parseBorderWidth,
  parseGapValue,
  resolveContainerSpacing,
} from "./primitives";

export {
  CATALOG_COLOR_CHECKER,
  CATALOG_COLOR_CHECKER_CSS,
  CATALOG_COLOR_CONTROL_OUTLINE,
  CATALOG_COLOR_CONTROL_OUTLINE_CSS,
  CATALOG_COLOR_HANDLE_INNER_RING,
  CATALOG_COLOR_LOUPE,
  CATALOG_COLOR_SWATCH_BORDER,
  CATALOG_COLOR_SWATCH_BORDER_CSS,
  CATALOG_COLOR_SWATCH_CHECKER,
  CATALOG_COLOR_SWATCH_CHECKER_CSS,
  CATALOG_COLOR_SWATCH_SLASH,
  CATALOG_COLOR_SWATCH_SELECTION,
  catalogColorCheckerPath,
} from "./primitives";
export {
  COLOR_ALIASES,
  STATUS_FAMILIES,
  NAMED_HUE_FAMILIES,
  SEMANTIC_CSS_VARS,
  S2_STATIC_OVERLAY_ALPHA,
  STATIC_OVERLAY_TOKEN_KEYS,
  staticOverlayToken,
  type StaticOverlayStep,
  SPECTRUM_LADDERS,
  SPECTRUM_DEFAULT_LADDERS,
} from "./primitives";
export type {
  ColorAxis,
  ColorAliasEntry,
  ColorAliasStep,
  SpectrumLadderFamily,
} from "./primitives";
export type { ParsedShadow, ShadowPresetKey } from "./primitives";
export type { TailwindPaletteFamily, TailwindPaletteStep } from "./primitives";
export type {
  ContainerSpacing,
  ContainerSpacingDefaults,
  ContainerSpacingInput,
} from "./primitives";

export {
  generateCSS,
  CATALOG_TOKEN_VAR_PREFIX,
  catalogTokenVarName,
  withCatalogTokenVars,
  s2ControlPaddingY,
  ofHeight,
  scaled,
  scaledLengthRef,
  centerPadding,
  em,
  ruleLengthRef,
  parseRuleLengthRef,
  parseRuleLengthTerms,
  ruleLengthPx,
  ruleLengthCss,
  ruleSizeLengthRef,
  ruleSizeLengthRefs,
  defineRuleLengthForms,
  DEVICE_TOUCH_REF,
  resolveContainerVariants,
  matchNestedSelector,
  isSupportedNestedSelector,
  resolveToken,
  resolveBorderWidthPx,
  borderWidthToCSS,
  resolveColor,
  tokenToCSSVar,
  tokenToCSSLength,
  ICON_SIZE_TOKEN_REF,
  colorTokenCssValue,
  colorTokenCssNames,
  cssVarToTokenRef,
  resolveBoxShadow,
  hexStringToNumber,
  resolveSpecFontSize,
  buildCatalogShapes,
  resolveLeadingSlot,
  resolveTextSourceKey,
  catalogNotificationBadgeText,
  catalogNotificationBadgeDigits,
  resolveTextSourceText,
  textFromValue,
  textSourceOrder,
  canMaterializeSkiaPresentationFill,
  getSkiaPrimitive,
  getSkiaPrimitiveMode,
  SKIA_PRIMITIVES,
  composeCatalogShapes,
  ARCHETYPE_BASE_STYLES,
  BUTTON_ICON_ONLY_STYLES,
} from "./renderers";
export type { SkiaPresentationMaterializationContext } from "./renderers";
export type { S2Device } from "./primitives";
export type { TextSourceKey } from "./renderers";
export type { RuleLengthForm } from "./renderers";

export type {
  ResolvedContainerVariants,
  NestedSelectorChild,
} from "./renderers";
export type { SkiaPrimitiveDrawFn } from "./renderers";
export type { ComponentVisualRule } from "./renderers";
export type { CatalogResolvedPaint } from "./renderers";

export { LAYOUT_TOKEN_STYLES, layoutTokenToCssLines } from "./renderers";
export type { LayoutToken } from "./renderers";

export {
  buildDateInputDisplayText,
  buildDatePickerShapes,
  buildDatePlaceholder,
  DATE_PICKER_INPUT_HEIGHT,
  DATE_PICKER_INPUT_PADDING,
  DATE_PICKER_BORDER_RADIUS,
  DATE_PICKER_ICON_SIZE,
  DATE_PICKER_SIZES,
  DATE_PICKER_STATES,
} from "./renderers/datePickerShapes";
export type { DatePickerShapesInput } from "./renderers/datePickerShapes";

export * from "./chart";

export * from "./data/fieldIdIndex";

// `variables: "auto"` delegation variables (ADR-059 v2): the generator's derivation, also read by
// the catalog part rules (ADR-253 — a side label field's hint indent reads `--{prefix}-gap`).
export { deriveAutoDelegationVariables } from "./runtime/deriveAutoDelegationVariables";
