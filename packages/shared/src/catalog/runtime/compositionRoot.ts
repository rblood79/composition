import {
  CATALOG_ROW_SEPARATOR,
  catalogRowRecordId,
} from "../resolution/recordIdentity";
import { catalogOtpInputLayout } from "./otpInputLayout";
import type { CarouselPageMeasurement } from "./carouselIndicatorLayout";
import {
  catalogCarouselControlOf,
  catalogCarouselLayout,
  catalogCarouselLayoutParts,
  catalogCarouselProgress,
} from "./carouselLayout";
import { catalogNavigationMenuLayout } from "./navigationMenuLayout";
import { fieldReferenceOf } from "../../collections/fieldReference";
import { catalogPartSource } from "../document/originFork";
import { createDialogProjection } from "../resolution/dialogProjection";
import { catalogIsGantt } from "../document/ganttIdentity";
import { catalogActionBadgeNodeLayout } from "../rule/actionBadge";
import { FILTER_BAR_ORIGIN_ID } from "../document/filterBarOrigins";
import { catalogFilterBarCollection } from "./filterBar";
import { catalogResizableLayout } from "./resizablePanels";
import { catalogStepListLayout } from "./stepList";
import { catalogTimelineLayout } from "./timeline";
import { catalogRatingContent, catalogRatingSize, RATING_TYPE } from "./rating";
import { catalogRatingFlexOf } from "./ratingFlex";
import { catalogToggleItemHelpLayout } from "../rule/toggleLayout";
import {
  catalogStaticAuto,
  catalogStaticAutoDependents,
  catalogStaticBackdropTone,
} from "./staticBackdrop";
import { catalogChartInkBase, catalogChartInkDependents } from "./chartInkBase";
import { catalogInlineSizeContainment } from "./inlineSizeContainment";
import { catalogPartConditionProps } from "../document/derivedVariantProps";
import { CATALOG_LIST_BOX_ITEM_ICON_GRID } from "../document/manualBoxRules";
import { catalogActionBarForeground } from "./actionBarForeground";
import { catalogActionBarPlacement } from "./actionBarContainer";
import { catalogTokenValue } from "../document/themedToken";
import {
  catalogOverlayArrowLayout,
  catalogOverlayDescriptor,
  catalogOverlayPlacement,
  sameOverlayPlacement,
  catalogOverlayLayout,
  type OverlayPlacement,
} from "./overlayLayout";
import { catalogSheetPartLayout, catalogSheetViewport } from "./sheetLayout";
import { catalogCollectionId } from "./dataBinding";
import {
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemNodePage,
  pagesSystemTrail,
} from "../document/pagesSystem";
import { catalogTokenSegments } from "../document/tokenFieldValue";
import {
  catalogTokenFontWeight,
  catalogTokenInset,
  catalogTokenRanges,
} from "./tokenChip";
import {
  isRichText,
  resolvedTextRuns,
  richTextPlain,
  sameTextRunMarks,
} from "../document/textRuns";
import type { TextRun } from "../document/types";
import { catalogTextRunStyles } from "./textRunStyles";
import { isInputVariable } from "../document/componentEvents";
import {
  catalogHasDisplayedLayout,
  catalogParticipatesInLayout,
} from "./layoutParticipation";
import {
  closeOverInputs,
  inputVariableDependencies,
  resolveInputVariableAt,
} from "./inputVariable";
import { isBodyType } from "../../domain/predicates";
import { CATALOG_INHERITANCE_HOSTS } from "../bindings/inheritedProps";
import { isPropVar } from "../document/valueType";
import {
  catalogHostInheritedChanged,
  catalogInheritedReceivers,
} from "./inheritedProps";
import { catalogWaterfallLayout } from "./waterfall";
import { installedBaseText } from "./themeMaps";
import {
  catalogResolveFontRelative,
  catalogStyleHasFontRelative,
} from "./fontRelativeLengths";
import {
  catalogHeadingFontScale,
  catalogHeadingLevel,
  INHERITED_LINE,
  INHERITED_SIZE,
} from "./headingFont";
import { catalogTextHeadingLevel } from "../document/textElementType";
import {
  catalogIsAuthoredAbsolute,
  catalogIsAuthoredPlaced,
} from "./positioning";
import { docCounters } from "../docCounters";
import { catalogColorPartLayout } from "./colorControlParts";
import type { CatalogTableStateSource } from "./tableState";
import {
  CATALOG_FORM_CONTEXT_KEYS,
  CATALOG_FORM_FIELDS,
} from "../document/formContext";
import { catalogDisclosureBorders } from "./disclosureBorders";
import {
  CATALOG_DENSITY_PROPAGATION_OWNER,
  CATALOG_OVERFLOW_MODE_OWNERS,
  CATALOG_SIZE_PASS_THROUGH,
  CATALOG_SCHEDULE_ROOT_TYPES,
  catalogSizedChildTypes,
  CATALOG_SIZE_STEP_COMPACT,
  CATALOG_SIZE_CONTEXT_OF,
  CATALOG_OWNER_CONTEXT_PROPS,
} from "../document/sizePropagation";
import {
  CATALOG_EMPHASIS_FROM_GROUP,
  CATALOG_GROUP_TURNS_ON,
  CATALOG_VARIANT_FROM_OWNER,
} from "../document/s2PropAlignment";
import {
  CATALOG_TEXT_ENTRY_FIELDS,
  isFieldControlGroup,
} from "../../domain/componentTraits";
import {
  catalogFieldBoxInputStyle,
  catalogFieldBox,
  catalogFieldBoxInputEnd,
  catalogFieldBoxInputStart,
  catalogFieldBoxOfInput,
  catalogFieldBoxMinHeight,
  catalogFieldBoxStyle,
  CATALOG_MULTILINE_FIELDS,
  catalogTextEntryFieldOf,
  catalogTextEntryHugs,
} from "./fieldPrefix";
import {
  CATALOG_LINK_OUT_OWNERS,
  catalogItemTrailingIcon,
  catalogLinkOutCardEndInset,
  catalogLinkOutPaddingRight,
} from "../document/itemLinks";
import { activeNeutralRulesTable } from "../designSystem/active";
import {
  ruleInheritsFontSize,
  ruleInheritsFontWeight,
} from "../rule/inheritedFont";
import { SEGMENTED_INDICATOR_BORDER } from "../rule/segmentedControl";
import { inlineTextContent } from "./inlineText";
import { OVERLAY_BODY_TYPES } from "./overlayState";
import type { ComponentRule } from "../../types/catalog-style.types";
import { componentOriginOf } from "../document/componentOrigin";
import { definitionTypeName } from "../commands/context";
import { catalogNearestSkeletonOwner } from "../resolution/skeletonOwner";
import { descendantPatchOf } from "../document/types";
import type {
  CatalogReader,
  DefinitionId,
  EntryId,
  NodeId,
  PageLayoutDeclaration,
  PagePlacementDeclaration,
  StateName,
} from "../document/types";
import type {
  CatalogBoundRow,
  CatalogRowPitch,
  CatalogRowSampleBasis,
  CatalogRowWindowKeys,
  CatalogRowWindowSource,
  CatalogRowSource,
  CatalogResolutionSelection,
  ResolvedCatalogNode,
} from "../resolution/resolver";
import type { CatalogCommand, CatalogCommandPlan } from "../commands/compose";
import { CatalogValidationError } from "../document/validation";
import { componentPropertiesOf } from "../document/componentProperties";
import {
  unchangedResult,
  type CatalogOperation,
  type CatalogTransactionResult,
} from "../transactions/transaction";
import {
  catalogNodeState,
  catalogSameResolvedTokenRefs,
  catalogFillTokenRefs,
  copyResolvedTokenRefs,
  catalogRowSampleCount,
  catalogSamplePageHeight,
  resolveCatalogNode,
  CATALOG_PART_RULE_PASS_HOSTS,
  PART_RULE_LAYOUT_FRAMES,
} from "../resolution/resolver";
import {
  catalogLocaleLineHeight,
  catalogTypographyLocale,
} from "./localeTypography";
import {
  CATALOG_CELL_LINE_PROP,
  catalogCellLineWidth,
  catalogGanttListHeaderLine,
} from "./tableCellMerge";
import {
  catalogAuthoredVisual,
  catalogDerivedRestVisual,
  catalogTakesDerivedVariant,
  catalogHasAuthoredColor,
  catalogHasAuthoredVisual,
  catalogHasExplicitTemplateSizing,
  catalogHasExplicitVisual,
  catalogHasExplicitVisualAt,
} from "./libraryVisual";
import { catalogPickerMenuWidth } from "./pickerMenuWidth";
import { LISTBOX_PICKER_TYPES, PICKER_POPOVER_TYPES } from "./pickerSelection";
import { catalogGroupSelectionProps } from "./groupSelection";
import {
  catalogCascaderItemDependents,
  catalogCascaderList,
  catalogCascaderOfItemsRecord,
  catalogCascaderOpenRecords,
  CASCADER_TREE_INDENT,
} from "./cascader";
import {
  catalogContainerVariantPaint,
  catalogOverlayArrowPaint,
  catalogRuleTextColor,
} from "./rulePaint";
import { resolveComponentRule } from "../resolvers/resolveComponentRule";
import {
  COMPONENT_PAGE_VIEWS,
  componentsViewOfRoot,
  componentsViewRoot,
  isComponentsView,
  type CatalogComponentsViewId,
} from "./originViewNode";
type CatalogDefinitionViewId =
  import("../document/types").DefinitionId | CatalogComponentsViewId;
import {
  PersistentLayoutTree,
  type PersistentBatchNode,
} from "./persistentLayoutTree";
import { DomOnlyLayoutTree, type CatalogLayoutTree } from "./domOnlyLayoutTree";
import { NullLayoutEngine } from "./nullLayoutEngine";
import { ROOT_LAYS_OUT } from "./rootLayoutSource";
import type { LayoutEngineAPI } from "./layoutEngine";
import type { LayoutResult, StickyConstraints } from "./engineTypes";
import { parseGridTemplate } from "./gridStyleAdapter";
import { catalogSelectBoxContentStyle } from "./selectBoxPresence";
import { catalogVirtualGridStyle } from "./virtualGrid";
import {
  CATALOG_DRAG_COLUMN_WIDTH,
  catalogCellSpan,
  catalogTableSelectionColumn,
  catalogTableTrackDependents,
  catalogTrackTableOf,
} from "./tableTracks";
import {
  catalogCollectionDragState,
  catalogDragDropTriggers,
} from "./collectionDragState";
import {
  catalogBreadcrumbSeparatorIcon,
  catalogColorWheelDiameter,
  catalogBreadcrumbCurrentWeight,
  catalogCalendarGridSize,
} from "../resolvers/resolveCatalogRuleCanvasBox";
import {
  parseGapValue,
  resolveTextSourceText,
  resolveToken,
  snapBorderWidthAt,
  type TokenRef,
} from "@composition/rendering";
import { applyTextTransform } from "./textTransform";
import {
  catalogAspectRatio,
  catalogFillDependents,
  catalogFillLayout,
  catalogFixedMainShrink,
  hasLength,
} from "./fillLayout";
import type {
  PagePlacement,
  PageLayoutSettingsDocument,
} from "../../types/catalog-style.types";
import type { BreakpointName } from "../../types/responsive.types";
import {
  buildContainerStyle,
  resolvePageLayout,
  resolvePagePlacementStyle,
} from "./pagePlacement";
import { CANVAS_VIEWPORT } from "./canvasBreakpoints";
import {
  racDateSegmentParts,
  racFieldHourCycle,
  type DateSegmentPart,
  type DateSegmentValue,
} from "../document/dateSegments";
import { catalogDateValue, catalogTimeValue } from "./dateValueRead";
import {
  catalogDateSegmentPaddingX,
  catalogDateSegmentPlaceholderPaint,
  catalogSelectPlaceholderColor,
} from "../document/rulePartRules";
import {
  catalogValueDependents,
  catalogWithValues,
  type CatalogValueTemplate,
} from "./valueBindings";
import {
  catalogBoxModel,
  CATALOG_LINE_FIT_SLACK,
  catalogTextBreaksWords,
  catalogBoxDisplay,
  catalogTextTypeface,
  catalogTextTypography,
  catalogGlyphSize,
  type CatalogLength,
  type CatalogTextTypography,
} from "./boxModel";
import {
  catalogComposedParts,
  CATALOG_SORT_MARK,
  catalogSortMarkWidth,
  catalogDerivedProps,
  catalogDerivedPropsDependents,
  catalogContainerDependents,
  type CatalogComposedPart,
  CATALOG_SLIDER_THICK_TRACK,
  catalogScaledPx,
  catalogHiddenAtRest,
  type CatalogOriginBodyOpen,
  catalogInlineAlertBoldText,
  catalogToastText,
  catalogPresenceDependents,
  catalogStateDependents,
  catalogToggleGroupItems,
  catalogToggleGroupOf,
  catalogItemRemoveGlyphItem,
  catalogToggleButtonGlyphOwner,
  catalogTreeChevronGlyphItem,
  catalogDisabledTreeItemLabelItem,
  catalogItemRowContent,
  catalogSelectionIndicatorLayout,
  catalogCardPreviewLayout,
  catalogPresenceScope,
  catalogBreadcrumbItems,
  catalogBreadcrumbSeparator,
  catalogItemLabels,
  catalogTableRowOfCellContent,
  catalogInItemTextColumn,
  catalogItemGridChildren,
  catalogItemIconGrid,
  catalogFieldLabelPart,
  catalogFieldLabelRowColor,
  catalogStepTextColor,
  catalogTimelineTextColor,
  catalogListBoxDescriptionColor,
  catalogLabelSuffixDependents,
  catalogSliderThumbLayout,
  catalogSwitchThumbBaseline,
  catalogSwitchIndicators,
  catalogProgressFillLayout,
  catalogSliderFillLayout,
  catalogSliderThumbs,
  catalogPartParent,
  catalogStaticPartFrame,
  catalogTreeChevronLayout,
  catalogTreeItemLayout,
  catalogTreeRowAfter,
  catalogTreeChevrons,
  catalogPickerTimeFieldOf,
  catalogPickerTimeGranularity,
  catalogTagGroupActionLabel,
} from "./presence";
import {
  catalogDrawnRecord,
  catalogDrawnRecords,
  catalogStateInherited,
  catalogEffectiveState,
} from "./drawnState";
import {
  CATALOG_EMPTY_DROP_SPOT_STYLE,
  catalogEmptyDropSpot,
} from "./elementless";
import {
  catalogSideNavBreakpointCollapsed,
  catalogSideNavChevronGlyphItem,
  catalogSideNavCurrentWeight,
  catalogSideNavPartLayout,
  catalogSideNavItemGap,
  catalogSideNavRowItemOf,
  catalogSideNavTextOwner,
} from "./sideNav";
import { catalogCalendarLocale } from "./calendarFormat";
import { catalogChildOrder } from "./calendarModel";
import {
  catalogRecordVariables,
  catalogBindingKey,
  CATALOG_PARAMS_ROOT,
  catalogNodeStateProps,
  catalogStateEnv,
  catalogStateNames,
  catalogStateProps,
  type CatalogStateSource,
} from "./stateTemplate";
import {
  catalogBindingQuery,
  catalogBindingViews,
  catalogViewReadsOuterRow,
  catalogViewReferences,
} from "./viewQuery";
import { catalogDetailPageRow, catalogSampleParams } from "./viewRouteSample";
import {
  COLLECTION_ROW_PROJECTION_WINDOW_LIMIT,
  resolveTableColumnKey,
} from "../../collections/resolveCollectionItems";
import {
  CATALOG_COLUMN_HIDDEN_PROP,
  CATALOG_COLUMN_PROJECTION_PROPS,
  CATALOG_TABLE_COLUMN_MENU_SWITCHES,
} from "../resolution/tableColumns";
import {
  CatalogRuntime,
  type CatalogExternalEffect,
  type CatalogStepConsumer,
  type CatalogStepContext,
} from "./controller";
import { CatalogBreadcrumbPageItems } from "./breadcrumbPageItems";
import {
  deriveSlotChromeInput,
  slotChromeLayoutNodes,
  type SlotChromeContext,
  type SlotChromeInput,
} from "./slotChrome";
import {
  CATALOG_BREADCRUMB_MENU,
  catalogBreadcrumbMenuGlyphs,
  catalogBreadcrumbsCollapse,
  catalogBreadcrumbsVisibleCount,
} from "./breadcrumbsCollapse";

/**
 * Values a Canvas gesture or a Styles drag shows on one record before it commits
 * (`previewRecord`): resolved values at the current breakpoint, merged over the record's own.
 */
export interface CatalogRecordPreview {
  readonly visual?: Readonly<Record<string, string | number | boolean>>;
  readonly sizing?: Readonly<Record<string, number>>;
  readonly layout?: Readonly<Record<string, string>>;
  /** The paint layers shown instead of the record's (a Fill drag). */
  readonly fills?: CatalogConsumerNode["fills"];
  /** Visual keys the commit removes (a Fill replaces fill-derived background CSS). */
  readonly omitVisual?: readonly string[];
  /** Props shown over the record's (an inline text edit's typed text — measured and wrapped). */
  readonly props?: Readonly<Record<string, unknown>>;
}

export interface CatalogConsumerNode {
  /** DOM-only resolved Slot prop. Authored role names stay in props for shared part logic. */
  readonly domSlot?: Readonly<{ slot?: string | null }>;
  readonly id: string;
  readonly sourceId: string;
  readonly definitionId: string;
  readonly bindingId: string | undefined;
  readonly definitionMode?: "primitive" | "composite" | "native";
  /** D3 rule key of a rule-backed definition (`CatalogLibrary.rules`). */
  readonly ruleId?: string;
  readonly parentId: string;
  readonly children: readonly string[];
  readonly props: ResolvedCatalogNode["props"];
  /**
   * The props as written when they hold `{{ name }}` templates (`props` has the values): the
   * text editor edits these, and a variable change re-resolves them (`refreshState`).
   */
  readonly templateProps?: ResolvedCatalogNode["props"];
  /**
   * ADR-299 — the runs a range-formatted text draws (`props.children` holds their plain text):
   * templates resolved, mark tokens resolved (their refs on each `marks` object for the DOM).
   */
  readonly textRuns?: readonly TextRun[];
  readonly visual: ResolvedCatalogNode["visual"];
  readonly layout: ResolvedCatalogNode["layout"];
  /** Author-written layout keys (`ResolvedCatalogNode.authoredLayout`): the DOM inlines these. */
  readonly authoredLayout?: ResolvedCatalogNode["authoredLayout"];
  readonly sizing: ResolvedCatalogNode["sizing"];
  /** Authored paint layers and fill intent (ADR-248 Phase 4a); absent = definition paint. */
  readonly fills?: ResolvedCatalogNode["fills"];
  readonly fillSizing?: ResolvedCatalogNode["fillSizing"];
  readonly themeOverride?: ResolvedCatalogNode["themeOverride"];
  /** The author's DOM `id` (`metadata.htmlId`). */
  readonly htmlId?: string;
  /** The author's class names and accessible name (`metadata.className` · `ariaLabel`). */
  readonly className?: string;
  readonly ariaLabel?: string;
  readonly slot: ResolvedCatalogNode["slot"];
  readonly name: ResolvedCatalogNode["name"];
  readonly regions: ResolvedCatalogNode["regions"];
  readonly placeholder: ResolvedCatalogNode["placeholder"];
  readonly instancePath: ResolvedCatalogNode["instancePath"];
  /**
   * A composite instance is its template root (instance root values, ADR-248 §3.4): the record
   * keeps the instance identity and source, and takes the root's definition, values and
   * children. These are the resolved identities/sources of the collapsed layers below it
   * (innermost last — the value source).
   */
  readonly collapsedIds?: readonly string[];
  readonly collapsedSourceIds?: readonly string[];
  /** Not shown in the resting state (`presence.ts`): no layout box, not drawn; subtree follows. */
  readonly hidden?: true;
  /** State-origin display state of the collapsed instance (`ResolvedCatalogNode.displayState`). */
  readonly displayState?: ResolvedCatalogNode["displayState"];
  /**
   * ADR-256 Decision 7 — the value condition of the position (`presentWhen`): the outer layer (the
   * template position that places this part) over the part origin's own.
   */
  readonly presentWhen?: ResolvedCatalogNode["presentWhen"];
  /**
   * ADR-256 Decision 7 — the states in which the position is there (`showWhen`): the outer layer
   * over the part origin's own, as `presentWhen`.
   */
  readonly showWhen?: ResolvedCatalogNode["showWhen"];
  /** The values each state gives the drawn root (`ResolvedCatalogNode.stateVisual`). */
  readonly stateVisual?: ResolvedCatalogNode["stateVisual"];
  /** On a drawn record (`drawnRecord`): what its matched state rows write over its rest values. */
  readonly stateWrites?: ResolvedCatalogNode["visual"];
  /**
   * Values the owning RAC component gives this sub-part (`catalogDerivedProps` — a progress
   * track's fill): the Canvas paints them over the resolved props; the DOM owner renders its own.
   */
  readonly derivedProps?: Readonly<Record<string, string | number | boolean>>;
  /**
   * ADR-256 Decision 12 — the props · visual written with a RAC render props value binding
   * (`{valueText}` · `{percentage}%`, `valueBindings.ts`): `props` / `visual` hold the values the
   * owner's record gives; a changed owner re-resolves them.
   */
  readonly valueTemplate?: CatalogValueTemplate;
  /**
   * Inheritable text values (CSS inheritance) the nearest ancestors declare and this node does
   * not (`CATALOG_INHERITED_TEXT_KEYS`). Resolved here so the Canvas paint, the layout measure
   * and the DOM inline style read one value instead of relying on the browser cascade.
   */
  readonly inheritedText?: Readonly<Record<string, string | number | boolean>>;
  /** Fill intent projected against the parent box (`fillLayout.ts`); Rust and DOM apply it. */
  readonly fillLayout?: Readonly<Record<string, string | number>>;
  /** A data row's index on the row's record (`ResolvedCatalogNode.rowIndex`). */
  readonly rowIndex?: number;
  /** A calendar month block copy's month offset (`ResolvedCatalogNode.monthIndex`). */
  readonly monthIndex?: number;
  /** A row owner that grows with its rows: the collection's row count (`ResolvedCatalogNode.rowCount`). */
  readonly rowCount?: number;
  /** With `rowCount`: the rows the DOM lays out (`ResolvedCatalogNode.rowsShown`). */
  readonly rowsShown?: number;
  /** A windowed row owner's keys and window start (`ResolvedCatalogNode.rowWindow`). */
  readonly rowWindow?: CatalogRowWindowKeys;
}
/** Text keys a text leaf takes from its nearest declaring ancestor (CSS inherited properties). */
const CATALOG_INHERITED_TEXT_KEYS = [
  "fontFamily",
  "fontStyle",
  "lineHeight",
  "letterSpacing",
  "textAlign",
  "textTransform",
  "whiteSpace",
  "wordBreak",
  "overflowWrap",
  // CSS text-decoration is not inherited but propagates to in-flow descendants' text (CSS Text
  // Decoration §1.2) — read the same way; an atomic inline box (a button) stops it.
  "textDecoration",
] as const;
// ToggleButton's native <button> owns these defaults (the UA sheet). Unlike the bound Button (which
// explicitly forwards resolved text CSS), its rule DOM does not inherit them from a wrapper.
// Descendant text must stop at the same CSS inheritance boundary. Not the family: the generated
// sheet reads `--font-sans`, which a wrapper's written font sets (`domBinding.runtime.ts`
// `typographyCss`).
const NO_KEYS: ReadonlySet<string> = new Set();
const TOGGLE_OWN_TEXT_DEFAULTS: ReadonlySet<string> = new Set([
  "fontStyle",
  "letterSpacing",
  "textAlign",
  "textTransform",
  "whiteSpace",
]);
const ownsTextDefault = (
  node: CatalogConsumerNode,
  key: string,
  get: (id: string) => CatalogConsumerNode | undefined,
): boolean =>
  key === "textDecoration"
    ? stopsDecoration(node, get)
    : (["togglebutton", "actionbutton"].includes(node.bindingId ?? "") &&
        TOGGLE_OWN_TEXT_DEFAULTS.has(key)) ||
      (key === "textAlign" && ruleRootTextAlign(node) !== undefined);
/**
 * The `text-align` a rule's own root block states (a Button's · LinkButton's S2 `start`): the generated
 * sheet writes it on the element, so an ancestor's stops there and its words take this one.
 */
function ruleRootTextAlign(node: CatalogConsumerNode): string | undefined {
  const rule = node.ruleId
    ? (activeNeutralRulesTable() as Record<string, ComponentRule>)[node.ruleId]
    : undefined;
  const root = rule?.structure?.composition?.rootSelectors as
    { "&"?: { styles?: Record<string, string> } } | undefined;
  return root?.["&"]?.styles?.["text-align"];
}
/**
 * An atomic inline box (a button · a Link in a block's line) stops an ancestor's text-decoration
 * (CSS Text Decoration §1.2). An item of a flex · grid box is block-level: the line reaches its words.
 */
function stopsDecoration(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
): boolean {
  // (A date input is an item of its field's control box, a flex line in the sheet — the record's Group
  //  says `block`.)
  if (node.bindingId === "dateinput") return false;
  if (!node.layout.display?.startsWith("inline-")) return false;
  let parent = get(node.parentId);
  while (parent?.layout.display === "contents") parent = get(parent.parentId);
  return !parent || !/flex|grid/.test(catalogBoxDisplay(parent));
}
/**
 * ADR-300 — the type a SideNav row's · header's Text takes from its owner (the record `derivedProps`
 * the text measure and the Canvas paint read): the owner's size and line height, its weight — a
 * current row's the SideNavItem rule's `isCurrent` weight. Keys the Text writes are left out.
 */
function sideNavText(
  authored: Readonly<Record<string, unknown>>,
  owner: CatalogConsumerNode,
  current: boolean,
): Record<string, number> {
  const out: Record<string, number> = {};
  const weight = current
    ? catalogSideNavCurrentWeight()
    : owner.visual.fontWeight;
  for (const [key, value] of [
    ["fontSize", owner.visual.fontSize],
    ["lineHeight", owner.visual.lineHeight],
    ["fontWeight", weight],
  ] as const)
    if (authored[key] === undefined && Number(value) > 0)
      out[key] = Number(value);
  return out;
}
/** ADR-315 Phase 4 증분 6 — the id suffix of a Column content wrapper's sort mark part. */
export const CATALOG_SORT_MARK_PART = "::part:sort";
/**
 * ADR-315 Phase 4 증분 6 — a Column content wrapper's sort mark (its derived `_sortMark` —
 * `catalogColumnAuthoredSortMark`): direction, order and the box's width (`catalogSortMarkWidth`).
 */
export function catalogSortMarkOf(record: CatalogConsumerNode):
  | {
      readonly direction: "ascending" | "descending";
      readonly order?: number;
      readonly width: number;
    }
  | undefined {
  const mark = record.derivedProps?._sortMark;
  if (typeof mark !== "string") return undefined;
  const [direction, place] = mark.split(":");
  if (direction !== "ascending" && direction !== "descending") return undefined;
  const order = place ? Number(place) : undefined;
  return {
    direction,
    ...(order !== undefined ? { order } : {}),
    width: catalogSortMarkWidth(order),
  };
}
/** What a state row writes that the parts inside inherit. */
const STATE_INHERITED_KEYS = ["color", ...CATALOG_INHERITED_TEXT_KEYS];
function inheritedTextOf(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
  locale?: string,
): Record<string, string | number | boolean> | undefined {
  const out: Record<string, string | number | boolean> = {};
  if (locale) out.fontLocale = locale;
  let missing = CATALOG_INHERITED_TEXT_KEYS.filter(
    (key) => node.visual[key] === undefined && !ownsTextDefault(node, key, get),
  );
  for (
    let cursor = get(node.parentId);
    cursor && missing.length;
    cursor = get(cursor.parentId)
  )
    missing = missing.filter((key) => {
      const value = cursor!.visual[key];
      if (value === undefined) {
        if (!ownsTextDefault(cursor!, key, get)) return true;
        // (A toggle's native `<button>`: the UA sheet's.)
        if (key === "textAlign")
          out[key] = ruleRootTextAlign(cursor!) ?? "center";
        return false;
      }
      out[key] = value;
      return false;
    });
  return Object.keys(out).length ? out : undefined;
}
/** Descendants whose inherited text reads `node` (re-planned when its text keys change). */
function textInheritors(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
): CatalogConsumerNode[] {
  const out: CatalogConsumerNode[] = [];
  const visit = (id: string) => {
    const child = get(id);
    if (!child) return;
    out.push(child);
    for (const next of child.children) visit(next);
  };
  for (const id of node.children) visit(id);
  return out;
}
/** Of those, the ones a display change moves a decoration to or from (`stopsDecoration`). */
const decorationInheritors = (
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
): CatalogConsumerNode[] =>
  textInheritors(node, get).filter(
    (child) =>
      inheritedTextOf(child, get)?.textDecoration !==
      child.inheritedText?.textDecoration,
  );
/** Inputs of a record's own box that its fill children project against. */
const boxInputsChanged = (
  left: CatalogConsumerNode | undefined,
  right: CatalogConsumerNode,
): boolean =>
  !left ||
  !sameFields(left.layout, right.layout) ||
  !sameFields(left.sizing, right.sizing) ||
  JSON.stringify(left.fillSizing ?? null) !==
    JSON.stringify(right.fillSizing ?? null) ||
  ["width", "height", "minWidth", "minHeight", "aspectRatio"].some(
    (key) => left.visual[key] !== right.visual[key],
  ) ||
  left.bindingId !== right.bindingId;
const textKeysChanged = (
  left: CatalogConsumerNode | undefined,
  right: CatalogConsumerNode,
): boolean =>
  CATALOG_INHERITED_TEXT_KEYS.some(
    // lineHeight has its own pruned dependency walk (lineHeightInheritors).
    (key) => key !== "lineHeight" && left?.visual[key] !== right.visual[key],
  );
/**
 * The author's DOM attributes of a collapsed composite instance: the instance node's (the element
 * the author edits), else its template root's.
 */
function domAttributes(
  top: ResolvedCatalogNode,
  target: ResolvedCatalogNode,
): Pick<CatalogConsumerNode, "htmlId" | "className" | "ariaLabel"> {
  const htmlId = top.htmlId ?? target.htmlId;
  const className = top.className ?? target.className;
  const ariaLabel = top.ariaLabel ?? target.ariaLabel;
  return {
    ...(htmlId ? { htmlId } : {}),
    ...(className ? { className } : {}),
    ...(ariaLabel ? { ariaLabel } : {}),
  };
}

/** The optional authored fields a record carries only when the resolved node declares them. */
function authoredFields(
  node: ResolvedCatalogNode,
): Pick<
  CatalogConsumerNode,
  | "fills"
  | "fillSizing"
  | "themeOverride"
  | "authoredLayout"
  | "htmlId"
  | "className"
  | "ariaLabel"
> {
  return {
    ...(node.fills ? { fills: node.fills } : {}),
    ...(node.fillSizing ? { fillSizing: node.fillSizing } : {}),
    ...(node.themeOverride ? { themeOverride: node.themeOverride } : {}),
    ...(node.authoredLayout ? { authoredLayout: node.authoredLayout } : {}),
    ...(node.htmlId ? { htmlId: node.htmlId } : {}),
    ...(node.className ? { className: node.className } : {}),
    ...(node.ariaLabel ? { ariaLabel: node.ariaLabel } : {}),
  };
}
export interface CatalogRootMetrics {
  readonly revision: number;
  readonly changedIds: readonly string[];
  readonly removedIds: readonly string[];
  readonly affectedRootIds: readonly string[];
  readonly layoutInputVisits: number;
  readonly resolverVisits: number;
  /** Pruned re-resolution `include` predicate calls (one per sibling of every ancestor). */
  readonly resolverIncludeChecks: number;
  readonly affectedInstanceCount: number;
  readonly canvasInputUpdates: number;
  readonly domInputUpdates: number;
  readonly traversedWholeInputGraph: boolean;
}

// Parts and their wraps are immutable inputs; an apply replaces the parts array. Index each
// version once so a page body's content wrapper does not scan all children for every child.
const wrapperIndexes = new WeakMap<
  readonly CatalogComposedPart[],
  ReadonlyMap<string, CatalogComposedPart>
>();
function wrapperIndex(
  parts: readonly CatalogComposedPart[],
): ReadonlyMap<string, CatalogComposedPart> {
  let index = wrapperIndexes.get(parts);
  if (!index) {
    const next = new Map<string, CatalogComposedPart>();
    for (const part of parts)
      for (const id of part.wraps ?? [])
        // The original find chose the first part when two wrappers name the same child.
        if (!next.has(id)) next.set(id, part);
    index = next;
    wrapperIndexes.set(parts, index);
  }
  return index;
}
/**
 * A record's Rust children: its leading composed parts, its children (a wrapper part standing in
 * for the children it wraps, at the first of them), then its Slot chrome.
 */
function layoutChildrenOf(
  children: readonly string[],
  parts: readonly CatalogComposedPart[],
  chromeId: string | undefined,
  orderOf?: (id: string) => number,
): string[] {
  if (!parts.length) {
    const out = [...orderedChildren(children, orderOf)];
    if (chromeId) out.push(chromeId);
    return out;
  }
  const wrappers = wrapperIndex(parts);
  const out = parts
    .filter((part) => !part.wraps && !wrappers.has(part.id))
    .map((part) => part.id);
  const placed = new Set(out);
  for (const child of orderedChildren(children, orderOf)) {
    const wrapper = wrappers.get(child);
    if (!wrapper) {
      out.push(child);
      placed.add(child);
    } else if (!placed.has(wrapper.id)) {
      out.push(wrapper.id);
      placed.add(wrapper.id);
    }
  }
  // (A wrapper that stands with nothing in it — `standsEmpty`.)
  for (const part of parts)
    if (part.standsEmpty && !part.wraps?.length) out.push(part.id);
  if (chromeId) out.push(chromeId);
  return out;
}

/** CSS `order` places a flex / grid item by its order, then source order (a stable sort). */
function orderedChildren(
  children: readonly string[],
  orderOf?: (id: string) => number,
): readonly string[] {
  return orderOf
    ? children
        .map((child, index) => ({ child, index, order: orderOf(child) }))
        .sort((a, b) => a.order - b.order || a.index - b.index)
        .map((entry) => entry.child)
    : children;
}

/** The id suffix of a page body's content part (`pageBodySplit`). */
const PAGE_BODY_CONTENT_PART = "::part:page-content";
/**
 * Engine keys a page body's content part takes from the body: how its children are laid out (and
 * the line box their inline content sits on) and the body's own block size limits — the box that
 * grows. The rest (the frame's size and place, overflow, border, margin, insets) stays on the
 * body's viewport box.
 */
const PAGE_BODY_CONTENT_KEYS: ReadonlySet<string> = new Set([
  "display",
  "flexDirection",
  "flexWrap",
  "alignItems",
  "alignContent",
  "justifyContent",
  "justifyItems",
  "rowGap",
  "columnGap",
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridTemplateAreas",
  "gridAutoFlow",
  "gridAutoRows",
  "gridAutoColumns",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "maxHeight",
  "lineHeight",
  "strutBaseline",
  "strutXHeight",
]);
/** ADR-326 Phase 5 — an open `tree` Cascader item's row box (`cascaderOpenSplit`). */
const CASCADER_ROW_PART = "::part:cascader-row";

/**
 * The keys an open `tree` item keeps of its style — its place among its list's rows (flex · grid
 * placement). The rest — its size, margin, border, inset, position, grid — is its row's: the DOM's
 * row is its RAC TreeItem, its items' rows its siblings (판독 1 #3 — an item's width narrowed them,
 * 수리 검증 #2 — its `left` moved them).
 */
const CASCADER_ITEM_KEYS: ReadonlySet<string> = new Set([
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "alignSelf",
  "justifySelf",
  "order",
  "gridColumnStart",
  "gridColumnEnd",
  "gridRowStart",
  "gridRowEnd",
  "gridArea",
]);
/**
 * ADR-326 Phase 5 (§4.5) — an open `tree` Cascader item on the Canvas: RAC Tree draws its row and
 * then its items' rows (flat), so the item's box is a column — its row is a composed part around
 * its own parts (check mark · label · chevron) holding the item's grid and inset, and its items'
 * rows stack below it (as a TreeItem's `TreeItemContent` — `catalogTreeItemLayout`).
 */
function cascaderOpenSplit(style: Record<string, unknown>): {
  item: Record<string, unknown>;
  row: Record<string, string | number>;
} {
  const item: Record<string, unknown> = {};
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(style))
    (CASCADER_ITEM_KEYS.has(key) ? item : row)[key] = value;
  item.display = "flex";
  item.flexDirection = "column";
  item.alignItems = "stretch";
  return { item, row: row as Record<string, string | number> };
}
const INSET_KEYS = ["insetLeft", "insetTop", "insetRight", "insetBottom"];
/** What a page body's split reads of the body (`CatalogCompositionRoot.pageBody`). */
interface PageBodyShape {
  /**
   * An authored Height (`catalogPageBodyHeightAuthored`): the body is that tall — its content part
   * fills it (Chrome squeezes) and scrolls in it past it.
   */
  readonly authoredHeight: boolean;
  /** An authored position: the body is its absolute children's containing block (Chrome's). */
  readonly positioned: boolean;
  /** Without a Height: the content's minimum — the body's Min H, else the screen. */
  readonly contentMinHeight: string;
}
/**
 * A page body's two engine boxes, as Chrome's page is (ledger §body 는 뷰포트가 아니다): the
 * viewport box (the frame — `pageFrameStyle` — overflow and the rest of the body's box; one block
 * child) and the content part (`PAGE_BODY_CONTENT_KEYS`; the body's Min H — the frame fits it — or
 * the authored Height's 100%). The viewport is positioned (unless placed) so the body's absolute children keep it as
 * their containing block (the initial containing block — the content part is `position: static`).
 */
function pageBodySplit(
  style: Record<string, unknown>,
  body: PageBodyShape,
): {
  viewport: Record<string, unknown>;
  content: Record<string, string | number>;
} {
  const viewport: Record<string, unknown> = {};
  const content: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(style))
    if (PAGE_BODY_CONTENT_KEYS.has(key)) content[key] = value;
    // (Without a Height the minimum is the content's, resolved — `contentMinHeight`.)
    else if (key === "minHeight") {
      if (body.authoredHeight) content[key] = value;
    } else viewport[key] = value;
  viewport.display = "block";
  // (Insets without a position stay unused, as before — a relative box would move by them.)
  if (
    viewport.position === undefined &&
    !INSET_KEYS.some((key) => viewport[key] !== undefined)
  )
    viewport.position = "relative";
  if (body.authoredHeight) content.height = "100%";
  else content.minHeight = body.contentMinHeight;
  if (!body.positioned && viewport.position !== undefined)
    content.position = "static";
  // (Grid track lists stay arrays — the engine reads them as they are.)
  return { viewport, content: content as Record<string, string | number> };
}
/**
 * A page body's authored Height that sizes it — a length, `%` or `vh` (Parent · Viewport): its
 * frame is that tall and the content scrolls in it. None, `auto` or `fit-content`: the body grows
 * with its content (its frame follows — user 2026-11-13, in place of a Builder-only frame height).
 */
export function catalogPageBodyHeightAuthored(
  record: CatalogConsumerNode,
): boolean {
  const height = record.sizing.height ?? record.visual.height;
  return (
    height != null &&
    height !== "" &&
    height !== "auto" &&
    height !== "fit-content"
  );
}
/**
 * A page frame's height: as tall as its content without an authored Height (`fit-content` — the
 * keyword, not `auto`: a page frame is a page grid item and an `auto` height stretches to its row,
 * an empty page took the long page beside it — a size keyword wins over the stretch, §23). A `%`
 * Height is of the breakpoint's screen (the page's parent is the viewport — Publish's html and
 * body are 100%), as a `vh` one; `undefined` = the authored length as it is.
 */
function catalogPageFrameHeight(
  record: CatalogConsumerNode,
  screen: number,
): string | undefined {
  if (!catalogPageBodyHeightAuthored(record)) return "fit-content";
  const height = record.sizing.height ?? record.visual.height;
  const relative =
    typeof height === "string"
      ? /^(\d+(?:\.\d+)?)(%|vh)$/.exec(height.trim())
      : null;
  return relative ? `${(Number(relative[1]) / 100) * screen}px` : undefined;
}
/**
 * A page body's content minimum without a Height: its Min H (px · `%` · `vh` of the screen, any
 * other length as authored), else the screen (Body's `min-height: 100%`).
 */
function catalogPageContentMinHeight(
  record: CatalogConsumerNode,
  screen: number,
): string {
  const authored = record.sizing.minHeight ?? record.visual.minHeight;
  if (authored == null || authored === "" || authored === "auto")
    return `${screen}px`;
  const px = pageLength(record, "minHeight", screen);
  if (px !== undefined) return `${px}px`;
  return typeof authored === "number" ? `${authored}px` : String(authored);
}
/** A page body's authored length in px (px · `vh` · `%` of the page), if any. */
function pageLength(
  record: CatalogConsumerNode,
  key: "height" | "minHeight",
  pageHeight: number,
): number | undefined {
  const authored = record.sizing[key] ?? record.visual[key];
  if (typeof authored === "number" && authored > 0) return authored;
  const length =
    typeof authored === "string"
      ? /^(\d+(?:\.\d+)?)(px|vh|%)$/.exec(authored.trim())
      : null;
  const value = length ? Number(length[1]) : 0;
  if (value > 0)
    return length![2] === "px" ? value : (value / 100) * pageHeight;
  return undefined;
}

function identity(node: ResolvedCatalogNode): string {
  const base = `${node.instancePath.join("/")}::${node.sourceId}`;
  return node.rowKey === undefined
    ? base
    : catalogRowRecordId(base, node.rowKey);
}
/** A data row record's identity: the row template position's, then this and the row key. */
export { CATALOG_ROW_SEPARATOR } from "../resolution/recordIdentity";
/** The row template position's identity of a (data row) record identity. */
export function catalogRowTemplateIdentity(recordId: string): string {
  const at = recordId.indexOf(CATALOG_ROW_SEPARATOR);
  return at < 0 ? recordId : recordId.slice(0, at);
}
/**
 * Children of a collapsed record: the innermost root's children, then each composite layer's own
 * children after its template root (instance-owned or template children, in order).
 */
function collapsedChildren(
  layers: readonly ResolvedCatalogNode[],
): readonly ResolvedCatalogNode[] {
  if (layers.length === 1) return layers[0].children;
  return [
    ...layers[layers.length - 1].children,
    ...layers
      .slice(0, -1)
      .reverse()
      .flatMap((layer) => layer.children.slice(1)),
  ];
}
/** Every graph source a record reads: its own and those of its collapsed layers. */
/** ADR-326 HC4 — queued records under one record from which they resolve together. */
const BULK_PRUNED_MIN = 16;
/** A Table's own parts — a prop of one can change what the Table's column projection draws. */
const TABLE_PART_TYPES: ReadonlySet<string> = new Set([
  "TableHeader",
  "Column",
  "TableBody",
  "Row",
  "Cell",
]);
function recordSources(record: CatalogConsumerNode): readonly string[] {
  return record.collapsedSourceIds
    ? [record.sourceId, ...record.collapsedSourceIds]
    : [record.sourceId];
}
/** One record update computed before any root state changes (all consumer code runs here). */
interface RecordPlan {
  readonly id: string;
  readonly record: CatalogConsumerNode;
  readonly rootId: NodeId;
  readonly style: Record<string, unknown>;
  readonly styleChanged: boolean;
  /**
   * A page root's frame on the page grid (size and placement): it reads the page entry, which the
   * record does not carry — compared with the frame applied last, not with `styleFor(old)`.
   */
  readonly frame: Record<string, unknown> | undefined;
  readonly chrome: SlotChromeInput | undefined;
  readonly parts: readonly CatalogComposedPart[];
}
interface ConsumePlan {
  /** Absent for a data-row refresh (no document step). */
  readonly result?: CatalogTransactionResult;
  /** Per affected root: removed ids, then updates — applied in this order. */
  readonly roots: readonly {
    readonly rootId: NodeId;
    readonly removed: readonly string[];
    readonly updates: readonly RecordPlan[];
    /** Structural path only: the root's new member set (empty = the root is gone). */
    readonly members?: ReadonlySet<string>;
  }[];
  readonly nextRootIds?: readonly NodeId[];
  readonly rootChildren?: readonly string[];
  readonly computeLayout: boolean;
  readonly metrics: Omit<
    CatalogRootMetrics,
    "canvasInputUpdates" | "domInputUpdates"
  >;
}
type Notice = { readonly id: string; readonly record?: CatalogConsumerNode };
/**
 * The keys of the rows `next` reads differently from `last` (a row, its fields, its place among its
 * siblings' keys — not its child rows, compared themselves) into `changed`: a row edit's refresh
 * (`refreshRows(ids, "values")`) keeps the other rows' records. Every key, with no `last`.
 */
function catalogChangedRowKeys(
  last: readonly CatalogBoundRow[] | undefined,
  next: readonly CatalogBoundRow[] | undefined,
  changed: Set<string>,
): void {
  // (A row JSON cannot write — a BigInt — reads as changed: resolved again.)
  let unread = 0;
  const text = (value: unknown) => {
    try {
      return JSON.stringify(value);
    } catch {
      return `unread ${(unread += 1)}`;
    }
  };
  const flat = (rows: readonly CatalogBoundRow[] | undefined) => {
    const out = new Map<string, string>();
    const visit = (list: readonly CatalogBoundRow[]) => {
      for (const row of list) {
        const { children, ...own } = row;
        out.set(row.key, text([own, children?.map((child) => child.key)]));
        if (children) visit(children);
      }
    };
    if (rows) visit(rows);
    return out;
  };
  const before = flat(last),
    after = flat(next);
  for (const [key, value] of after)
    if (before.get(key) !== value) changed.add(key);
  for (const key of before.keys()) if (!after.has(key)) changed.add(key);
}
/** What a refresh outside a step does with the rows read (`CatalogCompositionRoot.rowRefresh`). */
type CatalogRowRefresh = "rows" | "window" | "reorder" | "columns" | "values";
type PageFrameRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/** Bindings whose label stays on one line (min-content = max-content) unless the record says `white-space: normal` — `catalogBindingKeepsOneLine`. */
const noWrapTextBindings: ReadonlySet<string> = new Set([
  "button",
  "label",
  // Table.css `.react-aria-Cell, .react-aria-Column`: one line cut with an ellipsis.
  "cell",
  "column",
]);
/**
 * Whether a text leaf stays on one line by its binding (`noWrapTextBindings`) — unless its record says
 * `white-space: normal`, as the DOM writes `metrics.whiteSpace` over the binding's `nowrap`. ADR-257
 * Phase 3: a Table cell's line follows its S2 `overflowMode` (the rule's `white-space`); 2026-11-15: a
 * toggle's label wraps in its column (S2 — the toggle templates' `whiteSpace: normal`).
 */
export function catalogBindingKeepsOneLine(node: {
  readonly bindingId?: string;
  readonly visual: Readonly<Record<string, unknown>>;
}): boolean {
  if (!noWrapTextBindings.has(node.bindingId ?? "")) return false;
  return node.visual.whiteSpace !== "normal";
}
/**
 * Text bindings that paint one line (`white-space: nowrap`: the button label, `Label.css`, the
 * field value); every other text wraps at its box width (CSS `normal`), as the layout measures.
 */
export const CATALOG_NOWRAP_TEXT_BINDINGS: ReadonlySet<string> = new Set([
  ...noWrapTextBindings,
  "selectvalue",
]);
/** Leaves whose rule places its words itself (a cell's alignment, a row's indent). */
const ownPlacedWords: ReadonlySet<string> = new Set([
  "breadcrumb",
  "cell",
  "column",
  "selectvalue",
  "treeitem",
]);
/**
 * A text leaf that is a flex row (Link · StatusLight · Badge · Kbd · FieldError · a Text given `display: flex`):
 * in the DOM its words are a flex item (CSS Flexbox §4), sized and placed by the row — not a block of lines
 * as wide as the box.
 */
export const stacksItems = (node: CatalogConsumerNode): boolean =>
  String(node.layout.flexDirection ?? "row").startsWith("column");
/** Where `align-items` puts an item in its line's free space: 0 at the start, 1 at the end. */
export const alignShare = (align: unknown): number =>
  String(align ?? "").endsWith("center")
    ? 0.5
    : /(^|-| )end$/.test(String(align ?? ""))
      ? 1
      : 0;
/** `justify-content`, the same — of items that may not spread (one item, or a dot and its label). */
export const justifyShare = (justify: unknown): number =>
  /^(unsafe )?center$/.test(String(justify ?? ""))
    ? 0.5
    : /(^|-| )(end|right)$/.test(String(justify ?? ""))
      ? 1
      : 0;
function wordsAreFlexItem(node: CatalogConsumerNode): boolean {
  const { display } = node.layout;
  return (
    node.children.length === 0 &&
    (display === "flex" || display === "inline-flex") &&
    (node.bindingId === "statuslight" || !stacksItems(node)) &&
    !heightOnlyTextTypes.has(node.ruleId ?? "") &&
    !ownPlacedWords.has(node.bindingId ?? "") &&
    // (A Slider's value stands in its digits' box at the side its row gives — `sliderValueText`.)
    node.derivedProps?._valueChars === undefined
  );
}
/**
 * That item's width in `available`: its automatic minimum is its longest word (§4.5) — none where a word may
 * break anywhere or the item clips (a Badge's `.badge-text`, `overflow: hidden`).
 */
function flexWordsWidth(
  node: CatalogConsumerNode,
  available: number,
  minContent: number,
  font: Pick<CatalogTextFont, "overflowWrap" | "wordBreak">,
): number {
  return node.bindingId === "badge" ||
    font.overflowWrap === "anywhere" ||
    font.wordBreak === "break-all" ||
    font.wordBreak === "break-word"
    ? Math.max(available, 1)
    : Math.max(available, minContent);
}
/** Bindings that must measure their label (a missing font metric is an input error). */
const requiredTextBindings = new Set(["button", "label"]);
/**
 * Field value sub-parts whose width is the field's (flex / `width: 100%` in the owner's box), not
 * their text: the placeholder or value sets only the line box height.
 */
const heightOnlyTextTypes = new Set([
  "Input",
  "SelectValue",
  "TextArea",
  "TokenInput",
]);
/**
 * Height-only field text that wraps at its width (S2 체크리스트 §4.1 TokenField Phase 3): RAC's TokenInput
 * is a `pre-wrap` contenteditable whose height follows its lines — a long value wraps on the Publish, so
 * the Canvas re-measures it at the box width (`rewrap`), as a Text. (An Input is one line; a TextArea's
 * height is its rows.)
 */
const wrappingFieldTextTypes = new Set(["TokenInput"]);
/** Icon-font glyph bindings (Skia `icon_font`). */
const glyphBindings = new Set(["icon", "illustration"]);

/**
 * Layout text measurement (CanvasKit paragraph metrics). Without `maxWidth`: single-line
 * max-content `width`, optional min-content `minWidth` and one line box `height`; with
 * `maxWidth`: the wrapped `height` at that content width.
 */
export interface CatalogTextMeasure {
  /** Native CSS line-box metrics, when available; independent of the glyph paint backend. */
  lineMetrics?(
    font: CatalogTextFont,
  ): { height: number; baseline: number } | undefined;
  inline?(
    text: string,
    font: CatalogTextFont,
    runs?: readonly CatalogTextRunFont[],
  ): import("./engineTypes").InlineTextShape;
  (
    text: string,
    font: CatalogTextFont,
    maxWidth?: number,
    /** ADR-299 — a range-formatted text's runs over `text` (each run's own font over `font`). */
    runs?: readonly CatalogTextRunFont[],
    /**
     * ADR-319 Phase 3 — the text leaf record measured (`rewrap`): while a size preview holds the
     * measure's paragraphs (`hold`), its shaped paragraph is kept and laid out again at a new width.
     */
    leaf?: string,
  ): {
    width: number;
    height: number;
    minWidth?: number;
    exactWidth?: number;
    /** First line after this exact wrap width; absent for a legacy measurer. */
    firstBaseline?: number;
  };
  /**
   * The font's CSS box (the DOM's `fontBoundingBox*` ascent · descent and its x-height) — what a
   * CSS line box is built from: a text's baseline (`leafBaseline`), a block's strut
   * (`strutBaseline`) and `vertical-align: middle` (`strutXHeight`). Absent = the engine's
   * fallbacks (an atomic inline's baseline at its bottom edge).
   */
  fontBox?(font: CatalogTextFont): CatalogFontBox | undefined;
  /**
   * ADR-319 Phase 3 (Decision 3) — keep the paragraphs measured for a `leaf` until the returned
   * release (a size preview: Canvas size · spacing handles, the Styles size · spacing fields):
   * one per leaf, shaped once and laid out again per width. The release deletes them at once
   * (they are never drawn). Absent = no paragraph to keep (Canvas 2D · a test measure).
   */
  hold?(): () => void;
}
/** ADR-299 — one run's font over the text's (`textLeaf` → measure): `[start, end)` in the text. */
export interface CatalogTextRunFont {
  readonly start: number;
  readonly end: number;
  readonly fontSize?: number;
  readonly fontWeight?: number;
  readonly fontStyle?: string;
  /** An inline box's start · end beyond the glyphs (padding + border, each side — a token chip), px. */
  readonly inset?: number;
}
/** The text font with a run's own size · weight · style over it. */
export function catalogRunFont(
  font: CatalogTextFont,
  run: CatalogTextRunFont,
): CatalogTextFont {
  return {
    ...font,
    ...(run.fontSize !== undefined ? { fontSize: run.fontSize } : {}),
    ...(run.fontWeight !== undefined ? { fontWeight: run.fontWeight } : {}),
    ...(run.fontStyle !== undefined ? { fontStyle: run.fontStyle } : {}),
  };
}
/** A font's CSS box metrics (`CatalogTextMeasure.fontBox`). */
export interface CatalogFontBox {
  ascent: number;
  descent: number;
  xHeight?: number;
}
/**
 * Legacy font-box baseline estimate for consumers without native line metrics. Platforms can
 * retain fractional CSS baselines; `catalogInlineLineMetrics` prefers those measured values.
 * Without a line height (`normal`) this box uses the font's own ascent + descent.
 */
export function catalogCssLineBaseline(
  box: CatalogFontBox,
  lineHeight: number | undefined,
): number {
  const ascent = Math.round(box.ascent);
  const descent = Math.round(box.descent);
  const line = lineHeight && lineHeight > 0 ? lineHeight : ascent + descent;
  // Preserve the legacy integer-baseline contract only when native metrics are unavailable.
  return Math.floor(ascent + (line - ascent - descent) / 2);
}

/** Inline metrics come from the font or measurer; legacy measurers use a bottom-edge baseline. */
export function catalogInlineLineMetrics(
  measure: CatalogTextMeasure,
  text: string,
  font: CatalogTextFont,
): { height: number; baseline: number } {
  const native = measure.lineMetrics?.(font);
  if (native) return native;
  const box = measure.fontBox?.(font);
  const measured = box ? undefined : measure(text, font);
  const height =
    font.lineHeight > 0
      ? font.fontSize * font.lineHeight
      : box
        ? Math.round(box.ascent) + Math.round(box.descent)
        : measured!.height;
  return {
    height,
    baseline: box
      ? catalogCssLineBaseline(box, height)
      : (measured!.firstBaseline ?? height),
  };
}
/** Outer display `inline` — in a flow box it sits on a line box beside its neighbours. */
export const catalogInlineLevelDisplay = (
  display: string | undefined,
): boolean => display === "inline" || !!display?.startsWith("inline-");
/** Inner display `flow` — a box whose inline-level children sit on line boxes (CSS 2.1 §9.4.2). */
export const flowInnerDisplay = (display: string | undefined): boolean =>
  display === undefined ||
  display === "block" ||
  display === "flow-root" ||
  display === "inline-block" ||
  display === "list-item";
/** Environment of one composition root (a breakpoint switch builds a new root). */
/** One staged-load task (`CatalogCompositionRoot.fill`). */
export interface CatalogFillReport {
  /**
   * `filled`: the root has every record · `partial`: units are left · `idle`: nothing to do ·
   * `failed`: the task's records could not be applied — they were rolled back and the root is not
   * retried until the document changes (or `retryFailed`).
   */
  readonly status: "filled" | "partial" | "idle" | "failed";
  readonly units: number;
  readonly records: number;
  /** Subscriber errors of the delivery (the records stay), or the apply failure. */
  readonly errors: readonly unknown[];
}
/** A partially filled record of a staged load (ADR-307). */
interface FillShell {
  /** The child positions the resolver asks for, in its order (record ids). */
  candidates: readonly string[];
  /** The positions already resolved (a record, or none — disabled, hidden). */
  processed: Set<string>;
}
/** The staged-load state of one page root (ADR-307). */
interface FillState {
  /** The document revision the candidates were read at (`syncFill`). */
  revision: number;
  /** The shells by record id — a shell after its parent shell; the first is the page root's. */
  shells: Map<string, FillShell>;
}
const DEFAULT_FILL_UNIT_LIMIT = 75;

/** A sampled row owner's rows not built (ADR-157 — `CatalogRootOptions.rowSample`). */
export interface CatalogRowRemainderArea {
  /** The collection's rows past the sample. */
  readonly hiddenRows: number;
  /** Their area's height below the sample (the sample's line pitch × the lines left). */
  readonly height: number;
  /** The rows the sample built (the area starts below them). */
  readonly rowIds: readonly string[];
}

export interface CatalogRootOptions {
  /** Theme replacement only: resolve fresh, then compare against these current engine inputs. */
  reuseGeometryFrom?: CatalogCompositionRoot;
  /** Coordinate an environment change with this transaction, before consumers are published. */
  consumeStep?: (
    step: Parameters<CatalogStepConsumer>[0],
    consume: CatalogStepConsumer,
  ) => ReturnType<CatalogStepConsumer>;
  breakpoint?: BreakpointName;
  /**
   * The DOM's viewport is not the breakpoint's screen (Compare Mode's iframe is as tall as the page):
   * viewport units go out in the screen's px (`screenUnits.ts`). Absent = the units as written.
   */
  screenUnits?: boolean;
  /** Product layout: pages as frames on the page container grid (ADR-232). */
  pageFrames?: boolean;
  /**
   * ADR-307 staged load: build `firstPage` (default: the project's first) in full and every other
   * page root as a shell — its root record and frame, no children — until `fill` adds its children
   * in units. A page root whose frame size depends on its content is built in full. `unitLimit`:
   * the document nodes one unit may hold (a heavier plain container is added as a shell of its own
   * and its children are the next units).
   */
  stagedLoad?: { readonly firstPage?: string; readonly unitLimit?: number };
  /**
   * `columns: "auto"`: the monitor width (CSS px, `screen.width`) the column count derives from
   * with the page grid's fit zoom (ADR-274 — the camera zoom is not an input).
   */
  screenWidth?: number;
  /** Theme color mode the Canvas resolves theme variables in (the DOM's `data-theme` scope). */
  colorMode?: "light" | "dark";
  /**
   * The display's device pixel ratio the engine snaps border widths to (Blink `ClampLineWidth` —
   * a 0.5px hairline lays out and draws 1px at DPR 1, as the Preview beside it). Absent = no snap.
   */
  devicePixelRatio?: number;
  /**
   * An Image's natural size by its `src`, once the consumer knows it (the Canvas's decoded picture):
   * the Image's content size, as the browser sizes an `<img>` — the width of a Fit content Image,
   * the height of one whose height follows its width. Unknown (not loaded · no `src` · failed) =
   * no content size. Absent on the DOM consumers (the browser sizes the `<img>`). The consumer
   * tells the root when a size becomes known (`refreshImageSizes`).
   */
  imageSize?: (
    src: string,
  ) => { readonly width: number; readonly height: number } | undefined;
  /** Data rows of bound collections (the data store); absent = template items only. */
  rows?: CatalogRowSource;
  /** ADR-315 — the Preview's state of a bound Table (runtime, never the document); absent = none. */
  tableState?: CatalogTableStateSource;
  onDialogProjectionReady?: (root: CatalogCompositionRoot) => void;
  /** Layout-derived rows changed outside a document step. */
  onProjectedRowsChanged?: (root: CatalogCompositionRoot) => void;
  /**
   * The Preview · Publish's row windows (`resolveCatalogNode`'s `rowWindow` — a virtual-scrolled
   * Table's records are the rows around the ones shown). Absent = every row.
   */
  rowWindow?: CatalogRowWindowSource;
  /**
   * The Builder's sample policy (ADR-157): a row owner that grows with its rows builds only the
   * rows its page shows (`catalogRowSampleCount` — `resolveCatalogNode`'s `rowSample`); the rest
   * are not built, their area keeps its height (the sample's line pitch ×
   * the lines left — `settleRowRemainders`) and the Canvas marks it "+N more". Absent = every row.
   */
  rowSample?: boolean;
  /** The Builder keeps a hidden node as `display: none` (`resolveCatalogNode`'s `keepHidden`). */
  keepHidden?: boolean;
  /**
   * The sampled lists' rows are not the rows their pages show (`rowSample` — a list seen for the
   * first time builds the rows of the smallest row height until its pitch is measured): call
   * `resampleRows` in a later task (the rows it drops are past the page — nothing shows a gap).
   */
  onRowSampleStale?: () => void;
  /**
   * `{{ name }}` values: project variables and runtime values (the Preview). Absent = the
   * document's variables at their defaults (the Canvas's designed asymmetry, ADR-214 R2).
   */
  state?: CatalogStateSource;
  /**
   * The session selects one definition. Layouts share a grid, as do Library and Local.
   * Other component templates open in isolation.
   */
  definitionView?: CatalogDefinitionViewId;
}
/** A page root's percentage width at the breakpoint viewport width (`"50%"` → `"960px"`). */
function viewportPercentWidth(
  value: unknown,
  viewportWidth: number,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^\s*(-?\d+(?:\.\d+)?)%\s*$/.exec(value);
  return match ? `${(Number(match[1]) / 100) * viewportWidth}px` : undefined;
}
/** The graph's page container declaration in the old placement derivation's input shape. */
export function catalogPageLayoutSettings(
  layout: PageLayoutDeclaration | undefined,
): PageLayoutSettingsDocument | undefined {
  if (!layout) return undefined;
  const gap: Partial<Record<BreakpointName, number>> = {};
  const columns: Partial<Record<BreakpointName, number | "auto">> = {};
  for (const [name, tier] of Object.entries(layout.breakpoints ?? {})) {
    if (tier?.gap !== undefined) gap[name as BreakpointName] = tier.gap;
    if (tier?.columns !== undefined)
      columns[name as BreakpointName] = tier.columns;
  }
  return {
    ...(layout.direction ? { direction: layout.direction } : {}),
    ...(layout.gap !== undefined ? { gap: layout.gap } : {}),
    ...(layout.columns !== undefined ? { columns: layout.columns } : {}),
    ...(layout.autoFitZoom !== undefined
      ? { autoFitZoom: layout.autoFitZoom }
      : {}),
    responsive: { gap, columns },
    placementModel: "derived",
  };
}
/** A page placement (base + breakpoint layers) in the old per-key cascade shape. */
export function catalogPagePlacement(
  placement: PagePlacementDeclaration,
): PagePlacement {
  const responsive: Record<
    string,
    Partial<Record<BreakpointName, string | number>>
  > = {};
  for (const [name, values] of Object.entries(placement.breakpoints ?? {}))
    for (const [key, value] of Object.entries(values ?? {}))
      (responsive[key] ??= {})[name as BreakpointName] = value;
  return { style: { ...placement.base }, responsive };
}
/** Font inputs of one text measure (the typography the Canvas paragraph and the DOM share). */
export interface CatalogTextFont {
  locale?: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  /** CSS font-family list; absent = the default family. */
  fontFamily?: string;
  fontStyle?: string;
  letterSpacing?: number;
  wordBreak?: string;
  overflowWrap?: string;
  /** CSS `white-space`: whether line breaks in the text collapse (normal · nowrap) or hold. */
  whiteSpace?: string;
}

/**
 * A text leaf: a childless node with a text source (`resolveTextSourceText`, the Preview/Skia
 * contract) and a font size. Its measured content box is the Rust intrinsic input.
 */
function textLeaf(
  node: CatalogConsumerNode,
  typeName: string,
  suffix = "",
  inheritedLineHeight?: number,
):
  | {
      text: string;
      font: CatalogTextFont;
      /** `white-space` keeps the text on one line (nowrap/pre). */
      singleLine: boolean;
      /** ADR-299 — a range-formatted text's run fonts over `text`. */
      runs?: readonly CatalogTextRunFont[];
    }
  | undefined {
  if (node.derivedProps?._fieldComposed === true) return undefined;
  if (
    node.children.length > 0 &&
    node.bindingId !== "tokeninput" &&
    // (S2 체크리스트 §9.3: a SelectValue's value shape is hidden while nothing is selected — it
    //  measures its text then; shown, it is a box of its nodes.)
    !(
      node.bindingId === "selectvalue" &&
      node.derivedProps?._valueTemplate !== true
    )
  )
    return undefined;
  const own = resolveTextSourceText(
    typeName,
    // (ADR-256 Phase 9: a text RAC writes — a calendar's heading, a calendar picker's value — is the
    // record's derived `children`.)
    (typeof node.derivedProps?.children === "string"
      ? { ...node.props, children: node.derivedProps.children }
      : node.props) as Record<string, unknown>,
  );
  const typography = catalogTextTypography(node);
  const text = own
    ? applyTextTransform(own + suffix, typography.textTransform)
    : own;
  if (!text) return undefined;
  // (An owner-derived type — a SideNav row's Text, ADR-300 — over its own.)
  const fontSize = Number(node.derivedProps?.fontSize ?? node.visual.fontSize);
  const lineHeight = Number(
    node.derivedProps?.lineHeight ??
      node.visual.lineHeight ??
      inheritedLineHeight ??
      0,
  );
  const tokens =
    node.bindingId === "tokeninput" ? catalogTokenRanges(text) : undefined;
  const runs = catalogTextRunStyles(
    node.textRuns,
    typography.textTransform,
    node.visual.textDecoration,
  )?.map(({ start, end, fontSize, fontWeight, fontStyle }) => ({
    start,
    end,
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(fontWeight !== undefined ? { fontWeight } : {}),
    ...(fontStyle !== undefined ? { fontStyle } : {}),
    // (S2 체크리스트 §4.1 TokenField Phase 3: a token's chip — its inline start · end, the paint's.)
    ...(tokens?.some((token) => token.start === start && token.end === end)
      ? { inset: catalogTokenInset(node.props.size) }
      : {}),
  }));
  const required = requiredTextBindings.has(node.bindingId ?? "");
  if (!(fontSize > 0) || (required && !(lineHeight > 0))) {
    if (required) throw new Error(`CATALOG_TEXT_METRIC_REQUIRED:${node.id}`);
    return undefined;
  }
  // RAC Breadcrumbs' current (last) crumb — its own text or its label Text child: catalog
  // `Breadcrumb.currentTextWeight` (the Canvas crumb primitive paints `_isLast` at the same weight;
  // DOM `Breadcrumbs.css` writes the value on the Link, which the label Text inherits).
  // (A Link's is derived on its record — `derivedOf`.)
  const current =
    (typeName === "Breadcrumb" || typeName === "Text") &&
    node.derivedProps?._isLast === true;
  // S2 Link `isStandalone` — the rule's standalone weight (its containerVariants, the value the
  // paint reads too); an authored weight (≠ the rule's 400) wins, as the DOM inline style wins.
  // (An owner-derived weight — a current SideNav row's Text, ADR-300 — over its own.)
  const visualWeight = Number(
    node.derivedProps?.fontWeight ?? node.visual.fontWeight ?? 400,
  );
  const standaloneWeight =
    typeName === "Link" && node.props.isStandalone === true
      ? Number(
          catalogContainerVariantPaint(
            resolveComponentRule("Link") ?? { variants: {}, sizes: {} },
            node.props,
          ).fontWeight,
        )
      : undefined;
  return {
    text,
    font: {
      fontSize,
      fontWeight: current
        ? catalogBreadcrumbCurrentWeight()
        : standaloneWeight && visualWeight === 400
          ? standaloneWeight
          : visualWeight,
      lineHeight: lineHeight > 0 ? lineHeight : 0,
      ...catalogTextTypeface(typography),
      ...(typography.letterSpacing !== undefined
        ? { letterSpacing: typography.letterSpacing }
        : {}),
      ...(typography.wordBreak !== undefined
        ? { wordBreak: typography.wordBreak }
        : {}),
      ...(typography.overflowWrap !== undefined
        ? { overflowWrap: typography.overflowWrap }
        : {}),
      ...(typography.whiteSpace !== undefined
        ? { whiteSpace: typography.whiteSpace }
        : {}),
    },
    singleLine:
      typography.whiteSpace === "nowrap" || typography.whiteSpace === "pre",
    ...(runs ? { runs } : {}),
  };
}

/** An Input with the text it shows: its field's value is derived (`catalogDerivedProps` — a password's its dots). */
const withDerivedText = (record: CatalogConsumerNode): CatalogConsumerNode =>
  record.derivedProps
    ? { ...record, props: { ...record.props, ...record.derivedProps } }
    : record;

/** A box's font size · weight as the DOM has them (its own declaration, else inherited). */
interface CatalogInheritedFont {
  fontSize?: number;
  fontWeight?: number;
}
const INHERITED_FONT_KEYS = ["fontSize", "fontWeight"] as const;
/** A rule without a font of its own (S2 `Text` · `Heading` — `ComponentRule.inheritsFont`). */
const inheritsFont = (type: string): boolean =>
  ruleInheritsFontSize(resolveComponentRule(type));
/**
 * CSS `font-size` · `font-weight` are inherited: a box's value is its own declaration, else its
 * nearest declaring ancestor's. `declared` is what the DOM writes on a record (an authored value,
 * a generated sheet's size value — not a rule default no stylesheet writes, as a frame's 16).
 */
function domFont(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
  declared: (record: CatalogConsumerNode) => CatalogInheritedFont,
  /** The last box the DOM inherits from (an overlay's — it mounts outside the page). */
  isRoot?: (record: CatalogConsumerNode) => boolean,
): CatalogInheritedFont | undefined {
  const out: CatalogInheritedFont = {};
  let missing: readonly (typeof INHERITED_FONT_KEYS)[number][] =
    INHERITED_FONT_KEYS;
  for (
    let cursor: CatalogConsumerNode | undefined = node;
    cursor && missing.length;
    cursor = get(cursor.parentId)
  ) {
    const own = declared(cursor);
    missing = missing.filter((key) => {
      if (own[key] === undefined) return true;
      out[key] = own[key];
      return false;
    });
    if (isRoot?.(cursor)) break;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * A flow box's strut: its DOM font (`domFont` — own or inherited size and weight, else the root's —
 * `installedBaseText`) at its line height (own, inherited, else the root's) — px line height, its
 * baseline and x-height.
 */
function catalogStrut(
  node: CatalogConsumerNode,
  measure: CatalogTextMeasure,
  inheritedLineHeight: number | undefined,
  domFontOf: CatalogInheritedFont | undefined,
):
  | { lineHeight: number; strutBaseline: number; strutXHeight?: number }
  | undefined {
  const base = installedBaseText();
  const fontSize = domFontOf?.fontSize ?? base.fontSize;
  const ratio =
    Number(node.visual.lineHeight) > 0
      ? Number(node.visual.lineHeight)
      : (inheritedLineHeight ?? base.lineHeight);
  const typography = catalogTextTypography(node);
  const font: CatalogTextFont = {
    ...catalogTextTypeface(typography),
    fontSize,
    fontWeight: domFontOf?.fontWeight ?? 400,
    lineHeight: ratio,
  };
  const box = measure.fontBox?.(font);
  if (!box) return undefined;
  const line = catalogInlineLineMetrics(measure, "x", font);
  return {
    lineHeight: line.height,
    strutBaseline: line.baseline,
    ...(box.xHeight !== undefined && box.xHeight > 0
      ? { strutXHeight: box.xHeight }
      : {}),
  };
}

/**
 * CSS `line-height` inheritance: a node without its own line height uses the nearest ancestor's
 * (the unitless ratio, as the DOM inherits it — a Select value span reads its trigger button's).
 */
function inheritedLineHeight(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
): number | undefined {
  if (Number(node.visual.lineHeight) > 0) return undefined;
  for (let cursor = get(node.parentId); cursor; cursor = get(cursor.parentId))
    if (Number(cursor.visual.lineHeight) > 0)
      return Number(cursor.visual.lineHeight);
  return undefined;
}

/**
 * Boxes whose inherited line height is `node`'s: the descendants without their own line height,
 * down to (not past) the next declaring node — text leaves (their line box) and containers (their
 * strut, `catalogStrut`). Re-planned when `node` changes.
 */
function lineHeightInheritors(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
): CatalogConsumerNode[] {
  const out: CatalogConsumerNode[] = [];
  const visit = (id: string) => {
    const child = get(id);
    if (!child || Number(child.visual.lineHeight) > 0) return;
    out.push(child);
    for (const next of child.children) visit(next);
  };
  for (const id of node.children) visit(id);
  return out;
}

/** A DateInput's RAC segment row (`segmentText`). */
interface CatalogDateSegments {
  /** The date field whose RAC DateInput this is (past the field's control Group). */
  ownerType?: string;
  /** The owner's empty-segment font style (`[data-placeholder]` — DateField italic). */
  placeholderFontStyle?: string;
  parts: readonly DateSegmentPart[];
  paddingX: number;
  lineHeight?: number;
}

/** One RAC date segment's text in its DateInput's content box. */
export interface CatalogDateSegmentRun {
  readonly text: string;
  /** Text start (an editable segment's span is inset by its inline padding). */
  readonly x: number;
  readonly editable: boolean;
  /** ADR-309 — an editable segment showing the value (`false`): the field's text paint. */
  readonly placeholder?: boolean;
}

/**
 * The RAC segment row: each part is its own inline span (editable parts padded), a range repeats
 * the row around its separator with the trigger gap. `width` is the row's extent. The segments
 * inherit the DateInput's font (its own size and weight, the nearest line height).
 */
function segmentRuns(
  node: CatalogConsumerNode,
  segmentText: CatalogDateSegments,
  measure: CatalogTextMeasure,
): { runs: CatalogDateSegmentRun[]; width: number; height: number } {
  const typography = catalogTextTypography(node);
  const font: CatalogTextFont = {
    ...catalogTextTypeface(typography),
    fontSize: Number(node.visual.fontSize),
    fontWeight: Number(node.visual.fontWeight ?? 400),
    lineHeight: segmentText.lineHeight ?? 0,
    ...(typography.letterSpacing !== undefined
      ? { letterSpacing: typography.letterSpacing }
      : {}),
  };
  // The empty editable segments take the owner's placeholder font style (DateField italic).
  const placeholderFont = segmentText.placeholderFontStyle
    ? { ...font, fontStyle: segmentText.placeholderFontStyle }
    : font;
  let height = 0;
  const widthOf = (text: string, editable: boolean) => {
    const size = measure(text, editable ? placeholderFont : font);
    height = Math.max(height, size.height);
    return size.exactWidth ?? size.width;
  };
  const runs: CatalogDateSegmentRun[] = [];
  let x = 0;
  const row = () => {
    for (const part of segmentText.parts) {
      const pad = part.editable ? segmentText.paddingX : 0;
      // Each RAC segment is its own flex item: CSS drops the collapsible spaces at its start and
      // end (ko-KR `". "` is 3.6px in the DOM, not the 7.1px of `". "` — no-break spaces stay).
      const text = applyTextTransform(
        part.text.replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, ""),
        typography.textTransform,
      );
      const placeholder = part.editable && part.placeholder !== false;
      runs.push({
        text,
        x: x + pad,
        editable: part.editable,
        ...(part.editable && !placeholder ? { placeholder: false } : {}),
      });
      x += widthOf(text, placeholder) + 2 * pad;
    }
  };
  row();
  return { runs, width: x, height };
}

/** A preview's layout: a previewed `gap` takes the rule's own longhands away (the resolver's, on commit). */
function previewedLayout(
  base: CatalogConsumerNode,
  patch: CatalogRecordPreview,
): CatalogConsumerNode["layout"] {
  if (patch.visual?.gap == null)
    return patch.layout ? { ...base.layout, ...patch.layout } : base.layout;
  const { rowGap: _row, columnGap: _column, ...rest } = base.layout;
  const written = base.authoredLayout as
    { rowGap?: string; columnGap?: string } | undefined;
  return {
    ...rest,
    ...(written?.rowGap !== undefined ? { rowGap: written.rowGap } : {}),
    ...(written?.columnGap !== undefined
      ? { columnGap: written.columnGap }
      : {}),
    ...patch.layout,
  };
}

/** Derived layout values less the ones the author wrote on the node (the DOM inlines those after). */
function withoutWritten(
  node: CatalogConsumerNode,
  authoredVisual: Readonly<Record<string, unknown>> | undefined,
  derived: Record<string, string | number>,
): Record<string, string | number> {
  const keys = Object.keys(derived);
  if (!keys.length) return derived;
  const layout = node.authoredLayout as Record<string, unknown> | undefined;
  const sizing = node.sizing as Record<string, unknown>;
  return Object.fromEntries(
    keys
      .filter(
        (key) =>
          layout?.[key] == null &&
          authoredVisual?.[key] == null &&
          sizing[key] == null,
      )
      .map((key) => [key, derived[key]!]),
  );
}

/** Rust `NodeStyle` input. It has no `padding`/`gap` shorthand (serde drops unknown keys). */
/**
 * What stands before a StatusLight's label: its dot (rule `indicator.dotSize`) and the gap — beside it,
 * or over it in a column (`beside` · `over` = what the two take of the box's width · height).
 */
function catalogStatusLightLead(node: CatalogConsumerNode): {
  dot: number;
  beside: number;
  over: number;
} {
  const rule = (activeNeutralRulesTable() as Record<string, ComponentRule>)
    .StatusLight;
  const size =
    rule?.sizes[String(node.props.size ?? rule.defaultSize)] ??
    (rule?.defaultSize ? rule.sizes[rule.defaultSize] : undefined);
  const gap = Number(node.visual.gap ?? size?.gap ?? 8);
  const dot = size?.indicator?.dotSize ?? 10;
  const lead = dot + (Number.isFinite(gap) ? gap : 8);
  return stacksItems(node)
    ? { dot, beside: 0, over: lead }
    : { dot, beside: lead, over: 0 };
}

/**
 * A grid record's model shape (`_calendarGrid` — `catalogCalendarGrid`): its day columns, week rows
 * and the rows with no day shown (every cell `""`).
 */
function calendarGridShape(
  value: unknown,
): { columns: number; rows: number; emptyRows: number } | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const model = JSON.parse(value) as { weekdays?: unknown; rows?: unknown };
    if (!Array.isArray(model.weekdays) || !Array.isArray(model.rows))
      return undefined;
    return {
      columns: model.weekdays.length,
      rows: model.rows.length,
      emptyRows: model.rows.filter(
        (row) => Array.isArray(row) && row.every((cell) => cell === ""),
      ).length,
    };
  } catch {
    return undefined;
  }
}

/** A Disclosure's top · bottom border for the engine (`catalogDisclosureBorders`). */
function disclosureEngineBorders(
  node: CatalogConsumerNode,
): Record<string, string> {
  const props = { ...node.props, ...node.derivedProps };
  const borders = catalogDisclosureBorders({
    quiet: props.isQuiet === true,
    inGroup: props._inGroup === true,
    last: props._lastChild === true,
  });
  return borders
    ? { borderTop: `${borders.top}px`, borderBottom: `${borders.bottom}px` }
    : {};
}

function styleOf(
  node: CatalogConsumerNode,
  textMeasure: CatalogTextMeasure | undefined,
  typeName: string,
  wrappedHeight?: number,
  segmentText?: CatalogDateSegments,
  labelSuffix = "",
  inheritedLineHeight?: number,
  strutFont?: CatalogInheritedFont,
  wrappedBaseline?: number,
  authoredVisual?: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  if (!catalogParticipatesInLayout(node)) return { display: "none" };
  // (A root the browser lays out measures no text.)
  const measure = ROOT_LAYS_OUT ? textMeasure : undefined;
  const box = catalogBoxModel(node, authoredVisual);
  if (
    typeName === "Avatar" &&
    typeof node.props.size === "string" &&
    node.props.size.endsWith("lh")
  ) {
    const lineHeight = Number(node.derivedProps?._avatarLineHeight);
    for (const axis of ["width", "height"] as const) {
      const value = box[axis];
      if (typeof value === "string" && value.endsWith("lh"))
        box[axis] = Number.parseFloat(value) * lineHeight;
    }
  }
  const px = (value: CatalogLength | undefined): string | undefined =>
    typeof value === "number" ? `${value}px` : value;
  const leaf = measure
    ? textLeaf(node, typeName, labelSuffix, inheritedLineHeight)
    : undefined;
  const inlineText =
    leaf && box.display === "inline" && measure
      ? (measure.inline?.(leaf.text, leaf.font, leaf.runs) ??
        (() => {
          // Non-CanvasKit consumers supply unwrapped text metrics through the same font seam.
          // This only shapes advances; the Rust kernel still decides every line break.
          const text = inlineTextContent(leaf.text, leaf.font.whiteSpace);
          const font = leaf.font;
          const { height, baseline } = catalogInlineLineMetrics(
            measure,
            text,
            font,
          );
          const advance = (end: number) => {
            const value = measure(text.slice(0, end), font);
            return value.exactWidth ?? value.width;
          };
          return {
            text,
            clusters: [
              ...new Intl.Segmenter(font.locale, {
                granularity: "grapheme",
              }).segment(text),
            ].map(({ index, segment }) => ({
              start: index,
              end: index + segment.length,
              width: advance(index + segment.length) - advance(index),
              height,
              baseline,
            })),
            nowrap: leaf.singleLine,
            breakAll: font.wordBreak === "break-all",
            keepAll: font.wordBreak === "keep-all",
            preserveSpaces:
              font.whiteSpace === "pre" || font.whiteSpace === "pre-wrap",
          };
        })())
      : undefined;
  // The calendar table's own box (the model's day columns × week rows — `calendarModel.ts`) at the
  // month's own width; laid out at another (a calendar given a width, or a narrower parent), its
  // height is re-measured at the laid-out width (`rewrap` → `wrappedHeight`).
  const grid =
    node.bindingId === "calendargrid"
      ? calendarGridShape(node.derivedProps?._calendarGrid)
      : undefined;
  const table = grid
    ? catalogCalendarGridSize(grid.columns, grid.rows, grid.emptyRows)
    : undefined;
  // Date segments: the RAC segment row at the node's own font — each part is its own inline span
  // (editable parts padded), a range repeats the row around its separator with the trigger gap.
  const segments =
    measure && segmentText && Number(node.visual.fontSize) > 0
      ? (() => {
          const { width, height } = segmentRuns(node, segmentText, measure);
          return {
            contentMinWidth: width,
            contentMaxWidth: width,
            contentHeight: height,
          };
        })()
      : undefined;
  // A glyph leaf's content box is its icon square (the DOM svg at `--icon-size`).
  const glyph =
    glyphBindings.has(node.bindingId ?? "") && node.children.length === 0
      ? catalogGlyphSize(node)
      : undefined;
  // A Rating's content is its stars (they are no records — the Canvas draws them): what a written
  // `fit-content` side takes, by its direction and gap.
  const stars =
    typeName === RATING_TYPE
      ? catalogRatingContent(
          catalogRatingSize(node.props.size),
          catalogRatingFlexOf(node),
        )
      : undefined;
  // A ColorWheel is its diameter square (S2 `size`; the DOM wheel sizes itself from the radii) —
  // whatever box sizing it has (S2 writes width/height from `size` over the style).
  const wheel =
    node.bindingId === "colorwheel"
      ? catalogColorWheelDiameter(node.props.size)
      : undefined;
  // A ColorSwatch is square too (S2 size × size — the DOM sheet's `aspect-ratio: 1`): its rule
  // height doubles as the width.
  const swatchSquare =
    node.bindingId === "colorswatch" &&
    box.width === undefined &&
    Number(box.height) > 0
      ? Number(box.height)
      : undefined;
  let measuredBaseline: number | undefined;
  const light =
    node.bindingId === "statuslight" ? catalogStatusLightLead(node) : undefined;
  const contentText =
    measure && leaf
      ? (() => {
          const size = measure(leaf.text, leaf.font, undefined, leaf.runs);
          measuredBaseline = size.firstBaseline;
          // (A Select's value is a `span` in the trigger — one line, its text is its min- and
          //  max-content, so a Fit content Select is as wide as its value (Chrome: min-content =
          //  max-content = the text). Its `overflow: hidden` still lets a sized Select clip it —
          //  the automatic minimum is 0. An `<input>`'s width is its own, not its text's.)
          if (typeName === "SelectValue") {
            const width = size.exactWidth ?? size.width;
            return {
              contentMinWidth: width,
              contentMaxWidth: width,
              contentHeight: wrappedHeight ?? size.height,
            };
          }
          if (heightOnlyTextTypes.has(typeName))
            return { contentHeight: wrappedHeight ?? size.height };
          // CSS max-content is the fractional advance (the DOM box is not rounded); a single-line
          // label is also its own min-content. The wrap decision (`rewrap`) compares against the
          // same exact width, so a box laid out at max-content never wraps on a sub-pixel.
          // A StatusLight's label follows its dot (the DOM flex row: dot · gap · label).
          if (light) {
            const { dot, beside, over } = light;
            const label = size.exactWidth ?? size.width;
            // (The label wraps beside the dot, or under it: no narrower than its longest word.)
            const min = leaf.singleLine
              ? label
              : Math.min(size.minWidth ?? label, label);
            return {
              contentMinWidth: Math.max(dot, min + beside),
              contentMaxWidth: Math.max(dot, label + beside),
              contentHeight: (wrappedHeight ?? size.height) + over,
            };
          }
          const width = size.exactWidth ?? size.width;
          if (catalogBindingKeepsOneLine(node) || leaf.singleLine)
            return {
              contentMinWidth: width,
              contentMaxWidth: width,
              contentHeight: wrappedHeight ?? size.height,
            };
          return {
            contentMinWidth: Math.min(size.minWidth ?? width, width),
            contentMaxWidth: width,
            contentHeight: wrappedHeight ?? size.height,
          };
        })()
      : undefined;
  // An Input · TokenInput without text (no value, no placeholder) keeps its line box, as the DOM's
  // does: its height is one line + padding + border either way (ADR-253 — the Input rule's
  // content height).
  const emptyLine =
    !leaf &&
    // (Without a measure a TokenInput's tokens lay it out.)
    ((typeName === "TokenInput" && measure !== undefined) ||
      ((typeName === "Input" || typeName === "TokenInput") &&
        node.children.length === 0)) &&
    Number(node.visual.fontSize) > 0 &&
    Number(node.visual.lineHeight) > 0
      ? {
          contentHeight:
            Number(node.visual.fontSize) * Number(node.visual.lineHeight),
        }
      : undefined;
  // A text leaf's first-line baseline (content-box top): the engine aligns an inline-level box on
  // its line by it (CSS 2.1 §10.8.1) — without it the box sits on its bottom edge (a Badge beside a
  // Button 3px low). A centered text (`align-items: center` · a px height) is offset like the DOM.
  const fontBox =
    contentText && leaf && measure?.fontBox
      ? measure.fontBox(leaf.font)
      : undefined;
  const leafBaseline =
    // (A dot Badge draws no words: its bottom edge stands on the line.)
    contentText &&
    leaf &&
    fontBox &&
    !(node.bindingId === "badge" && node.props.isDot === true)
      ? (() => {
          const contentHeight = Number(contentText.contentHeight);
          const free =
            typeof box.height === "number"
              ? Math.max(
                  0,
                  box.height -
                    Number(box.padding?.top ?? 0) -
                    Number(box.padding?.bottom ?? 0) -
                    2 * Number(box.borderWidth ?? 0) -
                    contentHeight,
                )
              : 0;
          // (A flex box's baseline is its first item's: a StatusLight's is its dot, an `svg` — its
          //  bottom edge, wherever the row aligns it.)
          if (light && /flex/.test(String(box.display)))
            return light.over > 0
              ? free * justifyShare(box.justifyContent) + light.dot
              : (contentHeight + free - light.dot) *
                  alignShare(box.alignItems) +
                  light.dot;
          const offset = free * alignShare(box.alignItems);
          // The measurer owns line breaking and returns the first line's baseline. Later
          // runs must not move it; after wrapping use metrics from that exact content width.
          const baseline =
            wrappedBaseline ??
            measuredBaseline ??
            catalogInlineLineMetrics(measure!, leaf.text, leaf.font).baseline;
          return baseline + offset;
        })()
      : undefined;
  // A flow box's strut (CSS 2.1 §10.8): every line box holds a zero-width inline box of the box's
  // font at its inherited line height — a line of short inline boxes is that tall, and
  // `vertical-align: middle` centres on its baseline + half its x-height.
  const strut =
    measure?.fontBox &&
    node.children.length > 0 &&
    flowInnerDisplay(typeof box.display === "string" ? box.display : undefined)
      ? catalogStrut(node, measure, inheritedLineHeight, strutFont)
      : undefined;
  const out: Record<string, unknown> = {
    display: box.display,
    ...(inlineText ? { inlineText } : {}),
    ...(box.flexDirection ? { flexDirection: box.flexDirection } : {}),
    ...(box.alignItems ? { alignItems: box.alignItems } : {}),
    ...(box.justifyContent ? { justifyContent: box.justifyContent } : {}),
    ...(box.flexWrap ? { flexWrap: box.flexWrap } : {}),
    ...(box.width !== undefined
      ? { width: px(box.width) }
      : glyph !== undefined
        ? { width: `${glyph}px` }
        : {}),
    ...(box.height !== undefined
      ? { height: px(box.height) }
      : glyph !== undefined
        ? { height: `${glyph}px` }
        : {}),
    ...(box.minHeight !== undefined ? { minHeight: px(box.minHeight) } : {}),
    ...(box.minWidth !== undefined ? { minWidth: px(box.minWidth) } : {}),
    ...(box.gap !== undefined
      ? { rowGap: px(box.gap), columnGap: px(box.gap) }
      : {}),
    ...(box.padding
      ? {
          paddingTop: px(box.padding.top),
          paddingBottom: px(box.padding.bottom),
          paddingRight: px(box.padding.right),
          paddingLeft: px(box.padding.left),
        }
      : {}),
    // S2 Disclosure: its top · bottom border (`catalogDisclosureBorders`); an authored width wins.
    ...(typeName === "Disclosure" ? disclosureEngineBorders(node) : {}),
    ...(box.borderWidth !== undefined
      ? {
          borderTop: px(box.borderWidth),
          borderRight: px(box.borderWidth),
          borderBottom: px(box.borderWidth),
          borderLeft: px(box.borderWidth),
        }
      : {}),
    // Authored per-side widths refine the uniform width (the DOM longhands, `authoredStyle.ts`).
    ...Object.fromEntries(
      (
        [
          ["borderTopWidth", "borderTop"],
          ["borderRightWidth", "borderRight"],
          ["borderBottomWidth", "borderBottom"],
          ["borderLeftWidth", "borderLeft"],
        ] as const
      )
        .filter(([key]) => node.visual[key] !== undefined)
        .map(([key, side]) => [side, `${Number(node.visual[key])}px`]),
    ),
    ...(typeof node.visual.overflow === "string" &&
    node.visual.overflow !== "visible"
      ? { overflowX: node.visual.overflow, overflowY: node.visual.overflow }
      : {}),
    ...containerTracks(node, measure),
    ...sliderValueWidth(node, measure),
    // ADR-257: a Table's header row · Row is a grid on the Columns' shared tracks
    // (`catalogTableRowTracks`) — every row has the same tracks, so a column lines up in all.
    ...(typeof node.derivedProps?._tableTracks === "string"
      ? {
          display: "grid",
          gridTemplateColumns: parseGridTemplate(
            node.derivedProps._tableTracks,
          ),
          ...(node.derivedProps._nestedTableRow
            ? { gridColumnStart: "1", gridColumnEnd: "-1" }
            : {}),
        }
      : {}),
    // ADR-257 Phase 2: a Cell's `colSpan` takes that many of its row's tracks.
    ...(node.bindingId === "cell" && catalogCellSpan(node) > 1
      ? { gridColumnStart: `span ${catalogCellSpan(node)}` }
      : {}),
    // S2 ToggleButtonGroup `isJustified`: its buttons divide the group's width equally (the
    // derived `_justified`). A percentage zero preserves content sizing on an indefinite Hug
    // axis and becomes zero on a fixed axis. Authored flex values win (`itemLayout` comes after).
    ...(node.derivedProps?._inActionGroup === true ? { flexShrink: 0 } : {}),
    ...(node.derivedProps?._justified === true
      ? { flexGrow: 1, flexBasis: "0%" }
      : {}),
    // S2 Slider `trackStyle: thick` — the bar's 16px (the DOM bar inline reads the same value,
    // `CATALOG_SLIDER_THICK_TRACK`).
    ...(node.derivedProps?.trackStyle === "thick" &&
    node.bindingId === "slidertrackbar"
      ? { height: `${catalogScaledPx(CATALOG_SLIDER_THICK_TRACK.height)}px` }
      : {}),
    // A standalone list's item does not shrink (its list rule's item selector — the resolver's
    // `_itemShrink`, 2026-10-13); an authored flex shrink wins.
    ...(typeof node.derivedProps?._itemShrink === "number"
      ? { flexShrink: node.derivedProps._itemShrink }
      : {}),
    // (A standalone list's section header — the ListBox rule's sticky block, ADR-267; authored
    // insets win.)
    ...stickyInsets(node),
    // (S2 `renderActionBar` — a CardView's · Table's · Tree's ActionBar floats over its bottom edge;
    //  the DOM's same inline place, `CatalogActionBarHost`.)
    ...(node.derivedProps?._actionBarInContainer === true
      ? catalogActionBarPlacement(
          Number(node.derivedProps._actionBarBorder ?? 0),
        )
      : {}),
    // (2026-11-14: an ActionButton's count badge — over its icon's corner, the DOM's same inline place.)
    ...(catalogIsAuthoredPlaced(node)
      ? {}
      : catalogActionBadgeNodeLayout(node.derivedProps)),
    // (ADR-318: a Resizable Group's direction · Handle's thickness · Panel's flex share and min · max
    //  — the DOM's same inline values, `catalogDomStyle`. A written value wins — the item keys come
    //  after, in `itemLayout`; the direction · sizes are dropped here.)
    ...withoutWritten(node, authoredVisual, {
      ...catalogResizableLayout(node.derivedProps),
      // (ADR-321: a vertical StepList's direction · a Step's equal share and main-axis minimum — the
      //  DOM's are the rules' selectors.)
      ...catalogStepListLayout(node.derivedProps),
      // (ADR-323 Phase 2: a horizontal Timeline's row · an item's share, alignment and alternate half —
      //  the DOM's same inline values, `catalogTimelineDomStyle`.)
      ...catalogTimelineLayout(node.derivedProps),
    }),
    // (A loading Select's value leaves its trigger's spinner room — the DOM's flex item after it.)
    ...(node.derivedProps?._pickerValue === true &&
    typeof node.derivedProps._pickerSpinner === "number"
      ? { marginRight: `${node.derivedProps._pickerSpinner}px` }
      : {}),
    ...itemLayout(node),
    // (S2 `selectBoxStyles`' `:has` blocks — a SelectBox's grid by the parts it shows, the DOM's sheet.)
    ...catalogSelectBoxContentStyle(node),
    // (2026-11-15: a grouped Checkbox's help text — S2 `isInCheckboxGroup`, over the item's own field
    //  margins (its part rule); the DOM's same inline margins, `toggleLayout.ts`.)
    ...catalogToggleItemHelpLayout(
      node.derivedProps,
      activeNeutralRulesTable().Checkbox,
    ),
    ...(node.fillLayout ?? {}),
    // RAC `WaterfallLayout` · S2 CardView `layout="waterfall"`: the grid's row axis is masonry —
    // the engine stacks the items under the shortest column (`waterfall.ts`).
    ...(catalogWaterfallLayout(node) ? { gridTemplateRows: ["masonry"] } : {}),
    ...(catalogAspectRatio(box.aspectRatio) !== undefined
      ? { aspectRatio: catalogAspectRatio(box.aspectRatio) }
      : {}),
    ...(contentText ?? emptyLine ?? {}),
    ...(leafBaseline !== undefined ? { leafBaseline } : {}),
    ...(strut ?? {}),
    ...(glyph !== undefined
      ? { contentMinWidth: glyph, contentMaxWidth: glyph, contentHeight: glyph }
      : {}),
    ...(stars !== undefined
      ? {
          contentMinWidth: stars.width,
          contentMaxWidth: stars.width,
          contentHeight: stars.height,
        }
      : {}),
    ...(wheel !== undefined
      ? {
          contentMinWidth: wheel,
          contentMaxWidth: wheel,
          contentHeight: wheel,
          // S2 sets the wheel's width/height from `size` over any style (ColorWheel.tsx) — a box
          // sizing never parts the box from its track (ADR-258 후속).
          width: `${wheel}px`,
          height: `${wheel}px`,
        }
      : {}),
    ...(swatchSquare !== undefined ? { width: `${swatchSquare}px` } : {}),
    ...(segments ?? {}),
    // The day table fills its month (7 cells of 30 — the month's own width — or the calendar's),
    // its cells a seventh of it (`catalogCalendarGridSize`).
    ...(table
      ? {
          contentMinWidth: 0,
          contentMaxWidth: table.width,
          contentHeight: wrappedHeight ?? table.height,
        }
      : {}),
  };
  // An Image's content is its picture (`_imageWidth` · `_imageHeight` — the consumer's natural size,
  // `imageNaturalOf`), as the browser sizes the `<img>` in its box (`width: 100%` · `height: 100%`):
  // - its max-content width is the picture's ratio × the box's content height when that is a length,
  //   else the picture's own width; its min-content width is 0 (a replaced element with a percentage
  //   width is compressible — CSS Sizing 3 §5.2.2);
  // - its content height is its content width ÷ the ratio — at a length width here, else at the
  //   laid-out width (`rewrap` → `wrappedHeight`), as a text's height follows its width.
  // Without a known size (no `src` · loading · failed) it has no content size — the DOM's `<img>`
  // then has none either (`CatalogImageBox`).
  const imageWidth = Number(node.derivedProps?._imageWidth);
  const imageHeight = Number(node.derivedProps?._imageHeight);
  if (imageWidth > 0 && imageHeight > 0 && node.children.length === 0) {
    const ratio = imageWidth / imageHeight;
    const border = 2 * Number(box.borderWidth ?? 0);
    const edgesX =
      Number(box.padding?.left ?? 0) + Number(box.padding?.right ?? 0) + border;
    const edgesY =
      Number(box.padding?.top ?? 0) + Number(box.padding?.bottom ?? 0) + border;
    const length = (value: unknown) =>
      /^(\d+(?:\.\d+)?)px$/.exec(String(value ?? ""))?.[1];
    const heightPx = length(out.height);
    const widthPx = length(out.width);
    out.contentMinWidth = 0;
    out.contentMaxWidth =
      heightPx === undefined
        ? imageWidth
        : Math.max(0, Number(heightPx) - edgesY) * ratio;
    out.contentHeight =
      wrappedHeight ??
      (widthPx === undefined
        ? imageHeight
        : Math.max(0, Number(widthPx) - edgesX) / ratio);
  }
  // Inline-size containment replaces the content contribution, never the used width.
  Object.assign(out, catalogInlineSizeContainment(node.layout));
  // CSS `min-height: auto` of a flex item is min(content, specified height): a measured leaf with
  // a px height keeps that height in a column that overflows (the engine's column floor takes the
  // content-box value and adds padding/border). The height is the serialized one — declared, or a
  // glyph's · ColorWheel's own square (2026-11-13: an Icon in an overflowing column shrank 18 →
  // 12, Chrome keeps 18).
  const specifiedHeight = /^(\d+(?:\.\d+)?)px$/.exec(String(out.height ?? ""));
  if (typeof out.contentHeight === "number" && specifiedHeight) {
    const edges =
      Number(box.padding?.top ?? 0) +
      Number(box.padding?.bottom ?? 0) +
      2 * Number(box.borderWidth ?? 0);
    out.contentMinHeight = Math.max(
      0,
      Math.min(out.contentHeight, Number(specifiedHeight[1]) - edges),
    );
  }
  return out;
}

/** Grid track lists (Rust takes top-level tokens) and max box limits of the typed layout. */
function containerTracks(
  node: CatalogConsumerNode,
  measure: CatalogTextMeasure | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of [
    "gridTemplateColumns",
    "gridTemplateRows",
    "gridAutoRows",
  ] as const) {
    const value = node.layout[key];
    if (value !== undefined) out[key] = parseGridTemplate(value);
  }
  for (const key of ["maxWidth", "maxHeight"] as const) {
    const sized = node.sizing[key];
    // (An authored maximum wins over the rule's — a horizontal SelectBox's `max-width`, an ActionBar's:
    //  an authored layout value first (a breakpoint's `60%` — not a number, so not `sizing`), then the
    //  Styles panel's px in `sizing`, then the rule's. The DOM inlines the same, `authoredStyle`.)
    const value =
      node.authoredLayout?.[key] ??
      (typeof sized === "number" ? `${sized}px` : undefined) ??
      node.layout[key];
    if (value === undefined || value === "none") continue;
    const ch = /^(\d+(?:\.\d+)?)ch$/.exec(value);
    if (!ch) out[key] = value;
    else {
      const width = chWidth(node, measure, Number(ch[1]));
      if (width !== undefined) out[key] = width;
    }
  }
  return out;
}

/** `n` `ch` in px — the advance of "0" in the node's own font (CSS Values 4). */
function chWidth(
  node: CatalogConsumerNode,
  measure: CatalogTextMeasure | undefined,
  n: number,
): string | undefined {
  if (!measure || !(Number(node.visual.fontSize) > 0)) return undefined;
  const zero = measure("0", {
    ...catalogTextTypeface(catalogTextTypography(node)),
    fontSize: Number(node.visual.fontSize),
    // (…inherited where its rule states none — `inheritedFontOf`)
    fontWeight: Number(
      node.derivedProps?.fontWeight ?? node.visual.fontWeight ?? 400,
    ),
    lineHeight: 0,
  });
  return `${n * (zero.exactWidth ?? zero.width)}px`;
}

/**
 * S2 1.8.2 Slider value text: `${n}ch` wide and at least as wide (`Slider.tsx` — the presence's
 * `_valueChars`; the DOM inline is the same `ch`). An authored width wins.
 */
function sliderValueWidth(
  node: CatalogConsumerNode,
  measure: CatalogTextMeasure | undefined,
): Record<string, string> {
  const chars = node.derivedProps?._valueChars;
  if (
    typeof chars !== "number" ||
    (node.sizing.width ?? node.visual.width) != null
  )
    return {};
  const width = chWidth(node, measure, chars);
  return width === undefined ? {} : { width, minWidth: width };
}

/** Typed item/placement layout fields (same names as Rust `NodeStyle`). */
const ITEM_LAYOUT_FIELDS = [
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "alignSelf",
  "justifySelf",
  "gridColumnStart",
  "gridColumnEnd",
  "gridRowStart",
  "gridRowEnd",
  "rowGap",
  "columnGap",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "verticalAlign",
  "insetLeft",
  "insetTop",
  "insetRight",
  "insetBottom",
] as const;
const NUMERIC_ITEM_FIELDS = new Set(["flexGrow", "flexShrink"]);
function itemLayout(node: CatalogConsumerNode): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of ITEM_LAYOUT_FIELDS) {
    const value = node.layout[key];
    if (value === undefined) continue;
    out[key] = NUMERIC_ITEM_FIELDS.has(key) ? Number(value) : value;
  }
  // `position: relative` is the default flow box; an absolute box (authored — ADR-275 — or a
  // stylesheet-placed sub-part) is `position: absolute` + insets.
  if (node.layout.position === "relative") out.position = "relative";
  if (node.layout.position === "absolute") out.position = "absolute";
  // ADR-275 Phase 7: a fixed box is placed in the page viewport (the engine's fixed pass).
  if (node.layout.position === "fixed") out.position = "fixed";
  // ADR-267: a sticky box stays in flow; the engine gives its constraints from the insets.
  if (node.layout.position === "sticky") out.position = "sticky";
  return out;
}

/** ADR-267 — the resolver's sticky section header insets (`_stickyInsetTop` …), as engine input. */
function stickyInsets(node: CatalogConsumerNode): Record<string, string> {
  const derived = node.derivedProps;
  if (!derived || catalogIsAuthoredPlaced(node)) return {};
  const out: Record<string, string> = {};
  for (const key of [
    "insetTop",
    "insetRight",
    "insetBottom",
    "insetLeft",
  ] as const) {
    const px = derived[`_sticky${key[0].toUpperCase()}${key.slice(1)}`];
    if (typeof px === "number") out[key] = `${px}px`;
  }
  return Object.keys(out).length ? { position: "sticky", ...out } : {};
}
/** The record with its `hidden` judged again (`catalogHiddenAtRest`) against `get`. */
function withHidden(
  record: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
  typeOf: (node: CatalogConsumerNode) => string,
  originBodyOpen?: CatalogOriginBodyOpen,
): CatalogConsumerNode {
  const { hidden: _hidden, ...shown } = record;
  return catalogHiddenAtRest(shown, get, typeOf, originBodyOpen)
    ? { ...shown, hidden: true }
    : shown;
}

/**
 * ADR-299 — a record whose `children` resolved to range-formatted text: `props.children` = the plain
 * text, `textRuns` = the runs it draws (text with its templates resolved, marks with their tokens).
 */
function withTextRuns(record: CatalogConsumerNode): CatalogConsumerNode {
  const children =
    record.bindingId === "tokeninput" &&
    typeof record.props.children === "string"
      ? {
          kind: "text" as const,
          runs: catalogTokenSegments(record.props.children).map((segment) => ({
            text: segment.text,
            ...(segment.type === "token"
              ? {
                  marks: {
                    fontWeight: catalogTokenFontWeight(record.props.size),
                  },
                }
              : {}),
          })),
        }
      : record.props.children;
  if (!isRichText(children)) return record;
  return {
    ...record,
    props: { ...record.props, children: richTextPlain(children) },
    textRuns: resolvedTextRuns(children),
  };
}
/** `templateProps` without a RichText `children` (compared through `textRuns` — a resolve makes new objects). */
function withoutRichChildren(
  props: Readonly<Record<string, unknown>> | undefined,
): Readonly<Record<string, unknown>> {
  if (!props) return {};
  if (!isRichText(props.children)) return props;
  const { children: _children, ...rest } = props;
  return rest;
}
function sameTextRuns(
  left: readonly TextRun[] | undefined,
  right: readonly TextRun[] | undefined,
): boolean {
  if (left === right) return true;
  if (!left || !right || left.length !== right.length) return false;
  return left.every(
    (run, index) =>
      run.text === right[index]!.text &&
      sameTextRunMarks(run.marks, right[index]!.marks) &&
      catalogSameResolvedTokenRefs(run.marks ?? {}, right[index]!.marks ?? {}),
  );
}
function sameFields(
  left: Readonly<Record<string, unknown>>,
  right: Readonly<Record<string, unknown>>,
): boolean {
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.is(left[key], right[key]))
  );
}
function sameList(left: readonly string[], right: readonly string[]): boolean {
  return (
    left.length === right.length &&
    left.every((id, index) => id === right[index])
  );
}
function sameRecord(
  left: CatalogConsumerNode,
  right: CatalogConsumerNode,
): boolean {
  return (
    left.sourceId === right.sourceId &&
    sameList(left.collapsedIds ?? [], right.collapsedIds ?? []) &&
    left.definitionId === right.definitionId &&
    left.bindingId === right.bindingId &&
    left.definitionMode === right.definitionMode &&
    left.ruleId === right.ruleId &&
    left.parentId === right.parentId &&
    sameList(left.children, right.children) &&
    sameFields(left.props, right.props) &&
    sameFields(
      withoutRichChildren(left.templateProps),
      withoutRichChildren(right.templateProps),
    ) &&
    sameTextRuns(left.textRuns, right.textRuns) &&
    sameFields(left.visual, right.visual) &&
    catalogSameResolvedTokenRefs(left.visual, right.visual) &&
    sameFields(left.layout, right.layout) &&
    sameFields(left.sizing, right.sizing) &&
    sameFields(left.authoredLayout ?? {}, right.authoredLayout ?? {}) &&
    sameFields(left.slot ?? {}, right.slot ?? {}) &&
    left.name === right.name &&
    left.placeholder === right.placeholder &&
    left.hidden === right.hidden &&
    // ADR-256 Decision 7: the DOM judges a node's presence itself (RAC state) — a changed
    // condition is a changed record even where the Canvas's resting judgment stays the same.
    left.presentWhen === right.presentWhen &&
    JSON.stringify(left.showWhen) === JSON.stringify(right.showWhen) &&
    left.rowIndex === right.rowIndex &&
    left.monthIndex === right.monthIndex &&
    left.rowCount === right.rowCount &&
    left.rowsShown === right.rowsShown &&
    left.rowWindow?.start === right.rowWindow?.start &&
    left.rowWindow?.keys === right.rowWindow?.keys &&
    sameFields(left.derivedProps ?? {}, right.derivedProps ?? {}) &&
    JSON.stringify(left.valueTemplate ?? null) ===
      JSON.stringify(right.valueTemplate ?? null) &&
    sameFields(left.inheritedText ?? {}, right.inheritedText ?? {}) &&
    sameFields(left.fillLayout ?? {}, right.fillLayout ?? {}) &&
    sameFields(left.authoredLayout ?? {}, right.authoredLayout ?? {}) &&
    left.htmlId === right.htmlId &&
    left.className === right.className &&
    left.ariaLabel === right.ariaLabel &&
    JSON.stringify(left.fills ?? null) ===
      JSON.stringify(right.fills ?? null) &&
    // (ADR-298 Phase 3 — a fill color or layout length whose source changed: the DOM writes the variable.)
    catalogFillTokenRefs(left.fills) === catalogFillTokenRefs(right.fills) &&
    catalogSameResolvedTokenRefs(left.layout, right.layout) &&
    (left.authoredLayout === right.authoredLayout ||
      catalogSameResolvedTokenRefs(
        left.authoredLayout ?? {},
        right.authoredLayout ?? {},
      )) &&
    JSON.stringify(left.fillSizing ?? null) ===
      JSON.stringify(right.fillSizing ?? null) &&
    JSON.stringify(left.themeOverride ?? null) ===
      JSON.stringify(right.themeOverride ?? null) &&
    (left.stateVisual === right.stateVisual ||
      JSON.stringify(left.stateVisual ?? null) ===
        JSON.stringify(right.stateVisual ?? null)) &&
    sameList(
      left.regions?.map((item) => `${item.name}:${item.required}`) ?? [],
      right.regions?.map((item) => `${item.name}:${item.required}`) ?? [],
    )
  );
}

/** Test-entry-only assembly. Consumer maps are inputs, not G3 visual parity results. */
/**
 * A button box of a TagList's S2 `ActionGroup` on the Canvas (the DOM's quiet
 * `.react-aria-ActionButton` — the generated ActionButton sheet): the "Show all (N)" of a collapsed
 * list, and the TagGroup's `groupActionLabel` button after it — a layout leaf after the shown tags,
 * the size's control height, `neutral-content` text without a fill at rest.
 */
export interface CatalogTagShowAll {
  readonly id: string;
  readonly listId: string;
  readonly text: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: number;
  /** The button's typeface — the group's authored or inherited one, else the theme's (`--font-sans`). */
  readonly typography: Pick<CatalogTextTypography, "fontFamily" | "locale">;
  readonly paddingX: number;
  readonly paddingY: number;
  readonly borderWidth: number;
  readonly radius: number;
  readonly style: Readonly<Record<string, string | number>>;
}
/**
 * The folder menu crumb of a collapsed Breadcrumbs on the Canvas (S2 `BreadcrumbMenu` — the DOM's
 * `.breadcrumb-menu`, `breadcrumbsCollapse.ts`): a layout leaf after the first crumb — the quiet
 * folder button, then the first crumb's separator glyph — pulled back by the list gap.
 */
export interface CatalogBreadcrumbMenu {
  readonly id: string;
  readonly listId: string;
  /** The folder button's glyph (the Breadcrumbs' `menuIcon` — S2 FolderBreadcrumb). */
  readonly icon: string;
  /** The separator glyph after the button: the first crumb's separator Icon (S2 Chevron). */
  readonly separator: {
    readonly iconName: string;
    readonly color: string;
    readonly size: number;
  };
  readonly style: Readonly<Record<string, string | number>>;
}
/** A Breadcrumbs' S2 collapse: the crumbs in the folder menu and the menu box (`settleBreadcrumbs`). */
interface BreadcrumbsCollapse {
  readonly hidden: readonly string[];
  readonly menu: CatalogBreadcrumbMenu;
}
/** A TagList's `maxRows` collapse: the tags past the rows and the Show all box (`settleTagRows`). */
interface TagRowsCollapse {
  readonly hidden: readonly string[];
  readonly showAll: CatalogTagShowAll;
}

/** The written keys that move from a tree item to its row (`itemRowWrites`). */
const ITEM_ROW_STYLE_KEYS: readonly string[] = [
  "padding",
  "paddingX",
  "paddingY",
  "gap",
  "rowGap",
  "columnGap",
  "borderWidth",
  "height",
  "minHeight",
  "maxHeight",
  "width",
  "minWidth",
  "maxWidth",
  "margin",
  ...["Top", "Right", "Bottom", "Left"].flatMap((side) => [
    `padding${side}`,
    `border${side}`,
    `border${side}Width`,
    `margin${side}`,
  ]),
];
const NO_PARTS: readonly CatalogComposedPart[] = [];
export class CatalogCompositionRoot {
  private readonly stepConsumer: CatalogRootOptions["consumeStep"];
  /** A record's author-written visual (not its library default) — `catalogFixedMainShrink`. */
  private readonly authoredVisualOf = (node: CatalogConsumerNode) =>
    catalogAuthoredVisual(this, node);
  private readonly layout: CatalogLayoutTree;
  /** The engine's tree of a root laid out here (`layout`) — a theme replacement hands it on. */
  private readonly engineLayout?: PersistentLayoutTree;
  private geometryCandidate: CatalogCompositionRoot | undefined;
  /** Active breakpoint (desktop-first cascade); a switch builds a new root (cold path). */
  readonly breakpoint: BreakpointName;
  /** Product layout: each page a frame on the ADR-232 page container grid. */
  private readonly pageFrames: boolean;
  /** The screen the DOM's viewport units are of, when its viewport is another (`screenUnits`). */
  readonly screen?: { readonly width: number; readonly height: number };
  private screenWidth: number | undefined;
  /** Theme color mode (a switch builds a new root, like a breakpoint switch). */
  readonly colorMode: "light" | "dark";
  private readonly rows?: CatalogRowSource;
  private readonly carouselMeasurements = new Map<
    string,
    CarouselPageMeasurement
  >();
  private readonly domCarouselMeasurements = new Set<string>();
  private readonly carouselMeasurementsPending = new Set<string>();
  private readonly carouselRowsOnly: CatalogRowSource = Object.assign(
    () => undefined,
    { carouselPages: (id: string) => this.carouselPageCount(id) },
  );

  private get resolveRows(): CatalogRowSource | undefined {
    return (
      this.rows ??
      (this.carouselMeasurements.size ? this.carouselRowsOnly : undefined)
    );
  }
  private readonly tableState?: CatalogTableStateSource;
  private readonly rowWindow?: CatalogRowWindowSource;
  /**
   * A row window move being planned (`moveRowWindow`): by owner, the rows its body's records hold
   * (place → record id) and the keys they were resolved from; `rowsKeptIds` = the ones the resolver
   * left out (`CatalogRowWindow.kept`).
   */
  private rowsKept:
    | Map<
        string,
        | {
            readonly keys: readonly string[];
            readonly ids: Map<number, string>;
          }
        | undefined
      >
    | undefined;
  private rowsKeptIds: Set<string> | undefined;
  /**
   * A `values` refresh being planned: the keys of the rows whose data the read changed (any list's —
   * a key two lists share is resolved again in both). A row of one of these keys is not kept.
   */
  private rowsChanged: Set<string> | undefined;
  /**
   * What a refresh outside a step (`refreshSources`) does with the rows: `rows` reads them again ·
   * `window` (`moveRowWindow`) keeps the records of the rows that stay and reads nothing again ·
   * `reorder` (`reorderRows` — another order · other rows, the same data) keeps them but reads
   * again · `columns` (`reprojectColumns` — the columns changed, no row did) reads the rows read last
   * · `values` (a row edit — `refreshRows(ids, "values")`) reads them again and keeps the rows at
   * their place whose data is the same.
   */
  private rowRefresh: CatalogRowRefresh = "rows";
  /** ADR-339 — the detail pages' titles the Pages Breadcrumbs read, and who reads them. */
  private readonly pageItems = new CatalogBreadcrumbPageItems();
  /** The rows each list binding read last (owner · kind · path) — a window move reads these. */
  private readonly rowsRead = new Map<
    string,
    NonNullable<ReturnType<CatalogRowSource>>
  >();
  /** A windowed owner's body record id, as last found (checked on use). */
  private readonly rowBodies = new Map<string, string>();
  /**
   * ADR-326 후속 — each bound Cascader's level places a height sample cut as last read
   * (`CatalogRowSource.cascaderCut`): a place read again uncut leaves (a data change that fits); a
   * place not read again (a resolution that skipped it) stays as it was.
   */
  private readonly cascaderCuts = new Map<string, Set<string>>();
  /** `CatalogRootOptions.rowSample`. */
  private readonly rowSample?: boolean;
  private readonly keepHidden?: boolean;
  private readonly stateSource?: CatalogStateSource;
  /** The definition or Components view this root opened (`CatalogRootOptions.definitionView`). */
  readonly definitionView?: CatalogDefinitionViewId;
  /** Stays true if the layout that opened this grid is later deleted. */
  readonly layoutView: boolean;
  /** Page of each page root node (`pageRoots`). */
  private readonly rootPage = new Map<NodeId, EntryId<"page">>();
  private readonly records = new Map<string, CatalogConsumerNode>();
  private readonly rootMembers = new Map<NodeId, Set<string>>();
  private readonly sourceRoots = new Map<string, Set<NodeId>>();
  private readonly sourceInstances = new Map<string, Set<string>>();
  /** The page frame style applied last per page root record (see `RecordPlan.frame`). */
  private readonly appliedFrames = new Map<string, Record<string, unknown>>();
  private readonly recordRoots = new Map<string, NodeId>();
  private readonly rootIds = new Set<NodeId>();
  private readonly slotChrome = new Map<string, SlotChromeInput>();
  /** Owner-composed layout leaves per record (`catalogComposedParts`), before its children. */
  /** Records whose engine children need CSS `order` sorting after an apply (`applyOrders`). */
  private readonly orderDirty = new Set<string>();
  /**
   * A flex / grid record's child order (`layout.order`, 0 by default) when any child sets one;
   * undefined for any other record (source order).
   */
  private childOrder(
    record: CatalogConsumerNode | undefined,
  ): ((id: string) => number) | undefined {
    // A derived show order (a calendar header's pickers in its locale order — `_childOrder`).
    const shown = catalogChildOrder(record?.derivedProps);
    if (shown) {
      const at = new Map(shown.map((id, index) => [id, index]));
      return (id) => at.get(id) ?? shown.length;
    }
    if (!record || !/^(inline-)?(flex|grid)$/.test(record.layout.display ?? ""))
      return undefined;
    const orderOf = (id: string) =>
      Number(this.records.get(id)?.layout.order ?? 0) || 0;
    return record.children.some((id) => orderOf(id) !== 0)
      ? orderOf
      : undefined;
  }
  /** The engine children of every record an apply left out of CSS `order` (both maps final). */
  private applyOrders(): void {
    for (const id of this.orderDirty) {
      const record = this.records.get(id);
      if (!record) continue;
      this.layout.updateChildren(id, [
        ...layoutChildrenOf(
          record.children,
          this.composedParts.get(id) ?? [],
          this.slotChrome.get(id)?.id,
          this.childOrder(record),
        ),
      ]);
      // (A part that wraps the children — a page body's content — orders them in it.)
      for (const part of this.composedParts.get(id) ?? [])
        if (part.wraps)
          this.layout.updateChildren(part.id, [
            ...orderedChildren(part.wraps, this.childOrder(record)),
          ]);
    }
    this.orderDirty.clear();
  }
  private readonly composedParts = new Map<
    string,
    readonly CatalogComposedPart[]
  >();
  /** Collapsed TagLists (`settleTagRows`). */
  private readonly tagRows = new Map<string, TagRowsCollapse>();
  /** The S2 `groupActionLabel` button of a TagList whose group has one (`settleTagRows`). */
  private readonly tagGroupActions = new Map<string, CatalogTagShowAll>();
  /** The TagList records (`settleTagRows` reads these, not every record — `trackTagList`). */
  private readonly tagLists = new Map<string, true>();
  /** Collapsed Breadcrumbs (`settleBreadcrumbs`). */
  private readonly crumbCollapses = new Map<string, BreadcrumbsCollapse>();
  /** The Breadcrumbs records (`settleBreadcrumbs` reads these — `trackTagList`). */
  private readonly breadcrumbLists = new Map<string, true>();
  /** Records showing a row sample (`rowCount` — `settleRowRemainders` reads these). */
  private readonly rowOwners = new Map<string, true>();
  /** The area of each sampled owner's rows not built (`settleRowRemainders`). */
  private readonly remainderAreas = new Map<string, CatalogRowRemainderArea>();
  /** Sampled lists' laid-out pitch, by their resolved identity (`measureRowSample`). */
  private readonly rowPitches = new Map<string, CatalogRowPitch>();
  /** Sampled lists to build again (`resampleRows`), and the count each was last built for. */
  private readonly staleSamples = new Set<string>();
  private readonly resampledTo = new Map<string, number>();
  private readonly onRowSampleStale?: () => void;
  private readonly overlayIds = new Map<string, true>();
  private readonly overlayPlacements = new Map<string, OverlayPlacement>();
  private readonly overlayPlacementInputs = new Map<
    string,
    readonly unknown[]
  >();
  /** Wrapped text-leaf content heights from the last `rewrap` (absent = one line). */
  private readonly wrapHeights = new Map<string, number>();
  private readonly wrapBaselines = new Map<string, number>();
  /** ADR-310 Phase 8 — a virtual grid's `GridLayout` columns at its laid-out width (`rewrap`). */
  private readonly virtualGrids = new Map<
    string,
    Record<string, string | string[]>
  >();
  /** Hears every `previewRecord` (the Canvas re-lays its scene out: siblings may move). */
  private readonly previewListeners = new Set<() => void>();
  /** Records a gesture previews (`previewRecord`): the record it replaced and the one shown. */
  private readonly previews = new Map<
    string,
    {
      base: CatalogConsumerNode;
      shown: CatalogConsumerNode;
    }
  >();
  private readonly canvasListeners = new Map<
    string,
    Set<(node: CatalogConsumerNode | undefined) => void>
  >();
  private readonly domListeners = new Map<
    string,
    Set<(node: CatalogConsumerNode | undefined) => void>
  >();
  private currentMetrics: CatalogRootMetrics;
  /** The ratio the engine snaps border widths at (`CatalogRootOptions.devicePixelRatio`). */
  private readonly devicePixelRatio: number | undefined;
  /** Set while a plan is applied: undo steps for every map mutation, replayed if the apply fails. */
  private undoLog: (() => void)[] | undefined;
  private layoutTouched = false;
  /** ADR-307 (`CatalogRootOptions.stagedLoad`). */
  private readonly onDialogProjectionReady?: CatalogRootOptions["onDialogProjectionReady"];
  private readonly onProjectedRowsChanged?: CatalogRootOptions["onProjectedRowsChanged"];
  private readonly expandedDialogBodies = new Set<string>();
  private readonly dialogRows?: CatalogRowSource;
  private suspension?: "ready" | "stale";
  private readonly dialogProjection = createDialogProjection(
    (ids) => {
      // A late import must not write into another view's shared layout engine.
      if (this.suspension) {
        this.suspension = "stale";
        return;
      }
      this.refreshNodes(ids);
      this.onDialogProjectionReady?.(this);
    },
    (id) => this.domInputs.get(id),
    this.expandedDialogBodies,
    (...args) => this.dialogRows?.(...args),
  );
  private readonly stagedLoad: CatalogRootOptions["stagedLoad"];
  private readonly imageSize: CatalogRootOptions["imageSize"];
  private imageSizesPending = false;
  /**
   * The browser lays this root out (the Preview's · Publish's — `NullLayoutEngine`): no engine tree, measured
   * words, composed parts or settled overlays are made. Publish knows it at build time (`ROOT_LAYS_OUT`),
   * so that code leaves its bundle. A record's style (`recordStyle`) stays: a virtual list reads it.
   */
  private readonly drawsDomOnly: boolean;
  /** ADR-307: the page roots that still miss records (absent = filled). */
  private readonly fillStates = new Map<NodeId, FillState>();
  /** ADR-307: page roots whose last fill task failed, with the document revision it failed at. */
  private readonly fillFailed = new Map<NodeId, number>();
  private readonly fillListeners = new Set<() => void>();

  constructor(
    readonly runtime: CatalogRuntime,
    private readonly engine: LayoutEngineAPI,
    readonly viewport: { width: number; height: number },
    readonly state?: StateName,
    private readonly slotChromeContext?: SlotChromeContext,
    private readonly textMeasure?: CatalogTextMeasure,
    /**
     * The rendering environment's locale: what RAC reads when a node sets none (the DOM
     * consumer's surrounding `I18nProvider`, else `navigator.language`).
     */
    private readonly locale?: string,
    options: CatalogRootOptions = {},
  ) {
    // (That engine itself — one built on it reads the batches.)
    this.drawsDomOnly = engine.constructor === NullLayoutEngine;
    this.stepConsumer = options.consumeStep;
    this.imageSize = options.imageSize;
    this.breakpoint = options.breakpoint ?? "desktop";
    this.pageFrames = options.pageFrames === true;
    if (options.screenUnits) this.screen = CANVAS_VIEWPORT[this.breakpoint];
    this.screenWidth = options.screenWidth;
    this.colorMode = options.colorMode ?? "light";
    const rows = options.rows;
    this.dialogRows = rows;
    // A keyed binding (`useListData.getItem(key)`) reads its key here, once for both consumers:
    // resolved = that item; not resolvable (the Canvas — no route, no runtime values) = a sample.
    this.rows =
      rows &&
      // (ADR-310 Phase 7 — the source's pages go along: a Pagination reads its list's.)
      Object.assign(
        (
          authored: Parameters<CatalogRowSource>[0],
          kind?: Parameters<CatalogRowSource>[1],
          ownerId?: NodeId,
          instancePath?: readonly string[],
          sort?: Parameters<CatalogRowSource>[4],
        ) => {
          // ADR-284: the binding's view, its references read for this node (runtime values in the
          // Preview · Publish, defaults on the Canvas) — the row source runs it before the window.
          // (ADR-294 R6: an origin's input variable reads the instance on the node's path — each
          // instance its own rows; a view reading none is the same query for every instance.)
          // ADR-343: the item around the list (`!row`) — the nearest repeated row the resolver passed,
          // else the detail page's item; the route's `!params` — the Canvas reads the sample item's.
          const views = catalogBindingViews(this.runtime.graph, authored);
          const refs = views ? catalogViewReferences(views) : [];
          const outerRow = refs.some((ref) => ref.startsWith("!row."))
            ? (authored.outerRow ??
              catalogDetailPageRow(
                this.runtime.graph,
                ownerId,
                this.viewStateSource(),
                rows,
              ))
            : undefined;
          const query = catalogBindingQuery(
            this.runtime.graph,
            authored,
            ownerId,
            this.viewStateSource(),
            (columnKey) => this.tableColumnField(columnKey),
            instancePath,
            outerRow,
            refs.some((ref) => ref.startsWith("!params."))
              ? () => catalogSampleParams(this.runtime.graph, ownerId, rows)
              : undefined,
          );
          const { outerRow: _around, ...plain } = authored;
          const binding = query ? { ...plain, query } : plain;
          if (binding.key === undefined) {
            // (A window move reads nothing again — `moveRowWindow`: the rows are the ones its
            //  records were resolved from. Reading 10,000 rows took 2.6 ms of each move, live.)
            // (A view reading the item around the list holds its resolved values in the key: two
            //  repeated rows read two lists.)
            const read = `${ownerId}|${kind}|${instancePath?.join("/")}${
              query && catalogViewReadsOuterRow(query.queries)
                ? `|${JSON.stringify(query.values)}`
                : ""
            }`;
            const held =
              (this.rowsKept && this.rowRefresh === "window") ||
              this.rowRefresh === "columns"
                ? this.rowsRead.get(read)
                : undefined;
            if (held) return held;
            const result = this.breadcrumbTrail(
              binding,
              ownerId,
              instancePath,
              (trail) => rows(trail, kind, ownerId, instancePath, sort),
              rows,
            );
            if (this.rowsChanged)
              catalogChangedRowKeys(
                this.rowsRead.get(read),
                result,
                this.rowsChanged,
              );
            if (result) this.rowsRead.set(read, result);
            else this.rowsRead.delete(read);
            return result;
          }
          const key = catalogBindingKey(
            this.runtime.graph,
            binding.key,
            ownerId,
            this.stateSource,
          );
          if (key !== undefined)
            return rows({ ...binding, key }, kind, ownerId);
          const { key: _template, ...every } = binding;
          return rows(every, kind, ownerId)?.slice(0, 1);
        },
        {
          ...(rows.pages ? { pages: rows.pages } : {}),
          carouselPages: (id: string) => this.carouselPageCount(id),
          // (ADR-315 Phase 4 — a column chooser reads its Table's columns.)
          ...(rows.tableColumns ? { tableColumns: rows.tableColumns } : {}),
          // (ADR-320 Phase 3 — a filter bar's chips read its scope's tree.)
          ...(rows.filterTree ? { filterTree: rows.filterTree } : {}),
          // (ADR-326 판독 h4 · h7 — the props the resolver reads before the record: their `{{ }}`.)
          stateProps: (
            props: Readonly<Record<string, unknown>>,
            ownerId: NodeId,
            instancePath: readonly string[],
          ) =>
            catalogNodeStateProps(
              this.runtime.graph,
              props,
              ownerId,
              this.viewStateSource(),
              instancePath,
            ),
          cascaderCut: (cascaderId: string, at: string, cut: boolean) => {
            const places = this.cascaderCuts.get(cascaderId);
            if (cut) {
              if (places) places.add(at);
              else this.cascaderCuts.set(cascaderId, new Set([at]));
            } else if (places?.delete(at) && !places.size)
              this.cascaderCuts.delete(cascaderId);
          },
        },
      );
    this.tableState = options.tableState;
    this.onDialogProjectionReady = options.onDialogProjectionReady;
    this.onProjectedRowsChanged = options.onProjectedRowsChanged;
    this.rowWindow = options.rowWindow;
    this.rowSample = options.rowSample;
    this.keepHidden = options.keepHidden;
    this.onRowSampleStale = options.onRowSampleStale;
    this.stateSource = options.state;
    this.definitionView = options.definitionView;
    const viewed = this.definitionView
      ? runtime.graph.getEntry(this.definitionView)
      : undefined;
    this.layoutView =
      viewed?.kind === "definition" && viewed.usage === "layout";
    this.stagedLoad = options.stagedLoad;
    this.devicePixelRatio = options.devicePixelRatio;
    if (ROOT_LAYS_OUT && !this.drawsDomOnly)
      this.engineLayout = new PersistentLayoutTree(engine, {
        definiteZeroHeight: true,
        devicePixelRatio: this.devicePixelRatio,
      });
    this.layout = this.engineLayout ?? new DomOnlyLayoutTree();
    this.geometryCandidate = options.reuseGeometryFrom;
    // `vw` · `vh` are of the breakpoint's page — the viewport the Preview iframe shows (Blink
    // `CSSToLengthConversionData::ViewportSize`). Unset, the engine used 1920×1080 on every
    // breakpoint (the old pipeline's call went with `78469745d` — `50vw` was 960 on a 390 page).
    // A candidate must not change the previous engine's environment before exact comparison.
    // Its fresh layout reader has no handles while the full resolver runs.
    if (!this.geometryCandidate) this.initializeLayoutEngine();
    this.currentMetrics = this.emptyMetrics(runtime.graph.revision);
    this.loadInitial();
  }

  private initializeLayoutEngine(): void {
    this.engine.setDefiniteZeroHeight?.(true);
    if (this.devicePixelRatio)
      this.engine.setDevicePixelRatio?.(this.devicePixelRatio);
    this.layout.setViewport(this.viewport.width, this.viewport.height);
  }

  /** An external row/measure callback reading the old root aborts speculative construction. */
  guardGeometryReads(): ReturnType<CatalogLayoutTree["guardGeometryReads"]> {
    return this.layout.guardGeometryReads();
  }

  get metrics(): CatalogRootMetrics {
    return this.currentMetrics;
  }
  get canvasInputs(): ReadonlyMap<string, CatalogConsumerNode> {
    return this.records;
  }
  /**
   * `record` as the Canvas draws it: its authored state values over its rest values for the states
   * that are on (ADR-359 §4), and what those of a record above write that it inherits. A plan reads
   * the records above through its own `get` — their new values, not the held ones.
   */
  readonly drawnRecord = (
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined = (id) =>
      this.records.get(id),
  ): CatalogConsumerNode => {
    const own = catalogDrawnRecord(record, () =>
      catalogEffectiveState(record, get, this.typeOf, this.state),
    );
    // (A description keeps its own color — the DOM's rule, not `inherit`.)
    return catalogStateInherited(
      record,
      own,
      get,
      (owner) => this.drawnRecord(owner, get),
      STATE_INHERITED_KEYS,
      (key) =>
        key === "color"
          ? record.props.slot === "description" ||
            catalogAuthoredVisual(this, record).color !== undefined
          : ownsTextDefault(record, key as never, get),
    );
  };
  private drawnView?: ReadonlyMap<string, CatalogConsumerNode>;
  /** `canvasInputs` as drawn — what the Canvas lays out and paints. */
  get drawnInputs(): ReadonlyMap<string, CatalogConsumerNode> {
    return (this.drawnView ??= catalogDrawnRecords(
      this.records,
      this.drawnRecord,
    ));
  }
  get domInputs(): ReadonlyMap<string, CatalogConsumerNode> {
    return this.records;
  }
  get layoutInputs(): ReadonlyMap<string, CatalogConsumerNode> {
    return this.records;
  }
  /** Owner-composed parts per record id (layout leaves the Canvas paints; the DOM owner renders its own). */
  get composedPartInputs(): ReadonlyMap<
    string,
    readonly CatalogComposedPart[]
  > {
    return this.composedParts;
  }
  get slotChromeInputs(): ReadonlyMap<string, SlotChromeInput> {
    return this.slotChrome;
  }
  /** The Show all box of every collapsed TagList (by TagList id — `settleTagRows`). */
  get tagShowAllInputs(): ReadonlyMap<string, CatalogTagShowAll> {
    return new Map(
      [...this.tagRows].map(([listId, collapse]) => [listId, collapse.showAll]),
    );
  }
  /**
   * The S2 `ActionGroup` buttons of every TagList, in order (by TagList id — `settleTagRows`): its
   * Show all (collapsed) and its group's `groupActionLabel` button.
   */
  get tagActionInputs(): ReadonlyMap<string, readonly CatalogTagShowAll[]> {
    const out = new Map<string, CatalogTagShowAll[]>();
    for (const [listId, collapse] of this.tagRows)
      out.set(listId, [collapse.showAll]);
    for (const [listId, action] of this.tagGroupActions)
      out.set(listId, [...(out.get(listId) ?? []), action]);
    return out;
  }
  /** The folder menu of every collapsed Breadcrumbs (by Breadcrumbs id — `settleBreadcrumbs`). */
  get breadcrumbMenuInputs(): ReadonlyMap<string, CatalogBreadcrumbMenu> {
    return new Map(
      [...this.crumbCollapses].map(([listId, collapse]) => [
        listId,
        collapse.menu,
      ]),
    );
  }
  /** Whether a crumb is in its Breadcrumbs' folder menu (the Canvas does not draw it). */
  breadcrumbCollapsed(id: string): boolean {
    const record = this.records.get(id);
    return (
      !!record &&
      !!this.crumbCollapses.get(record.parentId)?.hidden.includes(id)
    );
  }
  /** Whether a Tag is past its TagGroup's `maxRows` rows (the Canvas does not draw it). */
  tagRowCollapsed(id: string): boolean {
    const record = this.records.get(id);
    return !!record && !!this.tagRows.get(record.parentId)?.hidden.includes(id);
  }
  /** The records (drawn positions) of one node or template: one source can be drawn many times. */
  /**
   * ADR-284 Decision 5 — the field a Table's Column shows, by its RAC key (`catalogTableColumnKey`
   * — the record id, or the author's HTML id): what a sort variable a Table's rule wrote sorts by.
   */
  /** The nodes whose binding reads a view — directly or through views derived from it. */
  /** ADR-286 R8 — the roots drawing what changed data entries (`ids`) feed. */
  /** ADR-286 — the site's language (`ProjectEntry.site.lang`), the app's locale; absent = none set. */
  siteLocale(): string | undefined {
    const graph = this.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    return project?.kind === "project" ? project.site?.lang : undefined;
  }
  /** What RAC reads when a node sets no locale: the site's language, else the environment's. */
  get environmentLocale(): string | undefined {
    return this.siteLocale() ?? this.locale;
  }
  /** The Sheet viewport alone needs its current direction; other records do not read the locale. */
  private readonly sheetLocale = (): string =>
    this.environmentLocale ?? "en-US";
  /** The site language the records were last resolved with (a change redraws every root). */
  private resolvedSiteLocale: string | undefined | null = null;
  /**
   * The binding owners that show one of these collections — directly, or through a collection whose
   * reference field (ADR-284) reads it, transitively.
   */
  private collectionBindingSources(ids: readonly string[]): Set<string> {
    const collections = new Set(
      ids.filter((id) => id.startsWith("data:collection:")),
    );
    const sources = new Set<string>();
    if (!collections.size) return sources;
    const graph = this.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    const readers = new Map<string, string[]>();
    for (const id of project?.kind === "project"
      ? (project.collectionIds ?? [])
      : []) {
      const entry = graph.getEntry(id);
      if (entry?.kind !== "collection") continue;
      for (const field of entry.schema) {
        for (const ref of [
          fieldReferenceOf(field)?.collectionId,
          field.sharedDefinition?.collectionId,
        ]) {
          if (!ref) continue;
          const target = catalogCollectionId(ref);
          const list = readers.get(target) ?? [];
          list.push(id);
          readers.set(target, list);
        }
      }
    }
    const queue = [...collections];
    for (let at = 0; at < queue.length; at++)
      for (const id of readers.get(queue[at]) ?? [])
        if (!collections.has(id)) {
          collections.add(id);
          queue.push(id);
        }
    for (const id of collections)
      for (const source of graph.bindingsOf(id)) sources.add(source);
    // (ADR-339 — and the Breadcrumbs reading a title from one of them.)
    for (const source of this.pageItems.readersOf(graph, collections))
      sources.add(source);
    return sources;
  }
  /**
   * The binding owners that read these data ids: a collection's lists (and its reference readers'),
   * the lists reading a shared view (directly, or through a view derived from it — ADR-284), and,
   * for a project variable, every binding whose key or view reads a variable.
   */
  private dataReaderSources(ids: readonly string[]): Set<string> {
    const sources = this.collectionBindingSources(ids);
    // ADR-320 — a filter bar's chips name its collection's fields (their labels).
    const collections = ids.filter((id) => id.startsWith("data:collection:"));
    if (collections.length)
      for (const barId of this.runtime.graph.instancesOf(
        FILTER_BAR_ORIGIN_ID,
      )) {
        const bar = this.runtime.graph.getEntry(barId);
        const read = (id: string) => this.runtime.graph.getEntry(id);
        if (
          bar?.kind === "node" &&
          collections.includes(catalogFilterBarCollection(bar, read) ?? "")
        )
          sources.add(barId);
      }
    for (const id of ids)
      if (this.runtime.graph.getEntry(id)?.kind === "view")
        for (const source of this.viewReaders(id)) sources.add(source);
    if (ids.some((id) => id.startsWith("data:variable:")))
      for (const sourceId of this.sourceInstances.keys()) {
        const entry = this.runtime.graph.getEntry(sourceId);
        const binding = entry?.kind === "node" ? entry.binding : undefined;
        if (
          binding &&
          (binding.key !== undefined || binding.view || binding.viewId)
        )
          sources.add(sourceId);
      }
    return sources;
  }
  /**
   * ADR-337 Decision 6 — a Breadcrumbs connected to Pages reads the chain from Home to the page it
   * stands on (the Canvas: the page it is drawn on · the Preview · Publish: the shown page — the
   * same record page), its rows flat and in that order. Any other list reads its rows as they are.
   */
  private breadcrumbTrail(
    binding: Parameters<CatalogRowSource>[0],
    ownerId: NodeId | undefined,
    instancePath: readonly string[] | undefined,
    read: (
      binding: Parameters<CatalogRowSource>[0],
    ) => ReturnType<CatalogRowSource>,
    rows: CatalogRowSource,
  ): ReturnType<CatalogRowSource> {
    const graph = this.runtime.graph;
    const owner = ownerId ? graph.getEntry(ownerId) : undefined;
    if (
      binding.collectionId !== PAGES_SYSTEM_COLLECTION_ID ||
      owner?.kind !== "node" ||
      definitionTypeName(graph, owner.definitionId) !== "Breadcrumbs"
    )
      return read(binding);
    const pageId = pagesSystemNodePage(graph, ownerId!, instancePath);
    const trail = pageId ? pagesSystemTrail(graph, pageId) : undefined;
    const { parentId: _tree, ...fieldMap } = binding.fieldMap;
    // ADR-339 — a detail page of the chain shows its item's title.
    const cells =
      trail &&
      this.pageItems.cells(graph, ownerId!, trail, this.stateSource, rows);
    return read({
      ...binding,
      fieldMap,
      ...(trail ? { only: trail } : {}),
      ...(cells ? { cells } : {}),
    });
  }
  private dataReaderRoots(ids: readonly string[]): Set<NodeId> {
    const roots = new Set<NodeId>();
    for (const source of this.dataReaderSources(ids))
      for (const record of this.sourceInstances.get(source) ?? []) {
        const root = this.recordRoots.get(record);
        if (root) roots.add(root);
      }
    if (ids.some((id) => id.startsWith("data:variable:")))
      for (const id of this.stateReaders()) {
        const root = this.recordRoots.get(id);
        if (root) roots.add(root);
      }
    return roots;
  }
  private viewReaders(viewId: string): string[] {
    const graph = this.runtime.graph;
    const nodes: string[] = [];
    const seen = new Set<string>();
    const visit = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      for (const referrer of graph.referrersOf(id)) {
        const entry = graph.getEntry(referrer);
        if (entry?.kind === "node" && entry.binding?.viewId === id)
          nodes.push(referrer);
        else if (
          entry?.kind === "view" &&
          "viewId" in entry.source &&
          entry.source.viewId === id
        )
          visit(referrer);
      }
    };
    visit(viewId);
    return nodes;
  }
  private tableColumnField(columnKey: string): string | undefined {
    const inputs = this.domInputs;
    const record =
      inputs.get(columnKey) ??
      [...inputs.values()].find((item) => item.htmlId === columnKey);
    if (!record || record.ruleId !== "Column") return undefined;
    const header = inputs.get(record.parentId);
    const columns = (header?.children ?? []).filter(
      (id) => inputs.get(id)?.ruleId === "Column",
    );
    return resolveTableColumnKey(
      record.props as Record<string, unknown>,
      columns.indexOf(record.id),
    );
  }
  /**
   * The state a view reads (`catalogBindingQuery`): the runtime source, plus where an element
   * variable's value lives — the record drawing its owner on the bound node's path (the nearest
   * whose path the node's continues), as a rule's write scopes it (`instanceKeyFor`).
   */
  private viewStateSource(): CatalogStateSource | undefined {
    const source = this.stateSource;
    if (!source) return undefined;
    return {
      projectVariables: () => source.projectVariables(),
      read: source.read?.bind(source),
      params: source.params?.bind(source),
      elementKey: (ownerId, instancePath) => {
        let best: string | undefined;
        let bestLength = -1;
        for (const id of this.recordsOfSource(ownerId)) {
          const path = this.records.get(id)?.instancePath ?? [];
          if (
            path.length > bestLength &&
            path.length <= instancePath.length &&
            path.every((step, index) => instancePath[index] === step)
          ) {
            best = id;
            bestLength = path.length;
          }
        }
        return best ?? this.recordsOfSource(ownerId)[0];
      },
    };
  }
  recordsOfSource(sourceId: string): readonly string[] {
    return [...(this.sourceInstances.get(sourceId) ?? [])];
  }
  /** The top record of every page root, in page-grid order (the Canvas scene roots). */
  pageRootRecords(): string[] {
    return [...this.rootIds].flatMap((rootId) =>
      this.recordsOfSource(rootId).filter(
        (id) => this.records.get(id)?.parentId === "catalog:root",
      ),
    );
  }
  /** The Rust style input of one record (diagnostic; same function the layout tree receives). */
  getLayoutInput(id: string): Record<string, unknown> | undefined {
    const record = this.records.get(id);
    return record ? this.styleFor(record) : undefined;
  }
  /**
   * A record's whole layout style as drawn (`recordStyle` — a page body's before its viewport ·
   * content split): what the Styles panel and the Canvas spacing handles read
   * (`catalogDrawnBoxModel`).
   */
  getDrawnLayoutStyle(id: string): Record<string, unknown> | undefined {
    const record = this.records.get(id);
    return record
      ? this.recordStyle(record, (key) => this.records.get(key), true)
      : undefined;
  }
  /**
   * The font size a record's parent gives it — the DOM's inheritance (`domFont`: the nearest declared
   * size up the chain, else the document's base text). The Font Size menu's h steps read it: an `h`
   * element is this × its scale (2026-11-25).
   */
  parentFontSize(id: string): number {
    const get = (key: string) => this.records.get(key);
    const parentId = this.records.get(id)?.parentId;
    const parent = parentId ? get(parentId) : undefined;
    return (
      (parent
        ? domFont(parent, get, (each) => this.declaredFont(each, get))?.fontSize
        : undefined) ?? installedBaseText().fontSize
    );
  }
  /** Settled engine input for incremental consumers, including derived layout and rewrap. */
  getAppliedLayoutInput(id: string): string | undefined {
    return this.layout.getAppliedStyle(id);
  }
  /** Scoped, computed engine results for independent consumer verification. */
  /** Rects relative to each record's parent record (a wrapper part's offset folded in). */
  getOverlayPlacement(id: string): OverlayPlacement | undefined {
    return this.overlayPlacements.get(id);
  }

  /** The composed part laying a record out in its parent's place (a wrapper — `wraps`), if any. */
  wrapperPartOf(id: string): CatalogComposedPart | undefined {
    const parentId = this.records.get(id)?.parentId;
    const parts = parentId ? this.composedParts.get(parentId) : undefined;
    return parts ? wrapperIndex(parts).get(id) : undefined;
  }

  getGeometry(ids: Iterable<string>): ReadonlyMap<string, LayoutResult> {
    const list = [...ids];
    const rects = this.layout.getLayoutsForIds(list);
    let wrappers: Map<string, string> | undefined;
    for (const id of list) {
      const part = this.wrapperPartOf(id);
      if (part) (wrappers ??= new Map()).set(id, part.id);
    }
    if (!wrappers) return rects;
    const out = new Map(rects);
    const partRects = this.layout.getLayoutsForIds(new Set(wrappers.values()));
    for (const [id, partId] of wrappers) {
      const rect = out.get(id);
      const part = partRects.get(partId);
      if (rect && part)
        out.set(id, { ...rect, x: rect.x + part.x, y: rect.y + part.y });
    }
    return out;
  }

  /**
   * ADR-267 — the sticky records' constraints (record id → constraints in their scroll
   * container's coordinates, the container as a record id — null: the page root). The Canvas moves
   * each by its container's scroll position (`resolveStickyOffset`).
   */
  getStickyConstraints(): ReadonlyMap<
    string,
    StickyConstraints<string | null>
  > {
    return this.layout.getStickyConstraints();
  }

  subscribeCanvas(
    id: string,
    callback: (node: CatalogConsumerNode | undefined) => void,
  ): () => void {
    return this.subscribe(this.canvasListeners, id, callback);
  }
  subscribeDom(
    id: string,
    callback: (node: CatalogConsumerNode | undefined) => void,
  ): () => void {
    return this.subscribe(this.domListeners, id, callback);
  }
  private subscribe(
    map: Map<string, Set<(node: CatalogConsumerNode | undefined) => void>>,
    id: string,
    callback: (node: CatalogConsumerNode | undefined) => void,
  ): () => void {
    let listeners = map.get(id);
    if (!listeners) {
      listeners = new Set();
      map.set(id, listeners);
    }
    listeners.add(callback);
    return () => {
      listeners!.delete(callback);
      if (!listeners!.size) map.delete(id);
    };
  }

  dispatch(
    label: string,
    ops: readonly CatalogOperation[],
  ): CatalogTransactionResult {
    return this.runtime.dispatch(
      label,
      ops,
      this.runtime.graph.revision,
      this.consume,
    );
  }
  /**
   * A command the document runs as it opens (not a user action): committed and saved like
   * `execute`, no history entry.
   */
  executeOnLoad(command: CatalogCommand): CatalogTransactionResult | undefined {
    const plan = command(this.runtime.graph.commandReader);
    return plan.ops.length
      ? this.runtime.load(plan.label, plan.ops, this.consume)
      : undefined;
  }
  /** A Preview replica takes the editor's delta: the same consumer, no history, no save. */
  sync(ops: readonly CatalogOperation[]): CatalogTransactionResult {
    return this.runtime.sync("Sync", ops, this.consume);
  }
  /**
   * One user action (ADR-248 Phase 4b): the command plans on the graph as it is and commits at
   * that revision. If the graph moved in between (REVISION_CONFLICT — a plan made before an await,
   * or an edit a consumer caused), the command plans once more on the new graph — unless the
   * caller names the revision it planned against (`expectedRevision`, ADR-285 Decision 4: a code
   * edit read against its session's baseline), which then commits there or not at all.
   */
  execute(
    command: CatalogCommand,
    options: { expectedRevision?: number } = {},
  ): {
    plan: CatalogCommandPlan;
    result: CatalogTransactionResult;
  } {
    for (let attempt = 0; ; attempt++) {
      const revision = options.expectedRevision ?? this.runtime.graph.revision;
      const plan = command(this.runtime.graph.commandReader);
      // (Nothing to write — a node put back where it was: no step, no history entry.)
      if (!plan.ops.length)
        return { plan, result: unchangedResult(this.runtime.graph.revision) };
      try {
        return {
          plan,
          result: this.runtime.dispatch(
            plan.label,
            plan.ops,
            revision,
            this.consume,
          ),
        };
      } catch (error) {
        if (
          attempt === 0 &&
          options.expectedRevision === undefined &&
          error instanceof CatalogValidationError &&
          error.code === "REVISION_CONFLICT"
        )
          continue;
        throw error;
      }
    }
  }
  /**
   * A change outside the document as one history entry (ADR-248 4e-4e, one stack): `command`
   * (optional) is its document part, planned and committed now like `execute`. The entry is named
   * `label` (the outside change names it — e.g. "Add collection — Users", not its "Bind data" part).
   */
  recordExternal(
    label: string,
    effect: CatalogExternalEffect,
    command?: CatalogCommand,
  ): { plan?: CatalogCommandPlan; result?: CatalogTransactionResult } {
    const plan = command?.(this.runtime.graph);
    const result = this.runtime.recordExternal(
      label,
      effect,
      plan?.ops ?? [],
      this.consume,
    );
    return { ...(plan ? { plan } : {}), ...(result ? { result } : {}) };
  }
  undo(): CatalogTransactionResult | undefined {
    return this.runtime.undo(this.consume);
  }
  redo(): CatalogTransactionResult | undefined {
    return this.runtime.redo(this.consume);
  }

  /**
   * Data rows changed outside the document (the data store): re-resolve the binding owners that show
   * a binding to one of these collections (catalog `data:collection:` ids; absent = every bound
   * root). Journaled and delivered like a step; the document revision does not move. Returns the
   * subscriber errors.
   */
  refreshRows(
    collectionIds?: ReadonlySet<string>,
    mode: "rows" | "values" = "rows",
  ): unknown[] {
    // The graph already indexes collection -> authored binding owners. Avoid walking every
    // resolved source merely to discover the same owners on a large document.
    const sources = collectionIds
      ? this.collectionBindingSources([...collectionIds])
      : new Set(
          [...this.sourceInstances.keys()].filter((id) =>
            this.isBindingOwner(id),
          ),
        );
    return this.refreshSources(sources, mode) ?? [];
  }
  /**
   * ADR-310 Phase 7 — re-resolve the records of `ids` (document node ids) outside a step: a paged
   * list's Pagination after a page change. The subscriber errors.
   */
  refreshNodes(ids: ReadonlySet<string>): unknown[] {
    return ids.size ? (this.refreshSources(ids) ?? []) : [];
  }
  carouselPageCount(id: string): number | undefined {
    return this.carouselMeasurements.get(id)?.count;
  }
  carouselPageAnchors(id: string): readonly number[] | undefined {
    return this.carouselMeasurements.get(id)?.anchors;
  }

  /** Layout supplies the page rows; resolving them does not write the document. */
  setCarouselPageCount(
    id: string,
    count: number,
    source: "canvas" | "dom",
    anchors?: readonly number[],
  ): void {
    if (source === "dom") this.domCarouselMeasurements.add(id);
    else if (this.domCarouselMeasurements.has(id)) return;
    if (!this.records.has(id)) return;
    const before = this.carouselMeasurements.get(id);
    if (
      before?.count === count &&
      (before.anchors === anchors ||
        (before.anchors?.length === anchors?.length &&
          anchors?.every(
            (anchor, index) => anchor === before.anchors?.[index],
          )))
    )
      return;
    this.carouselMeasurements.set(id, {
      count,
      ...(anchors ? { anchors } : {}),
    });
    if (this.carouselMeasurementsPending.has(id)) return;
    this.carouselMeasurementsPending.add(id);
    // Canvas may report during a committed step, and DOM during its layout effect.
    queueMicrotask(() => {
      this.carouselMeasurementsPending.delete(id);
      if (this.suspension) {
        this.suspension = "stale";
        return;
      }
      const owner = this.records.get(id);
      if (!owner) {
        this.carouselMeasurements.delete(id);
        this.domCarouselMeasurements.delete(id);
        return;
      }
      const countChanged = before?.count !== this.carouselPageCount(id);
      let changed = false;
      for (const key of owner.children) {
        const part = this.records.get(key);
        if (part?.bindingId !== "group" && part?.bindingId !== "progressbar")
          continue;
        const control = catalogCarouselControlOf(this, part);
        if (
          control !== "progress" &&
          !(control === "indicators" && countChanged)
        )
          continue;
        if (this.refreshSources(new Set(), "rows", part.id) !== undefined)
          changed = true;
      }
      if (changed) this.onProjectedRowsChanged?.(this);
    });
  }

  releaseCarouselDomMeasurement(id: string): void {
    this.domCarouselMeasurements.delete(id);
  }

  /** 실제 열 필터를 여닫을 때만 소비자의 부품 record를 추가하거나 회수한다. */
  setDialogBodyExpanded(id: string, open: boolean) {
    if (this.expandedDialogBodies.has(id) === open) return;
    if (open && !this.domInputs.has(id)) return;
    if (open) this.expandedDialogBodies.add(id);
    else this.expandedDialogBodies.delete(id);
    if (this.records.has(id)) this.refreshSources(new Set(), "reorder", id);
  }
  /**
   * A virtual-scrolled Table's row window moved (the session's `showRows`) and nothing else did:
   * re-resolve `ids` (document node ids), keeping the records of the rows that stay in the window —
   * only the rows coming in are resolved (2026-11-19: a move resolved the whole window again, 150
   * rows a move — live, scrolling 1,000 rows p95 100 ms at 1x where RAC's own Table holds 8.4).
   */
  moveRowWindow(ids: ReadonlySet<string>): unknown[] {
    return ids.size ? (this.refreshSources(ids, "window") ?? []) : [];
  }
  /**
   * ADR-315 Phase 3 — which rows of `ids` (document node ids) show and their order changed (a
   * Table's sort · search · column filters), no row's own data: a windowed Table's row that stays
   * at its place (the same key at the same index) keeps its records, as in a window move. Live
   * (10,000 rows, 2026-11-20) a search keystroke resolved the window's 60 rows again whether the
   * result changed or not — 86 ms of CPU a key, the filter itself 6. A row whose data changed is
   * not this: `refreshRows` · `refreshNodes`.
   */
  reorderRows(ids: ReadonlySet<string>): unknown[] {
    return ids.size ? (this.refreshSources(ids, "reorder") ?? []) : [];
  }
  /**
   * ADR-315 Phase 6 — a bound list record's rows as last read (`rowsRead` — every row, a window's
   * outside too, their child rows with them), by row key: a cell range's copy reads its values
   * (breakdown §5.6 — the data's, not the cells drawn).
   */
  rowValuesOf(
    recordId: string,
  ): ReadonlyMap<string, Readonly<Record<string, unknown>>> | undefined {
    const record = this.domInputs.get(recordId) ?? this.records.get(recordId);
    if (!record) return undefined;
    const read = this.rowsRead.get(
      `${record.sourceId}|items|${record.instancePath?.join("/")}`,
    );
    if (!read) return undefined;
    const out = new Map<string, Readonly<Record<string, unknown>>>();
    const visit = (rows: readonly CatalogBoundRow[]) => {
      for (const row of rows) {
        // (ADR-342 Decision 2 — a parent cell the Table filled with its branch's aggregate is a
        //  reference, never the row's value: a copy · a fill · an edit reads the stored cell.)
        const reference = row.tree?.reference;
        out.set(
          row.key,
          reference
            ? Object.fromEntries(
                Object.entries(row.values).filter(
                  ([key]) => !reference.includes(key),
                ),
              )
            : row.values,
        );
        if (row.children) visit(row.children);
      }
    };
    visit(read);
    return out;
  }
  /**
   * Every row a bound list record reads — the ones past the row window and the height sample too
   * (the records are the sample's): the Design panel offers them as the list's items. Undefined =
   * not a bound list. The same array while its rows are not read again.
   */
  boundRowsOf(recordId: string): readonly CatalogBoundRow[] | undefined {
    const record = this.records.get(recordId);
    const node = record && this.runtime.graph.getEntry(record.sourceId);
    if (!record || node?.kind !== "node" || !node.binding || !this.rows)
      return undefined;
    const key = `${record.sourceId}|items|${record.instancePath?.join("/")}`;
    const read = this.rowsRead.get(key);
    if (!read) return undefined;
    if ((read.total ?? read.length) <= read.length) return read;
    let whole = this.wholeRows.get(read);
    if (!whole) {
      whole =
        this.rows(node.binding, "items", node.id, record.instancePath, {
          whole: true,
        }) ?? read;
      // (The records were resolved from the window's rows: those stay the ones read.)
      this.rowsRead.set(key, read);
      this.wholeRows.set(read, whole);
    }
    return whole;
  }
  private readonly wholeRows = new WeakMap<
    readonly CatalogBoundRow[],
    readonly CatalogBoundRow[]
  >();
  /**
   * ADR-315 Phase 4 — the columns of `ids` (document node ids — Tables) changed (a Table state's
   * hidden · order · pinned slices), no row did: the Tables resolve again over the rows they read
   * last — the row source is not called (HC4: a column slice never reads rows). Every row in the
   * record window is resolved again: its cells are other cells.
   */
  reprojectColumns(ids: ReadonlySet<string>): unknown[] {
    return ids.size ? (this.refreshSources(ids, "columns") ?? []) : [];
  }
  /** The window of `owner` — in a window move, with the rows its body already holds (`kept`). */
  private readonly rowWindowOf: CatalogRowWindowSource = (owner) => {
    const window = this.rowWindow?.(owner);
    const held = window && this.rowsHeld(owner);
    const heldId = (index: number, key: string) =>
      held!.keys[index] === key && !this.rowsChanged?.has(key)
        ? held!.ids.get(index)
        : undefined;
    return held
      ? {
          ...window,
          holds: (index, key) => heldId(index, key) !== undefined,
          kept: (index, key) => {
            const id = heldId(index, key);
            if (id === undefined) return false;
            this.rowsKeptIds!.add(id);
            return true;
          },
        }
      : window;
  };
  /**
   * A record's row window as it holds it when the rows are the same (the same owner · start · keys
   * in order): every read of the rows makes a new key list, and a new list is another collection
   * to RAC — it draws every row in view again. Live (10,000 rows, 2026-11-20): a search keystroke
   * that kept every row cost 35 ms of React for that.
   */
  private heldRowWindow(
    id: string,
    window: CatalogRowWindowKeys,
  ): CatalogRowWindowKeys {
    const held = this.records.get(id)?.rowWindow;
    if (
      !held ||
      held.owner !== window.owner ||
      held.start !== window.start ||
      held.keys.length !== window.keys.length
    )
      return window;
    if (held.keys !== window.keys)
      for (let index = 0; index < held.keys.length; index += 1)
        if (held.keys[index] !== window.keys[index]) return window;
    return held;
  }
  private rowsHeld(owner: string) {
    const kept = this.rowsKept;
    if (!kept) return undefined;
    if (kept.has(owner)) return kept.get(owner);
    let body = this.records.get(this.rowBodies.get(owner) ?? "");
    if (body?.rowWindow?.owner !== owner) {
      body = undefined;
      for (const record of this.records.values())
        if (record.rowWindow?.owner === owner) {
          body = record;
          break;
        }
      if (body) this.rowBodies.set(owner, body.id);
      else this.rowBodies.delete(owner);
    }
    const held = body?.rowWindow
      ? {
          keys: body.rowWindow.keys,
          ids: new Map(
            body.children.flatMap((id) => {
              const index = this.records.get(id)?.rowIndex;
              return index === undefined ? [] : [[index, id] as const];
            }),
          ),
        }
      : undefined;
    kept.set(owner, held);
    return held;
  }
  /** A document node holding a data binding. */
  private isBindingOwner(id: string): boolean {
    const entry = this.runtime.graph.getEntry(id);
    return entry?.kind === "node" && !!entry.binding;
  }
  /**
   * Re-resolve the binding owners of `sources` (document node ids) outside a step: the subscriber
   * errors, or `undefined` when no owner was resolved again.
   */
  private refreshSources(
    sources: ReadonlySet<string>,
    mode: CatalogRowRefresh = "rows",
    regionId?: string,
  ): unknown[] | undefined {
    this.rowRefresh = mode;
    try {
      if (mode === "window" || mode === "reorder" || mode === "values") {
        this.rowsKept = new Map();
        this.rowsKeptIds = new Set();
      }
      if (mode === "values") this.rowsChanged = new Set();
      let plan: ConsumePlan;
      try {
        plan = this.planBindingOwners(sources, undefined, regionId);
      } finally {
        this.rowsKept = undefined;
        this.rowsKeptIds = undefined;
        this.rowsChanged = undefined;
      }
      if (!plan.roots.length) return undefined;
      this.undoLog = [];
      this.layoutTouched = false;
      let notices: Notice[];
      try {
        notices = this.apply(plan);
      } catch (cause) {
        this.restore(cause);
        throw cause;
      } finally {
        this.undoLog = undefined;
      }
      return this.deliver(plan, notices);
    } finally {
      this.rowRefresh = "rows";
    }
  }

  /** The candidates no other candidate contains (their subtrees are disjoint). */
  /**
   * The Gantt around a Table: the toolbar beside it shows that Table's time axis (its
   * period · scale text — the resolver's `projectGanttNav`, run on the Gantt's children), so the
   * Table resolved again alone leaves the toolbar what the axis was. 2026-12-03: the Preview
   * replica takes a Column's `columnKind` as a `put` — the Table was the region, and the toolbar
   * kept 「November 2026」 of a time axis that was gone.
   */
  private ganttGroupOf(id: string): string | undefined {
    const record = this.records.get(id);
    if (!record) return undefined;
    // (ADR-334 — a part of the Gantt outside its Table and its overlay bodies: its texts are the
    //  Gantt's projection too — an edit of a button re-resolved the toolbar alone and left the
    //  period heading empty. A part inside the Table is the Table's region.)
    for (
      let at: CatalogConsumerNode | undefined = record;
      at;
      at = this.records.get(at.parentId)
    ) {
      if (at.ruleId === "Gantt") return at.id === id ? undefined : at.id;
      // (Its Table, an overlay body — the task editor, the scale list: nothing of the Gantt's
      //  projection is there, as `projectGanttNav` leaves them.)
      if (
        at !== record &&
        (typeof at.props.catalogTimelineSource === "string" ||
          at.ruleId === "Popover" ||
          at.ruleId === "Modal")
      )
        break;
    }
    if (this.typeOf(record) !== "Table") return undefined;
    // (The Gantt's Table — its instance, or the collapsed template root under it.)
    for (
      let hops = 0, parent = this.records.get(record.parentId);
      parent && hops < 2;
      hops++, parent = this.records.get(parent.parentId)
    )
      if (parent.ruleId === "Gantt") return parent.id;
    return undefined;
  }
  private outermostRegions(regions: ReadonlySet<string>): string[] {
    // (ADR-334 Phase 4 — a row window move leaves the Gantt's axis as it is: the axis reads every
    //  row shown, not the window's (`ganttAxisRows`), so the toolbar has nothing new and the Table
    //  is the region, as a plain Table's. 5,000 rows: the toolbar resolved at each move was half
    //  the scroll cost.)
    const candidates = new Set(
      [...regions].map((id) =>
        this.rowRefresh === "window" ? id : (this.ganttGroupOf(id) ?? id),
      ),
    );
    return [...candidates].filter((id) => {
      for (
        let parent = this.records.get(id)?.parentId;
        parent;
        parent = this.records.get(parent)?.parentId
      )
        if (candidates.has(parent)) return false;
      return true;
    });
  }
  /**
   * Re-resolve disjoint region subtrees of one root: `before` = their current record ids, `next` =
   * their resolved records, `lookup` = the next record, else the current one.
   */
  private resolveRegions(
    rootId: NodeId,
    regions: readonly string[],
    onVisit: () => void,
  ) {
    const before = new Set<string>();
    const next = new Map<string, CatalogConsumerNode>();
    const collect = (id: string) => {
      before.add(id);
      for (const child of this.records.get(id)?.children ?? []) collect(child);
    };
    for (const id of regions) {
      collect(id);
      for (const [key, record] of this.flatten(rootId, id, onVisit))
        next.set(key, record);
    }
    const lookup = (key: string) => next.get(key) ?? this.records.get(key);
    // (A window move: the rows left as they are keep their records — theirs and their subtrees'.)
    const kept = new Set<string>();
    const keep = (id: string) => {
      kept.add(id);
      for (const child of this.records.get(id)?.children ?? []) keep(child);
    };
    for (const id of this.rowsKeptIds ?? []) keep(id);
    return { before, next, lookup, kept };
  }
  /**
   * ADR-326 Phase 5 수리 검증 #1 — the Cascaders whose items or list boxes are in `next` (a region
   * re-resolved): their whole just-opened screen — the start item, the open level, the trail, the
   * value text, the repeated-key notice — is derived again outside the region, into `next`. `outsideOnly`: the region's
   * own records were just resolved against the new rows — only the others (a data refresh: 5,000
   * items derived twice cost 220 ms a refresh).
   */
  private deriveCascaderScreens(
    next: Map<string, CatalogConsumerNode>,
    lookup: (id: string) => CatalogConsumerNode | undefined,
    outsideOnly = false,
  ): void {
    const resolved = outsideOnly ? new Set(next.keys()) : undefined;
    const cascaders = new Set<string>();
    for (const record of [...next.values()]) {
      const cascader = catalogCascaderOfItemsRecord(
        record,
        lookup,
        this.typeOf,
      );
      if (!cascader || cascaders.has(cascader.id)) continue;
      cascaders.add(cascader.id);
      for (const dependent of catalogCascaderOpenRecords(
        cascader,
        lookup,
        this.typeOf,
        { rows: true, trail: true, field: true },
      )) {
        if (resolved?.has(dependent.id)) continue;
        const { derivedProps: _previous, ...rest } = dependent;
        const derivedProps = this.derivedOf(
          rest as CatalogConsumerNode,
          lookup,
        );
        // (Its presence too — a row shown or not, a path item's parts, a trail position.)
        next.set(
          dependent.id,
          withHidden(
            {
              ...rest,
              ...(derivedProps ? { derivedProps } : {}),
            } as CatalogConsumerNode,
            lookup,
            this.typeOf,
            this.originBodyOpen,
          ),
        );
      }
    }
  }

  /**
   * The parts outside a re-resolved region (`next`) whose presence it decides (`catalogPresenceScope`):
   * judged again. A Tab moved in its TabList changes which Tab is first — the panel shown, beside the
   * list, stayed the old first Tab's (2026-12-29).
   */
  private derivePresenceOutside(
    next: Map<string, CatalogConsumerNode>,
    lookup: (id: string) => CatalogConsumerNode | undefined,
  ): void {
    const scopes = new Map<string, CatalogConsumerNode>();
    for (const record of next.values()) {
      const scope = catalogPresenceScope(record, lookup, this.typeOf);
      if (scope && !next.has(scope.id)) scopes.set(scope.id, scope);
    }
    for (const scope of scopes.values())
      for (const part of catalogPresenceDependents(
        scope,
        lookup,
        this.typeOf,
      )) {
        if (next.has(part.id)) continue;
        const { hidden, ...shown } = part;
        const judged = withHidden(
          shown as CatalogConsumerNode,
          lookup,
          this.typeOf,
          this.originBodyOpen,
        );
        if ((judged.hidden === true) !== (hidden === true))
          next.set(part.id, judged);
      }
  }

  /** Reuse the structural resolver's region contract for data-driven owner subtrees. */
  private planBindingOwners(
    sources: ReadonlySet<string>,
    result?: CatalogTransactionResult,
    regionId?: string,
  ): ConsumePlan {
    const candidates = new Set<string>(regionId ? [regionId] : []);
    for (const source of sources) {
      // (ADR-310 ①: an item repeated over data of its own is laid out by the list it sits in —
      //  its rows are that list's children, so the list is the region; an empty run has no record
      //  of its own.)
      const graph = this.runtime.graph;
      let regionSource = source;
      const entry = graph.getEntry(source as NodeId);
      if (entry?.kind === "node" && entry.repeat === true)
        for (
          let owner = graph.ownerOf(source as NodeId);
          owner;
          owner = graph.ownerOf(owner)
        )
          if (this.sourceInstances.get(owner)?.size) {
            regionSource = owner;
            break;
          }
      // (2026-11-19: a Skeleton follows the load of the content bound inside it — the resolver's
      //  `skeletonContentLoading` — so that Skeleton's subtree is the region.)
      const skeleton = catalogNearestSkeletonOwner(
        graph,
        regionSource,
        (node) => {
          try {
            return definitionTypeName(graph, node.definitionId);
          } catch {
            return "";
          }
        },
      );
      if (skeleton && this.sourceInstances.get(skeleton)?.size)
        regionSource = skeleton;
      for (const id of this.sourceInstances.get(regionSource) ?? []) {
        let region = this.records.get(id);
        // Repeated rows are materialized by their collection owner. Keep that resolver context
        // when a nested binding lives inside a row (the row key is not an authored position).
        while (region?.id.includes(CATALOG_ROW_SEPARATOR))
          region = this.records.get(region.parentId);
        if (region) candidates.add(region.id);
      }
    }
    let resolverVisits = 0;
    let visits = 0;
    const grouped = new Map<NodeId, string[]>();
    for (const id of this.outermostRegions(candidates)) {
      const rootId = this.recordRoots.get(id)!;
      const list = grouped.get(rootId) ?? [];
      list.push(id);
      grouped.set(rootId, list);
    }
    const roots: ConsumePlan["roots"][number][] = [];
    for (const [rootId, ids] of grouped) {
      const { before, next, lookup, kept } = this.resolveRegions(
        rootId,
        ids,
        () => resolverVisits++,
      );
      // (A level table's rows refreshed: the level's list is the region — the Cascader's value
      //  text, trail and 「Back」 follow its rows too. 2026-11-29: the value's row gone, the Button
      //  kept 「Root 1 / Child 1-3」 and a `drill` box its old level.)
      this.deriveCascaderScreens(next, lookup, true);
      visits += next.size;
      const updates = [...next]
        .map(([id, record]) => this.planRecord(id, record, rootId, lookup))
        .filter((plan) => {
          const old = this.records.get(plan.id);
          return (
            !old ||
            !sameRecord(old, plan.record) ||
            this.layoutPlanChanged(plan)
          );
        });
      roots.push({
        rootId,
        updates,
        removed: [...before].filter((id) => !next.has(id) && !kept.has(id)),
      });
    }
    return {
      ...(result ? { result } : {}),
      roots,
      computeLayout: roots.some(
        (root) => root.updates.length > 0 || root.removed.length > 0,
      ),
      metrics: {
        ...this.emptyMetrics(result?.revision ?? this.currentMetrics.revision),
        changedIds: [...(result?.changedIds ?? [])],
        removedIds: [...(result?.removedIds ?? [])],
        affectedRootIds: [...grouped.keys()],
        layoutInputVisits: visits,
        resolverVisits,
        affectedInstanceCount: visits,
      },
    };
  }

  private withSegmentedIndicatorBorder(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): CatalogConsumerNode {
    if (this.typeOf(record) === "SelectionIndicator") {
      const owner = catalogPartParent(record, get, this.typeOf);
      if (
        owner &&
        this.typeOf(owner) === "SegmentedControlItem" &&
        !catalogHasExplicitVisual(this, record, "borderColor")
      ) {
        const borderColor =
          catalogDerivedProps(owner, get, this.typeOf)?.isDisabled === true
            ? SEGMENTED_INDICATOR_BORDER.isDisabled
            : SEGMENTED_INDICATOR_BORDER.default;
        const visual = { ...record.visual, borderColor };
        copyResolvedTokenRefs(
          visual,
          record.visual,
          Object.keys(record.visual).filter((key) => key !== "borderColor"),
        );
        record = { ...record, visual };
      }
    }
    return record;
  }

  /**
   * A record with its `{{ name }}` templates resolved against the variables it sees (its record
   * chain, its page, the project): `props` = values, `templateProps` = as written. The same
   * record when it has no template.
   */
  private withState(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
    pageId: EntryId<"page"> | undefined,
  ): CatalogConsumerNode {
    record = this.withSegmentedIndicatorBorder(record, get);
    const typographyRule = activeNeutralRulesTable()[this.typeOf(record)];
    if (typographyRule?.localeTypography) {
      const localeLine = catalogLocaleLineHeight(
        typographyRule,
        record.props.size,
        catalogTypographyLocale(
          record,
          get,
          this.typeOf,
          this.environmentLocale,
        ),
        catalogHasExplicitVisual(this, record, "lineHeight"),
      );
      if (localeLine !== undefined && record.visual.lineHeight !== localeLine) {
        const visual = { ...record.visual, lineHeight: localeLine };
        copyResolvedTokenRefs(
          visual,
          record.visual,
          Object.keys(record.visual).filter((key) => key !== "lineHeight"),
        );
        record = { ...record, visual };
      }
    }
    const { templateProps, ...rest } = record;
    const authored = templateProps ?? record.props;
    const graph = this.runtime.graph;
    const props = catalogStateProps(authored, () =>
      catalogStateEnv(
        catalogRecordVariables(
          graph,
          record,
          get,
          pageId,
          this.stateSource?.projectVariables() ?? [],
        ),
        this.stateSource?.read?.bind(this.stateSource),
        this.stateSource?.params?.bind(this.stateSource),
        // ADR-294 Decision 7 — an origin's input variable is the value its instance passes (read at
        // the record that draws the origin root — its boundaries).
        (entry) =>
          entry.scope.kind === "element" &&
          isInputVariable(graph.getEntry(entry.id as never))
            ? resolveInputVariableAt(
                graph,
                entry.id,
                entry.scope.instanceKey,
                { get },
                pageId,
                this.stateSource,
              )
            : undefined,
        // ADR-324 — the collections' save states (`{{ changes.<id> }}`).
        this.stateSource?.changes?.bind(this.stateSource),
      ),
    );
    // ADR-299 — range-formatted text: consumers read the plain text in `props.children` (every
    // `String(children)` reader stays as it is) and the drawn runs in `textRuns`; the written runs
    // stay in `templateProps` (the text editor's).
    const rich =
      isRichText(authored.children) || record.bindingId === "tokeninput";
    if (!props) {
      if (rich)
        return withTextRuns({
          ...rest,
          props: authored,
          templateProps: authored,
        });
      return templateProps ? { ...rest, props: authored } : record;
    }
    const out = {
      ...rest,
      props: this.withinChoices(record, authored, props),
      templateProps: authored,
    };
    return rich ? withTextRuns(out) : out;
  }
  /**
   * ADR-287 R7 — a choice prop that reads a variable (`PropVar`) takes only one of its choices: a
   * value outside them is dropped (the definition's value draws) with one warning — the DOM never
   * gets a variant it does not know.
   */
  private withinChoices<P extends Record<string, unknown>>(
    record: CatalogConsumerNode,
    authored: Readonly<Record<string, unknown>>,
    props: P,
  ): P {
    const choices = (
      this.runtime.graph.getDefinition(record.definitionId as never) as
        | { propChoices?: Readonly<Record<string, readonly unknown[]>> }
        | undefined
    )?.propChoices;
    if (!choices) return props;
    let out: P | undefined;
    for (const [key, value] of Object.entries(authored)) {
      const allowed = choices[key];
      if (!allowed || !isPropVar(value) || allowed.includes(props[key]))
        continue;
      out ??= { ...props };
      delete out[key];
      const warned = `${record.id}\u0000${key}\u0000${String(props[key])}`;
      if (!this.choiceWarnings.has(warned)) {
        this.choiceWarnings.add(warned);
        console.warn(
          `[catalog] ${key} = ${JSON.stringify(props[key])} is not one of ${record.definitionId}'s choices — the definition's value draws`,
        );
      }
    }
    return out ?? props;
  }
  private readonly choiceWarnings = new Set<string>();
  private inputDependencyCache:
    | { revision: number; value: ReadonlyMap<string, ReadonlySet<string>> }
    | undefined;
  /** ADR-294 — which input variables follow which variables (per document revision). */
  private inputDependencies(): ReadonlyMap<string, ReadonlySet<string>> {
    const graph = this.runtime.graph;
    if (this.inputDependencyCache?.revision !== graph.revision)
      this.inputDependencyCache = {
        revision: graph.revision,
        value: inputVariableDependencies(graph),
      };
    return this.inputDependencyCache.value;
  }
  /** Records whose written props hold a template (`names`: only those reading one of them). */
  private stateReaders(names?: ReadonlySet<string>): string[] {
    const ids: string[] = [];
    if (process.env.NODE_ENV === "development")
      docCounters.stateReadersScanned += this.records.size;
    for (const [id, record] of this.records)
      if (
        record.templateProps &&
        (!names ||
          catalogStateNames(record.templateProps).some((name) =>
            names.has(name),
          ))
      )
        ids.push(id);
    return ids;
  }

  /**
   * Variable values changed outside the document (a runtime write, the data store's project
   * variables): re-resolve the records whose templates read them (`names`; absent = every
   * template). Journaled and delivered like a step; the document revision does not move. Returns
   * the subscriber errors.
   */
  /**
   * ADR-339 — the title of the item the shown detail page gives (the tab title), read as its crumb
   * reads it.
   */
  pageItemTitle(pageId: EntryId<"page">): string | undefined {
    const graph = this.runtime.graph;
    const page = graph.getEntry(pageId);
    const body = page?.kind === "page" ? page.children[0] : undefined;
    return body && this.dialogRows
      ? this.pageItems.title(
          graph,
          pageId,
          body,
          this.stateSource,
          this.dialogRows,
        )
      : undefined;
  }

  refreshState(changed?: ReadonlySet<string>): unknown[] {
    // ADR-294 — a changed variable reaches the input variables that follow it (an instance's
    // `role={roleFilter}`), and their readers inside the origin.
    const names = changed && closeOverInputs(changed, this.inputDependencies());
    // A keyed binding whose key reads a changed name picks its item again.
    const keyed = new Set<string>();
    for (const sourceId of this.sourceInstances.keys()) {
      const entry = this.runtime.graph.getEntry(sourceId);
      const binding = entry?.kind === "node" ? entry.binding : undefined;
      if (!binding) continue;
      if (
        binding.key !== undefined &&
        (!names ||
          catalogStateNames({ key: binding.key }).some((name) =>
            names.has(name),
          ))
      )
        keyed.add(binding.collectionId);
      // ADR-284: a view reading a changed variable shows its rows again.
      else if (
        (binding.view || binding.viewId) &&
        (!names ||
          catalogBindingQuery(
            this.runtime.graph,
            binding,
            sourceId,
            this.viewStateSource(),
          )?.names.some((name) => names.has(name)))
      )
        keyed.add(binding.collectionId);
    }
    const rowSources = this.collectionBindingSources([...keyed]);
    // ADR-339 — addresses read params even when no collection supplies an item title.
    // Merge owners before refreshing so a keyed binding and its crumbs resolve only once.
    if (!names || names.has(CATALOG_PARAMS_ROOT))
      for (const id of this.pageItems.paramReaders()) rowSources.add(id);
    const rowErrors = this.refreshNodes(rowSources);
    // (ADR-326 판독 h7 — a prop whose value decides which positions stand (`presentWith` ·
    //  `bindingMaps` — a Cascader's `mode`) or a bound Cascader's start rows, written as a
    //  variable: the node resolves again, its structure with it — not only its values.)
    const structural = new Set<string>();
    for (const sourceId of this.sourceInstances.keys()) {
      const entry = this.runtime.graph.getEntry(sourceId);
      if (entry?.kind !== "node") continue;
      for (const [key, write] of Object.entries(entry.props)) {
        const value =
          (write as { kind?: string } | undefined)?.kind === "set"
            ? (write as { value?: unknown }).value
            : write;
        if (
          (names
            ? catalogStateNames({ [key]: value }).some((name) =>
                names.has(name),
              )
            : catalogStateNames({ [key]: value }).length > 0) &&
          (this.writesPresentWith({ id: sourceId, key }) ||
            this.writesCascaderStart({ id: sourceId, key }))
        )
          structural.add(sourceId);
      }
      // (ADR-326 수리 검증 h2 — the same written by an instance at one of its template positions
      //  (`descendantOverrides` — a component around a Cascader, its `mode` = `{{ panelMode }}`).)
      for (const override of entry.descendantOverrides) {
        const patch = descendantPatchOf(override);
        const targetId = patch?.address.templatePath.at(-1);
        if (!patch?.props || !targetId) continue;
        for (const [key, write] of Object.entries(patch.props)) {
          const value =
            (write as { kind?: string } | undefined)?.kind === "set"
              ? (write as { value?: unknown }).value
              : write;
          const read = catalogStateNames({ [key]: value });
          if (
            (names ? read.some((name) => names.has(name)) : read.length > 0) &&
            this.writesStructureAt(targetId, key)
          )
            structural.add(sourceId);
        }
      }
    }
    const structureErrors = structural.size
      ? this.refreshNodes(structural)
      : [];
    return [
      ...rowErrors,
      ...structureErrors,
      ...this.refreshStateReaders(names),
    ];
  }
  private refreshStateReaders(names?: ReadonlySet<string>): unknown[] {
    const byRoot = new Map<NodeId, RecordPlan[]>();
    const get = (key: string) => this.records.get(key);
    for (const id of this.stateReaders(names)) {
      const record = this.records.get(id)!;
      const rootId = this.recordRoots.get(id)!;
      // (ADR-256 Decision 12 — the value bindings are read again from the new written values.)
      const { valueTemplate, ...unbound } = this.withState(
        record,
        get,
        this.rootPage.get(rootId),
      );
      const valued = catalogWithValues(
        valueTemplate?.visual
          ? {
              ...unbound,
              visual: { ...unbound.visual, ...valueTemplate.visual },
            }
          : unbound,
        get,
        this.typeOf,
        this.environmentLocale,
      );
      if (sameFields(valued.props, record.props)) continue;
      // A value-conditioned part (ADR-256 Decision 7) follows its new final text.
      const next =
        valued.presentWhen === undefined
          ? valued
          : withHidden(valued, get, this.typeOf, this.originBodyOpen);
      let list = byRoot.get(rootId);
      if (!list) byRoot.set(rootId, (list = []));
      list.push(this.planRecord(id, next, rootId));
    }
    // ADR-256 Decision 7: a state owner's new values re-judge the conditioned nodes below it.
    const refreshed = new Map(
      [...byRoot.values()].flat().map((plan) => [plan.id, plan.record]),
    );
    const read = (key: string) => refreshed.get(key) ?? this.records.get(key);
    // ADR-256 Decision 12: an owner's new values reach the parts bound to them (`{valueText}`).
    for (const record of [...refreshed.values()])
      for (const dependent of catalogValueDependents(
        record,
        read,
        this.typeOf,
      )) {
        const current = read(dependent.id)!;
        const valued = catalogWithValues(
          current,
          read,
          this.typeOf,
          this.environmentLocale,
        );
        const next =
          valued.presentWhen === undefined
            ? valued
            : withHidden(valued, read, this.typeOf, this.originBodyOpen);
        if (
          sameFields(next.props, current.props) &&
          sameFields(next.visual, current.visual) &&
          next.hidden === current.hidden
        )
          continue;
        const rootId = this.recordRoots.get(dependent.id)!;
        let list = byRoot.get(rootId);
        if (!list) byRoot.set(rootId, (list = []));
        refreshed.set(dependent.id, next);
        const at = list.findIndex((plan) => plan.id === dependent.id);
        const plan = this.planRecord(dependent.id, next, rootId);
        if (at >= 0) list[at] = plan;
        else list.push(plan);
      }
    // (Judged against the final lookup — a node refreshed with its owner is judged again too.)
    const dependents = new Map<string, CatalogConsumerNode>();
    for (const record of [...refreshed.values()]) {
      if (record.showWhen) dependents.set(record.id, record);
      for (const dependent of catalogStateDependents(record, read, this.typeOf))
        dependents.set(dependent.id, read(dependent.id)!);
    }
    for (const dependent of dependents.values()) {
      const { hidden: _hidden, ...shown } = dependent;
      const hidden = catalogHiddenAtRest(
        shown,
        read,
        this.typeOf,
        this.originBodyOpen,
      );
      if (hidden === (dependent.hidden === true)) continue;
      const rootId = this.recordRoots.get(dependent.id)!;
      let list = byRoot.get(rootId);
      if (!list) byRoot.set(rootId, (list = []));
      const next = hidden ? { ...shown, hidden: true as const } : shown;
      refreshed.set(dependent.id, next);
      const at = list.findIndex((plan) => plan.id === dependent.id);
      const plan = this.planRecord(dependent.id, next, rootId);
      if (at >= 0) list[at] = plan;
      else list.push(plan);
    }
    if (!byRoot.size) return [];
    const count = [...byRoot.values()].reduce(
      (sum, list) => sum + list.length,
      0,
    );
    const plan: ConsumePlan = {
      roots: [...byRoot].map(([rootId, updates]) => ({
        rootId,
        removed: [],
        updates,
      })),
      computeLayout: true,
      metrics: {
        ...this.emptyMetrics(this.currentMetrics.revision),
        affectedRootIds: [...byRoot.keys()],
        layoutInputVisits: count,
        resolverVisits: 0,
        affectedInstanceCount: count,
      },
    };
    this.undoLog = [];
    this.layoutTouched = false;
    let notices: Notice[];
    try {
      notices = this.apply(plan);
    } catch (cause) {
      this.restore(cause);
      throw cause;
    } finally {
      this.undoLog = undefined;
    }
    return this.deliver(plan, notices);
  }

  /**
   * Takes a staged runtime step before it is published. Computing the new inputs runs before any
   * root state changes; applying them (maps and layout tree, no consumer code) is journaled. If
   * either throws — including the layout engine — the maps are restored from the journal, the
   * layout tree is rebuilt from the restored records, and the error aborts the step, so the
   * runtime reverts the graph and publishes nothing. On success, subscribers are notified only
   * after the runtime has published the step.
   */
  private readonly consume: CatalogStepConsumer = (step) =>
    this.stepConsumer
      ? this.stepConsumer(step, this.consumeCurrent)
      : this.consumeCurrent(step);

  private readonly consumeCurrent: CatalogStepConsumer = (step) => {
    if (step.result.revision !== this.currentMetrics.revision + 1)
      throw new Error("REVISION_GAP");
    const plan = this.plan(step);
    this.undoLog = [];
    this.layoutTouched = false;
    let notices: Notice[];
    let titles: { plan: ConsumePlan; notices: Notice[] } | undefined;
    try {
      notices = this.apply(plan);
      // ADR-339 Decision 7 — a step may give a detail page another answer (a single-item binding
      // added · removed · re-keyed), and the Breadcrumbs showing it stand in other roots.
      // (Only an entry written, removed or re-bound can change an answer — typing a text or a
      //  style patch walks no page.)
      const stale = step.result.forward.some(
        (op) =>
          op.kind === "put" ||
          op.kind === "remove" ||
          op.kind === "setNodeBinding",
      )
        ? this.pageItems.changed(this.runtime.graph)
        : [];
      if (stale.length) {
        const again = this.planBindingOwners(new Set(stale), step.result);
        if (again.roots.length)
          titles = { plan: again, notices: this.apply(again) };
      }
    } catch (cause) {
      this.restore(cause);
      throw cause;
    } finally {
      this.undoLog = undefined;
    }
    return () => [
      ...this.deliver(plan, notices),
      ...(titles ? this.deliver(titles.plan, titles.notices) : []),
    ];
  };
  /** Retain at most the resolved, stable Components tree. Its engine is shared with Pages. */
  suspendComponents(): boolean {
    const reusable =
      isComponentsView(this.definitionView) &&
      !this.previews.size &&
      !this.expandedDialogBodies.size &&
      !this.hasPendingFill;
    this.suspension = reusable ? "ready" : "stale";
    return reusable;
  }

  resumeComponents(): boolean {
    if (this.suspension !== "ready") return false;
    this.restoreLayout();
    this.suspension = undefined;
    return true;
  }

  /** Restore this root's engine inputs after an aborted environment/root replacement. */
  restoreLayout(): void {
    this.layout.reset();
    this.initializeLayoutEngine();
    this.buildLayout();
  }
  /** Undo a partial apply: maps from the journal, then the layout tree from the restored maps. */
  private restore(cause: unknown): void {
    const log = this.undoLog!;
    this.undoLog = undefined;
    for (let index = log.length - 1; index >= 0; index--) log[index]();
    // (ADR-339 — the revision goes back too: an answer read in the aborted step is not its.)
    this.pageItems.forget();
    if (!this.layoutTouched) return;
    try {
      this.layout.reset();
      this.buildLayout();
    } catch (rebuild) {
      throw new AggregateError(
        [cause, rebuild],
        "CATALOG_LAYOUT_UNRECOVERABLE",
        { cause: rebuild },
      );
    }
  }
  /** Record `key`'s current value in `map` (Set values copied) before it is mutated. */
  private keep<K, V>(map: Map<K, V>, key: K): void {
    if (!this.undoLog) return;
    const had = map.has(key);
    const value = map.get(key);
    const saved = value instanceof Set ? (new Set(value) as V) : value;
    if (process.env.NODE_ENV === "development" && value instanceof Set)
      docCounters.rootMembersCopied += value.size;
    this.undoLog.push(() => {
      if (had) map.set(key, saved as V);
      else map.delete(key);
    });
  }
  private emptyMetrics(revision: number): CatalogRootMetrics {
    return {
      revision,
      changedIds: [],
      removedIds: [],
      affectedRootIds: [],
      layoutInputVisits: 0,
      resolverVisits: 0,
      resolverIncludeChecks: 0,
      affectedInstanceCount: 0,
      canvasInputUpdates: 0,
      domInputUpdates: 0,
      traversedWholeInputGraph: false,
    };
  }

  /**
   * ADR-307: the page built in full by a staged load (undefined = every page, as before). The
   * Builder's page grid (`pageFrames`) and the Preview · Publish (one route shown) both stage.
   */
  private stagedFirstPage(): string | undefined {
    if (!this.stagedLoad || this.definitionView) return undefined;
    const graph = this.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    const pages = project?.kind === "project" ? project.pageIds : [];
    const first = this.stagedLoad.firstPage;
    return first && (pages as readonly string[]).includes(first)
      ? first
      : pages[0];
  }
  /**
   * The template roots a page root collapses into (a body that is a layout's instance is its
   * template root, and that root's own definition's, …) — the positions a shell keeps. Undefined
   * when the instance replaces its template root (the chain is not the definitions').
   */
  private collapseChain(rootId: NodeId): Set<string> | undefined {
    const graph = this.runtime.graph;
    const entry = graph.getEntry(rootId);
    if (entry?.kind !== "node") return undefined;
    if (
      entry.descendantOverrides.some(
        (override) =>
          override.kind === "replace" &&
          override.address.templatePath.length === 1,
      )
    )
      return undefined;
    const chain = new Set<string>();
    let definitionId: string | undefined = entry.definitionId;
    for (let depth = 0; definitionId && depth < 16; depth++) {
      const definition = graph.getDefinition(definitionId as DefinitionId);
      const templateRootId =
        definition?.mode === "composite"
          ? definition.templateRootId
          : undefined;
      if (!templateRootId || chain.has(templateRootId)) break;
      chain.add(templateRootId);
      definitionId = this.templateNode(templateRootId)?.definitionId;
    }
    return chain;
  }
  /** A template position's node: the library's, or a project definition's template node. */
  private templateNode(
    id: string,
  ): { definitionId: string; binding?: unknown } | undefined {
    if (id.startsWith("lib:"))
      return this.runtime.graph.library.templates.get(
        id as `lib:template:${string}`,
      );
    const entry = this.runtime.graph.getEntry(id);
    return entry?.kind === "node" ? entry : undefined;
  }
  /**
   * ADR-307: a page root as a shell — its root record (collapsed layers included) and no children.
   * The resolver's child positions are refused and kept as the shell's fill candidates. Undefined
   * when the root cannot be a shell: its frame's size depends on its content (the page grid would
   * move when it fills), or it replaces its template root.
   */
  private flattenShell(
    rootId: NodeId,
  ): Map<string, CatalogConsumerNode> | undefined {
    const chain = this.collapseChain(rootId);
    if (!chain) return undefined;
    const asked: string[] = [];
    const shell = this.flatten(rootId, undefined, undefined, {
      selection: {
        include: (id, path) => {
          if (chain.has(id)) return true;
          asked.push(`${path.join("/")}::${id}`);
          return false;
        },
      },
    });
    const top = [...shell.values()].find(
      (record) => record.parentId === "catalog:root",
    );
    if (!top || shell.size !== 1 || !this.fixedPageFrame(top)) return undefined;
    if (asked.length) this.fillEpoch += 1;
    this.fillStates.set(rootId, {
      revision: this.runtime.graph.revision,
      shells: new Map([
        [top.id, { candidates: [...new Set(asked)], processed: new Set() }],
      ]),
    });
    return shell;
  }
  /** Whether a page root's frame size is set without its content (`pageFrameStyle`'s inputs). */
  private fixedPageFrame(record: CatalogConsumerNode): boolean {
    const width = record.sizing.width ?? record.visual.width;
    const height = record.sizing.height ?? record.visual.height;
    const fixed = (value: unknown) =>
      value == null ||
      typeof value === "number" ||
      (typeof value === "string" && /^\s*-?\d+(\.\d+)?px\s*$/.test(value));
    const tier = CANVAS_VIEWPORT[this.breakpoint];
    // (A content keyword on a min · max axis sizes the frame by its content too.)
    const axes = [record.sizing, record.visual, record.layout] as readonly (
      Readonly<Record<string, unknown>> | undefined
    )[];
    const limits = ["minWidth", "minHeight", "maxWidth", "maxHeight"].every(
      (key) => axes.every((axis) => fixed(axis?.[key])),
    );
    return (
      (fixed(width) || viewportPercentWidth(width, tier.width) !== undefined) &&
      fixed(height) &&
      limits
    );
  }
  /**
   * ADR-307: the page roots that still miss records, in page order. A root whose fill failed at
   * this document revision is left out (`failed` = with them — a request retries it).
   */
  pendingFillRoots(options: { failed?: boolean } = {}): NodeId[] {
    const revision = this.runtime.graph.revision;
    return [...this.rootIds].filter(
      (rootId) =>
        this.fillStates.has(rootId) &&
        (options.failed || this.fillFailed.get(rootId) !== revision),
    );
  }
  private fillEpoch = 0;
  private fillPendingMemo: { key: string; value: boolean } | undefined;
  /**
   * ADR-307: whether any page root still misses records — asked every frame (the Canvas's fill
   * gate · loading labels), so it is constant time: nothing staged, or the answer kept until the
   * document or the fill state changes.
   */
  get hasPendingFill(): boolean {
    if (!this.fillStates.size) return false;
    const key = `${this.runtime.graph.revision}:${this.fillEpoch}`;
    if (this.fillPendingMemo?.key !== key)
      this.fillPendingMemo = {
        key,
        value: this.pendingFillRoots().length > 0,
      };
    return this.fillPendingMemo.value;
  }
  /** The page of a page root (`pendingFillRoots`). */
  pageOfRoot(rootId: NodeId): string | undefined {
    return this.rootPage.get(rootId);
  }
  /** Called after every fill task that added records, and when a root's last unit is in. */
  subscribeFill(listener: () => void): () => void {
    this.fillListeners.add(listener);
    return () => this.fillListeners.delete(listener);
  }
  /** Document nodes of an owned subtree (itself and its slot contents included). */
  private readonly fillWeights = new Map<string, number>();
  private fillWeightsRevision = -1;
  private fillWeight(id: string): number {
    if (this.fillWeightsRevision !== this.runtime.graph.revision) {
      this.fillWeights.clear();
      this.fillWeightsRevision = this.runtime.graph.revision;
    }
    const known = this.fillWeights.get(id);
    if (known !== undefined) return known;
    const entry = this.runtime.graph.getEntry(id);
    let weight = 1;
    if (entry?.kind === "node") {
      for (const child of entry.children) weight += this.fillWeight(child);
      for (const override of entry.descendantOverrides)
        if (override.kind === "fillSlot")
          for (const child of override.childIds)
            weight += this.fillWeight(child);
    }
    this.fillWeights.set(id, weight);
    return weight;
  }
  /** A fill position's source and whether it is an owned node (else a template position). */
  private fillPosition(key: string): { id: string; owned: boolean } {
    const at = key.lastIndexOf("::");
    const id = key.slice(at + 2);
    return { id, owned: key.slice(0, at).split("/").at(-1) === id };
  }
  /**
   * Whether a fill position is still the document's under the same identity: a template position
   * whose template node exists, or an owned node still owned by the node its identity names.
   */
  private fillPositionStands(key: string): boolean {
    const { id, owned } = this.fillPosition(key);
    if (!owned) return this.templateNode(id) !== undefined;
    const path = key.slice(0, key.lastIndexOf("::")).split("/");
    return (
      this.runtime.graph.getEntry(id)?.kind === "node" &&
      this.runtime.graph.ownerOf(id) === path.at(-2)
    );
  }
  /**
   * Whether a fill position can stand as a shell (its children the next units): a plain container
   * — no template of its own, no slot contents, no rows.
   */
  private shellEligible(key: string): boolean {
    const { id, owned } = this.fillPosition(key);
    const entry = owned ? this.runtime.graph.getEntry(id) : undefined;
    const plain: { definitionId: string; binding?: unknown } | undefined = owned
      ? entry?.kind === "node"
        ? entry
        : undefined
      : this.templateNode(id);
    if (
      !plain ||
      plain.binding ||
      this.runtime.graph.getDefinition(plain.definitionId as DefinitionId)
        ?.mode === "composite"
    )
      return false;
    return (
      !owned || (entry?.kind === "node" && !entry.descendantOverrides.length)
    );
  }
  /**
   * Whether a fill candidate is added as a shell of its own: an owned node only when it is heavier
   * than `limit`; a template position (inside a layout body) always, since what fills its slots is
   * the page's and not counted with it.
   */
  private fillsAsShell(key: string, limit: number): boolean {
    if (limit === Infinity || !this.shellEligible(key)) return false;
    const { id, owned } = this.fillPosition(key);
    if (!owned) return true;
    const entry = this.runtime.graph.getEntry(id);
    return (
      entry?.kind === "node" &&
      entry.children.length > 0 &&
      this.fillWeight(id) > limit
    );
  }
  /**
   * The shells that still stand as shells in this document: their record exists, they can be a
   * shell (an edit can bind a container or make it an instance) and their parent shell stands.
   * What a shell that no longer stands held back is resolved by whatever resolves it next.
   */
  private liveShells(rootId: NodeId, state: FillState): Set<string> {
    const live = new Set<string>();
    let top = true;
    for (const id of state.shells.keys()) {
      const first = top;
      top = false;
      const record = this.records.get(id);
      // (The page root's shell stands without its record too: a removed page that comes back —
      // an undo — is resolved as the shell it was.)
      if (
        first
          ? this.collapseChain(rootId) !== undefined
          : record && live.has(record.parentId) && this.shellEligible(id)
      )
        live.add(id);
    }
    return live;
  }
  /**
   * The positions a root's shells hold back: an edit step's resolution of the root (a region, the
   * whole root) refuses them, so a step never fills what the fill has not reached. Read from the
   * candidates as last listed — a node added since is not among them and resolves like any other.
   */
  private heldBack(rootId: NodeId): Set<string> | undefined {
    const state = this.fillStates.get(rootId);
    if (!state) return undefined;
    const out = new Set<string>();
    for (const id of this.liveShells(rootId, state)) {
      const shell = state.shells.get(id)!;
      // (A position with a record is in: a shell that went and came back — a delete and its
      // undo — was resolved whole by the step that brought it back.)
      for (const key of shell.candidates)
        if (!shell.processed.has(key) && !this.records.has(key)) out.add(key);
    }
    return out;
  }
  /**
   * Bring a root's fill state to this document revision: each standing shell's child positions are
   * listed again (parents first); a position is resolved when it was before or its record exists
   * (an edit step added it). False = the root can no longer be filled in units (it replaced its
   * template root): it is resolved whole.
   */
  private syncFill(rootId: NodeId, state: FillState): boolean {
    const revision = this.runtime.graph.revision;
    if (state.revision === revision) return true;
    const live = this.liveShells(rootId, state);
    const [topId] = state.shells.keys();
    if (topId === undefined || !live.has(topId) || !this.records.has(topId))
      return false;
    const fresh = new Map<string, FillShell>();
    for (const [id, old] of state.shells) {
      if (!live.has(id)) continue;
      const record = this.records.get(id)!;
      const accept = new Set<string>();
      const refuse = new Set<string>();
      for (
        let cursor: CatalogConsumerNode | undefined = record;
        cursor;
        cursor = this.records.get(cursor.parentId)
      ) {
        accept.add(cursor.id);
        for (const layer of cursor.collapsedIds ?? []) accept.add(layer);
        if (cursor !== record)
          for (const item of fresh.get(cursor.id)?.candidates ?? [])
            refuse.add(item);
      }
      const asked = new Set<string>();
      this.flatten(rootId, undefined, undefined, {
        selection: {
          include: (nodeId, path) => {
            const item = `${path.join("/")}::${nodeId}`;
            if (accept.has(item)) return true;
            if (!refuse.has(item)) asked.add(item);
            return false;
          },
        },
        top: record,
      });
      fresh.set(id, {
        candidates: [...asked],
        processed: new Set(
          [...asked].filter(
            (item) => old.processed.has(item) || this.records.has(item),
          ),
        ),
      });
    }
    // A position held back before that no standing shell lists now, and that the document still
    // holds: the template nested it under another container (a layout's template position and a
    // page node in its slot keep their identity wherever the template puts them). No shell would
    // ever resolve it — the root is resolved whole.
    const listed = new Set<string>();
    for (const shell of fresh.values())
      for (const item of shell.candidates) listed.add(item);
    for (const [id, old] of state.shells) {
      if (!live.has(id)) continue;
      for (const item of old.candidates)
        if (
          !old.processed.has(item) &&
          !listed.has(item) &&
          !this.records.has(item) &&
          this.fillPositionStands(item)
        )
          return false;
    }
    state.shells = fresh;
    state.revision = revision;
    return true;
  }
  /** The next unit in document order: the innermost (last listed) shell's next position. */
  private nextFillUnit(
    state: FillState,
  ): { held: string; key: string; whole?: boolean } | undefined {
    const ids = [...state.shells.keys()];
    for (let index = ids.length - 1; index >= 0; index--) {
      const shell = state.shells.get(ids[index])!;
      if (
        shell.processed.size >= shell.candidates.length ||
        !this.records.has(ids[index])
      )
        continue;
      const key = shell.candidates.find((item) => !shell.processed.has(item));
      if (key) return { held: ids[index], key };
    }
    return undefined;
  }
  /**
   * The next unit toward a requested node (`chain` = the record ids of its owners from the page
   * root down to it): the first of them without a record, out of document order; the node itself
   * — and what is left under it when it stands as a shell — whole.
   */
  private targetFillUnit(
    state: FillState,
    chain: readonly string[],
  ): { held: string; key: string; whole?: boolean } | undefined {
    const missing = chain.find((key) => !this.records.has(key));
    if (missing) {
      for (const [id, shell] of state.shells)
        if (
          this.records.has(id) &&
          !shell.processed.has(missing) &&
          shell.candidates.includes(missing)
        )
          return { held: id, key: missing, whole: missing === chain.at(-1) };
      // No shell lists it: it may sit under a template position that is not in yet (a layout's
      // slot holds the page's nodes) — those are listed first.
      for (const [id, shell] of state.shells) {
        if (!this.records.has(id)) continue;
        const position = shell.candidates.find(
          (item) =>
            !shell.processed.has(item) && !this.fillPosition(item).owned,
        );
        if (position) return { held: id, key: position };
      }
      // (No record by design — hidden, not present — or inside a position added whole.)
      return undefined;
    }
    const target = chain.at(-1)!;
    const under = (id: string) => {
      for (
        let cursor: string | undefined = id;
        cursor;
        cursor = this.records.get(cursor)?.parentId
      )
        if (cursor === target) return true;
      return false;
    };
    for (const [id, shell] of state.shells) {
      if (shell.processed.size >= shell.candidates.length || !under(id))
        continue;
      const key = shell.candidates.find((item) => !shell.processed.has(item));
      if (key) return { held: id, key, whole: true };
    }
    return undefined;
  }
  /**
   * One fill unit: a child position (`at.key`) of a shell record (`at.held`), resolved with every
   * other position of the path refused (a shell: its own child positions refused too, and kept as
   * its candidates). The records are applied (maps and engine inputs — the layout is settled once
   * per task). Returns the applied plan.
   */
  private fillUnit(
    rootId: NodeId,
    state: FillState,
    limit: number,
    notices: Notice[],
    at: { held: string; key: string },
  ): ConsumePlan {
    const held = this.records.get(at.held)!;
    const key = at.key;
    const owner = state.shells.get(held.id)!;
    // The path's records keep only this position: every other position they hold is refused.
    const accept = new Set<string>([key]);
    const refuse = new Set<string>();
    for (
      let cursor: CatalogConsumerNode | undefined = held;
      cursor;
      cursor = this.records.get(cursor.parentId)
    ) {
      accept.add(cursor.id);
      for (const id of cursor.collapsedIds ?? []) accept.add(id);
      for (const item of state.shells.get(cursor.id)?.candidates ?? [])
        refuse.add(item);
    }
    let asked = new Set<string>();
    let resolverVisits = 0;
    // The held record's children in candidate order. A child that is no candidate (a month block's
    // copies, a replaced position's node) stays right after the child it came in with.
    const order = new Map(owner.candidates.map((item, index) => [item, index]));
    const rank = new Map<string, number>();
    let last = -1;
    let bump = 0;
    for (const id of held.children) {
      const known = order.get(id);
      if (known !== undefined) {
        last = known;
        bump = 0;
        rank.set(id, known);
      } else rank.set(id, last + ++bump * 1e-6);
    }
    const here = order.get(key)!;
    const resolve = (asShell: boolean) => {
      asked = new Set();
      return this.flatten(rootId, undefined, undefined, {
        selection: {
          include: (id, path) => {
            const item = `${path.join("/")}::${id}`;
            if (accept.has(item)) return true;
            if (refuse.has(item)) return false;
            if (!asShell) return true;
            asked.add(item);
            return false;
          },
          onVisit: () => resolverVisits++,
        },
        top: held,
        rootChildren: (resolved) => {
          let added = 0;
          for (const id of resolved)
            if (!rank.has(id))
              rank.set(id, order.get(id) ?? here + ++added * 1e-6);
          return [...new Set([...held.children, ...resolved])].sort(
            (a, b) => rank.get(a)! - rank.get(b)!,
          );
        },
      });
    };
    let shell = this.fillsAsShell(key, limit);
    let next = resolve(shell);
    // A shell is one record whose identity is the position's key — what its later units resolve
    // under. A position that resolves to anything else (a month block's copy per shown month, a
    // replaced position's node) is added whole.
    if (
      shell &&
      [...next.keys()].some((id) => id !== key && !this.records.has(id))
    ) {
      shell = false;
      for (const id of next.keys()) if (!this.records.has(id)) rank.delete(id);
      next = resolve(false);
    }
    const lookup = (id: string) => next.get(id) ?? this.records.get(id);
    const updates = [...next]
      .filter(([id, record]) => {
        const old = this.records.get(id);
        return !old || !sameRecord(old, record);
      })
      .map(([id, record]) => this.planRecord(id, record, rootId, lookup));
    const plan: ConsumePlan = {
      roots: [{ rootId, removed: [], updates }],
      computeLayout: false,
      metrics: {
        ...this.emptyMetrics(this.currentMetrics.revision),
        affectedRootIds: [rootId],
        layoutInputVisits: updates.length,
        resolverVisits,
        affectedInstanceCount: updates.length,
      },
    };
    notices.push(...this.apply(plan));
    owner.processed.add(key);
    if (shell && next.has(key) && asked.size)
      state.shells.set(key, { candidates: [...asked], processed: new Set() });
    return plan;
  }
  /** A root that can no longer be filled in units (`syncFill`): resolved whole, like a step's. */
  private fillWholeRoot(rootId: NodeId, notices: Notice[]): ConsumePlan {
    this.fillStates.delete(rootId);
    const next = this.flatten(rootId);
    const previous = this.rootMembers.get(rootId) ?? new Set<string>();
    const updates = [...next]
      .filter(([id, record]) => {
        const old = this.records.get(id);
        return !old || !sameRecord(old, record);
      })
      .map(([id, record]) =>
        this.planRecord(id, record, rootId, (key) => next.get(key)),
      );
    const plan: ConsumePlan = {
      roots: [
        {
          rootId,
          removed: [...previous].filter((id) => !next.has(id)),
          updates,
          members: new Set(next.keys()),
        },
      ],
      computeLayout: false,
      metrics: {
        ...this.emptyMetrics(this.currentMetrics.revision),
        affectedRootIds: [rootId],
        layoutInputVisits: updates.length,
        resolverVisits: next.size,
        affectedInstanceCount: updates.length,
      },
    };
    notices.push(...this.apply(plan));
    return plan;
  }
  /**
   * ADR-307: one fill task of a page root — units until `deadline()` (absent = until the root is
   * filled), then one layout pass and one delivery. `target` = the units toward one node instead
   * (`fillNode`), whatever the deadline. Like a data-row refresh it is journaled and moves no
   * document revision: a failed apply restores the records, the engine and the fill state, and the
   * root is not retried at this revision; a failed delivery keeps the records (the errors are
   * returned). The fill state follows the document: after an edit step the shells' child positions
   * are listed again before the next unit.
   */
  fill(
    rootId: NodeId,
    options: {
      deadline?: () => boolean;
      unitLimit?: number;
      retryFailed?: boolean;
      target?: readonly string[];
    } = {},
  ): CatalogFillReport {
    const state = this.fillStates.get(rootId);
    const idle = { status: "idle", units: 0, records: 0, errors: [] } as const;
    if (!state || !this.rootIds.has(rootId)) return idle;
    const revision = this.runtime.graph.revision;
    if (this.fillFailed.get(rootId) === revision && !options.retryFailed)
      return { ...idle, status: "failed" };
    this.fillFailed.delete(rootId);
    this.fillEpoch += 1;
    const limit =
      options.unitLimit ??
      this.stagedLoad?.unitLimit ??
      DEFAULT_FILL_UNIT_LIMIT;
    const backup: FillState = {
      revision: state.revision,
      shells: new Map(
        [...state.shells].map(([id, shell]) => [
          id,
          {
            candidates: shell.candidates,
            processed: new Set(shell.processed),
          },
        ]),
      ),
    };
    const notices: Notice[] = [];
    const updated: string[] = [];
    let units = 0;
    let resolverVisits = 0;
    const applied = (plan: ConsumePlan) => {
      units += 1;
      resolverVisits += plan.metrics.resolverVisits;
      for (const { id } of plan.roots[0].updates) updated.push(id);
    };
    this.undoLog = [];
    this.layoutTouched = false;
    try {
      if (!this.syncFill(rootId, state))
        applied(this.fillWholeRoot(rootId, notices));
      else
        for (;;) {
          const at = options.target
            ? this.targetFillUnit(state, options.target)
            : this.nextFillUnit(state);
          if (!at) break;
          applied(
            this.fillUnit(
              rootId,
              state,
              at.whole ? Infinity : limit,
              notices,
              at,
            ),
          );
          if (!options.target && options.deadline?.()) break;
        }
      if (updated.length) this.settleLayout(updated, notices, [rootId]);
    } catch (cause) {
      this.fillStates.set(rootId, backup);
      this.fillFailed.set(rootId, revision);
      this.fillEpoch += 1;
      this.restore(cause);
      return { status: "failed", units: 0, records: 0, errors: [cause] };
    } finally {
      this.undoLog = undefined;
    }
    const done = !this.fillStates.has(rootId) || !this.nextFillUnit(state);
    if (done) this.fillStates.delete(rootId);
    this.fillEpoch += 1;
    // (Nothing applied and nothing ended — a node request whose records are in: no delivery.)
    if (!units && !done)
      return { status: "partial", units: 0, records: 0, errors: [] };
    const errors = this.deliver(
      {
        roots: [],
        computeLayout: true,
        metrics: {
          ...this.emptyMetrics(this.currentMetrics.revision),
          affectedRootIds: [rootId],
          layoutInputVisits: updated.length,
          resolverVisits,
          affectedInstanceCount: updated.length,
        },
      },
      notices,
    );
    for (const listener of [...this.fillListeners])
      try {
        listener();
      } catch (error) {
        errors.push(error);
      }
    return {
      status: done ? "filled" : "partial",
      units,
      records: updated.length,
      errors,
    };
  }
  /**
   * ADR-307: the records of one document node, now (a selection by node id, a command's target):
   * its owners from the page root down are filled out of document order and the node whole. Idle
   * when the node's page root has nothing left, or the node is not a page's (a template node).
   */
  fillNode(nodeId: string): CatalogFillReport {
    // (Nothing staged — the fill is over: no owner walk per by-id read.)
    if (!this.fillStates.size)
      return { status: "idle", units: 0, records: 0, errors: [] };
    const chain: string[] = [];
    let rootId: NodeId | undefined;
    for (
      let cursor: string | undefined = nodeId, depth = 0;
      cursor && depth < 512;
      cursor = this.runtime.graph.ownerOf(cursor), depth++
    ) {
      chain.unshift(cursor);
      if (this.rootIds.has(cursor as NodeId)) {
        rootId = cursor as NodeId;
        break;
      }
    }
    if (!rootId || !this.fillStates.has(rootId))
      return { status: "idle", units: 0, records: 0, errors: [] };
    // (A root whose fill failed at this revision is not tried again per request — a page switch
    // or the next step is.)
    return this.fill(rootId, {
      target: chain.map(
        (id, index) => `${chain.slice(0, index + 1).join("/")}::${id}`,
      ),
    });
  }

  private pageRoots(): NodeId[] {
    if (this.definitionView && !this.layoutView) {
      if (isComponentsView(this.definitionView))
        return COMPONENT_PAGE_VIEWS.map(componentsViewRoot).filter((root) =>
          this.runtime.graph.getEntry(root),
        );
      const definition = this.runtime.graph.getEntry(this.definitionView);
      return definition?.kind === "definition" && definition.templateRootId
        ? [definition.templateRootId]
        : [];
    }
    const project = this.runtime.graph.getEntry(this.runtime.graph.projectId);
    if (project?.kind !== "project") throw new Error("PROJECT_ROOT_REQUIRED");
    const ids: NodeId[] = [];
    if (this.layoutView) {
      for (const id of project.definitionIds) {
        const definition = this.runtime.graph.getEntry(id);
        if (
          definition?.kind === "definition" &&
          definition.usage === "layout" &&
          definition.templateRootId
        )
          ids.push(definition.templateRootId);
      }
      return ids;
    }
    for (const pageId of project.pageIds) {
      const page = this.runtime.graph.getEntry(pageId);
      if (page?.kind !== "page") throw new Error("PAGE_REQUIRED");
      for (const childId of page.children) {
        const child = this.runtime.graph.getEntry(childId);
        // A disabled page node renders nowhere (canonical `enabled`).
        if (child?.kind === "node" && child.enabled === false) continue;
        ids.push(childId);
        this.rootPage.set(childId, page.id);
      }
    }
    return ids;
  }
  private flatten(
    rootId: NodeId,
    regionId?: string,
    onVisit?: () => void,
    /** ADR-307: a fill's selection; `top` = the record to flatten, `rootChildren` = its child list. */
    staged?: {
      readonly selection: CatalogResolutionSelection;
      /** The record whose subtree is flattened (default: the root's). */
      readonly top?: CatalogConsumerNode;
      readonly rootChildren?: (
        resolved: readonly string[],
        get: (id: string) => CatalogConsumerNode | undefined,
      ) => string[];
    },
  ): Map<string, CatalogConsumerNode> {
    const output = new Map<string, CatalogConsumerNode>();
    const region = regionId ? this.records.get(regionId) : undefined;
    let selection: CatalogResolutionSelection | undefined = staged?.selection;
    if (region) {
      const allowed = new Set<string>();
      const ownedNext = new Map<string, NodeId>();
      const scanAll = new Set<string>();
      // (A node an instance stands at a template position — a `replace` override, an instance
      //  property's pick: the resolver asks for the position it replaces, at the path it projects
      //  the template on. 2026-11-29: a Table picked by an instance property was no region —
      //  `RESOLVED_REGION_MISSING`, its prop write undone.)
      const replaced = new Map<string, readonly string[]>();
      for (
        let cursor: CatalogConsumerNode | undefined = region;
        cursor;
        cursor = this.records.get(cursor.parentId)
      ) {
        allowed.add(cursor.id);
        for (const id of cursor.collapsedIds ?? []) allowed.add(id);
        const holder = this.runtime.graph.ownerOf(cursor.sourceId as NodeId);
        const held = holder ? this.runtime.graph.getEntry(holder) : undefined;
        if (held?.kind === "node")
          for (const override of held.descendantOverrides)
            if (
              override.kind === "replace" &&
              override.replacementId === cursor.sourceId
            )
              replaced.set(
                override.address.templatePath.at(-1)!,
                cursor.instancePath,
              );
        const parent = this.records.get(cursor.parentId);
        if (parent) {
          const hop = this.ownedHop(parent, cursor);
          if (hop === "scan") scanAll.add(parent.id);
          else if (hop) ownedNext.set(parent.id, hop);
        }
      }
      const inside = (path: readonly string[]) =>
        path.length >= region.instancePath.length &&
        region.instancePath.every((id, index) => path[index] === id);
      const replaces = (id: string, path: readonly string[]) => {
        const at = replaced.get(id);
        return (
          !!at &&
          path
            .slice(0, Math.min(path.length, at.length))
            .every((step, index) => step === at[index])
        );
      };
      selection = {
        include: (id, path) =>
          inside(path) ||
          allowed.has(`${path.join("/")}::${id}`) ||
          replaces(id, path),
        ownedChildren: (id, path) => {
          const key = `${path.join("/")}::${id}`;
          if (inside(path) || scanAll.has(key)) return undefined;
          const next = ownedNext.get(key);
          return next ? [next] : [];
        },
        onVisit,
      };
    }
    // ADR-307: a step's resolution of a staged root leaves what its shells hold back to the fill.
    const heldBack = staged ? undefined : this.heldBack(rootId);
    if (heldBack?.size) {
      const base = selection;
      selection = {
        ...base,
        include: (id, path) =>
          !heldBack.has(`${path.join("/")}::${id}`) &&
          (base ? base.include(id, path) : true),
      };
    }
    const visit = (node: ResolvedCatalogNode, parentId: string): string => {
      // (A window move's row left as it is — `moveRowWindow`: its record stays.)
      if (node.rowKept)
        return this.rowsHeld(node.rowWindow!.owner)!.ids.get(node.rowIndex!)!;
      const id = identity(node);
      const layers = this.collapseLayers(node);
      const children = collapsedChildren(layers).map((child) =>
        visit(child, id),
      );
      output.set(id, this.consumerRecord(id, parentId, children, node, layers));
      return id;
    };
    const resolved = resolveCatalogNode(
      this.runtime.graph,
      rootId,
      this.state,
      selection,
      this.breakpoint,
      this.colorMode,
      this.resolveRows,
      this.tableState,
      this.rowSampleBasis(),
      this.rowWindowOf,
      this.dialogProjection,
      this.keepHidden,
    );
    const find = (
      node: ResolvedCatalogNode,
    ): ResolvedCatalogNode | undefined => {
      if (identity(node) === (regionId ?? staged?.top?.id)) return node;
      for (const child of node.children) {
        const found = find(child);
        if (found) return found;
      }
      return undefined;
    };
    const top = region || staged?.top ? find(resolved) : resolved;
    if (!top) throw new Error(`RESOLVED_REGION_MISSING:${regionId}`);
    const topId = visit(
      top,
      (region ?? staged?.top)?.parentId ?? "catalog:root",
    );
    const get = (key: string) =>
      output.get(key) ??
      (region || staged?.rootChildren ? this.records.get(key) : undefined);
    if (staged?.rootChildren) {
      const record = output.get(topId)!;
      output.set(topId, {
        ...record,
        children: staged.rootChildren(record.children, get),
      });
    }
    // ADR-286 (user 2026-10-28): the page root's locale is the site's language — a page sets none of
    // its own (a frame still can). It reaches RAC as the page root's `I18nProvider` (DOM) and the
    // descendants' inherited values like any host's (`inheritedProps.ts`).
    const siteLocale = this.siteLocale();
    this.resolvedSiteLocale = siteLocale;
    for (const [id, record] of output) {
      if (
        !isBodyType(this.typeOf(record)) ||
        record.props.locale === siteLocale
      )
        continue;
      const { locale: _authored, ...props } = record.props;
      output.set(id, {
        ...record,
        props: siteLocale ? { ...props, locale: siteLocale } : props,
      });
    }
    const pageId = this.rootPage.get(rootId);
    let progressBars: CatalogConsumerNode[] | undefined;
    for (const [id, record] of output) {
      const templated = this.withState(record, get, pageId);
      if (templated !== record) output.set(id, templated);
      if (templated.bindingId === "progressbar")
        (progressBars ??= []).push(templated);
    }
    for (const record of progressBars ?? []) {
      const progress = catalogCarouselProgress(this, record, get);
      if (progress !== record) output.set(record.id, progress);
    }
    // ADR-256 Decision 12: value bindings read their owners' records (a part's final text decides
    // its `presentWhen` below).
    for (const [id, record] of output) {
      const valued = catalogWithValues(
        record,
        get,
        this.typeOf,
        this.environmentLocale,
      );
      if (valued !== record) output.set(id, valued);
    }
    for (const [id, record] of output)
      if (catalogHiddenAtRest(record, get, this.typeOf, this.originBodyOpen))
        output.set(id, { ...record, hidden: true });
    // (Owner first — `output` holds a record after its children: a part reads its owner's derived
    //  values (a SelectBox's check box its group's disabled, an ActionButton's badge its bar's
    //  static scheme), as a step's dependents read the planned owner.)
    const derived = new Set<string>();
    const derive = (id: string) => {
      const record = output.get(id);
      if (!record || derived.has(id)) return;
      derived.add(id);
      const derivedProps = this.derivedOf(record, get);
      if (derivedProps) output.set(id, { ...record, derivedProps });
      for (const child of record.children) derive(child);
    };
    derive(topId);
    for (const id of [...output.keys()].reverse()) derive(id);
    for (const [id, record] of output) {
      const inheritedText = inheritedTextOf(
        record,
        get,
        this.textLocaleOf(record, get),
      );
      if (inheritedText) output.set(id, { ...record, inheritedText });
    }
    const navigationLocaleOf = (node: CatalogConsumerNode) =>
      this.textLocaleOf(node, get);
    for (const [id, record] of output) {
      const fillLayout = withCardPreviewLayout(
        catalogFillLayout(record, get, this.typeOf, this.authoredVisualOf) ??
          catalogSelectionIndicatorLayout(record),
        record,
      );
      const navigationMenuLayout = catalogNavigationMenuLayout(
        record,
        get,
        navigationLocaleOf,
      );
      const carouselLayout = catalogCarouselLayout(
        this,
        record,
        get,
        this.authoredVisualOf,
      );
      const otpLayout = catalogOtpInputLayout(record);
      if (fillLayout || navigationMenuLayout || carouselLayout || otpLayout)
        output.set(id, {
          ...record,
          fillLayout: {
            ...fillLayout,
            ...navigationMenuLayout,
            ...carouselLayout,
            ...otpLayout,
          },
        });
    }
    return output;
  }
  /**
   * Owner-derived values of a record (`catalogDerivedProps`), and a Tab/Tag label Text's item
   * color (`catalogItemLabels` — DOM `color: inherit`): the item's rule paint for its variant,
   * state and selection (`catalogRuleTextColor`), unless the label authors its own color.
   */
  /** A theme color token's value in this root's color mode (`{color.base}` …), else undefined. */
  private themeColor(ref: string): unknown {
    const token = [...this.runtime.graph.library.tokens.values()].find(
      (token) => token.ref === ref,
    );
    return token
      ? catalogTokenValue(
          this.runtime.graph.getToken(token.id) ?? token,
          this.colorMode,
        )
      : undefined;
  }
  /** An Image record's natural size as the consumer knows it now (`imageSize`), else undefined. */
  private imageNaturalOf(
    record: CatalogConsumerNode,
  ): { _imageWidth: number; _imageHeight: number } | undefined {
    if (!this.imageSize || this.typeOf(record) !== "Image") return undefined;
    const src = record.props.src;
    const size =
      typeof src === "string" && src !== "" ? this.imageSize(src) : undefined;
    return size && size.width > 0 && size.height > 0
      ? { _imageWidth: size.width, _imageHeight: size.height }
      : undefined;
  }

  /**
   * The consumer's image sizes changed (a picture finished loading): the Image records whose
   * natural size is no longer what the consumer reads resolve again — their boxes follow it
   * (`styleOf`). Batched: any number of loads in a task is one pass over the records.
   */
  refreshImageSizes(): void {
    if (!this.imageSize || this.imageSizesPending) return;
    this.imageSizesPending = true;
    // (A load may be reported during a committed step — as a Carousel's measured rows are.)
    queueMicrotask(() => {
      this.imageSizesPending = false;
      if (this.suspension) {
        this.suspension = "stale";
        return;
      }
      const sources = new Set<string>();
      for (const record of this.records.values()) {
        // (Most records have neither a `src` nor a size — skipped before their type is read.)
        if (
          record.props.src === undefined &&
          record.derivedProps?._imageWidth === undefined
        )
          continue;
        if (this.typeOf(record) !== "Image") continue;
        const next = this.imageNaturalOf(record);
        if (
          next?._imageWidth !== record.derivedProps?._imageWidth ||
          next?._imageHeight !== record.derivedProps?._imageHeight
        )
          sources.add(record.sourceId);
      }
      if (sources.size && this.refreshSources(sources) !== undefined)
        this.onProjectedRowsChanged?.(this);
    });
  }

  private derivedOf(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): Readonly<Record<string, string | number | boolean>> | undefined {
    const own = this.ownDerivedOf(record, get);
    // (ADR-310 Phase 8 — a list's row display, on the record so a change of it re-lays the list
    //  out: a virtual grid's columns are the `GridLayout`'s — `rewrap`.)
    const source = this.runtime.graph.getEntry(record.sourceId as never);
    const rowDerived =
      source?.kind === "node" && source.rowDisplay?.mode === "virtual"
        ? { ...own, _rowDisplay: "virtual" }
        : own;
    // (An Image's natural size, on the record: its content size is the picture's — `styleOf`. A
    //  size that becomes known resolves the record again, `refreshImageSizes`.)
    const natural = this.imageNaturalOf(record);
    const derived = natural ? { ...rowDerived, ...natural } : rowDerived;
    // (An item row's written box styles — on the record, so an undo of the item's write compares
    //  against what the row had: `itemRowWrites`.)
    const itemRow = this.contentRowWrites(record, get);
    const font =
      derived?._isLast === true && this.typeOf(record) === "Link"
        ? // (A Link in the current crumb: its weight, the author's over S2 `isCurrent` — the measure,
          //  the paint and the DOM read this one.)
          {
            fontWeight: catalogHasExplicitVisualAt(this, record, "fontWeight")
              ? Number(record.visual.fontWeight)
              : catalogBreadcrumbCurrentWeight(),
          }
        : this.inheritedFontOf(record, get, derived);
    return itemRow || font
      ? {
          ...derived,
          ...font,
          ...(itemRow ? { _itemRow: JSON.stringify(itemRow) } : {}),
        }
      : derived;
  }
  /**
   * S2 `Text` · `Heading` (a rule's `inheritsFont`, 2026-11-24): the font the record has none of —
   * no size step from an owner, none written — is its parent's DOM font (`domFont`), else the
   * document's base text, as RAC's bare `span` · `h{level}` inherit it: a Heading's size at the
   * browser's h rule scale (`catalogHeadingFontScale`), its weight its rule's. A rule that states a
   * size but no weight (`"weight"` — a ProgressBar's value, a calendar's days) takes the weight alone.
   */
  private inheritedFontOf(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
    derived: Readonly<Record<string, unknown>> | undefined,
  ): Record<string, number | boolean> | undefined {
    const rule = resolveComponentRule(this.typeOf(record));
    if (!rule?.inheritsFont) return undefined;
    const inheritsSize = ruleInheritsFontSize(rule);
    const out: Record<string, number | boolean> = {};
    const missing = INHERITED_FONT_KEYS.filter(
      (key) =>
        (key === "fontSize" ? inheritsSize : ruleInheritsFontWeight(rule)) &&
        !(Number(record.visual[key]) > 0) &&
        derived?.[key] === undefined,
    );
    const parent = missing.length ? get(record.parentId) : undefined;
    const font = parent
      ? domFont(
          parent,
          get,
          (each) => this.declaredFont(each, get),
          // (These words are the cascade's in the DOM — a Text's are written on its element — and an
          //  overlay's body is mounted outside the page: a picker's days do not take the page's weight.)
          inheritsSize
            ? undefined
            : (each) => OVERLAY_BODY_TYPES.has(this.typeOf(each)),
        )
      : undefined;
    // (A Text tagged `h1`~`h6` is the browser's h element — its scale and bold, `textElementType.ts`.)
    const textHeadingLevel =
      record.bindingId === "text"
        ? catalogTextHeadingLevel(record.props)
        : undefined;
    const scale =
      record.bindingId === "heading"
        ? catalogHeadingFontScale(
            catalogHeadingLevel(record, get, (each) => this.typeOf(each)),
          )
        : textHeadingLevel !== undefined
          ? catalogHeadingFontScale(textHeadingLevel)
          : 1;
    for (const key of missing)
      out[key] =
        key === "fontSize"
          ? Math.round(
              (font?.fontSize ?? installedBaseText().fontSize) * scale * 1000,
            ) / 1000
          : textHeadingLevel !== undefined
            ? 700
            : (font?.fontWeight ?? 400);
    // (The size is the parent's by CSS inheritance (a heading's scale, the browser's h rule): the DOM leaves
    //  it to the cascade — its number is the desktop value, which an inline px would keep on touch.)
    if (missing.includes("fontSize")) out[INHERITED_SIZE] = true;
    // (No line height down the chain either: the DOM root's — `installedBaseText`, as `catalogStrut`.)
    if (
      inheritsSize &&
      !(Number(record.visual.lineHeight) > 0) &&
      derived?.lineHeight === undefined &&
      inheritedLineHeight(record, get) === undefined
    ) {
      out.lineHeight = installedBaseText().lineHeight;
      out[INHERITED_LINE] = true;
    }
    return Object.keys(out).length ? out : undefined;
  }
  /**
   * The language a record's text is in: the nearest locale host's (a frame's `locale` — S2 `Provider`
   * — or the page root's, the site's), else the root's. The Canvas shapes its text in it, as the DOM's
   * `lang` does (`fontLocale`); the font is the same in every language.
   */
  private textLocaleOf(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): string | undefined {
    // (The nearest host declaring one — `catalogHostInherited`'s `locale`, without its allocations:
    //  every record asks.)
    for (
      let node: CatalogConsumerNode | undefined = record, depth = 0;
      node && depth < 256;
      node = get(node.parentId), depth++
    ) {
      const locale = node.props.locale;
      if (
        typeof locale === "string" &&
        locale &&
        CATALOG_INHERITANCE_HOSTS[this.typeOf(node)]?.includes("locale")
      )
        return locale;
    }
    return this.environmentLocale;
  }
  private ownDerivedOf(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): Readonly<Record<string, string | number | boolean>> | undefined {
    const shownRoute = (node: CatalogConsumerNode) =>
      this.pageRouteOf(node, get);
    const controlDerived = this.withTableDrag(
      record,
      get,
      catalogDerivedProps(
        record,
        get,
        this.typeOf,
        this.environmentLocale,
        shownRoute,
        (id) => catalogPartSource(this.runtime.graph.library, id),
      ),
    );
    if (
      record.bindingId === "avatar" &&
      typeof record.props.size === "string" &&
      record.props.size.endsWith("lh")
    ) {
      const base = installedBaseText();
      const font = domFont(record, get, (each) => this.declaredFont(each, get));
      const ratio =
        Number(record.visual.lineHeight) > 0
          ? Number(record.visual.lineHeight)
          : (inheritedLineHeight(record, get) ?? base.lineHeight);
      return {
        ...controlDerived,
        _avatarLineHeight: (font?.fontSize ?? base.fontSize) * ratio,
      };
    }
    const actionBarForegroundOf = (node: CatalogConsumerNode) =>
      catalogActionBarForeground(
        node,
        get,
        this.typeOf,
        (owner, ref, field) => {
          const authored = catalogHasExplicitVisual(this, owner, field)
            ? owner.visual[field]
            : undefined;
          if (authored !== undefined) return authored;
          const token = [...this.runtime.graph.library.tokens.values()].find(
            (token) => token.ref === ref,
          );
          return token
            ? catalogTokenValue(
                this.runtime.graph.getToken(token.id) ?? token,
                this.colorMode,
              )
            : undefined;
        },
      );
    const actionBarForeground = actionBarForegroundOf(record);
    const schemeDerived = actionBarForeground?.staticColor
      ? { ...controlDerived, staticColor: actionBarForeground.staticColor }
      : catalogStaticAuto(record, controlDerived)
        ? // (2026-11-14: S2 `staticColor="auto"` — the black or white scheme of its backdrop,
          //  `staticBackdrop.ts`; the Canvas paint and the DOM read the resolved one.)
          {
            ...controlDerived,
            staticColor: catalogStaticBackdropTone(record, get, (ref) =>
              this.themeColor(ref),
            ),
            _staticAuto: true,
          }
        : controlDerived;
    // (2026-11-30) Chart 칸 안 이름표의 바탕 — 칸 아래 화면 색 (`chartInkBase.ts`, DOM 은 계산값을 읽는다).
    const baseDerived =
      this.typeOf(record) === "Chart"
        ? {
            ...schemeDerived,
            _inkBase: catalogChartInkBase(record, get, (ref) =>
              this.themeColor(ref),
            ),
          }
        : schemeDerived;
    const labelPart = catalogFieldLabelPart(record, get, this.typeOf);
    if (labelPart) {
      const values: Record<string, string | number | boolean> = {
        ...baseDerived,
      };
      const label = labelPart.label;
      if (labelPart.role !== "necessity-icon") {
        // (The label's own font, as the part sits inside its `Label` element: the size · line are its by CSS
        //  inheritance — `INHERITED_SIZE` · `INHERITED_LINE`.)
        for (const key of ["fontSize", "fontWeight", "lineHeight"] as const)
          if (
            !catalogHasExplicitVisual(this, record, key) &&
            typeof label.visual[key] === "number"
          ) {
            values[key] = label.visual[key] as number;
            if (key === "fontSize") values[INHERITED_SIZE] = true;
            if (key === "lineHeight") values[INHERITED_LINE] = true;
          }
      } else {
        const size = catalogHasExplicitVisual(this, record, "fontSize")
          ? Number(record.visual.fontSize)
          : catalogHasExplicitVisual(this, record, "iconSize")
            ? Number(record.visual.iconSize)
            : ["L", "XL"].includes(String(labelPart.field.props.size))
              ? 10
              : 8;
        if (
          !catalogHasExplicitVisual(this, record, "fontSize") &&
          !catalogHasExplicitVisual(this, record, "iconSize")
        )
          values.iconSize = size;
        if (!catalogHasExplicitVisual(this, record, "width"))
          values._fieldPartWidth = size;
        if (!catalogHasExplicitVisual(this, record, "height"))
          values._fieldPartHeight = size;
      }
      if (!catalogHasExplicitVisual(this, record, "color")) {
        if (catalogHasExplicitVisual(this, label, "color")) {
          if (typeof label.visual.color === "string")
            values.color = label.visual.color;
        } else if (labelPart.field.props.isDisabled === true) {
          const rule = activeNeutralRulesTable().Label;
          const color =
            rule &&
            catalogRuleTextColor({
              node: { ...label, props: { ...label.props, isDisabled: true } },
              rule,
              type: "Label",
              authoredVisual: {},
              state: "disabled",
              theme: this.colorMode,
            });
          if (color !== undefined) values.color = color;
        } else if (typeof record.visual.color === "string")
          values.color = record.visual.color;
      }
      return values;
    }
    const overlay = catalogOverlayDescriptor(record, get, this.typeOf);
    const portal =
      overlay &&
      !isComponentsView(this.definitionView) &&
      !(overlay.owner && this.originBodyOpen(overlay.owner));
    // An open modal's underlay is the Modal rule's (a Dialog opening its own modal included):
    // the Canvas backdrop and the DOM `ModalOverlay` read it from here.
    const underlay = overlay?.modal
      ? this.runtime.graph.library.rules.get("Modal")?.underlay
      : undefined;
    const withUnderlay = underlay
      ? { ...baseDerived, _modalUnderlay: underlay }
      : baseDerived;
    const overlayDerived = portal
      ? { ...withUnderlay, _overlayPortal: true, _overlayModal: overlay.modal }
      : withUnderlay;
    const derived = catalogSheetViewport(
      record,
      get,
      this.typeOf,
      this.originBodyOpen,
      isComponentsView(this.definitionView),
    )
      ? { ...overlayDerived, _sheetViewport: true }
      : overlayDerived;
    // A Select's value shows its placeholder (the Canvas draws no selection): the Select sheet's
    // `[data-placeholder]` paint, unless the value authors its own color. The DOM leaves its color
    // to that sheet (`domBinding.tsx`), so the derived color is the Canvas's.
    if (
      record.bindingId === "selectvalue" &&
      // (A calendar picker's Select shows its value — ADR-256 Phase 9.)
      derived?.children === undefined &&
      catalogAuthoredVisual(this, record).color === undefined
    ) {
      const color = catalogSelectPlaceholderColor(this.colorMode);
      if (color) return { ...derived, color };
    }
    // An open overlay's arrow paints its overlay's surface (`catalogOverlayArrowPaint`): both
    // consumers read the same values — the overlay's variant included.
    if (record.bindingId === "overlayarrow") {
      const overlay = catalogPartParent(record, get, this.typeOf);
      const rule =
        overlay?.ruleId && this.runtime.graph.library.rules.get(overlay.ruleId);
      if (!overlay || !rule) return derived;
      const overlayDerived = catalogDerivedProps(
        overlay,
        get,
        this.typeOf,
        this.environmentLocale,
        shownRoute,
      );
      return {
        ...derived,
        ...catalogOverlayArrowPaint({
          node: overlayDerived
            ? { ...overlay, props: { ...overlay.props, ...overlayDerived } }
            : overlay,
          rule,
          type: overlay.ruleId!,
          authoredVisual: catalogAuthoredVisual(this, overlay),
          state: catalogNodeState(overlay.displayState, this.state),
          theme: this.colorMode,
        }),
      };
    }
    // S2 InlineAlert `fillStyle: boldFill` — its title · content texts go white (black on notice),
    // unless the text authors its own color (the DOM's inline style wins over the sheet's).
    const alertText = catalogInlineAlertBoldText(record, get, this.typeOf);
    if (alertText && catalogAuthoredVisual(this, record).color === undefined)
      return { ...derived, color: alertText };
    // 295 후속 C9 — S2 Toast: its text nodes are white (not the action Button's — its rule paints it).
    const toastText = catalogToastText(record, get, this.typeOf);
    if (toastText && catalogAuthoredVisual(this, record).color === undefined)
      return { ...derived, color: toastText };
    if (
      actionBarForeground?.color &&
      catalogAuthoredVisual(this, record).color === undefined
    )
      return { ...derived, color: actionBarForeground.color };
    // A static ProgressBar · Meter's label (S2 `FieldLabel staticColor` — `catalogProgressStaticText`):
    // the static color, unless the label authors its own color (the DOM's inline style wins over
    // the sheet's). A rule-backed value text paints it from its own rule (`resolveCatalogPaint`).
    if (
      !record.ruleId &&
      (derived?.staticColor === "white" || derived?.staticColor === "black") &&
      catalogAuthoredVisual(this, record).color === undefined
    )
      return {
        ...derived,
        color: derived.staticColor === "white" ? "#ffffff" : "#000000",
      };
    // S2 `FieldLabel` paints its Label `fieldLabel()` (`neutral-subdued`) — a Meter's · ProgressBar's ·
    // LabeledValue's too (`catalogFieldLabelRowColor`), unless the label authors its own color.
    const rowColor = catalogFieldLabelRowColor(record, get, this.typeOf);
    if (rowColor && catalogAuthoredVisual(this, record).color === undefined)
      return {
        ...derived,
        color: String(resolveToken(rowColor as TokenRef, this.colorMode)),
      };
    // ADR-321: a Step's label · description Text take the step's state color (design-data `Step text`
    //   — `catalogStepTextColor`), unless the text authors its own color.
    const stepColor = catalogStepTextColor(record, get, this.typeOf);
    if (stepColor && catalogAuthoredVisual(this, record).color === undefined)
      return {
        ...derived,
        color: String(resolveToken(stepColor as TokenRef, this.colorMode)),
      };
    // ADR-323 Phase 2: a TimelineItem's date · description Text are subdued, unless authored.
    const timelineColor = catalogTimelineTextColor(record, get, this.typeOf);
    if (
      timelineColor &&
      catalogAuthoredVisual(this, record).color === undefined
    )
      return {
        ...derived,
        color: String(resolveToken(timelineColor as TokenRef, this.colorMode)),
      };
    // (A Tag's remove glyph takes the item color too — ADR-256 Phase 5d; so does a TreeItem's
    // chevron glyph — `Tree.css` `all: unset` on its button, the row's color — Phase 5h.)
    const toggleGlyphOwner = catalogToggleButtonGlyphOwner(
      record,
      get,
      this.typeOf,
    );
    // (ADR-300: a SideNav row's Text · icon · chevron glyph and a header's Text take their row's ·
    //  header's color — S2 `currentColor`; the DOM's `color: inherit`.)
    //  (The chevron glyph always — the Button's part rule colors an icon in it, which reads as a
    //  write; a TreeItem's chevron glyph is the same.)
    const recordType = this.typeOf(record);
    const unlessColorAuthored = (owner: CatalogConsumerNode | undefined) =>
      owner && !catalogHasAuthoredColor(this, record) ? owner : undefined;
    const textOwner =
      recordType === "Text"
        ? catalogSideNavTextOwner(record, get, this.typeOf)
        : undefined;
    const sideNavOwner =
      recordType === "Icon"
        ? (catalogSideNavChevronGlyphItem(record, get, this.typeOf) ??
          unlessColorAuthored(
            catalogSideNavRowItemOf(record, get, this.typeOf),
          ))
        : unlessColorAuthored(textOwner);
    // (A Text that writes its own color still takes its owner's type — the DOM inherits the size ·
    //  weight · line height whatever the inline color.)
    if (textOwner && !sideNavOwner)
      return {
        ...derived,
        ...sideNavText(
          catalogAuthoredVisual(this, record),
          textOwner,
          catalogDerivedProps(
            textOwner,
            get,
            this.typeOf,
            this.environmentLocale,
            shownRoute,
          )?._sideNavCurrent === true,
        ),
      };
    if (
      derived?._searchFieldPart === true &&
      recordType === "Icon" &&
      !catalogHasAuthoredColor(this, record)
    ) {
      const color = catalogRuleTextColor({
        node: { ...record, derivedProps: derived },
        rule: activeNeutralRulesTable().Icon,
        type: "Icon",
        authoredVisual: {},
        theme: this.colorMode,
      });
      return color === undefined ? derived : { ...derived, color };
    }
    // A selected Table row's words take the row's selected color (the DOM: `--catalog-row-text`).
    const cellRow = catalogTableRowOfCellContent(record, get, this.typeOf);
    if (cellRow && !catalogHasAuthoredColor(this, record)) {
      const rowDerived = catalogDerivedProps(
        cellRow,
        get,
        this.typeOf,
        this.environmentLocale,
        shownRoute,
      );
      if (rowDerived?._isSelected !== true) return derived;
      const color = catalogRuleTextColor({
        node: {
          ...cellRow,
          props: { ...cellRow.props, ...rowDerived },
          derivedProps: rowDerived,
        },
        rule: activeNeutralRulesTable().Row,
        type: "Row",
        authoredVisual: catalogAuthoredVisual(this, cellRow),
        theme: this.colorMode,
      });
      return color === undefined ? derived : { ...derived, color };
    }
    const pickerPartOwner =
      (derived?._pickerIcon === true || derived?._pickerValue === true) &&
      !catalogHasAuthoredColor(this, record)
        ? get(record.parentId)
        : undefined;
    // 명시적인 currentColor 상속은 부모 part rule의 정지 색보다 우선한다.
    // 색상을 직접 편집하면 이 경로에서 빠져 자신의 저작값을 유지한다.
    const inheritedColorOwner =
      recordType === "Icon" && record.visual.color === "inherit"
        ? get(record.parentId)
        : undefined;
    const glyphItem =
      inheritedColorOwner ??
      pickerPartOwner ??
      (toggleGlyphOwner &&
      // (A Button's label color its rule's part block gives is the Button's paint, not a write.)
      !(this.typeOf(toggleGlyphOwner) === "Button"
        ? catalogHasExplicitVisual(this, record, "color")
        : catalogHasAuthoredColor(this, record))
        ? toggleGlyphOwner
        : undefined) ??
      catalogItemRemoveGlyphItem(record, get, this.typeOf) ??
      catalogTreeChevronGlyphItem(record, get, this.typeOf) ??
      unlessColorAuthored(
        catalogDisabledTreeItemLabelItem(record, get, this.typeOf),
      ) ??
      sideNavOwner;
    // (A label in a layout frame — a Tag's content `div` — takes its item's color too.)
    const item = glyphItem ?? catalogPartParent(record, get, this.typeOf);
    // (A bound Button has no rule id: its glyph · label read the Button rule by type.)
    const ruleByType =
      !!item &&
      !item.ruleId &&
      !!toggleGlyphOwner &&
      glyphItem === toggleGlyphOwner;
    if (
      !item ||
      (!item.ruleId &&
        !pickerPartOwner &&
        !inheritedColorOwner &&
        !ruleByType) ||
      // (The glyph's own resolved color is its button's paint, not an authored one: the sheet's
      // `color: inherit` wins over it.)
      (!glyphItem &&
        (!catalogItemLabels(item, get, this.typeOf).some(
          (label) => label.id === record.id,
        ) ||
          catalogAuthoredVisual(this, record).color !== undefined))
    )
      return derived;
    const rule =
      inheritedColorOwner || ruleByType
        ? activeNeutralRulesTable()[this.typeOf(item)]
        : pickerPartOwner
          ? activeNeutralRulesTable().Button
          : this.runtime.graph.library.rules.get(item.ruleId!);
    if (!rule) return derived;
    const ownItemDerived = catalogDerivedProps(
      item,
      get,
      this.typeOf,
      this.environmentLocale,
      shownRoute,
    );
    const itemActionBar = actionBarForegroundOf(item);
    const itemDerived = itemActionBar?.staticColor
      ? { ...ownItemDerived, staticColor: itemActionBar.staticColor }
      : catalogStaticAuto(item, ownItemDerived)
        ? // (its `auto` scheme, resolved against its backdrop — `staticBackdrop.ts`)
          {
            ...ownItemDerived,
            staticColor: catalogStaticBackdropTone(item, get, (ref) =>
              this.themeColor(ref),
            ),
          }
        : ownItemDerived;
    // (S2 체크리스트 §4.1, 2026-11-22: a ListBox item's description is `neutral-subdued` — the ListBox
    //  rule's description selectors, the same states as its sheet.)
    const descriptionColor =
      this.typeOf(item) === "ListBoxItem" && record.props.slot === "description"
        ? catalogListBoxDescriptionColor(
            itemDerived?._inPopover === true,
            itemDerived?._isSelected === true,
            itemDerived?.isDisabled === true || item.props.isDisabled === true,
          )
        : undefined;
    const itemAuthored = catalogAuthoredVisual(this, item);
    // (A color its owner's part rule gives a Button — a calendar's nav — is its rest: a disabled one
    //  takes the rule's disabled color, as the sheet's `[data-disabled]` does.)
    const itemVisual =
      itemAuthored.color !== undefined &&
      this.typeOf(item) === "Button" &&
      itemDerived?.isDisabled === true &&
      !catalogHasExplicitVisual(this, item, "color")
        ? { ...itemAuthored, color: undefined }
        : itemAuthored;
    const color = descriptionColor
      ? String(resolveToken(descriptionColor as TokenRef, this.colorMode))
      : catalogRuleTextColor({
          node: itemDerived
            ? {
                ...item,
                props: { ...item.props, ...itemDerived },
                derivedProps: itemDerived,
              }
            : item,
          rule,
          type:
            inheritedColorOwner || ruleByType
              ? this.typeOf(item)
              : pickerPartOwner
                ? "Button"
                : item.ruleId!,
          authoredVisual: itemVisual,
          state: catalogNodeState(item.displayState, this.state),
          // The item color in this root's color mode (its tokens differ in dark).
          theme: this.colorMode,
        });
    // (A SideNav row's · header's Text takes its owner's type — S2 `font: ui` / `ui-sm`, the current
    //  row bold: the DOM's `inherit`; a value the Text writes stays its own.)
    const typographyOwner =
      sideNavOwner ??
      (toggleGlyphOwner &&
      this.typeOf(toggleGlyphOwner) === "SegmentedControlItem"
        ? toggleGlyphOwner
        : undefined);
    const type =
      typographyOwner && recordType === "Text"
        ? sideNavText(
            catalogAuthoredVisual(this, record),
            typographyOwner,
            itemDerived?._sideNavCurrent === true,
          )
        : undefined;
    return color === undefined && !type
      ? derived
      : { ...derived, ...(color === undefined ? {} : { color }), ...type };
  }
  /**
   * The route of the page a record is drawn on (ADR-300 user decision 1 — the Canvas's "shown
   * path"): its page root's page. Undefined off a page (a component's definition view).
   */
  private pageRouteOf(
    node: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): string | undefined {
    let top = node;
    const seen = new Set<string>();
    for (
      let cursor = get(node.parentId);
      cursor && !seen.has(cursor.id);
      cursor = get(cursor.parentId)
    ) {
      seen.add(cursor.id);
      top = cursor;
    }
    const pageId = this.rootPage.get(top.sourceId as NodeId);
    const page = pageId ? this.runtime.graph.getEntry(pageId) : undefined;
    return page?.kind === "page" ? page.route : undefined;
  }
  /**
   * ADR-295 후속 — S2 / RAC Table draw a drag column first whenever the table drags
   * (`allowsDragging` — RAC's `getItems`): a draggable Table's header row · Rows take its track
   * before the Columns' (`_tableTracks`) and the flag the DOM draws its RAC Column · Cell from
   * (`domBinding.runtime.ts`) and the Canvas its empty cell (`partsFor`). Whether it drags is the
   * document's rules (`collectionDragState.ts` — the Preview's `dragAndDropHooks` read the same).
   */
  private withTableDrag(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
    derived: Readonly<Record<string, string | number | boolean>> | undefined,
  ): Readonly<Record<string, string | number | boolean>> | undefined {
    const tracks = derived?._tableTracks;
    if (typeof tracks !== "string") return derived;
    const table = catalogTrackTableOf(record, get, this.typeOf);
    if (!table || !this.tableDrags(table)) return derived;
    const drag = `${catalogScaledPx(CATALOG_DRAG_COLUMN_WIDTH)}px`;
    const device = derived?._tableDeviceTracks;
    return {
      ...derived,
      _tableTracks: `${drag} ${tracks}`,
      ...(typeof device === "string"
        ? { _tableDeviceTracks: `${drag} ${device}` }
        : {}),
      _allowsDragging: true,
    };
  }
  /** A Table whose items drag (its drag and drop rules — `catalogCollectionDragState`). */
  private tableDrags(table: CatalogConsumerNode): boolean {
    const graph = this.runtime.graph;
    return (
      catalogCollectionDragState(
        graph,
        table,
        catalogDragDropTriggers(graph, table),
      )?.draggable === true
    );
  }
  private typeMemo:
    | {
        readonly graph: CatalogRuntime["graph"];
        readonly revision: number;
        readonly names: Map<string, string>;
      }
    | undefined;
  /** Registered type name of a record (rule key, else this graph revision's definition name). */
  readonly typeOf = (node: CatalogConsumerNode): string => {
    if (node.ruleId != null) return node.ruleId;
    const graph = this.runtime.graph;
    let memo = this.typeMemo;
    if (!memo || memo.graph !== graph || memo.revision !== graph.revision) {
      memo = { graph, revision: graph.revision, names: new Map() };
      this.typeMemo = memo;
    }
    const held = memo.names.get(node.definitionId);
    if (held !== undefined) return held;
    const name =
      graph.getDefinition(node.definitionId as DefinitionId)?.name ?? "";
    memo.names.set(node.definitionId, name);
    return name;
  };
  /**
   * ADR-279 후속 (user 2026-10-22): a project component's origin drawn itself — the Local page
   * card's ◆ root (the record's source is the template root) — opens its overlay body
   * (`presence.ts` `OPEN_BODY_TRIGGERS`) so the body has a box to edit, as the Library page's
   * cards do. A page instance of the component collapses to the root's values but keeps its own
   * source (the instance node): its overlay stays closed.
   */
  readonly originBodyOpen: CatalogOriginBodyOpen = (trigger) =>
    componentOriginOf(this.runtime.graph, trigger.sourceId) !== undefined ||
    // (An unlocked library origin's copy root — the Library page's ◆, ADR-282.)
    !!this.runtime.graph
      .definitionOfTemplateRoot(trigger.sourceId)
      ?.startsWith("lib:");
  /**
   * ADR-259 Phase 2 — a prefix field's box Group draws the Input rule's box (its padding · border
   * at the field's size, a centred row) and the Input in it lays its box down
   * (`catalogFieldBoxStyle` · `CATALOG_FIELD_BOX_INPUT_STYLE` — the DOM inlines the same).
   */
  private fieldBoxLayout(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): Record<string, unknown> {
    const edge = (value: number) => `${value}px`;
    const box = catalogFieldBox(record, get, this.typeOf);
    if (box) {
      const style = catalogFieldBoxStyle(
        box.field.props.size,
        this.typeOf(box.field),
        box.buttoned,
      );
      const minHeight = catalogFieldBoxMinHeight(box.field.props.size);
      // The box is the Group's default: what the author wrote on the Group wins (the DOM inlines the
      // authored style after the box's — a NumberField's Group is edited directly, `CATALOG_BOXED_FIELDS`).
      const visual = this.authoredVisualOf(record);
      const layout = record.authoredLayout ?? {};
      const wrote = (...keys: string[]) =>
        keys.some(
          (key) =>
            visual[key] !== undefined ||
            (layout as Record<string, unknown>)[key] !== undefined ||
            (record.sizing as Record<string, unknown>)[key] != null,
        );
      const sideBorder = (side: string) =>
        wrote("borderWidth", `border${side}Width`)
          ? {}
          : { [`border${side}`]: edge(style.borderWidth) };
      return {
        ...(wrote("display") ? {} : { display: style.display }),
        ...(wrote("flexDirection")
          ? {}
          : { flexDirection: style.flexDirection }),
        ...(wrote("alignItems") ? {} : { alignItems: style.alignItems }),
        ...(wrote("width") ? {} : { width: style.width }),
        ...(style.height !== undefined && !wrote("height")
          ? { height: edge(style.height) }
          : {}),
        ...(style.minWidth !== undefined && !wrote("minWidth")
          ? { minWidth: edge(style.minWidth) }
          : {}),
        // (The sheet's `min-height` on the FieldBox — a written height below it does not reach.)
        ...(minHeight !== undefined && !wrote("minHeight")
          ? { minHeight: edge(minHeight) }
          : {}),
        ...(wrote("padding", "paddingY", "paddingTop")
          ? {}
          : { paddingTop: edge(style.paddingTop) }),
        ...(wrote("padding", "paddingX", "paddingRight")
          ? {}
          : { paddingRight: edge(style.paddingRight) }),
        ...(wrote("padding", "paddingY", "paddingBottom")
          ? {}
          : { paddingBottom: edge(style.paddingBottom) }),
        ...(wrote("padding", "paddingX", "paddingLeft")
          ? {}
          : { paddingLeft: edge(style.paddingLeft) }),
        ...sideBorder("Top"),
        ...sideBorder("Right"),
        ...sideBorder("Bottom"),
        ...sideBorder("Left"),
        // (S2 NumberField: the stepper gap is the Group's own gap — `catalogFieldBoxStyle`.)
        ...(style.gap !== undefined && !wrote("gap", "rowGap", "columnGap")
          ? { rowGap: edge(style.gap), columnGap: edge(style.gap) }
          : {}),
      };
    }
    if (!catalogFieldBoxOfInput(record, get, this.typeOf)) return {};
    // The Input laid into the box: these are its defaults — what the author wrote on the Input wins
    // (the DOM inlines its authored style after them).
    const input = catalogFieldBoxInputStyle(record, get, this.typeOf);
    const end = catalogFieldBoxInputEnd(record, get, this.typeOf);
    const start = catalogFieldBoxInputStart(record, get, this.typeOf);
    const visual = this.authoredVisualOf(record);
    const layout = (record.authoredLayout ?? {}) as Record<string, unknown>;
    const wrote = (...keys: string[]) =>
      keys.some(
        (key) =>
          visual[key] !== undefined ||
          layout[key] !== undefined ||
          (record.sizing as Record<string, unknown>)[key] != null,
      );
    const unless = (keys: string[], values: Record<string, unknown>) =>
      wrote(...keys) ? {} : values;
    return {
      ...this.fieldTextWidth(record, get),
      ...unless(["padding", "paddingY", "paddingTop"], { paddingTop: "0px" }),
      ...unless(["padding", "paddingY", "paddingBottom"], {
        paddingBottom: "0px",
      }),
      ...unless(["padding", "paddingX", "paddingLeft"], {
        // (after a SearchField's glyph: S2 `text-to-visual`)
        paddingLeft: `${start ?? 0}px`,
      }),
      ...(end !== undefined
        ? unless(["padding", "paddingX", "paddingRight"], {
            paddingRight: edge(end),
          })
        : {}),
      ...unless(["borderWidth", "borderTopWidth"], { borderTop: "0px" }),
      ...unless(["borderWidth", "borderRightWidth"], { borderRight: "0px" }),
      ...unless(["borderWidth", "borderBottomWidth"], { borderBottom: "0px" }),
      ...unless(["borderWidth", "borderLeftWidth"], { borderLeft: "0px" }),
      ...unless(["width"], {
        width: input.width,
        flexGrow: input.flexGrow,
        flexShrink: input.flexShrink,
        flexBasis:
          typeof input.flexBasis === "number"
            ? `${input.flexBasis}px`
            : input.flexBasis,
      }),
      ...unless(["minWidth"], { minWidth: `${input.minWidth}px` }),
      ...unless(["minHeight"], { minHeight: `${input.minHeight}px` }),
    };
  }
  /**
   * What an Input · TokenInput of a typed-text field contributes to its field's width: its text — the
   * value, else the placeholder (the DOM's `field-sizing: content`). One line is its own minimum; a
   * TextArea's · TokenField's wraps, so its minimum is the longest word. Empty: the DOM's caret, 1.
   */
  private fieldTextWidth(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): Record<string, number> {
    const field =
      this.textMeasure && catalogTextEntryFieldOf(record, get, this.typeOf);
    if (!field) return {};
    const text = this.unwrappedText(record, get);
    if (!text)
      return this.typeOf(record) === "Input"
        ? { contentMinWidth: 1, contentMaxWidth: 1 }
        : {};
    const { width, minWidth = width } = text;
    return {
      contentMinWidth: CATALOG_MULTILINE_FIELDS.has(this.typeOf(field))
        ? Math.min(minWidth, width)
        : width,
      contentMaxWidth: width,
    };
  }
  /** Anonymous text and group span boxes composed by the existing DOM bindings. */
  private partsFor(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined = (id) =>
      this.records.get(id),
    /** The record's whole style when the caller holds it (`recordStyle` — a page body's split). */
    whole?: Record<string, unknown>,
  ): readonly CatalogComposedPart[] {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return NO_PARTS;
    const parts = [...catalogComposedParts(record, get, this.typeOf)];
    // A page body's content — the box that grows with its children (`pageBodySplit`).
    const body = this.pageBody(record);
    if (body)
      parts.push({
        id: `${record.id}${PAGE_BODY_CONTENT_PART}`,
        wraps: orderedChildren(record.children, this.childOrder(record)),
        // (An empty page keeps its content's min-height — without it the frame was 0 and the
        // engine filled its page grid cell: an empty fit-content page took the long page's row.)
        standsEmpty: true,
        style: pageBodySplit(whole ?? this.recordStyle(record, get), body)
          .content,
      });
    // (ADR-326 Phase 5 — an open `tree` Cascader item's row: its own parts, `cascaderOpenSplit`.)
    if (record.derivedProps?._cascaderRow === "open" && !record.hidden)
      parts.push({
        id: `${record.id}${CASCADER_ROW_PART}`,
        wraps: record.children.filter((id) => {
          const child = get(id);
          return !!child && this.typeOf(child) !== "CascaderItem";
        }),
        style: cascaderOpenSplit(whole ?? this.recordStyle(record, get)).row,
      });
    // ADR-315 Phase 4 증분 6 — a sorted Column's sort mark opens its content wrapper (S2
    // `ColumnContents`' arrow before the name, our order mark after it): a box before the name —
    // the Canvas draws it there (`canvasBinding`), the DOM's `CatalogSortIndicator` is that box.
    const sortMark = catalogSortMarkOf(record);
    if (sortMark)
      parts.unshift({
        id: `${record.id}${CATALOG_SORT_MARK_PART}`,
        style: {
          display: "block",
          width: `${sortMark.width}px`,
          height: `${CATALOG_SORT_MARK.arrow}px`,
          marginRight: `${CATALOG_SORT_MARK.end}px`,
          flexShrink: 0,
        },
      });
    // ADR-295 후속: a draggable Table's header row · Row — S2's drag column cell first (its track is
    // the row's first, `withTableDrag`): an empty box on the Canvas (S2 shows the handle only while
    // the row has keyboard focus), the RAC Column · Cell in the DOM.
    if (record.derivedProps?._allowsDragging === true)
      parts.unshift({
        id: `${record.id}::part:drag`,
        style: { display: "block" },
      });
    if (
      !record.children.length ||
      (record.bindingId !== "button" && record.bindingId !== "togglebutton")
    )
      return parts;
    // ADR-276: a Button · ToggleButton has no words of its own (its label is a Text child) — no
    // anonymous text part. (A grouped ToggleButton's content span stays a layout part.)
    const type = this.typeOf(record);
    if (
      type === "ToggleButton" &&
      catalogToggleGroupOf(record, get, this.typeOf)
    ) {
      // The shared ToggleButton wraps group content in a span. Its layout declarations
      // come from the same catalog selector that emits the DOM CSS.
      const selectors = (
        activeNeutralRulesTable() as Record<string, ComponentRule>
      ).ToggleButtonGroup?.structure?.composition?.staticSelectors as
        Record<string, Record<string, string>> | undefined;
      const span = selectors?.["@ToggleButton > span"];
      const box = catalogBoxModel(record);
      const gap =
        typeof box.gap === "number" ? `${box.gap}px` : (box.gap ?? "0px");
      parts.push({
        id: `${record.id}::part:content`,
        wraps: [...record.children],
        style: {
          display: box.display,
          minWidth: span?.["min-width"] ?? "auto",
          alignItems: span?.["align-items"] ?? "center",
          justifyContent: span?.["justify-content"] ?? "center",
          rowGap: span?.gap === "inherit" ? gap : (span?.gap ?? "0px"),
          columnGap: span?.gap === "inherit" ? gap : (span?.gap ?? "0px"),
        },
      });
    }
    return parts;
  }
  /**
   * The font size · weight the DOM writes on a record: the whole visual for a rule without a sheet
   * (`domBinding` writes it inline), else an authored value or a generated sheet's size value.
   */
  private declaredFont(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): CatalogInheritedFont {
    // (A Text · Heading without a font of its own: its DOM font is what it inherits — a Heading's at
    //  the browser's h rule scale, which its children inherit in turn.)
    if (inheritsFont(this.typeOf(record))) {
      const inherited = this.inheritedFontOf(record, get, undefined);
      const font: CatalogInheritedFont = {};
      for (const key of INHERITED_FONT_KEYS) {
        const given = inherited?.[key];
        const value =
          Number(record.visual[key]) > 0
            ? Number(record.visual[key])
            : typeof given === "number"
              ? given
              : undefined;
        if (value !== undefined && value > 0) font[key] = value;
      }
      return font;
    }
    const rule = resolveComponentRule(this.typeOf(record));
    const structure = rule?.structure;
    const inline = !!rule && !structure;
    const sheetSizes =
      structure && !structure.skipCSSGeneration
        ? Object.values(rule!.sizes ?? {})
        : [];
    let authored: Record<string, unknown> | undefined;
    const out: CatalogInheritedFont = {};
    for (const key of INHERITED_FONT_KEYS) {
      const value = Number(record.visual[key]);
      if (!(value > 0)) continue;
      if (
        inline ||
        sheetSizes.some(
          (size) => (size as Record<string, unknown>)[key] !== undefined,
        ) ||
        (authored ??= catalogAuthoredVisual(this, record))[key] !== undefined
      )
        out[key] = value;
    }
    // (The current crumb's `div.breadcrumb-current` — S2 `currentStyles` `fontWeight: 'bold'`,
    //  catalog `Breadcrumb.currentTextWeight` — is the weight its words inherit: `text-font.md`
    //  §2 「record = 그려지는 값」.)
    if (
      out.fontWeight === undefined &&
      this.typeOf(record) === "Breadcrumb" &&
      // (By structure, as `presence` derives `_isLast` — the crumb's derived props may not be set
      //  yet while its words are derived.)
      !catalogBreadcrumbSeparator(record, get, (each) => this.typeOf(each))
    )
      out.fontWeight = catalogBreadcrumbCurrentWeight();
    return out;
  }
  /**
   * A placement default without the keys the record's author wrote: the DOM inlines the authored
   * style over the sheet's place, so the Canvas lets it win the same way (2026-11-13 — the Styles
   * panel and the handles read the drawn value, and a write to it must reach the drawing).
   */
  /** `withoutAuthored` of a placement that may be absent (undefined stays undefined). */
  /**
   * ADR-326 Phase 5 — a `tree` Cascader row's level indent (the Cascader rule's `--tree-item-level`
   * padding, `CASCADER_TREE_INDENT`) and its chevron in the expand button's column (the rule's
   * `grid-column: 2` — the DOM's Button around it). What the author wrote wins, as the DOM's inline.
   */
  private cascaderTreeLayout(
    record: CatalogConsumerNode,
  ): Record<string, string> | undefined {
    const level = record.derivedProps?._cascaderLevel;
    if (typeof level === "number")
      return this.authoredOver(record, {
        paddingLeft: `${CASCADER_TREE_INDENT.start + (level - 1) * CASCADER_TREE_INDENT.step}px`,
      });
    if (record.derivedProps?._cascaderTreeChevron === true)
      return this.authoredOver(record, { gridColumnStart: "2" });
    return undefined;
  }
  private authoredOver<T extends Record<string, unknown>>(
    record: CatalogConsumerNode,
    style: T | undefined,
  ): Partial<T> | undefined {
    return style && this.withoutAuthored(record, style);
  }
  /**
   * Whether the document wrote `key` on the record — its node · template position, a definition
   * override, its layout, sizing or a breakpoint layer in force. Not `catalogAuthoredVisual`, which
   * reads a part rule's value on the record as written (the Tree rule's chevron box).
   */
  wroteStyleKey(record: CatalogConsumerNode, key: string): boolean {
    const layout = (record.authoredLayout ?? {}) as Record<string, unknown>;
    const entry = this.runtime.graph.getEntry(record.sourceId);
    const layers =
      entry?.kind === "node"
        ? (["tablet", "mobile"] as const)
            .filter(
              (name) =>
                this.breakpoint === name ||
                (this.breakpoint === "mobile" && name === "tablet"),
            )
            .map((name) => entry.responsive?.[name])
        : [];
    return (
      catalogHasExplicitVisual(this, record, key as never) ||
      catalogHasExplicitTemplateSizing(this, record, key) ||
      layout[key] !== undefined ||
      (entry?.kind === "node" &&
        (entry.sizing as Record<string, unknown> | undefined)?.[key] !==
          undefined) ||
      layers.some(
        (layer) =>
          (layer?.visual as Record<string, unknown> | undefined)?.[key] !==
            undefined ||
          (layer?.sizing as Record<string, unknown> | undefined)?.[key] !==
            undefined,
      )
    );
  }
  /** The row keys a tree item record was written with — read once per record object (an item's
   *  plan asks three times, and most items are written with none). */
  private readonly itemRowWritten = new WeakMap<
    CatalogConsumerNode,
    ReadonlySet<string>
  >();
  private itemRowKeys(item: CatalogConsumerNode): ReadonlySet<string> {
    let written = this.itemRowWritten.get(item);
    if (!written) {
      written = new Set(
        ITEM_ROW_STYLE_KEYS.filter((key) => this.wroteStyleKey(item, key)),
      );
      this.itemRowWritten.set(item, written);
    }
    return written;
  }
  /**
   * What the author wrote on a tree item that is its row's — RAC's element of the item is the row —
   * as engine keys: the padding · gap · border · height, and for an item holding child items its
   * width and margins too (without them they are the column's and the row's alike).
   */
  private itemRowWrites(
    item: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
    /** The item's whole style, when the caller holds it. */
    held?: Record<string, unknown>,
  ): Record<string, string> | undefined {
    if (!catalogItemRowContent(item, get, this.typeOf)) return undefined;
    const written = this.itemRowKeys(item);
    if (!written.size && !this.previews.has(item.id)) return undefined;
    const type = this.typeOf(item);
    const wrote = (...keys: string[]) =>
      keys.some((key) => written.has(key) || this.previewWrote(item.id, key));
    const holdsItems = item.children.some((id) => {
      const child = get(id);
      return !!child && this.typeOf(child) === type;
    });
    const box = catalogBoxModel(item);
    const css = (value: unknown) =>
      typeof value === "number" ? `${value}px` : String(value);
    const out: Record<string, string> = {};
    const sides = [
      ["Top", "paddingY", "top"],
      ["Right", "paddingX", "right"],
      ["Bottom", "paddingY", "bottom"],
      ["Left", "paddingX", "left"],
    ] as const;
    for (const [side, axis, at] of sides)
      if (box.padding && wrote(`padding${side}`, axis, "padding"))
        out[`padding${side}`] = css(box.padding[at]);
    // (A written top · bottom padding or border: the row is the DOM's — the other side the item's
    //  sheet value and the row's minimum (which holds the border), not the content template's
    //  centring padding.)
    const bordered = ["Top", "Bottom"].some((side) =>
      wrote("borderWidth", `border${side}Width`),
    );
    if (out.paddingTop || out.paddingBottom || bordered) {
      out.paddingTop ??= css(box.padding?.top ?? 0);
      out.paddingBottom ??= css(box.padding?.bottom ?? 0);
      if (box.minHeight !== undefined) out.minHeight = css(box.minHeight);
    }
    const layout = (item.layout ?? {}) as Record<string, unknown>;
    if (wrote("gap", "rowGap")) out.rowGap = css(layout.rowGap ?? box.gap ?? 0);
    if (wrote("gap", "columnGap"))
      out.columnGap = css(layout.columnGap ?? box.gap ?? 0);
    // (The rest as the item's own engine input has them.)
    const whole = held ?? this.recordStyle(item, get);
    const take = (key: string, ...written: string[]) => {
      if (wrote(key, ...written) && whole[key] !== undefined)
        out[key] = String(whole[key]);
    };
    for (const side of ["Top", "Right", "Bottom", "Left"])
      take(`border${side}`, "borderWidth", `border${side}Width`);
    for (const key of ["height", "minHeight", "maxHeight"]) take(key);
    if (holdsItems) {
      for (const key of ["width", "minWidth", "maxWidth"]) take(key);
      for (const side of ["Top", "Right", "Bottom", "Left"])
        take(`margin${side}`, "margin");
      const marginTop = this.sideNavItemMarginTop(item, get, wrote);
      if (marginTop !== undefined) out.marginTop = marginTop;
    }
    return Object.keys(out).length ? out : undefined;
  }
  /**
   * A written top margin of a SideNav row after the first: the DOM's replaces the sheet's row margin
   * (`SideNavItem:not(:first-child)`), which the Canvas has as the column gap.
   */
  private sideNavItemMarginTop(
    item: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
    wrote: (...keys: string[]) => boolean,
  ): string | undefined {
    if (this.typeOf(item) !== "SideNavItem" || !wrote("marginTop", "margin"))
      return undefined;
    const parent = get(item.parentId);
    if (
      !parent ||
      (this.typeOf(parent) !== "SideNavItem" && parent.children[0] === item.id)
    )
      return undefined;
    const written = String(
      (item.authoredLayout as Record<string, unknown> | undefined)?.marginTop ??
        "",
    ).trim();
    if (!/^-?\d*\.?\d+px$/.test(written)) return undefined;
    return `${parseFloat(written) - catalogSideNavItemGap()}px`;
  }
  /** An item's engine style on the Canvas: its column, without what its row takes. */
  private itemColumnStyle(
    item: CatalogConsumerNode,
    whole: Record<string, unknown>,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): Record<string, unknown> | undefined {
    const writes = this.itemRowWrites(item, get, whole);
    const marginTop = this.sideNavItemMarginTop(item, get, (...keys) =>
      keys.some((key) => this.itemRowKeys(item).has(key)),
    );
    if (!writes && marginTop === undefined) return undefined;
    const out: Record<string, unknown> = { ...whole };
    if (marginTop !== undefined) out.marginTop = marginTop;
    for (const key of Object.keys(writes ?? {})) delete out[key];
    // (A SideNav column's gap is between the row and the child rows — the rule's, not the row's.)
    if (writes?.rowGap && this.typeOf(item) === "SideNavItem")
      out.rowGap = `${catalogSideNavItemGap()}px`;
    return out;
  }
  /**
   * `treeRow` writes of the record that is an item's row content, over a TreeItem's minimum height (the
   * DOM element with the minimum is the row; the content record itself has none — 2026-10-25).
   */
  private contentRowWrites(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): Record<string, string> | undefined {
    const item = get(record.parentId);
    if (
      !item ||
      catalogItemRowContent(item, get, this.typeOf)?.id !== record.id
    )
      return undefined;
    const writes = this.itemRowWrites(item, get);
    const min =
      this.typeOf(item) === "TreeItem"
        ? catalogBoxModel(item).minHeight
        : undefined;
    return min === undefined
      ? writes
      : {
          minHeight: typeof min === "number" ? `${min}px` : String(min),
          ...writes,
        };
  }
  /** Whether a held preview changes `key` of the record (a value not written yet). */
  private previewWrote(id: string, key: string): boolean {
    const held = this.previews.get(id);
    if (!held) return false;
    return (["visual", "sizing", "layout"] as const).some((field) => {
      const of = (record: CatalogConsumerNode) =>
        (record[field] as Record<string, unknown> | undefined)?.[key];
      return of(held.base) !== of(held.shown);
    });
  }
  /**
   * A ColorThumb's centring margin (RAC's `translate(-50%, -50%)`) plus a margin the author wrote:
   * the DOM keeps RAC's placement and applies the written margin on top of it (2026-11-14 감사 —
   * the Canvas replaced the centring with -size/2 and dropped the written one).
   */
  private withAuthoredThumbMargin(
    record: CatalogConsumerNode,
    place: Record<string, string> | undefined,
  ): Record<string, string> | undefined {
    if (!place || this.typeOf(record) !== "ColorThumb") return place;
    const out = { ...place };
    for (const key of ["marginLeft", "marginTop"] as const) {
      const written = this.wroteStyleKey(record, key)
        ? /^-?\d*\.?\d+px$/.exec(String(record.layout?.[key] ?? "").trim())
        : null;
      if (written && out[key] !== undefined)
        out[key] =
          `${Number.parseFloat(out[key]!) + Number.parseFloat(written[0])}px`;
    }
    return out;
  }
  /**
   * An OverlayArrow's box: RAC places it from the trigger (`arrowProps` — the author's inset does
   * not move it), its size is the author's when written — the DOM inlines it over the default
   * (2026-11-14 감사).
   */
  private overlayArrowStyle(
    record: CatalogConsumerNode,
  ): Record<string, unknown> | undefined {
    const arrow = catalogOverlayArrowLayout(
      record,
      this.overlayPlacements.get(record.parentId),
    );
    if (!arrow) return undefined;
    const { width, height, ...place } = arrow;
    return { ...place, ...this.withoutAuthored(record, { width, height }) };
  }
  private withoutAuthored<T extends Record<string, unknown>>(
    record: CatalogConsumerNode,
    style: T,
  ): Partial<T> {
    const wrote = (key: string) => this.wroteStyleKey(record, key);
    const SIDES: Record<string, readonly string[]> = {
      paddingTop: ["padding", "paddingY"],
      paddingBottom: ["padding", "paddingY"],
      paddingLeft: ["padding", "paddingX"],
      paddingRight: ["padding", "paddingX"],
      rowGap: ["gap"],
      columnGap: ["gap"],
    };
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(style))
      if (!wrote(key) && !(SIDES[key] ?? []).some(wrote)) out[key] = value;
    return out as Partial<T>;
  }
  /** Whether `record` is laid in a Gantt's list column header (its content wrapper — a child). */
  private inGanttListHeader(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): boolean {
    const head = get(record.parentId);
    return head?.derivedProps?.ganttListHeader !== undefined && !head.hidden;
  }
  private styleFor(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined = (id) =>
      this.records.get(id),
  ): Record<string, unknown> {
    return this.viewportStyle(record, this.recordStyle(record, get), get);
  }
  /** A record's engine style from its whole style: a page body's viewport box (`pageBodySplit`). */
  private viewportStyle(
    record: CatalogConsumerNode,
    whole: Record<string, unknown>,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): Record<string, unknown> {
    const body = this.pageBody(record);
    if (body) return pageBodySplit(whole, body).viewport;
    // (An open `tree` Cascader item: a column — its row is its composed part, `cascaderOpenSplit`.)
    if (record.derivedProps?._cascaderRow === "open" && !record.hidden)
      return cascaderOpenSplit(whole).item;
    // (A tree item holding its row: the column, without the box styles the row takes.)
    if (!record.hidden) {
      const column = this.itemColumnStyle(record, whole, get);
      if (column) return column;
    }
    return whole;
  }
  /** The record's whole engine style (a page body's: before `pageBodySplit` splits it). */
  private recordStyle(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
    /**
     * Without the room the Canvas adds to a record's own value for a part it draws there (a link-out
     * glyph · a sort indicator · a crumb separator · a sampled list's rows not built) — the record's
     * box as the author edits it (`getDrawnLayoutStyle`): the panel showed own + that room and a
     * write of it doubled it (2026-11-13 전수 감사).
     */
    withoutAddedRoom = false,
  ): Record<string, unknown> {
    // (A root the browser lays out states them with the state sheet instead — a virtual list reads
    // this style there.)
    if (!this.drawsDomOnly) {
      const rest = get;
      record = this.drawnRecord(record, rest);
      get = (id) => {
        const held = rest(id);
        return held && this.drawnRecord(held, rest);
      };
    }
    // (A tag past its group's `maxRows` rows leaves the flow — `settleTagRows`.)
    if (this.tagRows.get(record.parentId)?.hidden.includes(record.id))
      return { display: "none" };
    // (A crumb in its Breadcrumbs' folder menu leaves the flow — `settleBreadcrumbs`.)
    if (this.breadcrumbCollapsed(record.id)) return { display: "none" };
    // (ADR-326 Phase 5 — a `drill` Cascader item on the open level's path: no box, its items' rows
    //  are the list box's — `catalogCascaderItemRow` `pass`.)
    if (record.derivedProps?._cascaderRow === "pass" && !record.hidden)
      return { display: "contents" };
    const type = this.typeOf(record);
    // (An empty Skeleton — ADR-314 결정 3: the Canvas's edit-only placeholder box; the DOM has none.)
    if (catalogEmptyDropSpot(type, record.children.length))
      return { ...CATALOG_EMPTY_DROP_SPOT_STYLE };
    const frame = this.pageFrameStyle(record);
    // (ADR-315 Phase 6 — a merged Table's body Row · Cell: the row line its Cells draw is in their
    //  box, as the DOM's border — the rule's derived `cell-lines` · `merge-line` widths, laid out.
    //  S2 체크리스트 §9.3 — a footer Cell's bold, measured.)
    const lined = catalogTakesDerivedVariant(record, "layout")
      ? ({
          ...record,
          visual: {
            ...record.visual,
            ...catalogDerivedRestVisual(this, record),
          },
        } as CatalogConsumerNode)
      : record;
    const style = styleOf(
      lined,
      this.textMeasure,
      type,
      this.wrapHeights.get(record.id),
      this.segmentText(record, get),
      "",
      inheritedLineHeight(record, get),
      record.children.length > 0
        ? domFont(record, get, (each) => this.declaredFont(each, get))
        : undefined,
      this.wrapBaselines.get(record.id),
      // (A Step's · TimelineItem's derived pads give way to an authored padding — `catalogBoxModel`.)
      record.derivedProps?._actionIconOnly === true ||
        Object.keys(record.derivedProps ?? {}).some(
          (key) => key.startsWith("_stepPad") || key.startsWith("_timelinePad"),
        )
        ? catalogAuthoredVisual(this, record)
        : undefined,
    );
    const thumb = record.hidden
      ? undefined
      : (catalogSliderThumbLayout(record, get, this.typeOf) ??
        // (A Switch track's baseline is the thumb it draws.)
        catalogSwitchThumbBaseline(record, get, this.typeOf, style.height) ??
        catalogSliderFillLayout(record, get, this.typeOf) ??
        // (An indeterminate fill's whole track is the sheet's `.fill` box — an authored width wins.)
        this.authoredOver(
          record,
          catalogProgressFillLayout(record, get, this.typeOf),
        ) ??
        // ADR-258 Phase 2: a Color control's thumb (RAC's place) · a ColorWheel's ring square.
        this.withAuthoredThumbMargin(
          record,
          catalogColorPartLayout(record, get, this.typeOf),
        ));
    // (A Tree chevron's sheet box is its default — what the author wrote wins, as the DOM's inline
    //  `treeChevronSheetBox`.)
    const treeChevron = record.hidden
      ? undefined
      : catalogTreeChevronLayout(record, get, this.typeOf);
    const chevron = record.hidden
      ? undefined
      : ((treeChevron && this.withoutAuthored(record, treeChevron)) ??
        catalogTreeItemLayout(record, get, this.typeOf) ??
        // (ADR-300: a SideNav row's level indent · a collapsed panel's width. A row part's place is
        //  the `SideNavItem` sheet's — the DOM inlines what the author wrote over it.)
        (type === "SideNavPanel" || type === "SideNavSection"
          ? catalogSideNavPartLayout(record, get, this.typeOf)
          : this.authoredOver(
              record,
              catalogSideNavPartLayout(record, get, this.typeOf),
            )));
    const separator = record.hidden
      ? undefined
      : this.crumbSeparator(record, get);
    // (`ListBox.css` — an item holding an icon is S2's grid, a sheet value.)
    const iconGrid =
      !record.hidden && catalogItemIconGrid(record, get, this.typeOf);
    const remainder = this.remainderAreas.get(record.id);
    return this.withFontRelative(record, get, {
      ...style,
      ...(!record.hidden && catalogStaticPartFrame(record, get, this.typeOf)
        ? { position: "static" }
        : {}),
      ...frame,
      ...thumb,
      ...chevron,
      // (A nested group row's cell without row lines: the line's pixel under the cell, the row as
      //  tall as a leaf row with its Row's line — `tableColumns.ts` `gap`.)
      ...(record.props[CATALOG_CELL_LINE_PROP] === "gap" && !record.hidden
        ? { marginBottom: `${catalogCellLineWidth()}px` }
        : {}),
      // (A Gantt's list column header holding a content wrapper — the Table's Column origin: its
      //  label spans the header, centered — the DOM's `[data-gantt-list-header]` span.)
      ...(record.derivedProps?.ganttListHeader !== undefined &&
      record.children.length > 0 &&
      !record.hidden
        ? { display: "flex", alignItems: "center" }
        : {}),
      // (…and what it holds: the span carries the header's bottom line as its own border, so its
      //  content is centred above the line — the line's room under it here, the cell itself keeps
      //  no line. In the whole header it sat half a pixel low — 2026-12-24.)
      ...(!record.hidden && this.inGanttListHeader(record, get)
        ? this.withoutAuthored(record, {
            marginBottom: `${catalogGanttListHeaderLine()}px`,
          })
        : {}),
      ...(typeof record.derivedProps?._itemRow === "string" && !record.hidden
        ? (JSON.parse(record.derivedProps._itemRow) as Record<string, string>)
        : undefined),
      ...(record.hidden ? undefined : this.cascaderTreeLayout(record)),
      // (A SheetBackdrop's · Sheet's place is RAC's default style — the DOM inlines what the author
      //  wrote after it, so a written key wins here too (2026-11-14 감사). A SheetContent's 100% is
      //  RAC's over the author's in the DOM too, and a SheetOverlay stays the viewport: the DOM's
      //  Sheet is placed by the viewport whatever the overlay's written size.)
      ...(type === "SheetContent" || type === "SheetOverlay"
        ? catalogSheetPartLayout(record, get, this.typeOf, this.sheetLocale)
        : this.authoredOver(
            record,
            catalogSheetPartLayout(record, get, this.typeOf, this.sheetLocale),
          )),
      // (A Popover's place is RAC's in the DOM too — `useOverlayPosition` writes it on the element
      //  after the render, over the author's inset.)
      ...catalogOverlayLayout(record, this.overlayPlacements.get(record.id)),
      ...this.overlayArrowStyle(record),
      ...(iconGrid
        ? {
            ...CATALOG_LIST_BOX_ITEM_ICON_GRID,
            gridTemplateColumns: parseGridTemplate(
              CATALOG_LIST_BOX_ITEM_ICON_GRID.gridTemplateColumns,
            ),
          }
        : {}),
      // (…and all it holds but the icon is in the text's column — a sheet value the author's beats.)
      ...(!record.hidden && catalogInItemTextColumn(record, get, this.typeOf)
        ? this.authoredOver(record, { gridColumnStart: "2" })
        : {}),
      ...(record.hidden ? {} : this.fieldBoxLayout(record, get)),
      ...(!withoutAddedRoom &&
      !record.hidden &&
      catalogItemTrailingIcon(type, record.props) &&
      catalogLinkOutCardEndInset(type) === undefined
        ? {
            paddingRight: `${catalogLinkOutPaddingRight(
              type,
              record.props.size,
              Number.parseFloat(String(style.paddingRight ?? "0")) || 0,
            )}px`,
          }
        : {}),
      ...(separator !== undefined && !withoutAddedRoom
        ? {
            paddingRight: `${
              Number.parseFloat(String(style.paddingRight ?? "0")) + separator
            }px`,
          }
        : {}),
      // (A sampled list keeps the height of its rows not built — `settleRowRemainders`.)
      ...(remainder && !withoutAddedRoom
        ? {
            paddingBottom: `${
              Number.parseFloat(String(style.paddingBottom ?? "0")) +
              remainder.height
            }px`,
          }
        : {}),
      // (A virtual grid's items are placed by the `GridLayout` — its spacing replaces the list's.)
      ...this.virtualGrids.get(record.id),
    });
  }
  /**
   * The record's engine style with its `em` · `ch` · `ex` lengths at its own computed font size
   * (`fontRelativeLengths.ts` — the engine resolved them against 16; the DOM's are the element's size).
   */
  private withFontRelative(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
    style: Record<string, unknown>,
  ): Record<string, unknown> {
    if (!catalogStyleHasFontRelative(style)) return style;
    return catalogResolveFontRelative(
      style,
      this.computedFontSize(record, get),
    );
  }
  /** A record's computed font size — its declared size, else its nearest declaring ancestor's, else the document's. */
  private computedFontSize(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): number {
    return (
      domFont(record, get, (each) => this.declaredFont(each, get))?.fontSize ??
      installedBaseText().fontSize
    );
  }
  /**
   * A Canvas record's computed font size (the DOM element's): what its own `em` lengths are relative
   * to — a paint value the engine does not see (an authored transform).
   */
  fontSizeOf(record: CatalogConsumerNode): number {
    return this.computedFontSize(record, (id) => this.canvasInputs.get(id));
  }
  /**
   * Width of the default separator Icon after a non-last crumb without children (gap + icon — the
   * catalog `Breadcrumb.sizes[size]`); a crumb with children lays out its own separator Icon child.
   */
  private crumbSeparator(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): number | undefined {
    if (record.children.length > 0) return undefined;
    const crumb = catalogBreadcrumbSeparator(record, get, this.typeOf);
    if (!crumb) return undefined;
    const separator = catalogBreadcrumbSeparatorIcon(
      crumb.orphan ? "M" : String(crumb.owner.props.size ?? "M"),
    );
    return separator.gap + separator.iconSize;
  }
  /** Catalog Label은 실제 Text/Icon 자식이 내용을 소유한다. */
  labelSuffix(_id: string): string {
    return "";
  }
  /** Whether the layout wrapped this text leaf onto more than one line (last `rewrap`). */
  textWraps(id: string): boolean {
    return this.wrapHeights.has(id);
  }
  /** The same cached, unwrapped advance the layout used, including authored run fonts. */
  textIntrinsicWidth(id: string): number | undefined {
    const record = this.drawnInputs.get(id);
    return (
      record && this.unwrappedText(record, (key) => this.drawnInputs.get(key))
    )?.width;
  }
  /** A record's shown text on one line: its advance and its longest word's (`minWidth`). */
  private unwrappedText(
    record: CatalogConsumerNode,
    get: (id: string) => CatalogConsumerNode | undefined,
  ): { width: number; minWidth?: number } | undefined {
    if (!ROOT_LAYS_OUT || !this.textMeasure) return undefined;
    const type = this.typeOf(record);
    const leaf = textLeaf(
      type === "Input" ? withDerivedText(record) : record,
      type,
      "",
      inheritedLineHeight(record, get),
    );
    if (!leaf) return undefined;
    const size = this.textMeasure(leaf.text, leaf.font, undefined, leaf.runs);
    return { width: size.exactWidth ?? size.width, minWidth: size.minWidth };
  }
  /**
   * Whether the layout sized this text leaf to its one-line max-content (measured, width-driven,
   * not re-wrapped): its box is the exact fractional advance, so a paint that wraps at the box
   * width would break a line CSS keeps. A rule-backed leaf's painter reads this.
   */
  /**
   * A DateInput's RAC segments for the Canvas paint — the runs the layout measured, from the node's
   * content-box left — and the owner's empty-segment paint (`[data-placeholder]`, CSS values as
   * written). Undefined without a text measure or for any other record.
   */
  dateSegmentPaint(id: string):
    | {
        runs: readonly CatalogDateSegmentRun[];
        placeholder: { color?: string; opacity?: number; fontStyle?: string };
      }
    | undefined {
    const record = this.records.get(id);
    if (!ROOT_LAYS_OUT || !record || !this.textMeasure) return undefined;
    const segmentText = this.segmentText(record);
    if (!segmentText || !(Number(record.visual.fontSize) > 0)) return undefined;
    const { runs } = segmentRuns(record, segmentText, this.textMeasure);
    // (The padding the engine laid the record out with, as its border — a DateInput laid into a field
    //  box keeps none of its own, `fieldBoxLayout`.)
    const box = catalogBoxModel(record);
    const num = (value: CatalogLength | undefined) =>
      typeof value === "number" ? value : 0;
    const left =
      (this.usedPadding(record.id).left ?? num(box.padding?.left)) +
      this.usedBorder(record.id).left;
    return {
      runs: runs.map((run) => ({ ...run, x: run.x + left })),
      placeholder: segmentText.ownerType
        ? catalogDateSegmentPlaceholderPaint(
            // (As `rulePaint.ts` reads it: the record's own flag, or its field's.)
            record.props.isDisabled === true ||
              record.derivedProps?.isDisabled === true ||
              record.derivedProps?._fieldDisabled === true,
          )
        : {},
    };
  }
  /**
   * The border the engine laid the record out with: each side of its applied input (`styleFor` —
   * a side width, a field box, a Disclosure's own), device-pixel snapped as the engine snaps it
   * (Blink `ComputeBordersInternal`). Text and content widths are measured inside this.
   */
  private usedBorder(id: string): {
    top: number;
    right: number;
    bottom: number;
    left: number;
  } {
    const style = this.layout.getAppliedStyleObject(id);
    const side = (key: string) =>
      snapBorderWidthAt(
        Number.parseFloat(String(style[key] ?? 0)) || 0,
        this.devicePixelRatio,
      );
    return {
      top: side("borderTop"),
      right: side("borderRight"),
      bottom: side("borderBottom"),
      left: side("borderLeft"),
    };
  }
  /** The side paddings the engine laid the record out with; undefined where its input states no number. */
  private usedPadding(id: string): { left?: number; right?: number } {
    const style = this.layout.getAppliedStyleObject(id);
    const side = (key: string) => {
      const value = Number.parseFloat(String(style[key]));
      return Number.isFinite(value) ? value : undefined;
    };
    return { left: side("paddingLeft"), right: side("paddingRight") };
  }
  /**
   * Where a flex row puts the words its rule draws (`wordsAreFlexItem`), in the record's box `rect`: the
   * item's corner and width, its row's start and cross-axis share (a StatusLight's dot stands before them).
   * A word wider than the row sticks out of it as `justify-content` says — on both sides when centred.
   */
  flexWordsPlace(
    id: string,
    rect: { readonly width: number; readonly height: number },
  ):
    | {
        x: number;
        y: number;
        width: number;
        height: number;
        /** A StatusLight's dot, its corner. */
        dot?: { x: number; y: number };
        /** The words fit their item on one line. */
        oneLine: boolean;
      }
    | undefined {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return undefined;
    const record = this.records.get(id);
    if (!record || !wordsAreFlexItem(record)) return undefined;
    const leaf = this.rewrapLeaf(record);
    const style = this.layout.getAppliedStyleObject(id);
    const [min, max, height] = [
      style.contentMinWidth,
      style.contentMaxWidth,
      style.contentHeight,
    ].map(Number) as [number, number, number];
    if (!leaf || !(max > 0) || !(height > 0)) return undefined;
    const side = (key: string) => Number.parseFloat(String(style[key])) || 0;
    const border = this.usedBorder(id);
    const light =
      record.bindingId === "statuslight"
        ? catalogStatusLightLead(record)
        : undefined;
    const lead = light?.beside ?? 0;
    const start = border.left + side("paddingLeft");
    const top = border.top + side("paddingTop");
    const available =
      rect.width - start - border.right - side("paddingRight") - lead;
    const width = Math.min(
      max - lead,
      flexWordsWidth(record, available, min - lead, leaf.font),
    );
    const inner = rect.height - top - border.bottom - side("paddingBottom");
    if (light && light.over > 0) {
      // (A column: the dot over the label, both on the cross axis `align-items` gives.)
      const share = alignShare(style.alignItems);
      const y = top + (inner - height) * justifyShare(style.justifyContent);
      return {
        x: start + (available - width) * share,
        y: y + light.over,
        width,
        height: height - light.over,
        dot: { x: start + (available - light.dot) * share, y },
        oneLine: width >= max,
      };
    }
    const free = available - width;
    const justify = String(style.justifyContent ?? "");
    const shift =
      /^space-(around|evenly)$/.test(justify) && lead === 0
        ? Math.max(0, free / 2)
        : free * justifyShare(justify);
    const crossShare = alignShare(style.alignItems);
    return {
      x: start + shift + lead,
      y: top + (inner - height) * crossShare,
      width,
      height,
      ...(light
        ? {
            dot: {
              x: start + shift,
              y: top + (inner - light.dot) * crossShare,
            },
          }
        : {}),
      oneLine: width >= max - lead,
    };
  }
  textKeptOnOneLine(id: string): boolean {
    const record = this.drawnInputs.get(id);
    if (
      !ROOT_LAYS_OUT ||
      !this.textMeasure ||
      !record ||
      this.wrapHeights.has(id)
    )
      return false;
    if (heightOnlyTextTypes.has(this.typeOf(record))) return false;
    return (
      textLeaf(
        record,
        this.typeOf(record),
        "",
        inheritedLineHeight(record, (key) => this.drawnInputs.get(key)),
      ) !== undefined
    );
  }
  /**
   * A DateInput's DOM content is its RAC date segments (`racDateSegmentParts` in the rendering
   * locale, padded by the owning field's `.react-aria-DateSegment` delegation, past the field's
   * control Group): the typed node has no text of its own. A DateRangePicker's one typed
   * DateInput is the product's start/end pair around its `–` span, spaced by the trigger gap.
   */
  private segmentText(
    record: CatalogConsumerNode,
    // The records being assembled (an insert's new owner is not committed yet).
    get: (id: string) => CatalogConsumerNode | undefined = (id) =>
      this.records.get(id),
  ): CatalogDateSegments | undefined {
    if (record.bindingId !== "dateinput") return undefined;
    const wrapper = get(record.parentId);
    let owner = wrapper;
    while (owner && this.typeOf(owner) === "Group") {
      const parent = get(owner.parentId);
      if (
        !isFieldControlGroup("Group", parent ? this.typeOf(parent) : undefined)
      )
        break;
      owner = parent;
    }
    const ownerType = owner ? this.typeOf(owner) : undefined;
    // RAC-owned segments inherit the line height of their nearest declaring ancestor (CSS
    // inheritance of the unitless ratio).
    let lineHeight: number | undefined;
    for (
      let cursor: CatalogConsumerNode | undefined = record;
      cursor && lineHeight === undefined;
      cursor = get(cursor.parentId)
    )
      if (Number(cursor.visual.lineHeight) > 0)
        lineHeight = Number(cursor.visual.lineHeight);
    // (A picker's time field — S2 `CalendarPopover`'s TimeField: the picker's time granularity and
    //  hour cycle, unset = the locale's — `presence.ts` derives its value the same way.)
    const pickerTime = owner
      ? catalogPickerTimeFieldOf(owner, get, this.typeOf)
      : undefined;
    const prop = (key: string) =>
      pickerTime
        ? pickerTime.picker.props[key]
        : (record.props[key] ?? owner?.props[key]);
    const granularity = pickerTime
      ? catalogPickerTimeGranularity(pickerTime.picker)
      : prop("granularity");
    const hourCycle = racFieldHourCycle(
      pickerTime ? this.typeOf(pickerTime.picker) : ownerType,
      prop("hourCycle"),
    );
    // ADR-309 Decision 4 — the owner's value (`presence.ts` `_dateValue` — re-derived when the owner
    // changes), read as the DOM reads it: a TimeField's time, else a date at the granularity.
    const derived = record.derivedProps ?? {};
    const valueText = derived._dateValue;
    const value =
      typeof valueText === "string"
        ? ownerType === "TimeField"
          ? (catalogTimeValue(valueText) as DateSegmentValue | undefined)
          : (catalogDateValue(
              valueText,
              typeof granularity === "string" ? granularity : undefined,
            ) as DateSegmentValue | undefined)
        : undefined;
    const parts = racDateSegmentParts({
      ...(value
        ? {
            value,
            shouldForceLeadingZeros: derived._forceLeadingZeros !== false,
            hideTimeZone: derived._hideTimeZone === true,
          }
        : {}),
      // The field's locale and calendar system (`-u-ca-`), else its nearest host's (RAC's
      // `I18nProvider` around it — a frame's `locale`, the site's).
      locale: catalogCalendarLocale(
        { locale: prop("locale"), calendarSystem: prop("calendarSystem") },
        this.textLocaleOf(record, get),
      ),
      granularity:
        typeof granularity === "string"
          ? granularity
          : ownerType === "TimeField"
            ? "minute"
            : undefined,
      hourCycle,
      // A TimeField formats the time fields only (RAC `useTimeFieldState`).
      ...(ownerType === "TimeField" ? { maxGranularity: "hour" as const } : {}),
    });
    const placeholderFontStyle = ownerType
      ? catalogDateSegmentPlaceholderPaint().fontStyle
      : undefined;
    return {
      ...(ownerType ? { ownerType } : {}),
      ...(placeholderFontStyle ? { placeholderFontStyle } : {}),
      parts,
      paddingX: ownerType ? catalogDateSegmentPaddingX() : 0,
      ...(lineHeight !== undefined ? { lineHeight } : {}),
    };
  }
  /**
   * Re-wrap text leaves whose computed content width is narrower than their max-content: the
   * wrapped height becomes their `contentHeight` and layout is recomputed once (Rust has no
   * measure callback). `candidates` bounds the check to the edited subtrees.
   */
  /** A TagList's engine children: its records, composed parts, slot chrome and Show all box. */
  private tagListEngineChildren(record: CatalogConsumerNode): string[] {
    const children = layoutChildrenOf(
      record.children,
      this.composedParts.get(record.id) ?? [],
      this.slotChrome.get(record.id)?.id,
      this.childOrder(record),
    );
    const showAll = this.tagRows.get(record.id)?.showAll;
    const action = this.tagGroupActions.get(record.id);
    return [
      ...children,
      ...(showAll ? [showAll.id] : []),
      ...(action ? [action.id] : []),
    ];
  }
  /** A Breadcrumbs' engine children: its folder menu box (when collapsed) after the first crumb. */
  private breadcrumbsEngineChildren(record: CatalogConsumerNode): string[] {
    const children = layoutChildrenOf(
      record.children,
      this.composedParts.get(record.id) ?? [],
      this.slotChrome.get(record.id)?.id,
      this.childOrder(record),
    );
    const collapse = this.crumbCollapses.get(record.id);
    if (!collapse) return children;
    const first = children.findIndex(
      (id) => !collapse.hidden.includes(id) && !!this.records.get(id),
    );
    return [
      ...children.slice(0, first + 1),
      collapse.menu.id,
      ...children.slice(first + 1),
    ];
  }
  /** The folder menu box of a Breadcrumbs whose first crumb is `first` (`CATALOG_BREADCRUMB_MENU`). */
  private breadcrumbMenu(
    list: CatalogConsumerNode,
    first: CatalogConsumerNode,
  ): CatalogBreadcrumbMenu {
    const separator = first.children
      .map((id) => this.records.get(id))
      .find(
        (child) =>
          !!child &&
          this.typeOf(child) === "Icon" &&
          child.props.slot === "separator",
      );
    const glyphs = catalogBreadcrumbMenuGlyphs(list, separator);
    const { button, marginStart } = CATALOG_BREADCRUMB_MENU;
    return {
      id: `${list.id}::breadcrumb-menu`,
      listId: list.id,
      ...glyphs,
      style: {
        display: "block",
        // (The DOM's box in the device unit: `catalogDeviceScaledCss` — the separator's size is already the set's.)
        width: `${catalogScaledPx(button) + glyphs.separator.size}px`,
        height: `${catalogScaledPx(button)}px`,
        marginLeft: `${catalogScaledPx(marginStart)}px`,
        flexShrink: 0,
      },
    };
  }
  /**
   * An `ActionGroup` button box of a list (`text` — "Show all (N)" or the group action label): S2's
   * quiet ActionButton at the size of its first tag.
   */
  private tagActionBox(
    list: CatalogConsumerNode,
    tag: CatalogConsumerNode,
    text: string,
    part: "show-all" | "group-action",
  ): CatalogTagShowAll {
    const num = (value: unknown, fallback = 0) =>
      typeof value === "number" && Number.isFinite(value) ? value : fallback;
    /** A size block's length — a number, or a token of the active set's installed maps. */
    const length = (value: unknown, fallback: number) => {
      const px = Number(
        typeof value === "string" ? resolveToken(value as TokenRef) : value,
      );
      return Number.isFinite(px) ? px : fallback;
    };
    // S2 `ActionGroup`'s buttons are quiet `ActionButton`s at the group's size — the ActionButton
    // rule's size (side padding · weight · corner · no border; the DOM button's own sheet). Its height is
    // the size's control height and its font the size's control font, as the Tag chip's (S2 Tag
    // `control()`), so those come from the chip's resolved box.
    const size = String(tag.props.size ?? list.props.size ?? "M");
    const action = (activeNeutralRulesTable() as Record<string, ComponentRule>)
      .ActionButton!;
    const actionSize = action.sizes[size] ?? action.sizes[action.defaultSize!];
    const fontSize = num(tag.visual.fontSize, 14);
    const lineHeight = num(tag.visual.lineHeight, 1.4285714285714286);
    const fontWeight = num(actionSize?.fontWeight, 500);
    // (A Tag's control height is its minimum — S 24 · L 40.)
    const height = num(tag.visual.height ?? tag.visual.minHeight, 32);
    const paddingX = length(actionSize?.paddingX, (height * 3) / 8);
    const paddingY = (height - fontSize * lineHeight) / 2;
    // (The group's family — its own or inherited, else the theme's: the DOM button's `--font-sans`.)
    const { fontFamily, locale } = catalogTextTypography(list);
    const typography = {
      ...(fontFamily !== undefined ? { fontFamily } : {}),
      ...(locale !== undefined ? { locale } : {}),
    };
    const measured = this.textMeasure?.(text, {
      ...typography,
      fontSize,
      fontWeight,
      lineHeight,
    });
    const textWidth = measured ? (measured.exactWidth ?? measured.width) : 0;
    return {
      id: `${list.id}::${part}`,
      listId: list.id,
      text,
      fontSize,
      lineHeight,
      fontWeight,
      typography,
      paddingX,
      paddingY,
      borderWidth: 0,
      radius: length(actionSize?.borderRadius, 8),
      style: {
        display: "block",
        width: `${Math.ceil(textWidth) + 2 * paddingX}px`,
        height: `${height}px`,
        flexShrink: 0,
      },
    };
  }
  /**
   * Keep `tagLists` in step with a record's set · replace · delete (its type changes only with
   * its rule or definition).
   */
  private trackTagList(
    id: string,
    old: CatalogConsumerNode | undefined,
    next: CatalogConsumerNode | undefined,
  ): void {
    const isOverlay =
      next?.derivedProps?._overlayPortal === true && !next.hidden;
    if (isOverlay !== this.overlayIds.has(id)) {
      this.keep(this.overlayIds, id);
      if (isOverlay) this.overlayIds.set(id, true);
      else {
        this.overlayIds.delete(id);
        this.keep(this.overlayPlacements, id);
        this.overlayPlacements.delete(id);
        this.keep(this.overlayPlacementInputs, id);
        this.overlayPlacementInputs.delete(id);
      }
    }
    if (
      old &&
      next &&
      old.ruleId === next.ruleId &&
      old.definitionId === next.definitionId
    )
      return;
    const isCrumbs = !!next && this.typeOf(next) === "Breadcrumbs";
    if (isCrumbs !== this.breadcrumbLists.has(id)) {
      this.keep(this.breadcrumbLists, id);
      if (isCrumbs) this.breadcrumbLists.set(id, true);
      else {
        this.breadcrumbLists.delete(id);
        // (A Breadcrumbs gone takes its folder box with it — `settleBreadcrumbs` reads the list only.)
        const collapse = this.crumbCollapses.get(id);
        if (collapse) {
          this.keep(this.crumbCollapses, id);
          this.crumbCollapses.delete(id);
          this.layout.removeNode(collapse.menu.id);
        }
      }
    }
    const isList = !!next && this.typeOf(next) === "TagList";
    if (isList === this.tagLists.has(id)) return;
    this.keep(this.tagLists, id);
    if (isList) this.tagLists.set(id, true);
    else this.tagLists.delete(id);
  }
  /** 열린 portal을 viewport와 trigger의 최종 엔진 좌표에 배치한다. */
  private settleOverlays(): string[] {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return [];
    const get = (id: string) => this.records.get(id);
    const changed = new Set<string>();
    const ids = new Set<string>();
    const open = [...this.overlayIds.keys()].flatMap((id) => {
      const node = get(id);
      if (!node) return [];
      for (
        let cursor: CatalogConsumerNode | undefined = node;
        cursor;
        cursor = get(cursor.parentId)
      ) {
        if (cursor.hidden || cursor.derivedProps?._pendingHidden === true)
          return [];
      }
      const descriptor = catalogOverlayDescriptor(node, get, this.typeOf);
      if (!descriptor) return [];
      ids.add(id);
      if (descriptor.anchor) ids.add(descriptor.anchor.id);
      for (
        let cursor = descriptor.anchor && get(descriptor.anchor.parentId);
        cursor && cursor.parentId !== "catalog:root";
        cursor = get(cursor.parentId)
      ) {
        if (ids.has(cursor.id)) break;
        ids.add(cursor.id);
        if (
          cursor.derivedProps?._overlayPortal ||
          cursor.layout.position === "fixed"
        )
          break;
      }
      return [{ node, descriptor }];
    });
    if (!open.length) return [];
    // 패스의 좌표를 한 번 읽고 변경을 반영한다. layout/rewrap 뒤에는 새 snapshot을 읽는다.
    for (let pass = 0; pass < 2; pass++) {
      const geometry = this.getGeometry(ids);
      const origins = new Map<string, { x: number; y: number }>();
      const absolute = (id: string) => {
        const box = geometry.get(id);
        if (!box) return;
        const path: string[] = [];
        let x = 0,
          y = 0;
        const node = get(id);
        for (
          let cursor = node && get(node.parentId);
          cursor && cursor.parentId !== "catalog:root";
          cursor = get(cursor.parentId)
        ) {
          const cached = origins.get(cursor.id);
          if (cached) {
            x = cached.x;
            y = cached.y;
            break;
          }
          path.push(cursor.id);
          if (
            cursor.derivedProps?._overlayPortal ||
            cursor.layout.position === "fixed"
          )
            break;
          const parent = get(cursor.parentId);
          if (!parent || parent.parentId === "catalog:root") break;
        }
        for (const item of path.reverse()) {
          const rect = geometry.get(item);
          // (An open overlay the walk stops at — a Modal over a toolbar trigger — stands where its
          //  placement put it in page coordinates; its rect is from its parent record, so a Select
          //  in it read the trigger's offset off its list's place — 사용자 보고 2026-12-05.)
          const placed = get(item)?.derivedProps?._overlayPortal
            ? this.overlayPlacements.get(item)
            : undefined;
          if (placed) {
            x = placed.x;
            y = placed.y;
          } else {
            x += rect?.x ?? 0;
            y += rect?.y ?? 0;
          }
          origins.set(item, { x, y });
        }
        return { ...box, x: box.x + x, y: box.y + y };
      };
      let updated = false;
      for (const { node, descriptor } of open) {
        const rect = geometry.get(node.id);
        if (!rect) continue;
        const anchor = descriptor.anchor && absolute(descriptor.anchor.id);
        const ownerHugs =
          !!descriptor.owner && catalogTextEntryHugs(descriptor.owner);
        const input = [
          ownerHugs,
          node.props,
          node.visual,
          node.sizing,
          descriptor.owner?.props,
          descriptor.owner?.id,
          descriptor.modal,
          descriptor.arrowSize,
          this.typeOf(descriptor.owner ?? node),
          anchor?.x,
          anchor?.y,
          anchor?.width,
          anchor?.height,
          rect.width,
          rect.height,
          this.viewport.width,
          this.viewport.height,
          this.environmentLocale,
        ];
        const priorInput = this.overlayPlacementInputs.get(node.id);
        if (
          priorInput &&
          input.every((value, index) => Object.is(value, priorInput[index]))
        )
          continue;
        this.keep(this.overlayPlacementInputs, node.id);
        this.overlayPlacementInputs.set(node.id, input);
        const placement = catalogOverlayPlacement(
          node,
          descriptor,
          anchor,
          rect,
          this.viewport,
          this.environmentLocale ?? "en-US",
        );
        const ownerType = descriptor.owner && this.typeOf(descriptor.owner);
        // (ADR-326 §5 — a Cascader's too: the DOM's `catalogPickerMenuWidth` of the same owner.)
        if (anchor && ownerType && PICKER_POPOVER_TYPES.has(ownerType)) {
          const menu = catalogPickerMenuWidth(
            ownerType,
            descriptor.owner!.props,
            anchor.width,
            ownerHugs,
          );
          if (
            node.sizing.width == null &&
            !catalogHasAuthoredVisual(this, node, "width")
          )
            placement.width = menu.width;
          const ownMinimum =
            node.sizing.minWidth ??
            (catalogHasAuthoredVisual(this, node, "minWidth")
              ? node.visual.minWidth
              : undefined);
          // (Another unit — `50vw` — goes to the engine as written: the DOM keeps it too.)
          placement.minWidth =
            typeof ownMinimum === "number" ||
            (typeof ownMinimum === "string" &&
              !["", "auto", "none"].includes(ownMinimum.trim()))
              ? ownMinimum
              : menu.minWidth;
        }
        const previous = this.overlayPlacements.get(node.id);
        if (sameOverlayPlacement(previous, placement)) continue;
        this.keep(this.overlayPlacements, node.id);
        this.overlayPlacements.set(node.id, placement);
        this.layout.updateNodeStyle(node.id, this.styleFor(node));
        for (const id of node.children) {
          const child = get(id);
          if (child?.bindingId === "overlayarrow") {
            this.layout.updateNodeStyle(id, this.styleFor(child));
            changed.add(id);
          }
        }
        changed.add(node.id);
        updated = true;
      }
      if (!updated) break;
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
      this.rewrap(this.rewrapScope([...changed]));
    }
    return [...changed];
  }

  /**
   * Whether a record is in one of `roots` (absent = every root). The collapse passes
   * (`settleTagRows` · `settleBreadcrumbs`) open, lay out and collapse their lists again — two
   * more engine layouts — so a step settles the lists of the roots it changed only: a page's
   * inner layout does not read another page's (the page grid's tracks and the frames' sizes are
   * lengths or the frame's own content). **Why (2026-11-19)**: an edit on any page re-settled the
   * collapsed Breadcrumbs of every page (22 pages: 53 of the edit's 105 ms).
   */
  private inRoots(id: string, roots: readonly NodeId[] | undefined): boolean {
    return (
      !roots || roots.some((rootId) => this.rootMembers.get(rootId)?.has(id))
    );
  }
  /** The root a record is in (`inRoots`' scope for a step on one record). */
  private rootsOf(id: string): NodeId[] | undefined {
    for (const [rootId, members] of this.rootMembers)
      if (members.has(id)) return [rootId];
    return undefined;
  }
  /**
   * TagGroup `maxRows` on the Canvas (the DOM's `useTagMaxRows`): with every tag laid out, the
   * tags past the group's `maxRows` rows leave the flow and a "Show all (N)" box follows the rest.
   * Runs after each layout: a collapsed list is opened first (the rows are counted with every tag,
   * as the DOM's mirror), then collapsed again. The group's S2 `groupActionLabel` button follows
   * (after Show all — S2 `ActionGroup`) while the list has a tag. Returns the records whose
   * collapse or button changed (the lists and their tags — their Canvas paint changes).
   */
  private settleTagRows(roots?: readonly NodeId[]): string[] {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return [];
    const get = (key: string) => this.records.get(key);
    const lists: Array<[CatalogConsumerNode, number, string]> = [];
    for (const id of this.tagLists.keys()) {
      const record = get(id);
      if (!record || record.hidden || !this.inRoots(id, roots)) continue;
      const group = get(record.parentId);
      const isGroup = !!group && this.typeOf(group) === "TagGroup";
      const maxRows = isGroup ? Number(group.props.maxRows ?? 0) : 0;
      const label = isGroup ? catalogTagGroupActionLabel(group.props) : "";
      if (
        maxRows > 0 ||
        label ||
        this.tagRows.has(record.id) ||
        this.tagGroupActions.has(record.id)
      )
        lists.push([record, maxRows > 0 ? Math.floor(maxRows) : 0, label]);
    }
    if (!lists.length) return [];
    const before = new Map(
      lists.map(([list]) => [
        list.id,
        [this.tagRows.get(list.id), this.tagGroupActions.get(list.id)] as const,
      ]),
    );
    const tagsOf = (list: CatalogConsumerNode) =>
      list.children
        .map(get)
        .filter(
          (tag): tag is CatalogConsumerNode =>
            !!tag && !tag.hidden && this.typeOf(tag) === "Tag",
        );
    // The group action box each list should end with (none without a label or a tag).
    const actions = new Map<string, CatalogTagShowAll>();
    for (const [list, , label] of lists) {
      const tags = tagsOf(list);
      if (label && tags.length)
        actions.set(
          list.id,
          this.tagActionBox(list, tags[0]!, label, "group-action"),
        );
    }
    // Every tag laid out (the DOM counts its mirror of every tag — without the buttons).
    let opened = false;
    for (const [list, maxRows] of lists) {
      const collapse = this.tagRows.get(list.id);
      const action = this.tagGroupActions.get(list.id);
      const next = actions.get(list.id);
      const keepAction =
        !!action &&
        !maxRows &&
        !!next &&
        JSON.stringify(action) === JSON.stringify(next);
      if (!collapse && (!action || keepAction)) continue;
      if (collapse) {
        this.keep(this.tagRows, list.id);
        this.tagRows.delete(list.id);
      }
      if (action && !keepAction) {
        this.keep(this.tagGroupActions, list.id);
        this.tagGroupActions.delete(list.id);
      }
      this.layout.updateChildren(list.id, this.tagListEngineChildren(list));
      if (collapse) {
        this.layout.removeNode(collapse.showAll.id);
        for (const id of collapse.hidden) {
          const tag = get(id);
          if (tag) this.layout.updateNodeStyle(id, this.styleFor(tag));
        }
      }
      if (action && !keepAction) this.layout.removeNode(action.id);
      opened = true;
    }
    if (opened)
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
    // Rows by the tags' y (`computeVisibleTagCount`): the tags past `maxRows` rows go.
    let collapsed = false;
    for (const [list, maxRows] of lists) {
      if (!maxRows) continue;
      const tags = tagsOf(list);
      const rects = this.layout.getLayoutsForIds(tags.map((tag) => tag.id));
      let rowY = -Infinity;
      let rows = 0;
      let shown = 0;
      for (const tag of tags) {
        const rect = rects.get(tag.id);
        if (!rect) continue;
        if (Math.abs(rect.y - rowY) > 0.5) {
          rowY = rect.y;
          rows++;
        }
        if (rows > maxRows) break;
        shown++;
      }
      if (shown >= tags.length) continue;
      const collapse: TagRowsCollapse = {
        hidden: tags.slice(shown).map((tag) => tag.id),
        showAll: this.tagActionBox(
          list,
          tags[0]!,
          `Show all (${tags.length})`,
          "show-all",
        ),
      };
      this.keep(this.tagRows, list.id);
      this.tagRows.set(list.id, collapse);
      for (const id of collapse.hidden)
        this.layout.updateNodeStyle(id, { display: "none" });
      this.layout.addNode(collapse.showAll.id, { ...collapse.showAll.style });
      this.layout.updateChildren(list.id, this.tagListEngineChildren(list));
      collapsed = true;
    }
    // The group action button after the rest (S2 `ActionGroup` — after Show all).
    for (const [list] of lists) {
      const next = actions.get(list.id);
      if (!next || this.tagGroupActions.has(list.id)) continue;
      this.keep(this.tagGroupActions, list.id);
      this.tagGroupActions.set(list.id, next);
      this.layout.addNode(next.id, { ...next.style });
      this.layout.updateChildren(list.id, this.tagListEngineChildren(list));
      collapsed = true;
    }
    if (collapsed)
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
    const changed: string[] = [];
    for (const [list] of lists) {
      const [was, wasAction] = before.get(list.id)!;
      const now = this.tagRows.get(list.id);
      const nowAction = this.tagGroupActions.get(list.id);
      if (
        was?.showAll.text === now?.showAll.text &&
        sameList(was?.hidden ?? [], now?.hidden ?? []) &&
        JSON.stringify(wasAction) === JSON.stringify(nowAction)
      )
        continue;
      changed.push(
        list.id,
        ...new Set([...(was?.hidden ?? []), ...(now?.hidden ?? [])]),
      );
    }
    return changed;
  }
  /**
   * S2 Breadcrumbs collapse on the Canvas (the DOM's `BreadcrumbsRun`, `breadcrumbsCollapse.ts`): with
   * every crumb laid out, the crumbs that do not fit (or past four) go to a folder menu box after the
   * first crumb. Runs after each layout: a collapsed list is opened first, measured, then collapsed
   * again. Returns the records whose collapse changed (the lists and their crumbs).
   */
  private settleBreadcrumbs(roots?: readonly NodeId[]): string[] {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return [];
    const get = (key: string) => this.records.get(key);
    const lists: CatalogConsumerNode[] = [];
    for (const id of this.breadcrumbLists.keys()) {
      const record = get(id);
      if (
        record &&
        (!record.hidden || this.crumbCollapses.has(id)) &&
        this.inRoots(id, roots)
      )
        lists.push(record);
    }
    if (!lists.length) return [];
    const before = new Map(
      lists.map((list) => [list.id, this.crumbCollapses.get(list.id)]),
    );
    let opened = false;
    for (const list of lists) {
      const collapse = this.crumbCollapses.get(list.id);
      if (!collapse) continue;
      this.keep(this.crumbCollapses, list.id);
      this.crumbCollapses.delete(list.id);
      this.layout.updateChildren(list.id, this.breadcrumbsEngineChildren(list));
      this.layout.removeNode(collapse.menu.id);
      for (const id of collapse.hidden) {
        const crumb = get(id);
        if (crumb) this.layout.updateNodeStyle(id, this.styleFor(crumb));
      }
      opened = true;
    }
    if (opened)
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
    let collapsed = false;
    for (const list of lists) {
      if (list.hidden) continue;
      const crumbs = list.children
        .map(get)
        .filter(
          (crumb): crumb is CatalogConsumerNode =>
            !!crumb && !crumb.hidden && this.typeOf(crumb) === "Breadcrumb",
        );
      if (crumbs.length < 3) continue;
      const rects = this.layout.getLayoutsForIds([
        list.id,
        ...crumbs.map((crumb) => crumb.id),
      ]);
      const listRect = rects.get(list.id);
      if (!listRect || crumbs.some((crumb) => !rects.get(crumb.id))) continue;
      const style = this.styleFor(list);
      // (ADR-326 Phase 5 — a `drill` Cascader's trail counts its whole path: its positions show the
      //  first and last crumbs of a longer one — the DOM's `BreadcrumbsRun` judges the same.)
      const total =
        typeof list.derivedProps?._trailCrumbs === "number"
          ? list.derivedProps._trailCrumbs
          : crumbs.length;
      const visible = catalogBreadcrumbsVisibleCount(
        crumbs.map((crumb) => rects.get(crumb.id)!.width),
        listRect.width,
        parseGapValue(style).column,
        CATALOG_BREADCRUMB_MENU.button,
        total,
      );
      const hidden =
        total === crumbs.length
          ? catalogBreadcrumbsCollapse(crumbs, visible)?.hidden
          : catalogBreadcrumbsCollapse(Array.from({ length: total }), visible)
            ? crumbs.slice(1, Math.max(1, crumbs.length - visible))
            : undefined;
      if (!hidden) continue;
      const collapse: BreadcrumbsCollapse = {
        hidden: hidden.map((crumb) => crumb.id),
        menu: this.breadcrumbMenu(list, crumbs[0]!),
      };
      this.keep(this.crumbCollapses, list.id);
      this.crumbCollapses.set(list.id, collapse);
      for (const id of collapse.hidden)
        this.layout.updateNodeStyle(id, { display: "none" });
      this.layout.addNode(collapse.menu.id, { ...collapse.menu.style });
      this.layout.updateChildren(list.id, this.breadcrumbsEngineChildren(list));
      collapsed = true;
    }
    if (collapsed)
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
    const changed: string[] = [];
    for (const list of lists) {
      const was = before.get(list.id);
      const now = this.crumbCollapses.get(list.id);
      if (
        JSON.stringify(was?.menu ?? null) ===
          JSON.stringify(now?.menu ?? null) &&
        sameList(was?.hidden ?? [], now?.hidden ?? [])
      )
        continue;
      changed.push(
        list.id,
        ...new Set([...(was?.hidden ?? []), ...(now?.hidden ?? [])]),
      );
    }
    return changed;
  }
  /** What the resolver samples rows with (`CatalogRootOptions.rowSample`): this page's screen. */
  private rowSampleBasis(): CatalogRowSampleBasis | undefined {
    return this.rowSample
      ? {
          screenHeight: this.viewport.height,
          pitchOf: (owner) => this.rowPitches.get(owner),
        }
      : undefined;
  }
  /** Keep `rowOwners` in step with a record's set · replace · delete. */
  private trackRowOwner(id: string, next: CatalogConsumerNode | undefined) {
    const owns = next?.rowCount !== undefined;
    if (owns === this.rowOwners.has(id)) return;
    this.keep(this.rowOwners, id);
    if (owns) this.rowOwners.set(id, true);
    else {
      this.rowOwners.delete(id);
      this.keep(this.remainderAreas, id);
      this.remainderAreas.delete(id);
      this.resampledTo.delete(id);
      this.staleSamples.delete(id);
    }
  }
  /** Sampled owners' areas of the rows not built (the Canvas marks them "+N more"). */
  rowRemainders(): ReadonlyMap<string, CatalogRowRemainderArea> {
    return this.remainderAreas;
  }
  /**
   * The rows past a sampled owner's sample are not built (ADR-157): their area keeps its height
   * below the sample — the sample's laid-out line pitch × the lines left (a grid's line holds as
   * many rows as its first) — so what follows the list sits where the Preview's every row puts it.
   * Runs after each layout; the pitch does not depend on the area, so one more pass settles it.
   * Returns the owners whose area changed (their Canvas paint changes).
   */
  private settleRowRemainders(): string[] {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return [];
    const changed: string[] = [];
    for (const id of this.rowOwners.keys()) {
      const owner = this.records.get(id);
      if (!owner || owner.rowCount === undefined) continue;
      const rowIds = owner.children.filter((child) => {
        const row = this.records.get(child);
        return row?.rowIndex !== undefined && !row.hidden;
      });
      const hiddenRows = owner.rowCount - rowIds.length;
      let next: CatalogRowRemainderArea | undefined;
      // (A list this width does not show has no row box to measure.)
      if (
        hiddenRows > 0 &&
        rowIds.length &&
        catalogHasDisplayedLayout(owner, this.records)
      ) {
        const rects = this.layout.getLayoutsForIds(rowIds);
        const lineTops: number[] = [];
        let perLine = 0;
        let rowHeight = 0;
        for (const rowId of rowIds) {
          const rect = rects.get(rowId);
          if (!rect) continue;
          rowHeight = Math.max(rowHeight, rect.height);
          if (!lineTops.length || Math.abs(rect.y - lineTops.at(-1)!) > 0.5)
            lineTops.push(rect.y);
          if (lineTops.length === 1) perLine++;
        }
        if (lineTops.length && perLine) {
          // (One line laid out: its height and the gap the engine got — `styleOf`'s rowGap.)
          const pitch =
            lineTops.length > 1
              ? (lineTops.at(-1)! - lineTops[0]!) / (lineTops.length - 1)
              : rowHeight +
                (Number.parseFloat(String(this.styleFor(owner).rowGap)) || 0);
          // (The rows the DOM lays out — a window of the collection — not its whole count.)
          const shown = owner.rowsShown ?? owner.rowCount;
          const lines = Math.ceil(shown / perLine) - lineTops.length;
          next = { hiddenRows, height: Math.max(0, lines) * pitch, rowIds };
          this.measureRowSample(owner, rowIds.length, shown, {
            pitch,
            perLine,
            start: this.pageOffsetTop(rowIds[0]!),
          });
        }
      }
      const was = this.remainderAreas.get(id);
      if (
        was?.hiddenRows === next?.hiddenRows &&
        Math.abs((was?.height ?? 0) - (next?.height ?? 0)) < 0.5
      )
        continue;
      this.keep(this.remainderAreas, id);
      if (next) this.remainderAreas.set(id, next);
      else this.remainderAreas.delete(id);
      this.layout.updateNodeStyle(id, this.styleFor(owner));
      changed.push(id);
    }
    if (changed.length)
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
    // (The host coalesces the requests into one later task.)
    if (this.staleSamples.size) this.onRowSampleStale?.();
    return changed;
  }
  /**
   * Keep a sampled list's laid-out pitch (the resolver builds its next sample with it) and mark
   * the list when its built rows are not the rows its page shows — the first sample of a list
   * counts with the smallest row height (no pitch yet), a page height · row template change moves
   * the count.
   */
  private measureRowSample(
    owner: CatalogConsumerNode,
    built: number,
    shown: number,
    pitch: CatalogRowPitch,
  ): void {
    // (The resolver names the list by its own resolved node — a collapsed instance's innermost —
    // before a row key is stamped on it: the lists one row template repeats share their pitch.)
    const resolved = owner.collapsedIds?.at(-1) ?? owner.id;
    this.rowPitches.set(catalogRowTemplateIdentity(resolved), pitch);
    const pageRoot = this.pageRootRecordOf(owner.id);
    const pageHeight = pageRoot
      ? catalogSamplePageHeight(
          pageRoot.sizing,
          pageRoot.visual,
          this.viewport.height,
        )
      : this.viewport.height;
    const wanted = Math.min(shown, catalogRowSampleCount(pageHeight, pitch));
    // (Once per count: a list whose rows still differ after its resample keeps what it built.)
    if (built === wanted || this.resampledTo.get(owner.id) === wanted) return;
    this.resampledTo.set(owner.id, wanted);
    this.staleSamples.add(owner.id);
  }
  /** The page root record a record is drawn in (the outermost record above it). */
  private pageRootRecordOf(id: string): CatalogConsumerNode | undefined {
    let cursor = this.records.get(id);
    while (cursor && this.records.has(cursor.parentId))
      cursor = this.records.get(cursor.parentId);
    return cursor;
  }
  /**
   * A laid-out record's top below its page root's top (the engine's boxes are parent-relative — the
   * page root's own place on the page grid is not part of it).
   */
  private pageOffsetTop(id: string): number {
    const chain: string[] = [];
    for (
      let cursor = this.records.get(id);
      cursor && this.records.has(cursor.parentId);
      cursor = this.records.get(cursor.parentId)
    )
      chain.push(cursor.id);
    const rects = this.layout.getLayoutsForIds(chain);
    let top = 0;
    for (const each of chain) top += rects.get(each)?.y ?? 0;
    return top;
  }
  /**
   * Build again the sampled lists whose rows are not the rows their page shows (`onRowSampleStale`
   * asks for this after the step that laid them out). Delivered like `refreshRows`; the document
   * revision does not move. Returns the subscriber errors, or `undefined` when nothing was built.
   */
  resampleRows(): unknown[] | undefined {
    const sources = new Set<string>();
    for (const id of this.staleSamples)
      for (
        let record = this.records.get(id);
        record;
        record = this.records.get(record.parentId)
      ) {
        const bound = recordSources(record).filter((source) =>
          this.isBindingOwner(source),
        );
        if (!bound.length) continue;
        for (const source of bound) sources.add(source);
        break;
      }
    this.staleSamples.clear();
    return this.refreshSources(sources);
  }
  /**
   * ADR-319 Phase 2 — a record's text leaf (`textLeaf`), kept per record object while its
   * inherited line height (an ancestor's — F4a: a parent's previewed line height leaves the
   * child's record the same object) and the document revision are the same. The leaf's font
   * object stays the same with it, so the measure cache serializes its key once
   * (`textMeasureCache`). The root lives for one theme · base font (a change makes a new root).
   */
  private readonly rewrapLeaves = new WeakMap<
    CatalogConsumerNode,
    {
      lineHeight: number | undefined;
      revision: number;
      leaf: ReturnType<typeof textLeaf>;
    }
  >();
  private rewrapLeaf(record: CatalogConsumerNode): ReturnType<typeof textLeaf> {
    if (!ROOT_LAYS_OUT) return undefined;
    const lineHeight = inheritedLineHeight(record, (key) =>
      this.drawnInputs.get(key),
    );
    const revision = this.runtime.graph.revision;
    const held = this.rewrapLeaves.get(record);
    if (held && held.lineHeight === lineHeight && held.revision === revision)
      return held.leaf;
    const leaf = textLeaf(record, this.typeOf(record), "", lineHeight);
    this.rewrapLeaves.set(record, { lineHeight, revision, leaf });
    return leaf;
  }
  /**
   * Re-measure `candidates` at their laid-out widths (text leaves · calendar day tables · virtual
   * grids). The rects are read per segment (ADR-319 Phase 2): the candidates up to and with the
   * next virtual grid — which lays out again mid-loop — in one engine read, each candidate once
   * (a text leaf's new height waits for the closing layout, so the rects before it hold).
   */
  private rewrap(candidates: Iterable<string>): void {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return;
    let changed = false;
    type Item = {
      readonly id: string;
      readonly record: CatalogConsumerNode;
      readonly kind: "grid" | "calendar" | "image" | "text";
      readonly leaf?: NonNullable<ReturnType<typeof textLeaf>>;
      readonly calendar?: NonNullable<ReturnType<typeof calendarGridShape>>;
      /** Whether it reads its laid-out rect. */
      readonly rect: boolean;
    };
    let segment: Item[] = [];
    const flush = () => {
      if (!segment.length) return;
      const rects = this.layout.getLayoutsForIds(
        segment.flatMap((item) => (item.rect ? [item.id] : [])),
      );
      for (const item of segment)
        if (this.rewrapItem(item, rects.get(item.id))) changed = true;
      segment = [];
    };
    for (const id of candidates) {
      const record = this.drawnInputs.get(id);
      if (!record || record.hidden) continue;
      // ADR-310 Phase 8 (사용자 결정 7) — a virtual-scrolled grid places its items as RAC's
      // `GridLayout` does at its width: the columns follow the laid-out width, so its items' widths
      // (laid out again here — their texts rewrap after, later in the scope).
      if (
        record.derivedProps?._rowDisplay === "virtual" ||
        this.virtualGrids.has(id)
      ) {
        segment.push({ id, record, kind: "grid", rect: true });
        flush();
        continue;
      }
      // A calendar's day table: its cells follow its laid-out width (its month's), so its height.
      if (record.bindingId === "calendargrid") {
        const calendar = calendarGridShape(record.derivedProps?._calendarGrid);
        segment.push({
          id,
          record,
          kind: "calendar",
          ...(calendar ? { calendar } : {}),
          rect: !!calendar,
        });
        continue;
      }
      // An Image whose picture's size is known: its content height follows its laid-out width.
      if (typeof record.derivedProps?._imageWidth === "number") {
        segment.push({ id, record, kind: "image", rect: true });
        continue;
      }
      if (!this.textMeasure) continue;
      const leaf = this.rewrapLeaf(record);
      // A leaf that no longer wraps (now single-line, emptied …) drops its old wrapped height.
      const wraps =
        !!leaf?.text &&
        !(
          catalogBindingKeepsOneLine(record) ||
          ("singleLine" in leaf && leaf.singleLine) ||
          (heightOnlyTextTypes.has(this.typeOf(record)) &&
            !wrappingFieldTextTypes.has(this.typeOf(record)))
        );
      segment.push({
        id,
        record,
        kind: "text",
        ...(wraps ? { leaf: leaf! } : {}),
        rect: wraps,
      });
    }
    flush();
    if (changed)
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
  }

  /**
   * One `rewrap` candidate at its rect (read with its segment). True when the wrap height changed
   * (the closing layout runs); a virtual grid lays out itself.
   */
  private rewrapItem(
    item: {
      readonly id: string;
      readonly record: CatalogConsumerNode;
      readonly kind: "grid" | "calendar" | "image" | "text";
      readonly leaf?: NonNullable<ReturnType<typeof textLeaf>>;
      readonly calendar?: NonNullable<ReturnType<typeof calendarGridShape>>;
    },
    rect: LayoutResult | undefined,
  ): boolean {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return false;
    const { id, record } = item;
    if (item.kind === "image") {
      // The picture's height at the laid-out content width (`styleOf` reads it as the content
      // height) — none while the width is not laid out, or when the picture is that width's own
      // height already (a width `styleOf` knew: the default).
      const ratio =
        Number(record.derivedProps?._imageWidth) /
        Number(record.derivedProps?._imageHeight);
      const box = catalogBoxModel(record);
      const border = this.usedBorder(id);
      // (A length height is the box's own: the content height is not read.)
      const contentWidth =
        rect && typeof box.height !== "number"
          ? rect.width -
            Number(box.padding?.left ?? 0) -
            Number(box.padding?.right ?? 0) -
            border.left -
            border.right
          : undefined;
      const next =
        contentWidth !== undefined && contentWidth > 0 && ratio > 0
          ? contentWidth / ratio
          : undefined;
      const held = this.wrapHeights.get(id);
      if (
        next === held ||
        (next !== undefined &&
          held !== undefined &&
          Math.abs(next - held) < 0.01)
      )
        return false;
      this.keep(this.wrapHeights, id);
      if (next === undefined) this.wrapHeights.delete(id);
      else this.wrapHeights.set(id, next);
      this.layout.updateNodeStyle(id, this.styleFor(record));
      return true;
    }
    if (item.kind === "grid") {
      const border = this.usedBorder(id);
      const next =
        rect && record.derivedProps?._rowDisplay === "virtual"
          ? catalogVirtualGridStyle(
              this.typeOf(record),
              record.props,
              rect.width - border.left - border.right,
            )
          : undefined;
      if (JSON.stringify(next) === JSON.stringify(this.virtualGrids.get(id)))
        return false;
      this.keep(this.virtualGrids, id);
      if (next === undefined) this.virtualGrids.delete(id);
      else this.virtualGrids.set(id, next);
      this.layout.updateNodeStyle(id, this.styleFor(record));
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
      return false;
    }
    if (item.kind === "calendar") {
      const grid = item.calendar;
      const own = grid
        ? catalogCalendarGridSize(grid.columns, grid.rows, grid.emptyRows)
        : undefined;
      const next =
        grid && rect && own && Math.abs(rect.width - own.width) > 0.5
          ? catalogCalendarGridSize(
              grid.columns,
              grid.rows,
              grid.emptyRows,
              rect.width,
            )!.height
          : undefined;
      if (next === this.wrapHeights.get(id)) return false;
      this.keep(this.wrapHeights, id);
      if (next === undefined) this.wrapHeights.delete(id);
      else this.wrapHeights.set(id, next);
      this.layout.updateNodeStyle(id, this.styleFor(record));
      return true;
    }
    let next: number | undefined;
    let nextBaseline: number | undefined;
    const leaf = item.leaf;
    if (leaf) {
      if (!rect) return false;
      const box = catalogBoxModel(record);
      const num = (value: CatalogLength | undefined) =>
        typeof value === "number" ? value : 0;
      const border = this.usedBorder(id);
      // (A TokenInput's padding is its field box's — none, and at its end an invalid field's icon room:
      //  `fieldBoxLayout`, what the engine laid it out with.)
      const { left = 0, right = 0 } = wrappingFieldTextTypes.has(
        this.typeOf(record),
      )
        ? this.usedPadding(id)
        : { left: num(box.padding?.left), right: num(box.padding?.right) };
      const available =
        rect.width -
        left -
        right -
        border.left -
        border.right -
        (record.bindingId === "statuslight"
          ? catalogStatusLightLead(record).beside
          : 0);
      const single = this.textMeasure!(
        leaf.text,
        leaf.font,
        undefined,
        leaf.runs,
        id,
      );
      const contentWidth = wordsAreFlexItem(record)
        ? flexWordsWidth(record, available, single.minWidth ?? 0, leaf.font)
        : available;
      // CSS breaks lines only between words (`overflow-wrap: normal`): a word wider than the box
      // overflows on its own line instead of splitting, so a text of that one word stays one line
      // — unless the text may break inside a word (`catalogTextBreaksWords`). The measure is asked
      // at the box's width: it lets a longer word out on a line of its own and breaks the other
      // lines at the box, as CSS does (asked at the word's width it counted every line that wide —
      // a box shorter than the lines drawn in it, 2026-12-24).
      const breakWidth = catalogTextBreaksWords(leaf.font as CatalogTextFont)
        ? contentWidth
        : Math.max(contentWidth, single.minWidth ?? 0);
      // (A box laid out with no room for its words — a 0 wide column — wraps them all; one not laid
      //  out, a closed overlay's 0 × 0, does not. The measure's 0 is «no width»: 1 breaks the same.)
      if (
        (contentWidth > 0 || (contentWidth > -0.5 && rect.height > 0)) &&
        breakWidth + CATALOG_LINE_FIT_SLACK <
          (single.exactWidth ?? single.width)
      ) {
        const wrapped = this.textMeasure!(
          leaf.text,
          leaf.font,
          Math.max(contentWidth, 1),
          leaf.runs,
          id,
        );
        next = wrapped.height;
        nextBaseline = wrapped.firstBaseline;
      }
    }
    if (
      next === this.wrapHeights.get(id) &&
      nextBaseline === this.wrapBaselines.get(id)
    )
      return false;
    this.keep(this.wrapHeights, id);
    this.keep(this.wrapBaselines, id);
    if (next === undefined) this.wrapHeights.delete(id);
    else this.wrapHeights.set(id, next);
    if (nextBaseline === undefined) this.wrapBaselines.delete(id);
    else this.wrapBaselines.set(id, nextBaseline);
    this.layout.updateNodeStyle(id, this.styleFor(record));
    return true;
  }
  /**
   * Text leaves whose width an edit of `ids` can change: each record's subtree, and its parent's
   * subtree when siblings can change their width. With `parentRects` (the parents' rects before
   * this layout pass) a parent keeps its siblings out when its rect is unchanged and the edited
   * box cannot move them: an absolutely placed box is out of flow, and in block flow a block-level
   * box's width comes from the container's content width alone (the Canvas geometry region's
   * rule, `canvasBinding`). Otherwise — a flex/grid parent, an inline-level box, a parent that
   * resized or was not laid out before — the whole parent subtree is re-checked.
   */
  private rewrapScope(
    ids: Iterable<string>,
    parentRects?: ReadonlyMap<string, LayoutResult>,
  ): Set<string> {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return new Set();
    const scope = new Set<string>();
    const list = [...ids];
    const named = new Set(list);
    // (Under a parent read again, a child not written in this step that has no box (hidden) keeps
    //  its words' wrap — `rewrap` reads none under it; shown again, it is written. A bound Cascader
    //  of 5,000 leaves had its 27,825 records — all but a level's rows hidden — visited on each
    //  value write.)
    const keepsWrap = (id: string) =>
      !named.has(id) && this.records.get(id)?.hidden === true;
    const visit = (id: string) => {
      if (scope.has(id)) return;
      scope.add(id);
      for (const child of this.records.get(id)?.children ?? [])
        if (!keepsWrap(child)) visit(child);
    };
    const parentsAfter = parentRects
      ? this.layout.getLayoutsForIds(
          list.flatMap((id) => {
            const parentId = this.records.get(id)?.parentId;
            return parentId && parentRects.has(parentId) ? [parentId] : [];
          }),
        )
      : undefined;
    for (const id of list) {
      const record = this.records.get(id);
      const parentId = record?.parentId;
      const parent = parentId ? this.records.get(parentId) : undefined;
      if (!record || !parent) {
        visit(id);
        continue;
      }
      const before = parentRects?.get(parentId!);
      const after = parentsAfter?.get(parentId!);
      const parentFixed =
        !!before &&
        !!after &&
        before.width === after.width &&
        before.height === after.height;
      const box = this.layout.getAppliedStyleObject(id);
      const parentStyle = this.layout.getAppliedStyleObject(parentId!);
      const siblingsFixed =
        parentFixed &&
        (box.position === "absolute" ||
          box.position === "fixed" ||
          (parentStyle.display === "block" &&
            !String(box.display ?? "").startsWith("inline")));
      visit(siblingsFixed ? id : parentId!);
    }
    return scope;
  }
  /** Rects of the parents of `ids` from the last layout pass (before the next one runs). */
  private parentRectsOf(ids: readonly string[]): Map<string, LayoutResult> {
    return this.layout.getLayoutsForIds(
      new Set(
        ids.flatMap((id) => {
          const parentId = this.records.get(id)?.parentId;
          return parentId && this.records.has(parentId) ? [parentId] : [];
        }),
      ),
    );
  }
  /**
   * `node` and the template roots it collapses into (a composite instance is its root). The
   * resolver puts a composite's template projection first; a replaced root counts as the root.
   */
  private collapseLayers(node: ResolvedCatalogNode): ResolvedCatalogNode[] {
    const layers = [node];
    for (;;) {
      const current = layers[layers.length - 1];
      const definition = this.runtime.graph.getDefinition(
        current.definitionId as DefinitionId,
      );
      const first = current.children[0];
      if (definition?.mode !== "composite" || !first) return layers;
      const entry = this.runtime.graph.getEntry(current.sourceId);
      const isRoot =
        first.sourceId === definition.templateRootId ||
        (entry?.kind === "node" &&
          entry.descendantOverrides.some(
            (override) =>
              override.kind === "replace" &&
              override.replacementId === first.sourceId &&
              override.address.templatePath.length === 1,
          ));
      if (!isRoot) return layers;
      layers.push(first);
    }
  }
  private consumerRecord(
    id: string,
    parentId: string,
    children: readonly string[],
    top: ResolvedCatalogNode,
    layers: readonly ResolvedCatalogNode[],
  ): CatalogConsumerNode {
    const target = layers[layers.length - 1];
    const definition = this.runtime.graph.getDefinition(
      target.definitionId as DefinitionId,
    );
    const record = this.consumerRecordOf(
      id,
      parentId,
      children,
      top,
      layers,
      target,
      definition,
    );
    return this.withBreakpointFold(record);
  }
  // (ADR-304 Decision 4 — the App frame's `nav` panel folds at tablet. Both the full build and the
  // incremental `planInstances` rebuild go through here, so every reader sees the same record.)
  private withBreakpointFold(record: CatalogConsumerNode): CatalogConsumerNode {
    return this.typeOf(record) === "SideNavPanel" &&
      catalogSideNavBreakpointCollapsed(
        record.props,
        record.slot?.name,
        this.breakpoint,
      )
      ? { ...record, props: { ...record.props, isCollapsed: true } }
      : record;
  }
  private consumerRecordOf(
    id: string,
    parentId: string,
    children: readonly string[],
    top: ResolvedCatalogNode,
    layers: readonly ResolvedCatalogNode[],
    target: ResolvedCatalogNode,
    definition: ReturnType<CatalogRuntime["graph"]["getDefinition"]>,
  ): CatalogConsumerNode {
    return {
      id,
      sourceId: top.sourceId,
      definitionId: target.definitionId,
      bindingId: definition?.bindingId,
      definitionMode: definition?.mode,
      ...(definition && "ruleId" in definition && definition.ruleId
        ? { ruleId: definition.ruleId }
        : {}),
      parentId,
      children,
      props: target.props,
      visual: target.visual,
      layout: target.layout,
      sizing: target.sizing,
      ...authoredFields(target),
      ...domAttributes(top, target),
      slot: top.slot ?? target.slot,
      name: top.name ?? target.name,
      regions: top.regions ?? target.regions,
      placeholder: top.placeholder ?? target.placeholder,
      ...(target.displayState ? { displayState: target.displayState } : {}),
      ...((top.presentWhen ?? target.presentWhen)
        ? { presentWhen: top.presentWhen ?? target.presentWhen }
        : {}),
      ...((top.showWhen ?? target.showWhen)
        ? { showWhen: top.showWhen ?? target.showWhen }
        : {}),
      ...(target.stateVisual ? { stateVisual: target.stateVisual } : {}),
      ...(top.rowIndex !== undefined ? { rowIndex: top.rowIndex } : {}),
      ...(top.monthIndex !== undefined ? { monthIndex: top.monthIndex } : {}),
      ...((target.rowCount ?? top.rowCount) !== undefined
        ? {
            rowCount: target.rowCount ?? top.rowCount,
            rowsShown: target.rowsShown ?? top.rowsShown,
          }
        : {}),
      ...((target.rowWindow ?? top.rowWindow)
        ? {
            rowWindow: this.heldRowWindow(
              id,
              (target.rowWindow ?? top.rowWindow)!,
            ),
          }
        : {}),
      instancePath: top.instancePath,
      ...(layers.length > 1
        ? {
            collapsedIds: layers.slice(1).map(identity),
            collapsedSourceIds: layers.slice(1).map((layer) => layer.sourceId),
          }
        : {}),
    };
  }
  private loadInitial(): void {
    const first = this.stagedFirstPage();
    for (const rootId of this.pageRoots()) {
      this.rootIds.add(rootId);
      const flattened =
        (first !== undefined && this.rootPage.get(rootId) !== first
          ? this.flattenShell(rootId)
          : undefined) ?? this.flatten(rootId);
      this.rootMembers.set(rootId, new Set(flattened.keys()));
      for (const [id, record] of flattened) {
        this.records.set(id, record);
        this.trackTagList(id, undefined, record);
        this.trackRowOwner(id, record);
        this.recordRoots.set(id, rootId);
        for (const sourceId of recordSources(record)) {
          this.addSourceInstance(sourceId, id);
          let roots = this.sourceRoots.get(sourceId);
          if (!roots) {
            roots = new Set();
            this.sourceRoots.set(sourceId, roots);
          }
          roots.add(rootId);
        }
        const chrome = deriveSlotChromeInput(record, this.slotChromeContext);
        if (chrome) this.slotChrome.set(id, chrome);
      }
    }
    const get = (key: string) => this.records.get(key);
    for (const [id, record] of this.records) {
      const parts = this.partsFor(record, get);
      if (parts.length) this.composedParts.set(id, parts);
    }
    this.buildLayout();
  }
  /** Build the whole layout tree from the current records (post-order, roots in page order). */
  private buildLayout(): void {
    // (A whole build lays every tag · crumb out: the collapse is counted again after it.)
    this.tagRows.clear();
    this.crumbCollapses.clear();
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return;
    const batch: PersistentBatchNode[] = [];
    const childIds = new Map<string, string[]>();
    const indexes = new Map<string, number>();
    const visit = (id: string): void => {
      const record = this.records.get(id)!;
      for (const child of record.children) visit(child);
      const chrome = this.slotChrome.get(id);
      if (chrome)
        for (const entry of slotChromeLayoutNodes(chrome)) {
          indexes.set(entry.id, batch.length);
          batch.push({
            elementId: entry.id,
            style: entry.style,
            children: entry.children.map((child) => indexes.get(child)!),
          });
          childIds.set(entry.id, [...entry.children]);
        }
      const parts = this.composedParts.get(id) ?? [];
      for (const part of parts) {
        const wraps = part.wraps ?? [];
        indexes.set(part.id, batch.length);
        batch.push({
          elementId: part.id,
          style: { ...part.style },
          children: wraps.map((child) => indexes.get(child)!),
        });
        childIds.set(part.id, [...wraps]);
      }
      const layoutChildren = layoutChildrenOf(
        record.children,
        parts,
        chrome?.id,
        this.childOrder(record),
      );
      indexes.set(id, batch.length);
      const frame = this.pageFrameStyle(record);
      if (frame) this.appliedFrames.set(id, frame);
      batch.push({
        elementId: id,
        style: this.styleFor(record),
        children: layoutChildren.map((child) => indexes.get(child)!),
      });
      childIds.set(id, [...layoutChildren]);
    };
    const rootChildren = [...this.rootIds].map((rootId) =>
      [...this.rootMembers.get(rootId)!].find(
        (id) => this.records.get(id)!.parentId === "catalog:root",
      )!,
    );
    for (const id of rootChildren) visit(id);
    batch.push({
      elementId: "catalog:root",
      style: this.rootStyle(),
      children: rootChildren.map((id) => indexes.get(id)!),
    });
    childIds.set("catalog:root", rootChildren);
    const candidate = this.geometryCandidate;
    this.geometryCandidate = undefined;
    const adopted =
      candidate?.engineLayout &&
      this.engineLayout?.tryAdoptCurrentInputs(
        candidate.engineLayout,
        "catalog:root",
        batch,
        childIds,
        this.viewport,
      );
    if (!adopted) {
      if (candidate) {
        this.layout.reset();
        this.initializeLayoutEngine();
      }
      this.layout.buildFull("catalog:root", batch, childIds);
      this.layout.computeLayout(this.viewport.width, this.viewport.height);
    }
    this.rewrap(this.records.keys());
    this.settleTagRows();
    this.settleListsInOverlays();
    this.settleRowRemainders();
  }
  /**
   * Breadcrumbs then overlays — and the Breadcrumbs again when an overlay moved or resized: an open
   * overlay takes its width as it settles (a picker's open box = its trigger's), so a list in it (a
   * `drill` Cascader's trail, ADR-326 Phase 5) is judged again at that width. Then the overlays
   * once more for the collapsed list's size.
   */
  private settleListsInOverlays(roots?: readonly NodeId[]): string[] {
    const crumbs = this.settleBreadcrumbs(roots);
    const overlays = this.settleOverlays();
    if (!overlays.length) return [...crumbs, ...overlays];
    const again = this.settleBreadcrumbs(roots);
    return [
      ...crumbs,
      ...overlays,
      ...again,
      ...(again.length ? this.settleOverlays() : []),
    ];
  }

  private singleDefinitionView(): boolean {
    return (
      !!this.definitionView &&
      !isComponentsView(this.definitionView) &&
      !this.layoutView
    );
  }
  /**
   * The container of the page roots. Test assemblies: one viewport-size flex box. Product
   * (`pageFrames`): the ADR-232 page container grid (`buildContainerStyle` — the old app's
   * placement derivation, now in the same layout tree as the pages).
   */
  private rootStyle(): Record<string, unknown> {
    // The definition view: its one frame at its own size (no page grid track stretches it).
    if (this.singleDefinitionView())
      return { display: "flex", alignItems: "flex-start" };
    if (!this.pageFrames)
      return {
        display: "flex",
        width: `${this.viewport.width}px`,
        height: `${this.viewport.height}px`,
      };
    return buildContainerStyle(this.pageLayout());
  }
  /** The page container grid at this breakpoint (its tracks, gap and columns: the page drag's cells). */
  pageLayout(): ReturnType<typeof resolvePageLayout> {
    const project = this.runtime.graph.getEntry(this.runtime.graph.projectId);
    const layout = project?.kind === "project" ? project.pageLayout : undefined;
    return resolvePageLayout(
      catalogPageLayoutSettings(layout),
      this.breakpoint,
      this.screenWidth,
    );
  }
  /**
   * A page body (a Pages or Components grid frame, or a layout definition's frame):
   * two engine boxes, the frame and its content (`pageBodySplit`) — a vertical
   * flex body taller than its page does not squeeze its children (user 2026-11-13).
   */
  private pageBody(record: CatalogConsumerNode): PageBodyShape | undefined {
    if (
      !this.pageFrames ||
      record.parentId !== "catalog:root" ||
      this.singleDefinitionView()
    )
      return undefined;
    return {
      authoredHeight: catalogPageBodyHeightAuthored(record),
      positioned: (record.layout.position ?? "static") !== "static",
      contentMinHeight: catalogPageContentMinHeight(
        record,
        CANVAS_VIEWPORT[this.breakpoint].height,
      ),
    };
  }
  /**
   * A page root's frame on the page grid: the breakpoint's page size unless the root authored its
   * own width/height (`resolvePageFrameSize`), plus the page's placement at this breakpoint.
   */
  private pageFrameStyle(
    record: CatalogConsumerNode,
  ): Record<string, unknown> | undefined {
    if (!this.pageFrames || record.parentId !== "catalog:root")
      return undefined;
    if (this.singleDefinitionView()) return undefined;
    const pageId = this.rootPage.get(record.sourceId as NodeId);
    const page = pageId ? this.runtime.graph.getEntry(pageId) : undefined;
    const tier = CANVAS_VIEWPORT[this.breakpoint];
    const out: Record<string, unknown> = {};
    if (record.sizing.width == null && record.visual.width == null)
      out.width = `${tier.width}px`;
    else {
      // A page root's `%` width is of the breakpoint viewport (the Preview's iframe), not of the
      // page grid track: horizontal's `auto` column has no width to resolve it against (0 wide).
      const percent = viewportPercentWidth(
        record.sizing.width ?? record.visual.width,
        tier.width,
      );
      if (percent !== undefined) out.width = percent;
    }
    // The frame fits the body's content unless it authored a Height (`catalogPageFrameHeight`).
    const height = catalogPageFrameHeight(record, tier.height);
    if (height !== undefined) out.height = height;
    if (page?.kind !== "page" || !page.placement) return out;
    const placement = resolvePagePlacementStyle(
      catalogPagePlacement(page.placement),
      this.breakpoint,
    );
    for (const [key, value] of Object.entries(placement)) {
      if (key === "left")
        out.insetLeft = typeof value === "number" ? `${value}px` : value;
      else if (key === "top")
        out.insetTop = typeof value === "number" ? `${value}px` : value;
      else
        out[key] =
          typeof value === "number" && key.startsWith("grid")
            ? String(value)
            : value;
    }
    return out;
  }
  /**
   * `columns: "auto"` follows the monitor (a window moved to another screen): the host passes
   * the new `screen.width`. Nothing is laid out unless the derived column count changed; then
   * only the page container's tracks change, the page frames move and their contents keep their
   * layout. Returns whether any page frame moved (the Canvas host places the page shells).
   */
  setScreenWidth(width: number): boolean {
    if (!this.pageFrames || width === this.screenWidth) return false;
    const before = this.pageLayout().columns;
    this.screenWidth = width;
    if (this.pageLayout().columns === before) return false;
    return this.relayoutPageGrid();
  }
  private relayoutPageGrid(): boolean {
    const before = this.pageFrameRects();
    this.layout.updateNodeStyle("catalog:root", this.rootStyle());
    this.layout.computeLayout(this.viewport.width, this.viewport.height);
    const after = this.pageFrameRects();
    for (const [pageId, rect] of after) {
      const old = before.get(pageId);
      if (!old || old.x !== rect.x || old.y !== rect.y) return true;
    }
    return false;
  }
  /**
   * Live reflow (ADR-248 Phase 4e — the old resize / spacing presentation sessions): show `patch`
   * on one record and lay out (re-wrap included) as if it were committed, while the document,
   * history, save and DOM consumers do not change — only the record's Canvas listeners hear it
   * and patch like an edit. No `patch` puts the record's own values back; the gesture then
   * commits the same values as one command. A step that replaced the record meanwhile wins (its
   * record is kept). Returns the subscriber errors.
   */
  previewRecord(id: string, patch?: CatalogRecordPreview): unknown[] {
    if (!ROOT_LAYS_OUT || this.drawsDomOnly) return [];
    const held = this.previews.get(id);
    const current = this.records.get(id);
    const ours = !!held && current === held.shown;
    if (held && !ours) this.previews.delete(id);
    if (!current || (!patch && !ours)) return [];
    const base = ours ? held!.base : current;
    const patched: CatalogConsumerNode = patch
      ? {
          ...base,
          visual:
            patch.visual || patch.omitVisual
              ? Object.fromEntries(
                  Object.entries({ ...base.visual, ...patch.visual }).filter(
                    ([key]) => !patch.omitVisual?.includes(key),
                  ),
                )
              : base.visual,
          sizing: patch.sizing
            ? { ...base.sizing, ...patch.sizing }
            : base.sizing,
          layout: previewedLayout(base, patch),
          ...(patch.fills ? { fills: patch.fills } : {}),
          ...(patch.props
            ? {
                props: { ...base.props, ...patch.props } as typeof base.props,
              }
            : {}),
        }
      : base;
    // ADR-299 — a previewed `children` (the text editor's draft) is read like a resolved one: runs
    // split into plain `children` + `textRuns`; a plain draft drops the record's old runs.
    let shown = patched;
    if (patch?.props && "children" in patch.props) {
      const { textRuns: _runs, ...rest } = patched;
      shown = isRichText(patch.props.children) ? withTextRuns(rest) : rest;
    }
    if (patch) this.previews.set(id, { base, shown });
    else this.previews.delete(id);
    this.records.set(id, shown);
    const lookup = (key: string) => this.records.get(key);
    const whole = this.recordStyle(shown, lookup);
    this.layout.updateNodeStyle(id, this.viewportStyle(shown, whole, lookup));
    // (An item's row takes its box styles — the row content is previewed with it.)
    const row = catalogItemRowContent(shown, lookup, this.typeOf);
    if (row) {
      const writes = this.contentRowWrites(row, lookup);
      const { _itemRow: _was, ...derived } = row.derivedProps ?? {};
      const next: CatalogConsumerNode = {
        ...row,
        derivedProps: writes
          ? { ...derived, _itemRow: JSON.stringify(writes) }
          : derived,
      };
      this.records.set(row.id, next);
      this.layout.updateNodeStyle(row.id, this.styleFor(next, lookup));
    }
    // (A part laid out from the record — a page body's content: its gap · padding · display — is
    // previewed with it, and kept as the applied parts so the Canvas sees the change. A preview
    // does not change the parts' structure: same ids, same wraps.)
    const parts = this.composedParts.get(id) ?? [];
    const previewed = parts.length
      ? this.partsFor(shown, undefined, whole)
      : [];
    if (
      previewed.length === parts.length &&
      previewed.every(
        (part, index) =>
          part.id === parts[index].id &&
          sameList(part.wraps ?? [], parts[index].wraps ?? []),
      )
    ) {
      previewed.forEach((part, index) => {
        if (!sameFields(part.style, parts[index].style))
          this.layout.updateNodeStyle(part.id, { ...part.style });
      });
      if (previewed.length) this.composedParts.set(id, previewed);
    }
    this.layout.computeLayout(this.viewport.width, this.viewport.height);
    this.rewrap(this.rewrapScope([id]));
    this.settleOverlays();
    const errors: unknown[] = [];
    // (A resized TagGroup can collapse or open its tags: they and the list repaint too; a
    // resized sample row moves its list's area of the rows not built.)
    const roots = this.rootsOf(id);
    for (const changed of [
      ...this.settleTagRows(roots),
      ...this.settleBreadcrumbs(roots),
      ...this.settleRowRemainders(),
    ])
      if (changed !== id)
        for (const callback of [...(this.canvasListeners.get(changed) ?? [])]) {
          try {
            callback(this.records.get(changed)!);
          } catch (error) {
            errors.push(error);
          }
        }
    for (const callback of [...(this.canvasListeners.get(id) ?? [])]) {
      try {
        callback(shown);
      } catch (error) {
        errors.push(error);
      }
    }
    for (const listener of [...this.previewListeners]) {
      try {
        listener();
      } catch (error) {
        errors.push(error);
      }
    }
    return errors;
  }
  /** The record as the document has it — without the preview a gesture shows on it. */
  recordBeforePreview(id: string): CatalogConsumerNode | undefined {
    return this.previewing(id)
      ? this.previews.get(id)!.base
      : this.records.get(id);
  }
  /** Whether a preview is on the record (a step that replaced the record since ended it). */
  previewing(id: string): boolean {
    const held = this.previews.get(id);
    return !!held && this.records.get(id) === held.shown;
  }
  /** Hear every `previewRecord` (a preview from any surface: a Canvas gesture, a Styles drag). */
  subscribePreviews(listener: () => void): () => void {
    this.previewListeners.add(listener);
    return () => this.previewListeners.delete(listener);
  }
  /**
   * Laid-out frame of every page (its root node's box on the page grid). The Canvas reads this
   * several times a frame (camera bounds · page labels · guides): it is read from the engine in one
   * batch and kept until the layout tree changes (`PersistentLayoutTree.generation` — every engine
   * write and layout bumps it; page roots change only with a write to `catalog:root`'s children).
   * The map is shared, read-only, until then (CANVAS_PERF_SCALING_2026-11 B2).
   */
  pageFrameRects(): ReadonlyMap<string, PageFrameRect> {
    const generation = this.layout.generation;
    if (this.pageFrameCache?.generation !== generation) {
      const members = new Map<string, string>();
      for (const rootId of this.rootIds) {
        // The root's top record is one of its source's records (as `pageRootRecords` finds it) —
        // not a search of every member of the page (ADR-265 C12: 5k members, per call).
        const member = this.recordsOfSource(rootId).find(
          (id) => this.records.get(id)?.parentId === "catalog:root",
        );
        const frameId =
          this.rootPage.get(rootId) ??
          componentsViewOfRoot(rootId) ??
          (this.layoutView
            ? this.runtime.graph.ownerOf(rootId)
            : this.definitionView);
        if (member && frameId) members.set(member, frameId);
      }
      const geometry = this.getGeometry(members.keys());
      const rects = new Map<string, PageFrameRect>();
      for (const [member, frameId] of members) {
        const rect = geometry.get(member);
        if (rect) rects.set(frameId, rect);
      }
      this.pageFrameCache = { generation, rects };
    }
    return this.pageFrameCache.rects;
  }
  private pageFrameCache?: {
    generation: number;
    rects: ReadonlyMap<string, PageFrameRect>;
  };

  // (The journal records the one member changed, not a copy of the set — a bound list's rows are
  //  N records of one template source, and copying its set before each added row was Σk = O(N²):
  //  ~1 GB at 1,000 Table rows, a crashed tab at 2,000. `boundRowsJournalLinear.test.tsx`.)
  private addSourceInstance(sourceId: string, id: string): void {
    const instances = this.sourceInstances.get(sourceId);
    if (!instances) {
      this.sourceInstances.set(sourceId, new Set([id]));
      this.undoLog?.push(() => this.sourceInstances.delete(sourceId));
      return;
    }
    if (instances.has(id)) return;
    instances.add(id);
    this.undoLog?.push(() => instances.delete(id));
  }

  /** Whether a record of `sourceId` is still in `rootId` (no copy of the set — see above). */
  private sourceInRoot(sourceId: string, rootId: NodeId): boolean {
    for (const recordId of this.sourceInstances.get(sourceId) ?? [])
      if (this.recordRoots.get(recordId) === rootId) return true;
    return false;
  }

  private removeSourceInstance(sourceId: string, id: string): void {
    const instances = this.sourceInstances.get(sourceId);
    if (!instances?.delete(id)) return;
    this.undoLog?.push(() => instances.add(id));
    if (instances.size) return;
    this.sourceInstances.delete(sourceId);
    this.undoLog?.push(() => this.sourceInstances.set(sourceId, instances));
  }

  /** Consumer computations for one record (style, measured text, Slot chrome). May throw. */
  private planRecord(
    id: string,
    record: CatalogConsumerNode,
    rootId: NodeId,
    get?: (id: string) => CatalogConsumerNode | undefined,
  ): RecordPlan {
    const old = this.records.get(id);
    const lookup = get ?? ((key: string) => this.records.get(key));
    const whole = this.recordStyle(record, lookup);
    const style = this.viewportStyle(record, whole, lookup);
    const frame = this.pageFrameStyle(record);
    const frameChanged =
      !!frame && !sameFields(this.appliedFrames.get(id) ?? {}, frame);
    return {
      id,
      record,
      rootId,
      style,
      frame,
      styleChanged:
        !old || frameChanged || !sameFields(this.styleFor(old), style),
      chrome: deriveSlotChromeInput(record, this.slotChromeContext),
      parts: this.partsFor(record, lookup, whole),
    };
  }

  /** State mutation only (maps and layout tree); notifications are queued, not delivered. */
  private applyRecord(plan: RecordPlan, notices: Notice[]): void {
    const { id, record, rootId, chrome, parts } = plan;
    const old = this.records.get(id);
    const oldChrome = this.slotChrome.get(id);
    const oldParts = this.composedParts.get(id) ?? [];
    this.keep(this.records, id);
    this.keep(this.recordRoots, id);
    this.keep(this.slotChrome, id);
    this.keep(this.composedParts, id);
    this.layoutTouched = true;
    this.records.set(id, record);
    this.trackTagList(id, old, record);
    this.trackRowOwner(id, record);
    this.recordRoots.set(id, rootId);
    // Sources a record reads can change with it (a replaced template root joins its instance).
    const oldSources = old ? recordSources(old) : [];
    const nextSources = recordSources(record);
    for (const sourceId of oldSources)
      if (!nextSources.includes(sourceId)) {
        this.keep(this.sourceRoots, sourceId);
        const roots = this.sourceRoots.get(sourceId);
        this.removeSourceInstance(sourceId, id);
        if (!this.sourceInRoot(sourceId, rootId)) roots?.delete(rootId);
        if (roots?.size === 0) this.sourceRoots.delete(sourceId);
      }
    for (const sourceId of nextSources)
      if (!oldSources.includes(sourceId)) {
        this.addSourceInstance(sourceId, id);
        this.keep(this.sourceRoots, sourceId);
        let roots = this.sourceRoots.get(sourceId);
        if (!roots) {
          roots = new Set();
          this.sourceRoots.set(sourceId, roots);
        }
        roots.add(rootId);
      }
    if (!old) this.layout.addNode(id, plan.style);
    else if (plan.styleChanged) this.layout.updateNodeStyle(id, plan.style);
    const frameMoved =
      !!old &&
      !!plan.frame &&
      !sameFields(this.appliedFrames.get(id) ?? {}, plan.frame);
    this.keep(this.appliedFrames, id);
    if (plan.frame) this.appliedFrames.set(id, plan.frame);
    else this.appliedFrames.delete(id);
    if (chrome) {
      this.slotChrome.set(id, chrome);
      const entries = slotChromeLayoutNodes(chrome);
      const previous = oldChrome ? slotChromeLayoutNodes(oldChrome) : [];
      for (const entry of entries) {
        const before = previous.find((node) => node.id === entry.id);
        if (!before) this.layout.addNode(entry.id, entry.style);
        else if (!sameFields(before.style, entry.style))
          this.layout.updateNodeStyle(entry.id, entry.style);
        if (!before || !sameList(before.children, entry.children))
          this.layout.updateChildren(entry.id, [...entry.children]);
      }
    } else if (oldChrome) this.slotChrome.delete(id);
    for (const part of parts) {
      const before = oldParts.find((item) => item.id === part.id);
      if (!before) this.layout.addNode(part.id, { ...part.style });
      else if (!sameFields(before.style, part.style))
        this.layout.updateNodeStyle(part.id, { ...part.style });
    }
    if (parts.length) this.composedParts.set(id, parts);
    else this.composedParts.delete(id);
    const beforeChildren = layoutChildrenOf(
      old?.children ?? [],
      oldParts,
      oldChrome?.id,
    );
    const nextChildren = layoutChildrenOf(record.children, parts, chrome?.id);
    // A child moving out of a wrapper leaves it before joining the record (one parent at a time).
    for (const part of parts) {
      const before = oldParts.find((item) => item.id === part.id);
      if (!before || !sameList(before.wraps ?? [], part.wraps ?? []))
        this.layout.updateChildren(part.id, []);
    }
    if (!old || !sameList(beforeChildren, nextChildren))
      this.layout.updateChildren(id, [...nextChildren]);
    // CSS `order`: sorted once every record of the apply is in place (a child's order can change
    // before or after its parent's record).
    if (this.childOrder(record) || (old && this.childOrder(old)))
      this.orderDirty.add(id);
    if ((old?.layout.order ?? "") !== (record.layout.order ?? ""))
      this.orderDirty.add(record.parentId);
    for (const part of parts) {
      const before = oldParts.find((item) => item.id === part.id);
      if (!before || !sameList(before.wraps ?? [], part.wraps ?? []))
        this.layout.updateChildren(part.id, [...(part.wraps ?? [])]);
    }
    for (const part of oldParts)
      if (!parts.some((item) => item.id === part.id)) {
        this.keep(this.wrapHeights, part.id);
        this.wrapHeights.delete(part.id);
        this.keep(this.wrapBaselines, part.id);
        this.wrapBaselines.delete(part.id);
        this.layout.updateChildren(part.id, []);
        this.layout.removeNode(part.id);
      }
    if (oldChrome && !chrome)
      for (const entry of [...slotChromeLayoutNodes(oldChrome)].reverse()) {
        this.layout.updateChildren(entry.id, []);
        this.layout.removeNode(entry.id);
      }
    // (A box whose engine style changed with an unchanged record — a Slider fill · thumb, a
    // ProgressBar fill whose width is its owner's value — is noticed too: the Canvas compares its
    // rect, which a parent of the same size would not reach — ADR-256 후속 12 live.)
    if (!old || frameMoved || plan.styleChanged || !sameRecord(old, record))
      notices.push({ id, record });
    // A child turning absolute (or back) makes its DOM parent its containing block (or not):
    // the parent's record is the same, so its listeners hear it here (2026-10-15).
    if (
      old &&
      catalogIsAuthoredAbsolute(old) !== catalogIsAuthoredAbsolute(record)
    ) {
      const parent = this.records.get(record.parentId);
      if (parent) notices.push({ id: parent.id, record: parent });
    }
  }

  private applyRemoval(id: string, rootId: NodeId, notices: Notice[]): void {
    const old = this.records.get(id);
    this.keep(this.records, id);
    this.keep(this.recordRoots, id);
    this.keep(this.slotChrome, id);
    this.keep(this.composedParts, id);
    this.keep(this.appliedFrames, id);
    this.appliedFrames.delete(id);
    this.layoutTouched = true;
    if (old) {
      for (const sourceId of recordSources(old)) {
        this.keep(this.sourceRoots, sourceId);
        const roots = this.sourceRoots.get(sourceId);
        this.removeSourceInstance(sourceId, id);
        if (!this.sourceInRoot(sourceId, rootId)) roots?.delete(rootId);
        if (roots?.size === 0) this.sourceRoots.delete(sourceId);
      }
    }
    if (old?.bindingId === "carousel") {
      this.keep(this.carouselMeasurements, id);
      this.carouselMeasurements.delete(id);
    }
    this.records.delete(id);
    this.trackTagList(id, old, undefined);
    this.trackRowOwner(id, undefined);
    const parts = this.composedParts.get(id) ?? [];
    if (parts.length) {
      this.composedParts.delete(id);
      this.layout.updateChildren(id, []);
      for (const part of parts) {
        this.keep(this.wrapHeights, part.id);
        this.wrapHeights.delete(part.id);
        this.keep(this.wrapBaselines, part.id);
        this.wrapBaselines.delete(part.id);
        this.layout.updateChildren(part.id, []);
        this.layout.removeNode(part.id);
      }
    }
    const chrome = this.slotChrome.get(id);
    if (chrome) {
      this.slotChrome.delete(id);
      this.layout.updateChildren(id, []);
      for (const entry of [...slotChromeLayoutNodes(chrome)].reverse()) {
        this.layout.updateChildren(entry.id, []);
        this.layout.removeNode(entry.id);
      }
    }
    this.recordRoots.delete(id);
    this.layout.removeNode(id);
    notices.push({ id });
  }

  /**
   * How the pruned re-resolution reaches `child` from `parent`. The resolver's owned-children
   * loop gives an owned child the path `[...parentPath, childId]`; a replacement of the parent's
   * template root gets the same shape, so a child named in the parent's `descendantOverrides`
   * keeps the full owned-children scan (`"scan"`). Any other shape is not an owned-children hop.
   */
  private ownedHop(
    parent: CatalogConsumerNode,
    child: CatalogConsumerNode,
  ): NodeId | "scan" | undefined {
    const path = parent.instancePath;
    const childPath = child.instancePath;
    const source = child.sourceId;
    if (
      childPath.length !== path.length + 1 ||
      childPath[path.length] !== source ||
      !path.every((id, index) => childPath[index] === id)
    )
      return undefined;
    const entry = this.runtime.graph.getEntry(parent.sourceId);
    if (entry?.kind !== "node") return "scan";
    return entry.descendantOverrides.some(
      (override) =>
        (override.kind === "replace" && override.replacementId === source) ||
        (override.kind === "fillSlot" &&
          override.childIds.includes(source as NodeId)),
    )
      ? "scan"
      : (source as NodeId);
  }

  /**
   * Child instances whose resolved values can change because this node's props changed — the
   * records the resolver's part rules read this node for:
   * - the node's own rules whose `when` reads a prop whose value changed (`ownPartRuleChildren`);
   * - the rules of an owner above that reach *through* this node (`rule.child.via`) and read its
   *   props (`viaProps` — a ListBox's icon rule per ListBoxItem size, `viaPartRuleChildren`).
   */
  private partRuleChildren(
    before: CatalogConsumerNode,
    after: CatalogConsumerNode,
  ): string[] {
    return [
      ...this.ownPartRuleChildren(before, after),
      ...this.viaPartRuleChildren(before, after),
    ];
  }

  /** A record's children, a layout frame among them opened (the resolver reaches through it). */
  private partRuleReach(ids: readonly string[]): string[] {
    return ids.flatMap((childId) => {
      const child = this.records.get(childId);
      return child && PART_RULE_LAYOUT_FRAMES.has(this.typeOf(child))
        ? [childId, ...this.partRuleReach(child.children)]
        : [childId];
    });
  }

  /**
   * The children a `via` rule of an owner above reaches through this node, when the rule's
   * `viaProps` reads a prop of this node whose value changed. The owners are the resolver's: the
   * parent, the owner past a layout frame or a pass host, and a form field's nearest Form.
   * (Without it the child kept the value of the wrapper's old prop — a ListBox's item icons stayed
   * at the inserted size, 2026-12-24; the Preview applies whole entries and resolved again.)
   */
  private viaPartRuleChildren(
    before: CatalogConsumerNode,
    after: CatalogConsumerNode,
  ): string[] {
    const changed = (key: string) =>
      !Object.is(before.props[key], after.props[key]);
    const type = this.typeOf(after);
    const owners: CatalogConsumerNode[] = [];
    for (
      let owner = this.records.get(after.parentId);
      owner;
      owner = this.records.get(owner.parentId)
    ) {
      owners.push(owner);
      const ownerType = this.typeOf(owner);
      if (
        !PART_RULE_LAYOUT_FRAMES.has(ownerType) &&
        !CATALOG_PART_RULE_PASS_HOSTS[ownerType]
      )
        break;
    }
    if (CATALOG_FORM_FIELDS.has(type))
      for (
        let form = this.records.get(after.parentId);
        form;
        form = this.records.get(form.parentId)
      )
        if (this.typeOf(form) === "Form") {
          if (!owners.includes(form)) owners.push(form);
          break;
        }
    const out = new Set<string>();
    let reach: string[] | undefined;
    for (const owner of owners) {
      const definition = this.runtime.graph.getDefinition(
        owner.definitionId as DefinitionId,
      );
      if (!definition || !("partRules" in definition)) continue;
      for (const rule of definition.partRules ?? []) {
        const { via, viaProps } = rule.child;
        if (!via || !viaProps || !Object.keys(viaProps).some(changed)) continue;
        if (
          via !== after.definitionId &&
          this.runtime.graph.getDefinition(via)?.name !== type
        )
          continue;
        for (const childId of (reach ??= this.partRuleReach(after.children))) {
          const child = this.records.get(childId);
          if (
            child &&
            child.definitionId === rule.child.definitionId &&
            Object.entries(rule.child.props ?? {}).every(
              ([key, value]) => child.props[key] === value,
            )
          )
            out.add(childId);
        }
      }
    }
    return [...out];
  }

  /**
   * Direct child instances whose resolved values can change because the parent's props changed:
   * a partRule of the parent definition targets the child's definition and child props, and its
   * `when` reads a parent prop whose value changed.
   */
  private ownPartRuleChildren(
    before: CatalogConsumerNode,
    after: CatalogConsumerNode,
  ): string[] {
    const definition = this.runtime.graph.getDefinition(
      after.definitionId as DefinitionId,
    );
    const rules =
      definition && "partRules" in definition
        ? (definition.partRules ?? [])
        : [];
    if (!rules.length) return [];
    const beforeConditions = catalogPartConditionProps(
      this.typeOf(before),
      before.props,
    );
    const afterConditions = catalogPartConditionProps(
      this.typeOf(after),
      after.props,
    );
    const changed = new Set(
      [
        ...Object.keys(beforeConditions),
        ...Object.keys(afterConditions),
      ].filter(
        (key) => !Object.is(beforeConditions[key], afterConditions[key]),
      ),
    );
    const live = rules.filter(
      (rule) =>
        (rule.state === undefined || rule.state === this.state) &&
        Object.keys(rule.when ?? {}).some((key) => changed.has(key)),
    );
    if (!live.length) return [];
    const targets = (
      ids: readonly string[],
      via: string | undefined,
    ): string[] =>
      ids.filter((childId) => {
        const child = this.records.get(childId);
        return (
          !!child &&
          live.some(
            (rule) =>
              rule.child.via === via &&
              rule.child.definitionId === child.definitionId &&
              Object.entries(rule.child.props ?? {}).every(
                ([key, value]) => child.props[key] === value,
              ),
          )
        );
      });
    // Direct children, and the children of a `via` wrapper child (descendant rules).
    // The resolver passes these structural hosts when applying a via rule. Its invalidation
    // reaches the same wrappers, including Disclosure > Heading > Button > Text/Icon.
    // (A layout row the resolver reaches through like a frame — S2's `DisclosureHeader`, a Tag's
    // content `div` — opens: its children are the owner's direct parts, 2026-11-18. The list is the
    // resolver's own, `PART_RULE_LAYOUT_FRAMES`: a hand copy here left out `frame`, and a Tag's
    // words kept the inserted size after its TagGroup's size changed, 2026-12-24.)
    const direct = this.partRuleReach(after.children);
    const wrappers = direct.flatMap((childId) => {
      const child = this.records.get(childId);
      return child &&
        CATALOG_PART_RULE_PASS_HOSTS[this.typeOf(child)]?.has(
          this.typeOf(after),
        )
        ? [childId, ...child.children]
        : [childId];
    });
    const wrapped = wrappers.flatMap((childId) => {
      const child = this.records.get(childId);
      return child && live.some((rule) => rule.child.via === child.definitionId)
        ? targets(child.children, child.definitionId)
        : [];
    });
    return [...targets(direct, undefined), ...wrapped];
  }

  /**
   * Template records that read a changed instance prop through a template binding: an instance
   * whose composite definition accepts the changed key binds it into its template (`{label}`), so
   * its template descendants re-resolve with it. Other prop changes keep the fast path.
   */
  /**
   * Records that draw a definition whose project override changed (ADR-253). The step's
   * invalidated ids name the nodes placed as its instances; an instance inside another
   * definition's template is a template position, which no graph index lists — so every record
   * whose own definition, or the definition of a layer it collapses, is the override's target.
   */
  private overrideDependents(result: CatalogTransactionResult): string[] {
    const graph = this.runtime.graph;
    const targets = new Set<string>();
    for (const op of result.forward) {
      const entry =
        op.kind === "patchDefinitionOverride"
          ? graph.getEntry(op.id)
          : op.kind === "put"
            ? op.entry
            : undefined;
      if (entry?.kind === "definitionOverride") targets.add(entry.targetId);
    }
    if (!targets.size) return [];
    const definitionOf = (sourceId: string): string | undefined => {
      if (sourceId.startsWith("lib:"))
        return graph.library.templates.get(sourceId as `lib:template:${string}`)
          ?.definitionId;
      const entry = graph.getEntry(sourceId);
      return entry?.kind === "node" ? entry.definitionId : undefined;
    };
    const dependents: string[] = [];
    if (process.env.NODE_ENV === "development")
      docCounters.overrideDependentsScanned += this.records.size;
    for (const record of this.records.values())
      if (
        targets.has(record.definitionId) ||
        recordSources(record).some((sourceId) => {
          const definitionId = definitionOf(sourceId);
          return definitionId !== undefined && targets.has(definitionId);
        })
      )
        dependents.push(record.id);
    return dependents;
  }
  /**
   * The Toolbar of a schedule root (Gantt · EventCalendar) whose Size · Density the step writes —
   * the resolver's `scheduleWrittenProp` reads the write, not the root's value: an EventCalendar
   * root is M before and after a written M, and its toolbar's S became M (2026-12-08).
   */
  private scheduleToolbarDependents(
    result: CatalogTransactionResult,
  ): string[] {
    const out: string[] = [];
    for (const op of result.forward) {
      if (
        op.kind !== "patchNodeProp" ||
        (op.key !== "size" && op.key !== "density")
      )
        continue;
      for (const recordId of this.sourceInstances.get(op.id) ?? []) {
        const record = this.records.get(recordId);
        if (!record || !CATALOG_SCHEDULE_ROOT_TYPES.has(this.typeOf(record)))
          continue;
        for (const childId of record.children) {
          const child = this.records.get(childId);
          if (child && this.typeOf(child) === "Toolbar") out.push(childId);
        }
      }
    }
    return out;
  }
  private bindingDependents(result: CatalogTransactionResult): string[] {
    const changedKeys = new Map<string, Set<string>>();
    for (const op of result.forward)
      if (op.kind === "patchNodeProp") {
        let keys = changedKeys.get(op.id);
        if (!keys) changedKeys.set(op.id, (keys = new Set()));
        keys.add(op.key);
      }
    const dependents: string[] = [];
    const graph = this.runtime.graph;
    const definitionOf = (sourceId: string): DefinitionId | undefined => {
      if (sourceId.startsWith("lib:"))
        return graph.library.templates.get(sourceId as `lib:template:${string}`)
          ?.definitionId as DefinitionId | undefined;
      const entry = graph.getEntry(sourceId);
      return entry?.kind === "node" ? entry.definitionId : undefined;
    };
    const bindsAny = (
      definitionId: DefinitionId | undefined,
      keys: Set<string>,
    ) => {
      const definition = definitionId
        ? graph.getDefinition(definitionId)
        : undefined;
      return (
        definition?.mode === "composite" &&
        [...keys].some((key) => Object.hasOwn(definition.accepts, key))
      );
    };
    for (const [nodeId, keys] of changedKeys) {
      const node = graph.getEntry(nodeId);
      if (node?.kind !== "node") continue;
      for (const recordId of this.sourceInstances.get(nodeId) ?? []) {
        const instance = this.records.get(recordId);
        if (!instance) continue;
        // The composite whose template binds the key (`{label}`) may be a layer the record
        // collapses: a user component's instance (ADR-261 — its definition accepts nothing) takes
        // its root prop through the origin, an instance of the library composite. Judged over the
        // node's definition and every collapsed layer's. Why (2026-10-15): the Label · Description
        // · placeholder of a Create-component'd TextField's instance changed on the Canvas only
        // after a later structural step.
        if (
          !bindsAny(node.definitionId, keys) &&
          !recordSources(instance).some((sourceId) =>
            bindsAny(definitionOf(sourceId), keys),
          )
        )
          continue;
        // (ADR-326 후속 3 — a Cascader's rows keep their records: an owned node takes no template
        //  binding (`resolveOwnedNode` — its props are its own; a nested composite binds its own
        //  template), so the nodes the instance owns under its list — the items, their parts —
        //  resolve as they did. Its `label` re-resolved the 27,807 records of 5,000 bound leaves —
        //  4.3 s a write — for the one Label that reads it. The rows' derived state follows the
        //  field's own dependents, `catalogCascaderItemDependents`. Every other composite keeps
        //  every record: its items' derived values lean on this pass — a Menu's check marks, a
        //  Pagination's parts.)
        const rows =
          this.typeOf(instance) === "Cascader"
            ? catalogCascaderList(
                instance,
                (id) => this.records.get(id),
                this.typeOf,
              )?.id
            : undefined;
        const owned = (record: CatalogConsumerNode): boolean => {
          const path = record.instancePath as readonly string[];
          const first = path[path.indexOf(nodeId) + 1];
          return first !== undefined && graph.ownerOf(first) === nodeId;
        };
        const stack = instance.children.map((id) => ({ id, row: false }));
        while (stack.length) {
          const { id, row } = stack.pop()!;
          const record = this.records.get(id);
          if (
            !record ||
            !(record.instancePath as readonly string[]).includes(nodeId)
          )
            continue;
          if (!row || !owned(record)) dependents.push(record.id);
          for (const child of record.children)
            stack.push({ id: child, row: row || id === rows });
        }
      }
    }
    return dependents;
  }

  /**
   * One record resolved again on its own path (the incremental step's pruned resolution) — over
   * `graph` (the committed one, or a reader with staged entries) at `breakpoint`.
   */
  private resolvePruned(
    graph: CatalogRuntime["graph"],
    id: string,
    breakpoint: BreakpointName,
    counts: { resolverVisits: number; includeChecks: number } = {
      resolverVisits: 0,
      includeChecks: 0,
    },
    /**
     * ADR-326 HC4 — the record's whole subtree too (every record under it on the path, each owned
     * child scanned): `within` gives a record under it as its own pruned resolution would.
     */
    subtree = false,
    /**
     * ADR-326 후속 3 — of the subtree, only these records and the records above them (each on its
     * own path — a node the document owns under it whole): a bound Cascader's 31 queued parts
     * projected its 5,000 rows' hierarchy once more — 350 ms of a 390 ms label write. The caller
     * says where that is safe (`bulkPruned`).
     */
    wanted?: ReadonlySet<string>,
  ): {
    top: ResolvedCatalogNode;
    resolved: ResolvedCatalogNode;
    within?: (
      id: string,
    ) =>
      { top: ResolvedCatalogNode; resolved: ResolvedCatalogNode } | undefined;
  } {
    const before = this.records.get(id)!;
    const rootId = this.recordRoots.get(id)!;
    const allowed = new Set<string>();
    // Owned node on the path → its one owned child on the path. A parent absent from both
    // maps has no owned child on the path (it is the target, or the path continues through
    // its template root), so no owned child can pass `include`.
    const ownedNext = new Map<string, NodeId>();
    const scanAll = new Set<string>();
    const chain: CatalogConsumerNode[] = [];
    let cursor: CatalogConsumerNode | undefined = before;
    // A bound row's record is its row template position repeated (`…::item#row:<key>`); the
    // resolver asks `include` for the position (`…::item`) and repeats it per row itself.
    const position = catalogRowTemplateIdentity;
    while (cursor) {
      allowed.add(position(cursor.id));
      // A collapsed record is reached through its composite layers' template roots.
      for (const layerId of cursor.collapsedIds ?? [])
        allowed.add(position(layerId));
      chain.push(cursor);
      const parent = this.records.get(cursor.parentId);
      if (parent) {
        // (Keyed by position too: the resolver asks `ownedChildren` for a row's template position.)
        const hop = this.ownedHop(parent, cursor);
        if (hop === "scan") scanAll.add(position(parent.id));
        else if (hop) ownedNext.set(position(parent.id), hop);
      }
      cursor = parent;
    }
    if (subtree) {
      // (Every record under it is on the path, and each owned child list under it is read whole —
      //  with `wanted`, the records on a wanted record's path and the child lists that lead to one.)
      const kept = wanted ? new Set<string>() : undefined;
      if (kept) {
        const holds = (id: string): boolean => {
          const record = this.records.get(id);
          return !!record && (wanted!.has(id) || record.children.some(holds));
        };
        const whole = (id: string) => {
          const record = this.records.get(id);
          if (!record) return;
          kept.add(id);
          record.children.forEach(whole);
        };
        const keep = (id: string): boolean => {
          const record = this.records.get(id);
          if (!record) return false;
          // (A node the document owns — not a library template's position: whole once anything
          //  in it is wanted. What stands beside a record in it may be read — a Table an author
          //  put in a Cascader's Popover names its cells by its Columns.)
          if (!record.sourceId.startsWith("lib:")) {
            if (!holds(id)) return false;
            whole(id);
            return true;
          }
          let any = wanted!.has(id);
          for (const child of record.children) if (keep(child)) any = true;
          if (any) kept.add(id);
          return any;
        };
        for (const child of before.children) keep(child);
      }
      const leads = (record: CatalogConsumerNode) =>
        !kept || record.children.some((child) => kept.has(child));
      if (leads(before)) scanAll.add(position(before.id));
      const stack = [...before.children];
      while (stack.length) {
        const record = this.records.get(stack.pop()!);
        if (!record || (kept && !kept.has(record.id))) continue;
        allowed.add(position(record.id));
        for (const layerId of record.collapsedIds ?? [])
          allowed.add(position(layerId));
        if (leads(record)) scanAll.add(position(record.id));
        chain.push(record);
        stack.push(...record.children);
      }
    }
    // A replacement on the path is reached through the template position it replaces: the
    // resolver tests `include` with that template id, so its identity joins the path.
    const chainSources = new Set(chain.flatMap(recordSources));
    for (const record of chain) {
      const entry = graph.getEntry(record.sourceId);
      if (entry?.kind !== "node") continue;
      for (const override of entry.descendantOverrides)
        if (
          override.kind === "replace" &&
          chainSources.has(override.replacementId)
        )
          // The address starts at the owner; the resolution path also carries its ancestors.
          allowed.add(
            `${[...record.instancePath, ...override.address.instances.slice(1)].join("/")}::${override.address.templatePath.at(-1)}`,
          );
    }
    const pruned = resolveCatalogNode(
      graph,
      rootId,
      this.state,
      {
        include: (candidate, instancePath) => {
          counts.includeChecks++;
          return allowed.has(`${instancePath.join("/")}::${candidate}`);
        },
        ownedChildren: (sourceId, instancePath) => {
          const key = `${instancePath.join("/")}::${sourceId}`;
          if (scanAll.has(key)) return undefined;
          const next = ownedNext.get(key);
          return next ? [next] : [];
        },
        onVisit: () => counts.resolverVisits++,
      },
      breakpoint,
      this.colorMode,
      this.resolveRows,
      this.tableState,
      this.rowSampleBasis(),
      this.rowWindow,
      this.dialogProjection,
      this.keepHidden,
    );
    const find = (
      node: ResolvedCatalogNode,
      target: string,
    ): ResolvedCatalogNode | undefined => {
      if (identity(node) === target) return node;
      for (const child of node.children) {
        const found = find(child, target);
        if (found) return found;
      }
      return undefined;
    };
    const top = find(pruned, id);
    if (!top) throw new Error(`RESOLVED_INSTANCE_MISSING:${id}`);
    const valueId = before.collapsedIds?.at(-1);
    const resolved = valueId ? find(top, valueId) : top;
    if (!resolved) throw new Error(`RESOLVED_INSTANCE_MISSING:${valueId}`);
    if (!subtree) return { top, resolved };
    const byIdentity = new Map<string, ResolvedCatalogNode>();
    const index = (node: ResolvedCatalogNode) => {
      byIdentity.set(identity(node), node);
      node.children.forEach(index);
    };
    index(top);
    const within = (inner: string) => {
      const record = this.records.get(inner);
      const innerTop = byIdentity.get(inner);
      if (!record || !innerTop) return undefined;
      const innerValue = record.collapsedIds?.at(-1);
      const innerResolved = innerValue ? find(innerTop, innerValue) : innerTop;
      return innerResolved
        ? { top: innerTop, resolved: innerResolved }
        : undefined;
    };
    return { top, resolved, within };
  }

  /**
   * ADR-326 HC4 — the queued records under one queued record (a bound composite's records when a
   * prop its template binds changed — `bindingDependents`): resolved with it in one pruned
   * resolution instead of one each. Each record's own path projects the bound rows' whole
   * hierarchy, so one each was records × rows (a bound Cascader's label: 536,602 resolver visits
   * for 806 records). Returns the lookup for the records under such an anchor (resolved on first
   * ask); others resolve on their own.
   */
  private bulkPruned(
    queue: readonly string[],
    breakpoint: BreakpointName,
    counts: { resolverVisits: number; includeChecks: number },
    // (Records anchored while the step runs — a Cascader's size, below.)
    anchorOf = new Map<string, string>(),
    /** The queue as it grows (the records an anchor's resolution follows — `wanted`). */
    queued: ReadonlySet<string> = new Set(queue),
    /** Whether a record in a Table resolves with its Table (not in a style-only step). */
    tables = true,
  ): (
    id: string,
  ) => { top: ResolvedCatalogNode; resolved: ResolvedCatalogNode } | undefined {
    const under = new Map<string, number>();
    for (const id of queue)
      for (
        let parent = this.records.get(this.records.get(id)?.parentId ?? "");
        parent;
        parent = this.records.get(parent.parentId)
      )
        if (queued.has(parent.id))
          under.set(parent.id, (under.get(parent.id) ?? 0) + 1);
    const anchors = new Set(
      [...under].flatMap(([id, count]) =>
        count >= BULK_PRUNED_MIN ? [id] : [],
      ),
    );
    // (A Table projects its Columns onto its header, rows and cells — a Column's place, a cell's
    //  Column key, the Table's own column list (`catalogProjectTableColumns`): a record in a Table
    //  resolves with the whole Table. On its own path the Table has no other Column — the third
    //  Column's align wrote its place as the first's, a cell's opacity dropped its range key.)
    const tableOf = new Map<string, string | undefined>();
    /** The outermost anchor — a bulk anchor or a Table — at or above the record. */
    const anchorAbove = (id: string) => {
      // (A Table's own parts carry the projection's marks; a record in a cell — its Text — is
      //  its own on its path.)
      const type = tables ? this.typeOf(this.records.get(id)!) : "";
      let anchor =
        type === "Table" || TABLE_PART_TYPES.has(type)
          ? this.tableAbove(id, tableOf)
          : undefined;
      for (
        let record = this.records.get(anchor ?? id);
        record;
        record = this.records.get(record.parentId)
      )
        if (anchors.has(record.id)) anchor = record.id;
      return anchor;
    };
    for (const id of queue) {
      const anchor = anchorAbove(id);
      if (anchor) anchorOf.set(id, anchor);
    }
    const resolved = new Map<string, ReturnType<typeof this.resolvePruned>>();
    /** The anchors resolved whole (a record queued after its anchor resolved was not followed). */
    const whole = new Set<string>();
    const resolve = (anchor: string, wanted?: ReadonlySet<string>) => {
      const bulk = this.resolvePruned(
        this.runtime.graph,
        anchor,
        breakpoint,
        counts,
        true,
        wanted,
      );
      resolved.set(anchor, bulk);
      if (!wanted) whole.add(anchor);
      return bulk;
    };
    /**
     * The records an anchor's resolution may follow alone: a Cascader's own parts — no queued
     * record under its list. Any other anchor resolves whole: a record may read what stands beside
     * it (a Table's cells are named by its Columns — `_columnKey`, the cell ranges' key; six
     * Tables and their cells written in one step lost it on their own paths).
     */
    const partsOf = (anchor: string): ReadonlySet<string> | undefined => {
      const field = this.records.get(anchor);
      if (!field || this.typeOf(field) !== "Cascader") return undefined;
      const list = catalogCascaderList(
        field,
        (id) => this.records.get(id),
        this.typeOf,
      );
      if (!list) return undefined;
      for (const stack = [...list.children]; stack.length;) {
        const id = stack.pop()!;
        if (queued.has(id)) return undefined;
        stack.push(...(this.records.get(id)?.children ?? []));
      }
      return queued;
    };
    return (id) => {
      // (A record queued while the step runs — a Table's density reaches its Columns — is anchored
      //  as it is asked for.)
      const anchor = anchorOf.get(id) ?? anchorAbove(id);
      if (!anchor) return undefined;
      const bulk = resolved.get(anchor) ?? resolve(anchor, partsOf(anchor));
      return (
        bulk.within?.(id) ??
        // (Queued since — a Cascader's size reaches its rows while the step runs: once, whole.)
        (whole.has(anchor) ? undefined : resolve(anchor).within?.(id))
      );
    };
  }

  /**
   * What a record would resolve to over a reader with staged edits (nothing committed): the same
   * pruned resolution as an incremental step. `undefined` when the record is not drawn. A caller
   * compares it with the record as written — e.g. whether an own write shows anything its removal
   * would not (`catalogDropRestoredWrites`).
   */
  resolveRecordOver(
    reader: CatalogReader,
    id: string,
    breakpoint: BreakpointName = this.breakpoint,
  ): ResolvedCatalogNode | undefined {
    if (!this.records.has(id) || !this.recordRoots.has(id)) return undefined;
    return this.resolvePruned(this.graphOver(reader), id, breakpoint).resolved;
  }

  /** The graph read through `reader`'s records (its staged entries, owners, library); the rest the graph's. */
  private graphOver(reader: CatalogReader): CatalogRuntime["graph"] {
    const graph = this.runtime.graph;
    const bound = new Map<PropertyKey, unknown>();
    return new Proxy(graph, {
      get(target, key) {
        if (key === "library") return reader.library;
        if (
          key === "getEntry" ||
          key === "ownerOf" ||
          key === "definitionOfTemplateRoot"
        )
          return (id: string) =>
            reader[key as "getEntry" | "ownerOf" | "definitionOfTemplateRoot"](
              id,
            );
        if (bound.has(key)) return bound.get(key);
        const value = Reflect.get(target, key, target);
        if (typeof value !== "function") return value;
        const method = value.bind(target);
        bound.set(key, method);
        return method;
      },
    });
  }

  /** The outermost Table at or above a record (`memo` — a step's). */
  private tableAbove(
    id: string,
    memo: Map<string, string | undefined>,
  ): string | undefined {
    const record = this.records.get(id);
    if (!record) return undefined;
    if (memo.has(id)) return memo.get(id);
    const table =
      this.tableAbove(record.parentId, memo) ??
      (this.typeOf(record) === "Table" ? id : undefined);
    memo.set(id, table);
    return table;
  }

  /**
   * The Table whose column projection reads a record (`catalogProjectTableColumns`): the outermost
   * Table above a Table, one of its parts (the projection marks them, orders their children) or
   * anything in a header (a Column's label, its selection Checkbox, a frame holding one). What a
   * body cell holds is not read — it resolves on its own.
   */
  private tableReading(
    id: string,
    memo: Map<string, string | undefined>,
  ): string | undefined {
    const table = this.tableAbove(id, memo);
    if (!table) return undefined;
    const own = this.typeOf(this.records.get(id)!);
    if (own === "Table" || TABLE_PART_TYPES.has(own)) return table;
    for (
      let record = this.records.get(this.records.get(id)!.parentId);
      record && record.id !== table;
      record = this.records.get(record.parentId)
    )
      if (this.typeOf(record) === "TableHeader") return table;
    return undefined;
  }

  /**
   * Whether what a record holds changed the selection part above it: a Cell · a Column holding
   * the selection checkbox — in it or one frame down, `catalogTableSelectionColumn` (the Canvas's
   * own reading) — is its Table's selection part, hidden in a Table that selects no rows. The one
   * content of a body cell a Table part reads: read on the resolved records, before and `after`
   * (a slot from a `{{ }}` template · an instance's override is the record's).
   */
  private selectionPartChanged(
    id: string,
    after: (id: string) => CatalogConsumerNode | undefined,
  ): boolean {
    const part = this.records.get(this.records.get(id)?.parentId ?? "");
    if (!part || !TABLE_PART_TYPES.has(this.typeOf(part))) return false;
    return (
      catalogTableSelectionColumn(
        part,
        (key) => this.records.get(key),
        this.typeOf,
      ) !== catalogTableSelectionColumn(part, after, this.typeOf)
    );
  }

  private planInstances(
    sourceIds: ReadonlySet<string>,
    extraRecords: readonly string[] = [],
    ownedStructure = false,
    /**
     * The step writes styles only (visual · layout · sizing of nodes): no record's props change.
     * A record in a Table then resolves on its own path and keeps its props — the marks the
     * Table's column projection wrote on them (a whole Table resolved for one cell's opacity was
     * 67 ms at 400 rows).
     */
    styleOnly = false,
    /**
     * The step's Tables resolve again as regions (`tableProjectionWrites`): what this plans in
     * them is dropped, so their records follow their own paths here — not the whole Table twice.
     */
    tableRegions = false,
  ): {
    resolverVisits: number;
    includeChecks: number;
    updates: RecordPlan[];
    roots: Set<NodeId>;
  } {
    const counts = { resolverVisits: 0, includeChecks: 0 };
    const updates: RecordPlan[] = [];
    const roots = new Set<NodeId>();
    const queue: string[] = [];
    for (const sourceId of sourceIds)
      queue.push(...(this.sourceInstances.get(sourceId) ?? []));
    // (A Set, not `queue.includes`: a bound Cascader's 27,807 dependents were 386 M comparisons —
    //  1.7 s of a 4.3 s label write.)
    const queued = new Set(queue);
    for (const id of extraRecords)
      if (!queued.has(id)) {
        queued.add(id);
        queue.push(id);
      }
    const tableOf = new Map<string, string | undefined>();
    const late = new Map<string, string>();
    const bulk = this.bulkPruned(
      queue,
      this.breakpoint,
      counts,
      late,
      queued,
      !styleOnly && !tableRegions,
    );
    for (let index = 0; index < queue.length; index++) {
      const id = queue[index];
      const before = this.records.get(id)!;
      const rootId = this.recordRoots.get(id)!;
      const { top, resolved } =
        bulk(id) ??
        this.resolvePruned(this.runtime.graph, id, this.breakpoint, counts);
      // The authored optional fields follow the new resolution (an undo can drop them).
      const {
        fills: _fills,
        fillSizing: _fillSizing,
        themeOverride: _themeOverride,
        authoredLayout: _authoredLayout,
        htmlId: _htmlId,
        className: _className,
        ariaLabel: _ariaLabel,
        templateProps: _templateProps,
        // (ADR-299 — the runs follow the new `children`: a text written back to a string has none.)
        textRuns: _textRuns,
        stateVisual: _stateVisual,
        // (ADR-256 Decision 12 — the bindings are read again from the new written values below.)
        valueTemplate: _valueTemplate,
        // (An authored prop can end the display state — `resolveCatalogNode`, 2026-10-09.)
        displayState: _displayState,
        ...kept
      } = before;
      const resolvedRecord: CatalogConsumerNode = {
        ...kept,
        ...(ownedStructure
          ? {
              children: (() => {
                const entry = this.runtime.graph.getEntry(before.sourceId);
                if (entry?.kind !== "node") return before.children;
                return entry.children.map(
                  (child) =>
                    `${[...before.instancePath, child].join("/")}::${child}`,
                );
              })(),
            }
          : {}),
        props: resolved.props,
        visual: resolved.visual,
        layout: resolved.layout,
        sizing: resolved.sizing,
        ...(resolved.stateVisual ? { stateVisual: resolved.stateVisual } : {}),
        ...authoredFields(resolved),
        // (A style-only step: a Table's record keeps its props — and what its props are read from.)
        ...(styleOnly && this.tableAbove(id, tableOf)
          ? {
              props: before.props,
              ...(before.templateProps
                ? { templateProps: before.templateProps }
                : {}),
              ...(before.valueTemplate
                ? { valueTemplate: before.valueTemplate }
                : {}),
            }
          : {}),
        ...domAttributes(top, resolved),
        slot: top.slot ?? resolved.slot,
        name: top.name ?? resolved.name,
        regions: top.regions ?? resolved.regions,
        placeholder: top.placeholder ?? resolved.placeholder,
        ...(resolved.displayState
          ? { displayState: resolved.displayState }
          : {}),
      };
      const record = catalogWithValues(
        this.withState(
          this.withBreakpointFold(resolvedRecord),
          (key) => this.records.get(key),
          this.rootPage.get(rootId),
        ),
        (key) => this.records.get(key),
        this.typeOf,
        this.environmentLocale,
      );
      // A parent prop change reaches the direct children its partRules target.
      for (const childId of this.partRuleChildren(before, record))
        if (!queued.has(childId)) {
          queued.add(childId);
          queue.push(childId);
        }
      // An owner's size reaches the children it propagates to (`CATALOG_SIZE_PROPAGATION`): they
      // resolve again with it (and their own children after them).
      // (A compact step reads the owner's density too — `CATALOG_SIZE_STEP_COMPACT`.)
      if (
        before.props.size !== record.props.size ||
        (CATALOG_SIZE_STEP_COMPACT[this.typeOf(record)] &&
          before.props.density !== record.props.density)
      ) {
        const sized = catalogSizedChildTypes(this.typeOf(record), record.props);
        // (Through the Group · frame between, which take no size — `CATALOG_SIZE_PASS_THROUGH`:
        // a field's control Group, a Group around a group's item.)
        const through = (ids: readonly string[]): string[] =>
          ids.flatMap((childId) => {
            const child = this.records.get(childId);
            return child && CATALOG_SIZE_PASS_THROUGH.has(this.typeOf(child))
              ? // (A pass-through the owner sizes too — a Slider's field input — re-resolves itself.)
                [
                  ...(sized?.includes(this.typeOf(child)) ? [childId] : []),
                  ...through(child.children),
                ]
              : [childId];
          });
        const reached = sized ? through(record.children) : [];
        // ADR-326: a Cascader's size reaches its rows at every level (`CATALOG_SIZE_CONTEXT_OF`) —
        //  its records resolve again together; one each projects the bound rows' hierarchy.
        if (this.typeOf(record) === "Cascader")
          for (const stack = [...record.children]; stack.length;) {
            const child = this.records.get(stack.pop()!);
            if (!child) continue;
            stack.push(...child.children);
            late.set(child.id, id);
            if (!queued.has(child.id)) {
              queued.add(child.id);
              queue.push(child.id);
            }
          }
        // (A toggle group's size reaches every toggle of its own — at any depth in the group.)
        const itemType = Object.keys(CATALOG_SIZE_CONTEXT_OF).find(
          (item) => CATALOG_SIZE_CONTEXT_OF[item] === this.typeOf(record),
        );
        if (itemType)
          for (const item of catalogToggleGroupItems(
            record,
            itemType,
            (key) => this.records.get(key),
            this.typeOf,
          ).items)
            if (!reached.includes(item.id)) reached.push(item.id);
        for (const childId of reached) {
          const child = this.records.get(childId);
          if (
            child &&
            (sized?.includes(this.typeOf(child)) ||
              CATALOG_SIZE_CONTEXT_OF[this.typeOf(child)] ===
                this.typeOf(record)) &&
            !queued.has(childId)
          ) {
            queued.add(childId);
            queue.push(childId);
          }
        }
      }
      // A schedule root's written Size · Density reach its Toolbar (the resolver's
      // `scheduleWrittenProp` — 사용자 지적 2026-12-08: an EventCalendar's header kept S on the Canvas
      // after its root's Size, while the DOM group context gave its buttons L).
      if (
        CATALOG_SCHEDULE_ROOT_TYPES.has(this.typeOf(record)) &&
        (before.props.size !== record.props.size ||
          before.props.density !== record.props.density)
      )
        for (const childId of record.children)
          if (
            !queued.has(childId) &&
            this.records.get(childId) &&
            this.typeOf(this.records.get(childId)!) === "Toolbar"
          ) {
            queued.add(childId);
            queue.push(childId);
          }
      // A toggle group's `isEmphasized` reaches the Checkboxes · Radios in it (S2 group context
      // wins over the toggle's own — the resolver's `applyOwnerEmphasis`): they resolve again.
      if (
        before.props.isEmphasized !== record.props.isEmphasized &&
        Object.values(CATALOG_EMPHASIS_FROM_GROUP).includes(this.typeOf(record))
      ) {
        const emphasisItemType = Object.keys(CATALOG_EMPHASIS_FROM_GROUP).find(
          (item) => CATALOG_EMPHASIS_FROM_GROUP[item] === this.typeOf(record),
        )!;
        for (const item of catalogToggleGroupItems(
          record,
          emphasisItemType,
          (key) => this.records.get(key),
          this.typeOf,
        ).items)
          if (!queued.has(item.id)) {
            queued.add(item.id);
            queue.push(item.id);
          }
      }
      // A group's state that turns its toggles on (`CATALOG_GROUP_TURNS_ON` — the resolver's
      // `applyGroupTurnsOn`): its toggles resolve again.
      for (const [itemType, entry] of Object.entries(CATALOG_GROUP_TURNS_ON)) {
        if (
          entry.group !== this.typeOf(record) ||
          entry.keys.every((key) => before.props[key] === record.props[key])
        )
          continue;
        for (const item of catalogToggleGroupItems(
          record,
          itemType,
          (key) => this.records.get(key),
          this.typeOf,
        ).items)
          if (!queued.has(item.id)) {
            queued.add(item.id);
            queue.push(item.id);
          }
      }
      // S2 CardView `variant` reaches the Cards in it (`CATALOG_VARIANT_FROM_OWNER` — the
      // resolver's `applyOwnerVariant`, filling only unset ones): they resolve again with it.
      if (
        before.props.variant !== record.props.variant &&
        Object.values(CATALOG_VARIANT_FROM_OWNER).includes(this.typeOf(record))
      ) {
        const visit = (ids: readonly string[]) => {
          for (const childId of ids) {
            const child = this.records.get(childId);
            if (!child) continue;
            if (
              CATALOG_VARIANT_FROM_OWNER[this.typeOf(child)] ===
                this.typeOf(record) &&
              !queued.has(childId)
            ) {
              queued.add(childId);
              queue.push(childId);
            }
            visit(child.children);
          }
        };
        visit(record.children);
      }
      // S2 Table `density` reaches the Columns · Cells in it
      // (`CATALOG_DENSITY_PROPAGATION_OWNER` — the resolver's `applyOwnerDensity`): they resolve
      // again with it.
      if (
        (before.props.density !== record.props.density ||
          (this.typeOf(record) === "Tabs" &&
            (before.props.orientation !== record.props.orientation ||
              before.props.labelBehavior !== record.props.labelBehavior))) &&
        Object.values(CATALOG_DENSITY_PROPAGATION_OWNER).includes(
          this.typeOf(record),
        )
      ) {
        const visit = (ids: readonly string[]) => {
          for (const childId of ids) {
            const child = this.records.get(childId);
            if (!child) continue;
            if (
              CATALOG_DENSITY_PROPAGATION_OWNER[this.typeOf(child)] ===
                this.typeOf(record) &&
              !queued.has(childId)
            ) {
              queued.add(childId);
              queue.push(childId);
            }
            visit(child.children);
          }
        };
        visit(record.children);
      }
      // S2 context props (`CATALOG_OWNER_CONTEXT_PROPS` — the resolver's `applyOwnerContext`): an
      // owner's edit resolves its parts again.
      {
        const ownerType = this.typeOf(record);
        const parts = Object.entries(CATALOG_OWNER_CONTEXT_PROPS).filter(
          ([, context]) =>
            context.owner === ownerType &&
            context.keys.some((key) => before.props[key] !== record.props[key]),
        );
        if (parts.length) {
          const partTypes = new Set(parts.map(([type]) => type));
          const visit = (ids: readonly string[]) => {
            for (const childId of ids) {
              const child = this.records.get(childId);
              if (!child) continue;
              if (partTypes.has(this.typeOf(child)) && !queued.has(childId)) {
                queued.add(childId);
                queue.push(childId);
              }
              visit(child.children);
            }
          };
          visit(record.children);
        }
      }
      // ADR-257 Phase 3 — a Table's `overflowMode` reaches the Columns · Cells in
      // it, a GridList's its items (`CATALOG_OVERFLOW_MODE_OWNERS` — the resolver's
      // `applyOwnerOverflowMode`): they resolve again with it.
      if (
        before.props.overflowMode !== record.props.overflowMode &&
        Object.values(CATALOG_OVERFLOW_MODE_OWNERS).some((owners) =>
          owners.includes(this.typeOf(record)),
        )
      ) {
        const visit = (ids: readonly string[]) => {
          for (const childId of ids) {
            const child = this.records.get(childId);
            if (!child) continue;
            if (
              CATALOG_OVERFLOW_MODE_OWNERS[this.typeOf(child)] &&
              !queued.has(childId)
            ) {
              queued.add(childId);
              queue.push(childId);
            }
            visit(child.children);
          }
        };
        visit(record.children);
      }
      // ADR-259 Phase 1 — a GridList's · Menu's `hideLinkOutIcon` reaches its items
      // (`CATALOG_LINK_OUT_OWNERS` — the resolver's `applyOwnerHideLinkOut`).
      if (
        before.props.hideLinkOutIcon !== record.props.hideLinkOutIcon &&
        Object.values(CATALOG_LINK_OUT_OWNERS).includes(this.typeOf(record))
      ) {
        const visit = (ids: readonly string[]) => {
          for (const childId of ids) {
            const child = this.records.get(childId);
            if (!child) continue;
            if (
              CATALOG_LINK_OUT_OWNERS[this.typeOf(child)] &&
              !queued.has(childId)
            ) {
              queued.add(childId);
              queue.push(childId);
            }
            visit(child.children);
          }
        };
        visit(record.children);
      }
      // ADR-259 Phase 3 — a ContextualHelp's `variant` is its trigger's glyph (the resolver's
      // `applyContextualHelpGlyph`): the Icon resolves again with it.
      if (
        before.props.variant !== record.props.variant &&
        this.typeOf(record) === "ContextualHelp"
      ) {
        const visit = (ids: readonly string[]) => {
          for (const childId of ids) {
            const child = this.records.get(childId);
            if (!child) continue;
            if (this.typeOf(child) === "Icon" && !queued.has(childId)) {
              queued.add(childId);
              queue.push(childId);
            }
            visit(child.children);
          }
        };
        visit(record.children);
      }
      // A Form's context values reach its fields at any depth (S2 `FormContext` — the resolver's
      // `applyFormContext`): they resolve again with them.
      if (
        this.typeOf(record) === "Form" &&
        CATALOG_FORM_CONTEXT_KEYS.some(
          (key) => before.props[key] !== record.props[key],
        )
      ) {
        const visit = (ids: readonly string[]) => {
          for (const childId of ids) {
            const child = this.records.get(childId);
            if (!child) continue;
            if (
              CATALOG_FORM_FIELDS.has(this.typeOf(child)) &&
              !queued.has(childId)
            ) {
              queued.add(childId);
              queue.push(childId);
              // (Its Label too: the Form's label column is a rule through the field —
              // `formFieldLabelPartRules` — even when the field's own props stay.)
              for (const partId of child.children) {
                const part = this.records.get(partId);
                // (A label row stands in its Label's place — ADR-259 Phase 3.)
                if (
                  part &&
                  (this.typeOf(part) === "Label" ||
                    this.typeOf(part) === "FieldLabel") &&
                  !queued.has(partId)
                ) {
                  queued.add(partId);
                  queue.push(partId);
                }
              }
            }
            visit(child.children);
          }
        };
        visit(record.children);
      }
      updates.push(this.planRecord(id, record, rootId));
      roots.add(rootId);
    }
    // Presence follows scope values (Tabs selection, Tree expansion): re-derive the dependents
    // of every scope an update touches.
    const planned = new Map(updates.map((update) => [update.id, update]));
    // (Each update's place in the list — a re-plan finds it by id, not by a scan: an owner that
    //  hands back its rows (a Cascader's level choice) re-plans rows × list otherwise.)
    const placeOf = new Map(updates.map((update, index) => [update.id, index]));
    const replan = (next: (typeof updates)[number]) => {
      const index = placeOf.get(next.id);
      if (index === undefined) {
        placeOf.set(next.id, updates.length);
        updates.push(next);
      } else updates[index] = next;
    };
    const get = (key: string) =>
      planned.get(key)?.record ?? this.records.get(key);
    // Resetting a node's own typography changes what it inherits, even when no ancestor
    // changed. Resolve against the final transaction so multi-target writes and Undo agree
    // with a fresh load, rather than retaining the previous inheritedText snapshot.
    for (let index = 0; index < updates.length; index++) {
      const update = updates[index];
      if (
        !CATALOG_INHERITED_TEXT_KEYS.some(
          (key) =>
            this.records.get(update.id)?.visual[key] !==
            update.record.visual[key],
        )
      )
        continue;
      const { inheritedText: _previous, ...record } = update.record;
      const inheritedText = inheritedTextOf(
        record,
        get,
        this.textLocaleOf(record, get),
      );
      const next = this.planRecord(
        update.id,
        {
          ...record,
          ...(inheritedText ? { inheritedText } : {}),
        },
        update.rootId,
        get,
      );
      updates[index] = next;
      planned.set(update.id, next);
    }
    const owners = new Set<string>();
    for (const update of updates) {
      const owner = catalogPresenceScope(update.record, get, this.typeOf);
      if (owner) owners.add(owner.id);
    }
    const presence = new Map<string, CatalogConsumerNode>();
    for (const ownerId of owners)
      for (const panel of catalogPresenceDependents(
        get(ownerId)!,
        get,
        this.typeOf,
      ))
        presence.set(panel.id, panel);
    // A value-conditioned part (ADR-256 Decision 7) follows its own final text; a state-conditioned
    // one (`showWhen`) its own condition and its state owners' values. Every updated record's own
    // presence is judged again too — a prop of its own can hide it (a Skeleton's `isLoading`, S2).
    for (const update of updates) {
      presence.set(update.id, update.record);
      for (const dependent of catalogStateDependents(
        update.record,
        get,
        this.typeOf,
      ))
        presence.set(dependent.id, dependent);
    }
    for (const panel of presence.values()) {
      const hidden = catalogHiddenAtRest(
        panel,
        get,
        this.typeOf,
        this.originBodyOpen,
      );
      if (hidden === (panel.hidden === true)) continue;
      const { hidden: _hidden, ...shown } = panel;
      const rootId = this.recordRoots.get(panel.id)!;
      const next = this.planRecord(
        panel.id,
        hidden ? { ...shown, hidden: true } : shown,
        rootId,
      );
      replan(next);
      // (The re-plans below read the shown record.)
      planned.set(panel.id, next);
      roots.add(rootId);
    }
    const navigationLocaleOf = (node: CatalogConsumerNode) =>
      this.textLocaleOf(node, get);
    // Slider thumbs follow the Slider's value, field Labels the necessity inputs (their layout
    // reads them): re-plan them against the planned records.
    for (const update of [...updates])
      for (const thumb of [
        // (Its own derived values first when they changed — its parts read them: a ProgressBar's
        //  label · value take the bar's static scheme (`catalogStaticScheme`), and a bar turned
        //  from `auto` to white still held the black `auto` had resolved to. It is derived once
        //  more after its dependents, below — what it reads of them.)
        ...(update.record.derivedProps &&
        !sameFields(
          update.record.derivedProps,
          this.derivedOf(update.record, get) ?? {},
        )
          ? [update.record]
          : []),
        ...catalogSliderThumbs(update.record, get, this.typeOf),
        // A Switch track's baseline follows the Switch's selection (`catalogSwitchThumbBaseline`).
        ...catalogSwitchIndicators(update.record, get, this.typeOf),
        // A TreeItem's chevron button is indented by the item's level.
        ...catalogTreeChevrons(update.record, get, this.typeOf),
        // An item's row box (its row content) takes the item's written box styles.
        ...[catalogItemRowContent(update.record, get, this.typeOf)].filter(
          (content): content is CatalogConsumerNode => !!content,
        ),
        ...catalogLabelSuffixDependents(update.record, get, this.typeOf),
        ...catalogBreadcrumbItems(update.record, get, this.typeOf),
        ...catalogCarouselLayoutParts(this, update.record, get),
        // An icon slot child's presence decides its ListBox item's grid, and so the column of
        // what else the item holds (added · removed, it is a structure change — the plan's own
        // `placed`).
        ...((update.record.props.slot === "icon" ||
          this.records.get(update.id)?.props.slot === "icon") &&
        get(update.record.parentId)
          ? [
              get(update.record.parentId)!,
              ...catalogItemGridChildren(
                get(update.record.parentId)!,
                get,
                this.typeOf,
              ),
            ]
          : []),
        ...catalogDerivedPropsDependents(update.record, get, this.typeOf),
        // (ADR-326 Phase 4: a Cascader's rows — their repeat · selection — after the field's value
        //  or an item's key changed; once a pass.)
        ...catalogCascaderItemDependents(
          update.record,
          this.records.get(update.id),
          get,
          this.typeOf,
        ),
        // (2026-11-14) S2 `staticColor="auto"` — the auto records under a changed backdrop.
        ...catalogStaticAutoDependents(
          update.record,
          this.records.get(update.id),
          get,
        ),
        // (2026-11-30) the Charts under a changed backdrop — their label ink base (`_inkBase`).
        ...catalogChartInkDependents(
          update.record,
          this.records.get(update.id),
          get,
          this.typeOf,
        ),
        // ADR-303 — the readers under a node whose container layer changed (`_containerLayer`).
        ...catalogContainerDependents(
          update.record,
          this.records.get(update.id),
          get,
        ),
        // ADR-281 Decision 3 — a page root's · frame's descendants follow what it passes down.
        ...(catalogHostInheritedChanged(
          this.typeOf(update.record),
          this.records.get(update.id),
          update.record,
        )
          ? catalogInheritedReceivers(update.record, get)
          : []),
        // ADR-256 Decision 12: a part bound to the owner's value (`{valueText}` · `{percentage}%`).
        ...catalogValueDependents(update.record, get, this.typeOf),
        ...(update.record.children.length > 0 &&
        this.records.get(update.id)?.visual.lineHeight !==
          update.record.visual.lineHeight
          ? lineHeightInheritors(update.record, get)
          : []),
        // A strut's font is the box's DOM font — inherited (`domFont`): its descendant boxes.
        ...(update.record.children.length > 0 &&
        // (A Heading's own font is derived — `inheritedFontOf`, re-derived below — and changes with
        //  its level: its words follow whenever it is re-planned.)
        (inheritsFont(this.typeOf(update.record)) ||
          INHERITED_FONT_KEYS.some(
            (key) =>
              this.records.get(update.id)?.visual[key] !==
              update.record.visual[key],
          ))
          ? textInheritors(update.record, get).filter(
              (record) =>
                record.children.length > 0 ||
                record.bindingId === "avatar" ||
                !!resolveComponentRule(this.typeOf(record))?.inheritsFont ||
                // (A box whose own lengths · transform are in `em` — `fontRelativeLengths.ts`.)
                catalogStyleHasFontRelative(record.visual) ||
                catalogStyleHasFontRelative(record.layout),
            )
          : []),
        ...(update.record.children.length > 0 &&
        textKeysChanged(this.records.get(update.id), update.record)
          ? textInheritors(update.record, get)
          : this.records.get(update.id)?.layout.display !==
              update.record.layout.display
            ? decorationInheritors(update.record, get)
            : []),
        // A fill child projects against this box (and its grandchildren against their parent).
        ...(update.record.children.length > 0 &&
        boxInputsChanged(this.records.get(update.id), update.record)
          ? catalogFillDependents(update.record, get, this.authoredVisualOf)
          : []),
        ...(update.record.fillSizing ||
        update.record.fillLayout ||
        CATALOG_TEXT_ENTRY_FIELDS.has(this.typeOf(update.record)) ||
        (hasLength(update.record) &&
          get(update.record.parentId) &&
          catalogFixedMainShrink(
            update.record,
            get(update.record.parentId)!,
            this.authoredVisualOf,
          ))
          ? [update.record]
          : []),
        ...(update.record.derivedProps || this.derivedOf(update.record, get)
          ? [update.record]
          : []),
      ]) {
        const rootId = this.recordRoots.get(thumb.id)!;
        const valued = catalogWithValues(
          get(thumb.id)!,
          get,
          this.typeOf,
          this.environmentLocale,
        );
        // A dependent's presence follows the owner too (a value-conditioned part's final text —
        // Decision 7; an owner-hidden part — a NumberField's steppers under `hideStepper`): its
        // hidden is judged against the planned records, not only at its own edits.
        const current = this.withSegmentedIndicatorBorder(
          withHidden(valued, get, this.typeOf, this.originBodyOpen),
          get,
        );
        const derivedProps = this.derivedOf(current, get);
        const inheritedText = inheritedTextOf(
          current,
          get,
          this.textLocaleOf(current, get),
        );
        const fillLayout = withCardPreviewLayout(
          catalogFillLayout(current, get, this.typeOf, this.authoredVisualOf) ??
            catalogSelectionIndicatorLayout({ ...current, derivedProps }),
          { ...current, derivedProps },
        );
        const navigationMenuLayout = catalogNavigationMenuLayout(
          current,
          get,
          navigationLocaleOf,
        );
        const carouselLayout = catalogCarouselLayout(
          this,
          current,
          get,
          this.authoredVisualOf,
        );
        const otpLayout = catalogOtpInputLayout({ ...current, derivedProps });
        const {
          derivedProps: _previous,
          inheritedText: _previousText,
          fillLayout: _previousFill,
          ...rest
        } = current;
        const next = this.planRecord(
          thumb.id,
          {
            ...rest,
            ...(derivedProps ? { derivedProps } : {}),
            ...(inheritedText ? { inheritedText } : {}),
            ...(fillLayout ||
            navigationMenuLayout ||
            carouselLayout ||
            otpLayout
              ? {
                  fillLayout: {
                    ...fillLayout,
                    ...navigationMenuLayout,
                    ...carouselLayout,
                    ...otpLayout,
                  },
                }
              : {}),
          },
          rootId,
          get,
        );
        replan(next);
        // (The dependents after it read the re-planned record — a TreeItem's selection Checkbox
        //  reads the item's derived disabled, which its Tree's `disabledKeys` turns on and off.)
        planned.set(thumb.id, next);
        roots.add(rootId);
      }
    return { ...counts, updates, roots };
  }

  /**
   * Compute the root's next inputs for a committed transaction without changing root state. Uses
   * transaction IDs/revision and the runtime's pre/post influence closure. May throw.
   */
  /**
   * A value edit a bound Table's repeated rows read (`boundTableRows`): the Table's own props
   * (height mode · height decide how many rows show) or a node it owns (its Row template and
   * columns). Those take the structure path — the row records come and go. So does a bound node's
   * own height (a bound list samples its rows only while it grows with them).
   */
  /**
   * The Tables whose column projection a step's prop writes can change. A Table's own props, its
   * parts' (TableHeader · Column · TableBody · Row · Cell) and those of anything in its header (a
   * Column's label Text, its selection Checkbox's slot) decide what the projection draws — the
   * marks on the header, rows and cells (a Column's place, a cell's Column key, the Table's
   * column list) and, with pinned Columns · a cell's span, the order of the header's and the rows'
   * children. Such a Table's subtree resolves again as a region (`plan`).
   *
   * `pure`: every write of the step is a node's prop · style in one of those Tables — the regions
   * are all it changes. A step that also writes outside them resolves its roots.
   *
   * Found 2026-11-29: a Table that is not bound lost its column list on its own prop, a later
   * Column its place on its `align`; a cell's `colSpan` in a Table with a pinned Column left the
   * header in the old order. A style write changes no prop (`planInstances` `styleOnly`).
   */
  private tableProjectionWrites(
    result: CatalogTransactionResult,
  ): { tables: ReadonlySet<string>; pure: boolean } | undefined {
    const tableOf = new Map<string, string | undefined>();
    const tables = new Set<string>();
    for (const op of result.forward) {
      if (op.kind !== "patchNodeProp") continue;
      for (const recordId of this.sourceInstances.get(op.id) ?? []) {
        // (A Table in a cell of a Table is a Table too — the region is the outermost one's.)
        const table = this.tableReading(recordId, tableOf);
        if (table) tables.add(table);
      }
    }
    if (!tables.size) return undefined;
    const pure = result.forward.every(
      (op) =>
        (op.kind === "patchNodeProp" ||
          op.kind === "patchNodeVisual" ||
          op.kind === "patchNodeSizing" ||
          op.kind === "patchNodeLayout") &&
        [...(this.sourceInstances.get(op.id) ?? [])].every((recordId) =>
          tables.has(this.tableAbove(recordId, tableOf) ?? ""),
        ),
    );
    return { tables, pure };
  }

  /**
   * The Tables' subtrees resolved again as regions, or `undefined` when one of them is no region
   * of its root (the resolver did not reach it on its path — the step resolves its root instead).
   */
  private planTableRegions(
    tables: ReadonlySet<string>,
    result: CatalogTransactionResult,
  ): ConsumePlan | undefined {
    try {
      return this.planBindingOwners(
        new Set([...tables].map((id) => this.records.get(id)!.sourceId)),
        result,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("RESOLVED_REGION_MISSING")
      )
        return undefined;
      throw error;
    }
  }

  private touchesTableRows(
    result: CatalogTransactionResult,
    /**
     * The step's Tables resolve again as regions (`tableProjectionWrites`, pure): what a Column's
     * projection props · the Table's column menu switches · a hidden Column's mark change is in
     * those regions — not a reason to resolve the root.
     */
    regions = false,
  ): boolean {
    const graph = this.runtime.graph;
    const boundTable = (id: string | undefined): boolean => {
      const entry = id ? graph.getEntry(id) : undefined;
      if (entry?.kind !== "node" || !entry.binding) return false;
      try {
        return definitionTypeName(graph, entry.definitionId) === "Table";
      } catch {
        return false;
      }
    };
    for (const id of result.changedIds)
      if (boundTable(id) || boundTable(graph.ownerOf(id))) return true;
    // A bound list's own height decides whether it samples its rows (`rowCount`).
    const HEIGHT_KEYS = new Set(["height", "maxHeight"]);
    for (const op of result.forward)
      if (
        (op.kind === "patchNodeVisual" || op.kind === "patchNodeSizing") &&
        HEIGHT_KEYS.has(op.key)
      ) {
        const entry = graph.getEntry(op.id);
        if (entry?.kind === "node" && entry.binding) return true;
      }
    // S2 체크리스트 §9.2 — a Column's MenuItems (S2 `menuItems`) make it a menu Column (`isMenu`,
    // the resolver's `applyColumnMenu` reads its children): a change of a Column's children — a menu
    // item in or out — resolves its Table again, as the column menu switches do.
    for (const op of [...result.forward, ...result.inverse])
      if (op.kind === "put") {
        const entry = op.entry;
        if (entry.kind !== "node") continue;
        try {
          if (definitionTypeName(graph, entry.definitionId) === "Column")
            return true;
        } catch {
          continue;
        }
      }
    // ADR-256 Phase 9: a calendar's shown months decide how many month blocks it repeats (the
    // resolver's copies — a structure change of its subtree).
    for (const op of result.forward) {
      if (op.kind !== "patchNodeProp") continue;
      if (op.key === "visibleDuration") return true;
      // ADR-315 Phase 4: a Column's place in its Table's column projection (hidden · pinned at
      // first, the row header that never hides) — the Table's header and every Row's cells change
      // with it (`catalogProjectTableColumns`: a structure change of the Table's subtree). Live
      // (2026-11-20): on a Table that is not bound the Column alone was resolved again, and the
      // Canvas kept drawing a Column 「Hidden by default」.
      if (!regions && CATALOG_COLUMN_PROJECTION_PROPS.has(op.key)) return true;
      // ADR-315 Phase 4: a Table's column menu switch gives its Columns S2's `isMenu` (the
      // resolver's `applyColumnMenu`) — the Table resolved again, so its column projection stands
      // (live 2026-11-20: resolving the Columns alone drew a Column 「Hidden by default」 again).
      if (!regions && CATALOG_TABLE_COLUMN_MENU_SWITCHES.includes(op.key))
        return true;
      // Tabs 항목의 수정은 Tab과 TabPanel 두 컬렉션을 함께 다시 투영한다.
      const entry = op.key === "items" ? graph.getEntry(op.id) : undefined;
      if (
        entry?.kind === "node" &&
        definitionTypeName(graph, entry.definitionId) === "Tabs"
      )
        return true;
    }
    // (A hidden Column · Cell the Builder keeps is marked by the Table's projection: resolved on
    //  its own — an edit of it — the mark would be gone and the Canvas would draw it.)
    for (const op of regions ? [] : result.forward) {
      if (!("id" in op) || typeof op.id !== "string") continue;
      for (const recordId of this.sourceInstances.get(op.id) ?? [])
        if (
          this.records.get(recordId)?.props[CATALOG_COLUMN_HIDDEN_PROP] === true
        )
          return true;
    }
    return false;
  }

  /** Physical layout inputs, including synthetic parts: a paint flag never hides a box change. */
  private layoutPlanChanged(plan: RecordPlan): boolean {
    const beforeParts = this.composedParts.get(plan.id) ?? [];
    const beforeChrome = this.slotChrome.get(plan.id);
    const oldChromeNodes = beforeChrome
      ? slotChromeLayoutNodes(beforeChrome)
      : [];
    const newChromeNodes = plan.chrome
      ? slotChromeLayoutNodes(plan.chrome)
      : [];
    return (
      plan.styleChanged ||
      oldChromeNodes.length !== newChromeNodes.length ||
      oldChromeNodes.some((node, index) => {
        const next = newChromeNodes[index];
        return (
          node.id !== next.id ||
          !sameFields(node.style, next.style) ||
          !sameList(node.children, next.children)
        );
      }) ||
      beforeParts.length !== plan.parts.length ||
      beforeParts.some((part, index) => {
        const next = plan.parts[index];
        return (
          part.id !== next.id ||
          !sameFields(part.style, next.style) ||
          !sameList(part.wraps ?? [], next.wraps ?? [])
        );
      })
    );
  }

  /**
   * Reorder/deletion of ordinary owned children changes the parent's list, not the surviving
   * siblings' resolution. Composite/template/row projections and reparenting need the general
   * structural resolver, since their identities or inherited context can change.
   */
  private planOwnedRemovalOrOrder(
    result: CatalogTransactionResult,
  ): ConsumePlan | undefined {
    if (!result.impact.structural || this.definitionView) return undefined;
    const sources = new Set<string>();
    const tableOf = new Map<string, string | undefined>();
    const shrunk = new Map<string, CatalogConsumerNode>();
    for (const op of result.forward) {
      if (op.kind === "remove") {
        if (
          !result.inverse.some(
            (inverse) =>
              inverse.kind === "put" &&
              inverse.entry.id === op.id &&
              inverse.entry.kind === "node",
          )
        )
          return undefined;
        continue;
      }
      if (op.kind !== "put" || op.entry.kind !== "node") return undefined;
      const previous = result.inverse.find(
        (inverse) => inverse.kind === "put" && inverse.entry.id === op.entry.id,
      );
      if (previous?.kind !== "put" || previous.entry.kind !== "node")
        return undefined;
      const { children: _beforeChildren, ...before } = previous.entry;
      const { children: _afterChildren, ...after } = op.entry;
      if (JSON.stringify(before) !== JSON.stringify(after)) return undefined;
      for (const id of this.sourceInstances.get(op.entry.id) ?? []) {
        const record = this.records.get(id)!;
        if (
          record.definitionMode === "composite" ||
          !["box", "frame", "body", "group", "container"].includes(
            record.bindingId ?? "",
          ) ||
          record.collapsedIds?.length ||
          record.id.includes(CATALOG_ROW_SEPARATOR) ||
          previous.entry.binding ||
          previous.entry.descendantOverrides.length ||
          // (A frame in a Table's header: what leaves it can be what the Table's projection
          //  reads — the selection Checkbox put in a Column's frame, undone, left the Column a
          //  selection column 0 wide. The Table's region resolves again — `plan`. A frame in a
          //  body cell stays its own: one Text undone in a Table of 400 rows was 8,485 resolver
          //  visits for 9.)
          this.tableReading(id, tableOf)
        )
          return undefined;
        const kept = new Set<string>();
        for (const child of op.entry.children) {
          const childId = `${[...record.instancePath, child].join("/")}::${child}`;
          if (this.records.get(childId)?.parentId !== id) return undefined;
          kept.add(childId);
        }
        shrunk.set(id, {
          ...record,
          children: record.children.filter((child) => kept.has(child)),
        });
      }
      sources.add(op.entry.id);
    }
    if (!sources.size) return undefined;
    // (— but for the selection checkbox leaving a frame right in a cell: the cell is the Table's
    //  selection part no more, `selectionPartChanged` — against every child list of the step:
    //  two frames of one cell emptied at once left it hidden.)
    const after = (key: string) => shrunk.get(key) ?? this.records.get(key);
    for (const id of shrunk.keys())
      if (this.selectionPartChanged(id, after)) return undefined;
    const planned = this.planInstances(sources, [], true);
    const byRoot = new Map<
      NodeId,
      { rootId: NodeId; updates: RecordPlan[]; removed: string[] }
    >();
    const rootPlan = (rootId: NodeId) => {
      let value = byRoot.get(rootId);
      if (!value)
        byRoot.set(rootId, (value = { rootId, updates: [], removed: [] }));
      return value;
    };
    for (const update of planned.updates)
      rootPlan(update.rootId).updates.push(update);
    // A removed record goes with the records under it — an instance's include its origin template's,
    // which are not document entries in `removedIds` (left behind, they stayed in the Canvas and DOM
    // inputs, and an item an author had put a node into pointed at the removed node).
    const removed = new Set<string>();
    const remove = (id: string) => {
      const record = this.records.get(id);
      if (!record || removed.has(id)) return;
      removed.add(id);
      rootPlan(this.recordRoots.get(id)!).removed.push(id);
      for (const child of record.children) remove(child);
    };
    for (const sourceId of result.removedIds)
      for (const id of this.sourceInstances.get(sourceId) ?? []) remove(id);
    return {
      result,
      roots: [...byRoot.values()],
      computeLayout: true,
      metrics: {
        revision: result.revision,
        changedIds: [...result.changedIds],
        removedIds: [...result.removedIds],
        affectedRootIds: [...byRoot.keys()],
        layoutInputVisits: planned.updates.length,
        resolverVisits: planned.resolverVisits,
        resolverIncludeChecks: planned.includeChecks,
        affectedInstanceCount: planned.updates.length,
        traversedWholeInputGraph: false,
      },
    };
  }

  /**
   * S2 체크리스트 §9.3 (contract 77): whether a prop write decides which positions of the instance's
   * template exist (a template node's `presentWith` — S2 AlertDialog's button labels).
   */
  /**
   * ADR-334 — a Gantt root's prop reaches its parts: the Table's time axis reads it (the axis
   * values · the settings), the toolbar's text and size follow it (`projectGanttNav`). The value
   * plan resolving the Gantt alone leaves them what they were; the step takes the general planner,
   * which resolves the Gantt with its parts. A size written on its toolbar too.
   */
  private writesGanttRoot(op: { id: string; key: string }): boolean {
    const graph = this.runtime.graph;
    const node = graph.getEntry(op.id);
    if (node?.kind !== "node") return false;
    if (catalogIsGantt(graph, node)) return true;
    // (The Gantt toolbar's size reaches its scale Select and the add-task button in its
    //  DialogTrigger — not its direct children only.)
    if (op.key !== "size") return false;
    const owner = graph.getEntry(graph.ownerOf(op.id) ?? "");
    return owner?.kind === "node" && catalogIsGantt(graph, owner);
  }
  private writesPresentWith(op: { id: string; key: string }): boolean {
    const node = this.runtime.graph.getEntry(op.id);
    if (node?.kind !== "node") return false;
    return (
      this.presentWithKeysOf(node.definitionId).has(op.key) ||
      (op.key === "defaultPage" &&
        definitionTypeName(this.runtime.graph, node.definitionId) ===
          "Carousel")
    );
  }
  /**
   * ADR-359 Phase 2 — a write of a project default for an origin. An instance's value plan
   * resolves its own record: the parts bound to the key (`{label}`), the positions the key shows
   * and the rows it reads stayed as they were until a reload — the roots resolve again.
   */
  private writesOriginDefault(op: CatalogOperation): boolean {
    return (
      (op.kind === "patchDefinitionOverride" && op.scope === "defaults") ||
      (op.kind === "put" && op.entry.kind === "definitionOverride")
    );
  }
  /** The props whose value decides which of a composite's template positions stand. */
  private presentWithKeysOf(definitionId: string): ReadonlySet<string> {
    const definition = this.runtime.graph.getDefinition(
      definitionId as DefinitionId,
    );
    if (definition?.mode !== "composite" || !definition.templateRootId)
      return NO_KEYS;
    let keys = this.presentWithKeys.get(definition.templateRootId);
    if (!keys) {
      const found = new Set<string>();
      const stack = [definition.templateRootId as string];
      while (stack.length) {
        const template = this.templateNode(stack.pop()!) as
          { presentWith?: string; children?: readonly string[] } | undefined;
        if (!template) continue;
        if (template.presentWith) {
          found.add(template.presentWith);
          // (A key another prop picks — `bindingMaps`: a write of that prop moves the position.)
          const from =
            "bindingMaps" in definition
              ? definition.bindingMaps?.[template.presentWith]?.from
              : undefined;
          if (from) found.add(from);
        }
        stack.push(...(template.children ?? []));
      }
      this.presentWithKeys.set(definition.templateRootId, (keys = found));
    }
    return keys;
  }
  private readonly presentWithKeys = new Map<string, ReadonlySet<string>>();
  /** Whether a prop written at a template position (a node · a library template) is structural. */
  private writesStructureAt(targetId: string, key: string): boolean {
    if (this.runtime.graph.getEntry(targetId)?.kind === "node")
      return (
        this.writesPresentWith({ id: targetId, key }) ||
        this.writesCascaderStart({ id: targetId, key })
      );
    const template = this.templateNode(targetId);
    return !!template && this.presentWithKeysOf(template.definitionId).has(key);
  }
  /** ADR-320: a connected filter bar's start tree is its chips' rows (which exist — a structure). */
  private writesFilterChips(op: { id: string; key: string }): boolean {
    if (op.key !== "defaultQuery") return false;
    const node = this.runtime.graph.getEntry(op.id);
    return node?.kind === "node" && !!node.filtersOf;
  }
  /**
   * ADR-326 §4.7: a bound Cascader's start value decides which rows its sample keeps (the start
   * path — `cascaderKeepKeys`): a write of it reads the rows again (a structure). A bound Select's ·
   * ComboBox's selection is the same (its trigger shows the chosen row), and so is the date a bound
   * EventCalendar opens on (the Canvas reads the rows around it — `CatalogRowBinding.opensOn`).
   * (That date is written where no binding is too: an instance of a component whose root is the bound
   * calendar · an unlocked origin's root.)
   */
  private writesCascaderStart(op: { id: string; key: string }): boolean {
    const node = this.runtime.graph.getEntry(op.id);
    if (node?.kind !== "node") return false;
    if (!node.binding && op.key !== "defaultDate") return false;
    const type = definitionTypeName(this.runtime.graph, node.definitionId);
    const names =
      type === "EventCalendar"
        ? ["defaultDate"]
        : type === "Cascader"
          ? ["value", "defaultValue"]
          : LISTBOX_PICKER_TYPES.has(type)
            ? catalogGroupSelectionProps(type)
            : undefined;
    return !!names?.includes(op.key);
  }
  /**
   * ADR-326 후속 — whether a step's write of a bound Cascader's start value changes which rows it
   * has: its start keys only keep rows the window (`keepKeys` — the roots past it) or the height
   * sample would cut. When nothing of its rows was cut as last read — every root inside the window,
   * no level place cut by the sample as last read (`cascaderCuts`) — another start value reads the same rows: a value
   * write. (A Cascader of 5,000 leaves under five roots re-resolved its 27,826 records on each value
   * write — 1.25 s.) A variable's write stays a structure write (`refreshState`).
   */
  private writesCascaderRows(op: { id: string; key: string }): boolean {
    if (!this.writesCascaderStart(op)) return false;
    if (this.cascaderCuts.get(op.id)?.size) return true;
    const prefix = `${op.id}|items|`;
    let read = false;
    for (const [key, rows] of this.rowsRead) {
      if (!key.startsWith(prefix)) continue;
      read = true;
      // (A root kept past the window leaves no `total` when the kept rows are all of them — more
      //  rows than the window. Exactly the window's count is every root: nothing past it.)
      if (
        (rows as { total?: number }).total !== undefined ||
        rows.length > COLLECTION_ROW_PROJECTION_WINDOW_LIMIT
      )
        return true;
    }
    return !read;
  }
  /** ADR-261 Decision 4: whether a prop write is a project component property's value. */
  private writesComponentProperty(op: { id: string; key: string }): boolean {
    const node = this.runtime.graph.getEntry(op.id);
    if (node?.kind !== "node" || !node.definitionId.startsWith("project:"))
      return false;
    return !!componentPropertiesOf(
      this.runtime.graph.getEntry(node.definitionId),
    )?.some((property) => property.key === op.key);
  }
  /** The EventCalendar · Gantt node a dialog is a part of (the Gantt's may sit deeper). */
  private scheduleRootOf(id: string): string | undefined {
    const graph = this.runtime.graph;
    for (let at = graph.ownerOf(id); at; at = graph.ownerOf(at)) {
      const entry = graph.getEntry(at);
      if (entry?.kind !== "node") return undefined;
      const type = definitionTypeName(graph, entry.definitionId);
      if (type === "EventCalendar" || type === "Gantt") return entry.id;
    }
  }
  private plan({ result, invalidatedIds }: CatalogStepContext): ConsumePlan {
    // Existing collection/view value edits keep document transaction + rollback semantics,
    // while using the same owner-scoped resolution as runtime API rows. Mixed structural or
    // variable edits retain the general dependency planner below.
    if (
      !isComponentsView(this.definitionView) &&
      result.forward.length &&
      result.forward.every(
        (op) =>
          op.kind === "put" &&
          (op.entry.kind === "collection" || op.entry.kind === "view"),
      )
    ) {
      return this.planBindingOwners(
        this.dataReaderSources([...result.changedIds]),
        result,
      );
    }
    // An owned calendar · Gantt dialog projects its initial fields from that root. Toggling Open
    // changes its parts' values and presence as well as its own visibility — a value plan
    // resolves the dialog without its parts.
    if (
      !isComponentsView(this.definitionView) &&
      result.forward.length &&
      result.forward.every(
        (op) =>
          op.kind === "patchNodeProp" &&
          (op.key === "isOpen" || op.key === "defaultOpen"),
      )
    ) {
      const roots = new Set<string>();
      for (const id of result.changedIds) {
        const root = this.scheduleRootOf(id);
        if (!root) {
          roots.clear();
          break;
        }
        roots.add(root);
      }
      if (roots.size) return this.planBindingOwners(roots, result);
    }
    const ownedStructure = this.planOwnedRemovalOrOrder(result);
    if (ownedStructure) return ownedStructure;
    const valueOnly = result.forward.every(
      (op) =>
        !this.writesOriginDefault(op) &&
        // Per-breakpoint display decides which records exist (a presence change).
        ((op.kind === "setNodeField" && op.field !== "visibility") ||
          // (ADR-261 Decision 4: a component property's value draws on the instance's driven
          // positions — their text, or whether they exist — not on the instance's own record.)
          (op.kind === "patchNodeProp" &&
            !this.writesComponentProperty(op) &&
            !this.writesPresentWith(op) &&
            !this.writesGanttRoot(op) &&
            !this.writesFilterChips(op) &&
            !this.writesCascaderRows(op)) ||
          [
            "patchNodeVisual",
            "patchNodeSizing",
            "patchNodeLayout",
            "patchDefinitionOverride",
          ].includes(op.kind) ||
          (op.kind === "put" &&
            (op.entry.kind === "token" ||
              op.entry.kind === "definitionOverride"))),
    );
    // The Components page redraws its root on every step (below).
    const projection = valueOnly
      ? this.tableProjectionWrites(result)
      : undefined;
    const valuePlan =
      valueOnly &&
      !isComponentsView(this.definitionView) &&
      (!projection || projection.pure) &&
      !this.touchesTableRows(result, !!projection);
    // (The Tables whose projection the step's props can change: their subtrees resolve again as
    //  regions — children too; the value plan keeps what it planned outside them. A Table that
    //  is no region resolves with its root, below.)
    const regions =
      valuePlan && projection
        ? this.planTableRegions(projection.tables, result)
        : undefined;
    if (valuePlan && (!projection || regions)) {
      const indirect = result.forward.some(
        (op) =>
          op.kind === "patchDefinitionOverride" ||
          (op.kind === "put" &&
            (op.entry.kind === "token" ||
              op.entry.kind === "definitionOverride")),
      );
      const sources = new Set(indirect ? invalidatedIds : result.changedIds);
      const planned = this.planInstances(
        sources,
        [
          ...this.bindingDependents(result),
          ...this.overrideDependents(result),
          ...this.scheduleToolbarDependents(result),
        ],
        false,
        !indirect &&
          result.forward.every(
            (op) =>
              op.kind === "patchNodeVisual" ||
              op.kind === "patchNodeSizing" ||
              op.kind === "patchNodeLayout",
          ),
        !!projection,
      );
      const tableOf = new Map<string, string | undefined>();
      const inRegion = (id: string) =>
        !!projection &&
        projection.tables.has(this.tableAbove(id, tableOf) ?? "");
      const byRoot = new Map<
        NodeId,
        { updates: RecordPlan[]; removed: string[] }
      >();
      const rootOf = (rootId: NodeId) => {
        let entry = byRoot.get(rootId);
        if (!entry) byRoot.set(rootId, (entry = { updates: [], removed: [] }));
        return entry;
      };
      for (const update of planned.updates)
        if (!inRegion(update.id)) rootOf(update.rootId).updates.push(update);
      for (const root of regions?.roots ?? []) {
        const entry = rootOf(root.rootId);
        entry.updates.push(...root.updates);
        entry.removed.push(...root.removed);
      }
      const updateCount = [...byRoot.values()].reduce(
        (count, root) => count + root.updates.length,
        0,
      );
      return {
        result,
        roots: [...byRoot].map(([rootId, root]) => ({
          rootId,
          removed: root.removed,
          updates: root.updates,
        })),
        // A transaction's paint-only flag can skip compute, but actual derived box changes
        // still win (presence, owner-composed parts and catalog rules can affect layout).
        computeLayout:
          regions?.computeLayout === true ||
          (planned.roots.size > 0 &&
            (result.impact.layout ||
              planned.updates.some((update) =>
                this.layoutPlanChanged(update),
              ))),
        metrics: {
          revision: result.revision,
          changedIds: [...result.changedIds],
          removedIds: [...result.removedIds],
          affectedRootIds: [...byRoot.keys()],
          layoutInputVisits: regions ? updateCount : planned.updates.length,
          resolverVisits:
            planned.resolverVisits + (regions?.metrics.resolverVisits ?? 0),
          resolverIncludeChecks: planned.includeChecks,
          affectedInstanceCount: regions ? updateCount : planned.updates.length,
          traversedWholeInputGraph:
            this.records.size > 0 &&
            planned.updates.length >= this.records.size,
        },
      };
    }
    const structureChanged =
      [...result.changedIds, ...result.removedIds].some(
        (id) => {
          const entry = this.runtime.graph.getEntry(id);
          return (
            entry?.kind === "page" ||
            entry?.kind === "project" ||
            (this.layoutView
              ? id.startsWith("project:definition:")
              : id === this.definitionView)
          );
        },
        // The Components page's samples follow the project overrides: redraw its root.
      ) || isComponentsView(this.definitionView);
    const currentRoots = structureChanged
      ? new Set(this.pageRoots())
      : this.rootIds;
    const affectedRoots = new Set<NodeId>();
    if (structureChanged)
      for (const id of new Set([...this.rootIds, ...currentRoots]))
        affectedRoots.add(id);
    else
      for (const id of invalidatedIds) {
        for (const root of this.sourceRoots.get(id) ?? [])
          affectedRoots.add(root);
        if (this.rootIds.has(id as NodeId)) affectedRoots.add(id as NodeId);
      }
    // A variable added, renamed, retyped or removed: every `{{ }}` reads by name.
    if (
      [...result.changedIds, ...result.removedIds].some((id) =>
        id.startsWith("project:stateVariable:"),
      )
    )
      for (const id of this.stateReaders()) {
        const root = this.recordRoots.get(id);
        if (root && currentRoots.has(root)) affectedRoots.add(root);
      }
    // ADR-286 R8: data definitions are document entries — their step redraws what reads them
    // (no store subscription after the fact): a collection's schema · rows → the lists bound to it
    // (and to a collection whose reference field reads it); a shared view (ADR-284) → the lists
    // reading it, whose binding did not change; a project variable → every `{{ }}` reader and every
    // binding whose key or view reads a variable.
    for (const root of this.dataReaderRoots([
      ...result.changedIds,
      ...result.removedIds,
    ]))
      if (currentRoots.has(root)) affectedRoots.add(root);
    // ADR-286: the site's language is every page root's locale and the Canvas's date · number
    // formats — a change redraws every root (a rare edit).
    if (
      this.resolvedSiteLocale !== null &&
      result.changedIds.has(this.runtime.graph.projectId) &&
      this.siteLocale() !== this.resolvedSiteLocale
    )
      for (const root of currentRoots) affectedRoots.add(root);
    let visits = 0;
    let resolverVisits = 0;
    const roots: ConsumePlan["roots"][number][] = [];
    for (const rootId of affectedRoots) {
      const previous = this.rootMembers.get(rootId) ?? new Set<string>();
      // A node structure edit stays within its affected parents' subtrees. Definitions,
      // variables, row projections and page/root changes keep their wider resolver scope.
      const nodeStructure =
        !structureChanged &&
        result.impact.structural &&
        [...result.changedIds].every(
          (id) => this.runtime.graph.getEntry(id)?.kind === "node",
        ) &&
        result.forward.every(
          (op) => op.kind === "put" || op.kind === "remove",
        ) &&
        [...result.removedIds].every((id) =>
          result.inverse.some(
            (op) =>
              op.kind === "put" &&
              op.entry.id === id &&
              op.entry.kind === "node",
          ),
        );
      const candidates = new Set<string>();
      const tableOf = new Map<string, string | undefined>();
      if (nodeStructure)
        for (const sourceId of result.impact.affectedParents)
          for (const id of this.sourceInstances.get(sourceId) ?? []) {
            if (this.recordRoots.get(id) !== rootId) continue;
            // A parent inside a repeated row (a node added to a Table's Row template cell — ADR-310)
            // is resolved by its collection owner: the row key is not an authored position.
            let region = this.records.get(id);
            while (region?.id.includes(CATALOG_ROW_SEPARATOR))
              region = this.records.get(region.parentId);
            // (ADR-315 Phase 5 증분 5e — a bound Table's body rows decide its own record too (its
            //  expandable rows' `treeColumn` · open rows · a detail row's span): its region.
            //  2026-11-29: so does every parent the Table's projection reads (`tableReading`) —
            //  the Table projects its Columns onto its header, rows and cells; a Column · a Cell
            //  resolved as a region of its own had no other Column: a node put in the last Column
            //  left it the first place, in a cell left it without its Column key, and the
            //  selection column lost its pin. A frame in a body cell is its own region.)
            const table = region && this.tableReading(region.id, tableOf);
            if (table) region = this.records.get(table);
            if (region) candidates.add(region.id);
          }
      const regions = this.outermostRegions(candidates);
      if (regions.length) {
        let resolved = this.resolveRegions(
          rootId,
          regions,
          () => resolverVisits++,
        );
        // (— but for the selection checkbox in or out of a frame right in a Cell · a Column: the
        //  cell is its Table's selection part, or one no more — that Table resolves again.
        //  Read on the records just resolved, `selectionPartChanged`.)
        const widened = regions.map((id) =>
          this.selectionPartChanged(id, resolved.lookup)
            ? (this.tableAbove(id, tableOf) ?? id)
            : id,
        );
        if (widened.some((id, index) => id !== regions[index]))
          resolved = this.resolveRegions(
            rootId,
            this.outermostRegions(new Set(widened)),
            () => resolverVisits++,
          );
        const { before, next, lookup } = resolved;
        // ADR-257: a structure change inside a Table (a column added · removed · moved, the
        // selection checkbox placed in a Column) re-derives its header row's and Rows' tracks
        // outside the changed region.
        // (A row flattened in its own region read the header before this command's other regions
        // — derive it again against the whole result.)
        for (const record of [...next.values()])
          for (const dependent of catalogTableTrackDependents(
            record,
            lookup,
            this.typeOf,
          )) {
            const { derivedProps: _previous, ...rest } = dependent;
            const derivedProps = this.derivedOf(
              rest as CatalogConsumerNode,
              lookup,
            );
            next.set(dependent.id, {
              ...rest,
              ...(derivedProps ? { derivedProps } : {}),
            } as CatalogConsumerNode);
          }
        // (A Tree row whose child rows changed: the row drawn after its subtree joins the last
        //  of them or parts from it — outside the region resolved, `catalogTreeRowAfter`. One
        //  row per region. 리뷰 2026-12-24: a selected child duplicated · removed · moved · hidden
        //  left the next row's corners as they were.)
        for (const id of new Set(widened)) {
          const region = next.get(id) ?? lookup(id);
          const after =
            region && catalogTreeRowAfter(region, lookup, this.typeOf);
          const current = after && (next.get(after.id) ?? lookup(after.id));
          if (!current) continue;
          const { derivedProps: _previous, ...rest } = current;
          const derivedProps = this.derivedOf(
            rest as CatalogConsumerNode,
            lookup,
          );
          next.set(current.id, {
            ...rest,
            ...(derivedProps ? { derivedProps } : {}),
          } as CatalogConsumerNode);
        }
        this.deriveCascaderScreens(next, lookup);
        this.derivePresenceOutside(next, lookup);
        // (ADR-259 Phase 2: a prefix put in or taken out of a field's control Group makes its
        // Input a box part or a plain part again — its layout input changes with it; a NumberField
        // stepper shown or hidden changes the Input's end padding. An icon put in, taken out
        // of or shown by a condition in a ListBox item gives or takes the item's grid and the
        // column of what else it holds.)
        const placed = (
          record: CatalogConsumerNode,
          get: (key: string) => CatalogConsumerNode | undefined,
        ) =>
          catalogFieldBoxOfInput(record, get, this.typeOf)
            ? `box:${catalogFieldBoxInputEnd(record, get, this.typeOf) ?? "own"}:${catalogFieldBoxInputStart(record, get, this.typeOf) ?? 0}`
            : catalogInItemTextColumn(record, get, this.typeOf)
              ? "text column"
              : catalogItemIconGrid(record, get, this.typeOf)
                ? "icon grid"
                : "plain";
        const updates = [...next]
          .filter(([id, record]) => {
            const old = this.records.get(id);
            return (
              !old ||
              !sameRecord(old, record) ||
              placed(old, (key) => this.records.get(key)) !==
                placed(record, lookup)
            );
          })
          .map(([id, record]) => this.planRecord(id, record, rootId, lookup));
        visits += updates.length;
        roots.push({
          rootId,
          removed: [...before].filter((id) => !next.has(id)),
          updates,
        });
        continue;
      }
      const next = currentRoots.has(rootId)
        ? this.flatten(rootId)
        : new Map<string, CatalogConsumerNode>();
      visits += next.size;
      resolverVisits += next.size;
      roots.push({
        rootId,
        removed: [...previous].filter((id) => !next.has(id)),
        // The root's next records are the lookup (a derived value reads its new neighbors).
        updates: [...next].map(([id, record]) =>
          this.planRecord(id, record, rootId, (key) => next.get(key)),
        ),
        members: new Set(next.keys()),
      });
    }
    const nextRootIds = structureChanged ? [...currentRoots] : undefined;
    return {
      result,
      roots,
      nextRootIds,
      rootChildren: nextRootIds?.map((id) =>
        identity(
          resolveCatalogNode(
            this.runtime.graph,
            id,
            this.state,
            // (ADR-307: a root record's identity is its own — a staged root is not resolved in
            // full to name it.)
            this.stagedLoad ? { include: () => false } : undefined,
            this.breakpoint,
            this.colorMode,
            this.resolveRows,
            this.tableState,
            this.rowSampleBasis(),
            this.rowWindow,
            this.dialogProjection,
            this.keepHidden,
          ),
        ),
      ),
      computeLayout: affectedRoots.size > 0,
      metrics: {
        revision: result.revision,
        changedIds: [...result.changedIds],
        removedIds: [...result.removedIds],
        affectedRootIds: [...affectedRoots],
        layoutInputVisits: visits,
        resolverVisits,
        resolverIncludeChecks: 0,
        affectedInstanceCount: visits,
        traversedWholeInputGraph:
          this.records.size > 0 &&
          (visits >= this.records.size || resolverVisits >= this.records.size),
      },
    };
  }

  /**
   * The parts inside a record with state rows inherit what the rows write (`catalogStateInherited`)
   * without their own record changing: they are sent to the engine and the consumer again.
   */
  private sendStateParts(ownerId: string, notices: Notice[]): void {
    const owner = this.records.get(ownerId);
    if (!owner) return;
    for (const part of textInheritors(owner, (id) => this.records.get(id))) {
      this.layout.updateNodeStyle(part.id, this.styleFor(part));
      if (!notices.some((notice) => notice.id === part.id))
        notices.push({ id: part.id, record: part });
    }
  }
  /** Apply a computed plan in full (maps and layout tree — no consumer code). Journaled. */
  private apply(plan: ConsumePlan): Notice[] {
    const notices: Notice[] = [];
    for (const { rootId, removed, updates, members } of plan.roots) {
      for (const id of removed) this.applyRemoval(id, rootId, notices);
      // (Read before the records are replaced — rows taken away reach the parts too.)
      const stateOwners = updates.filter(
        (update) =>
          update.record.stateVisual || this.records.get(update.id)?.stateVisual,
      );
      for (const update of updates) this.applyRecord(update, notices);
      for (const owner of stateOwners) this.sendStateParts(owner.id, notices);
      if (members) {
        this.keep(this.rootMembers, rootId);
        if (members.size) this.rootMembers.set(rootId, new Set(members));
        else this.rootMembers.delete(rootId);
      } else {
        const current = this.rootMembers.get(rootId);
        if (current) {
          for (const id of removed) {
            const had = current.delete(id);
            if (had) this.undoLog?.push(() => current.add(id));
          }
          for (const { id } of updates) {
            if (current.has(id)) continue;
            current.add(id);
            this.undoLog?.push(() => current.delete(id));
          }
        }
      }
    }
    this.applyOrders();
    if (plan.nextRootIds) {
      const previous = [...this.rootIds];
      this.undoLog?.push(() => {
        this.rootIds.clear();
        for (const id of previous) this.rootIds.add(id);
      });
      this.rootIds.clear();
      for (const id of plan.nextRootIds) this.rootIds.add(id);
      this.layoutTouched = true;
      this.layout.updateChildren("catalog:root", [...plan.rootChildren!]);
      // A project/page edit can change the page container (`pageLayout`) itself.
      if (this.pageFrames)
        this.layout.updateNodeStyle("catalog:root", this.rootStyle());
    }
    if (plan.computeLayout)
      this.settleLayout(
        plan.roots.flatMap(({ updates }) => updates.map((update) => update.id)),
        notices,
        // (Another root set · no root named: every list settles.)
        plan.nextRootIds || !plan.roots.length
          ? undefined
          : plan.roots.map(({ rootId }) => rootId),
      );
    this.currentMetrics = {
      ...plan.metrics,
      canvasInputUpdates: 0,
      domInputUpdates: 0,
    };
    return notices;
  }
  /**
   * One layout pass over the applied records (`updated`), then the height-for-width remeasure.
   * `roots` = the roots the step changed (their collapsing lists settle again — `inRoots`); absent
   * = every root.
   */
  private settleLayout(
    updated: readonly string[],
    notices: Notice[],
    roots?: readonly NodeId[],
  ): void {
    const parentRects = this.parentRectsOf(updated);
    this.layoutTouched = true;
    this.layout.computeLayout(this.viewport.width, this.viewport.height);
    this.rewrap(this.rewrapScope(updated, parentRects));
    for (const id of [
      ...this.settleTagRows(roots),
      ...this.settleListsInOverlays(roots),
      ...this.settleRowRemainders(),
    ]) {
      const record = this.records.get(id);
      if (record) notices.push({ id, record });
    }
  }
  /** Notify after the step is published. Every subscriber is called; errors are returned. */
  private deliver(plan: ConsumePlan, notices: readonly Notice[]): unknown[] {
    const errors: unknown[] = [];
    let canvas = 0;
    let dom = 0;
    for (const { id, record } of notices) {
      for (const callback of [...(this.canvasListeners.get(id) ?? [])]) {
        canvas++;
        try {
          callback(record);
        } catch (error) {
          errors.push(error);
        }
      }
      for (const callback of [...(this.domListeners.get(id) ?? [])]) {
        dom++;
        try {
          callback(record);
        } catch (error) {
          errors.push(error);
        }
      }
    }
    this.currentMetrics = {
      ...plan.metrics,
      canvasInputUpdates: canvas,
      domInputUpdates: dom,
    };
    if (process.env.NODE_ENV === "development") {
      docCounters.rootResolverVisits += plan.metrics.resolverVisits;
      docCounters.rootLayoutInputVisits += plan.metrics.layoutInputVisits;
      if (plan.metrics.traversedWholeInputGraph)
        docCounters.rootWholeGraphSteps += 1;
      docCounters.deliverNotices += notices.length;
      docCounters.deliverCanvas += canvas;
      docCounters.deliverDom += dom;
    }
    return errors;
  }
}

/**
 * Card section sizing (`catalogCardPreviewLayout`) over its fill projection: the Rust input and the DOM both apply `fillLayout`.
 */
function withCardPreviewLayout(
  fill: Readonly<Record<string, string | number>> | undefined,
  record: CatalogConsumerNode,
): Readonly<Record<string, string | number>> | undefined {
  const preview = catalogCardPreviewLayout(record);
  return preview ? { ...fill, ...preview } : fill;
}
