import {
  catalogCommandKeywords,
  catalogCommandOwner,
} from "./commandMenu.components";
import { catalogOtpDeviceStyle } from "./otpInputLayout";
import {
  PASSWORD_VISIBILITY_SLOT,
  PasswordVisibilityButton,
  PasswordVisibilityInput,
  usePasswordGlyphName,
} from "./passwordVisibility.components";
import { OtpCodeInput } from "./otpInput.components";
import {
  CatalogCarouselAutoplayButton,
  CatalogCarouselAutoplayLabel,
  CatalogCarouselIndicators,
  CatalogCarouselPageButton,
} from "./carousel.components";
import { catalogCarouselControlOf } from "./carouselLayout";
import { TreeIssue } from "./treeIssue.components";
import { CatalogSheetTrigger } from "./sheetTrigger.components";
import { catalogHasMainSlot, catalogLandmarkOf } from "./landmarks";
import { CatalogLandmarkElement } from "./landmarks.components";
import { catalogHasDisplayedLayout } from "./layoutParticipation";
import { catalogLineCenterPaddingCss } from "./lineCenterPadding";
import { catalogRacColor } from "./colorControlParts";
import { catalogPageLayoutOf } from "./pageLayout";
import type { CatalogListPage } from "./listPage";
import { catalogForwardHandlers } from "./stateFrames.runtime";
import { lazy, Suspense } from "react";
import { timelineOwner } from "../resolution/tableTimelineSource";
import { ganttAddTaskTrigger, ganttAxisPart } from "../resolution/ganttGroup";
import { ganttViewStore } from "./ganttSlots";
import { Gantt, type GanttProps } from "../../components/Gantt";
import { catalogS2RacProps } from "../bindings/s2RacProps";
import {
  CatalogCascaderCrumbText,
  CatalogCascaderCount,
  CatalogCascaderOwnLabel,
} from "./cascader.components";
import { CascaderValue } from "../../components/Cascader";
import type { CatalogFilterBarAccess } from "./filterBarAccess";
import type { CatalogCascaderLevels } from "./cascaderLevels";
import { catalogResizableLayout } from "./resizablePanels";
import { catalogStepDomStyle } from "./stepList";
import { catalogTimelineDomStyle } from "./timeline";
import { TIMELINE_COLORS } from "../rule/timeline";
import { CatalogTokenFieldError } from "./tokenField.components";
import { catalogSkeletonText } from "./skeletonAnimation";
import {
  catalogActionBadgeLineCss,
  catalogActionBadgeNodeLayoutCss,
} from "../rule/actionBadge";
import { catalogToggleItemHelpRefs } from "../rule/toggleLayout";
import { activeComponentRulesTable } from "../designSystem/active";
import { catalogEffectiveStaticColor } from "./staticBackdrop";

import {
  SliderThumb as CatalogSliderThumb,
  SliderTrackBar as CatalogSliderTrackBar,
  SliderLabelContainer as CatalogSliderLabelContainer,
  SliderFieldInput as CatalogSliderFieldInput,
} from "../../components/RangeSlider";
import { catalogSelectBoxDescriptionHidden } from "./selectBoxPresence";
import { LinkButton } from "../../components/LinkButton";
import { LabeledValue } from "../../components/LabeledValue";
import {
  catalogPickerSelectionHidden,
  catalogPickerSelectionItem,
  PICKER_POPOVER_TYPES,
} from "./pickerSelection";
import {
  CatalogPickerValueContent,
  CatalogPickerValueTypography,
  CatalogPickerSelectionSlot,
} from "./pickerSelection.components";
import {
  PICKER_INVALID_ICON,
  pickerInvalidGlyph,
} from "../document/pickerTrigger";
import { catalogS2OverlayPlacement } from "./overlayLayout";
import { catalogCssFontFamily, DEFAULT_BASE_TYPOGRAPHY } from "./fontDefaults";
export { catalogS2OverlayPlacement } from "./overlayLayout";
import { catalogTextRunsContent } from "./textRunsDom";
import { paintAt, ruleHasPaintImage } from "../rule/rulePaintTree";
import {
  catalogIsAuthoredAbsolute,
  catalogIsAuthoredPlaced,
} from "./positioning";
import { parseColor } from "react-aria-components/ColorPicker";
import {
  CatalogSharedColorArea,
  CatalogSharedColorSlider,
} from "./sharedPicker.components";
import {
  catalogPickerControlProps,
  catalogSharedColorOf,
} from "./sharedPicker";
import {
  catalogControlledProps,
  catalogRuntimeStateOf,
  catalogOpenOwnerOf,
  catalogSelectionValue,
  CATALOG_OPEN_BODY_TYPES,
  CATALOG_OPEN_TRIGGER_TYPES,
  INPUT_VALUE,
  IS_OPEN,
  SELECTED_KEYS,
  HIDDEN_SERIES,
  VALUE,
} from "./runtimeStateProps";
import { componentTypeSet } from "../../domain/componentTraits";
import { getPrimitiveBinding } from "../bindings";
import { toRacProps } from "../outputs/toRacProps";
import { usesButtonBaseUtility } from "../resolvers/resolveComponentRule";
import { OWNER_DRAWN_PART_HOSTS } from "../resolvers/resolveDelegatedChildFontSize";
import { resolveStaticItemKey } from "../slotRoles";
import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { CatalogRowWindowMode } from "./rowWindowContext";
import {
  CATALOG_DETAIL_ROW_SUFFIX,
  CATALOG_GROUP_PLACEHOLDER_SUFFIX,
} from "./tableRowSlices";

import {
  cloneElement,
  createElement,
  useContext,
  Fragment,
  isValidElement,
  useRef,
  type CSSProperties,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";

import * as RAC from "react-aria-components";
import { catalogSideNavPart } from "./sideNav.lazy";
import {
  catalogSideNavChevronGlyphItem,
  catalogSideNavChevronItem,
  catalogSideNavRowItemOf,
  catalogSideNavTextOwner,
} from "./sideNav";

import { Heading, Label, Text } from "react-aria-components";
import { TableLoadMoreItem } from "react-aria-components/Table";

import {
  ActionButton,
  type ActionButtonProps,
} from "../../components/ActionButton";
import { Button } from "../../components/Button";

import { ContextualHelpButton } from "../../components/ContextualHelp";
import { InlineAlertIcon } from "../../components/InlineAlertIcon";
import { catalogInlineAlertIcon } from "../document/inlineAlertIcon";
import { CatalogImageBox } from "./imageBox.components";
import { CatalogImageCoordinator } from "./imageCoordinator.components";

import { Group } from "../../components/Group";

import { Icon } from "../../components/Icon";
import { Illustration } from "../../components/Illustration";
import { MeterValue } from "../../components/MeterValue";
import { ProgressBarValue } from "../../components/ProgressBarValue";
import { catalogPickerSpinner } from "./pickerSpinner";

import { Slot } from "../../components/Slot";

import { isBodyType } from "../../domain/predicates";
import { containerTypeSet } from "../../domain/componentTraits";
import {
  CATALOG_COLOR_CHECKER_CSS,
  CATALOG_COLOR_CONTROL_OUTLINE,
  CATALOG_COLOR_CONTROL_OUTLINE_CSS,
  CATALOG_COLOR_SWATCH_BORDER_CSS,
  CATALOG_COLOR_SWATCH_CHECKER_CSS,
  CATALOG_COLOR_SWATCH_SLASH,
  getIconData,
  ruleLengthCss,
  tokenToCSSVar,
  type TokenRef,
} from "@composition/rendering";
import { CatalogColorHandle } from "./colorHandleDom.runtime";
import {
  CATALOG_FIELD_BOX_CLASS,
  CATALOG_PREFIX_UNNAMED_FIELDS,
  catalogFieldBoxInputDomStyle,
  catalogFieldBox,
  CATALOG_FIELD_ERROR_ICON,
  catalogFieldBoxStyle,
  catalogFieldBoxDeviceLengths,
  catalogIsFieldPrefix,
  catalogTextEntryHugs,
} from "./fieldPrefix";
import {
  catalogItemTrailingIcon,
  catalogLinkOutCardEndInset,
  catalogItemLinkProps,
  catalogLinkOutGlyph,
  catalogLinkOutPaddingRight,
  IMAGE_ELEMENT_PROP_CONTRACTS,
  RULE_TYPE_PROP_CONTRACTS,
} from "../document/itemLinks";

import { catalogTokenValue } from "../document/themedToken";
import { catalogPartConditionProps } from "../document/derivedVariantProps";
import { catalogFrameElementType } from "../document/frameElementType";
import { catalogTextElementType } from "../document/textElementType";
import { CatalogMainFrame, CatalogPageBody } from "./pageMain.components";
import { CatalogScrollArea } from "./scrollArea.components";

import type { DefinitionId, StateName, TokenId } from "../document/types";

import {
  CATALOG_COLOR_WHEEL_TRACK,
  catalogColorWheelDiameter,
} from "../resolvers/resolveCatalogRuleCanvasBox";
import {
  catalogResolvedTokenRef,
  copyResolvedTokenRefs,
  withResolvedTokenRefs,
  type CatalogRowWindowKeys,
} from "../resolution/resolver";

import {
  CATALOG_AUTHORED_PAINT_KEYS,
  CATALOG_RADIUS_CSS,
  CATALOG_SIDE_WIDTH_KEYS,
  catalogAuthoredDomStyle,
  catalogAuthoredPaintCss,
  catalogVisualWithBackground,
  isTypedCatalogColor,
} from "./authoredStyle";

import {
  CATALOG_BINDING_VISUAL_KEYS,
  catalogBoxModel,
  catalogGlyphBoxSize,
  catalogGlyphSize,
  catalogTextMetrics,
  type CatalogLength,
} from "./boxModel";

import {
  catalogCalendarMonthPickerFormat,
  catalogCalendarVisibleYears,
  catalogChildOrder,
} from "./calendarModel";

import {
  CatalogCalendarPickerContext,
  type CatalogCalendarPickerAria,
} from "./calendarPickerContext";

import {
  CATALOG_COLOR_CONTROL_TYPES,
  catalogColorControlProps,
  catalogColorKey,
  type CatalogColorControlType,
} from "./colorControlGradient";

import {
  CATALOG_NOWRAP_TEXT_BINDINGS,
  CATALOG_ROW_SEPARATOR,
  CATALOG_INHERITED_TEXT_KEYS,
  CATALOG_TEXT_STYLE_CONTAINERS,
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "./compositionRoot";

import { catalogIsEmptyState } from "../nesting/nestingRules";
import {
  catalogActionBarSpaceCss,
  catalogLinkedActionBarOf,
  catalogSelectionCountOf,
} from "./actionBarContainer";
import { CatalogActionBarHost } from "./actionBarHost.components";
import type { CatalogGroupKeys } from "./groupSelection";
import {
  CATALOG_DATE_INPUT_NODE_FIELDS,
  CATALOG_DELEGATED_DOM,
  CATALOG_INPUT_NODE_FIELDS,
  catalogCollectionSelectedKeys,
  catalogLoadMoreItem,
  catalogLoadStateRenderer,
  catalogDomPartParent,
  catalogOwnerDrawnPart,
  catalogPartField,
  catalogToggleIndicatorElement,
  catalogTypeName,
} from "./delegatedDom";

import { CatalogNavLink } from "./navRoute.components";
import { CatalogPreviewTriggerTarget } from "./previewTriggerTarget.components";
import {
  DELEGATING_INTERNAL_RENDERERS,
  DELEGATING_RAC_RENDERERS,
  INTERNAL_RENDERERS,
} from "./domRegistry";

import { catalogAspectRatio, catalogLayoutCss } from "./fillLayout";

import { resolveAssetUrl } from "../../utils/assetRef";

import {
  catalogAuthoredLayout,
  catalogAuthoredVisual,
  catalogDerivedRestVisual,
  catalogDerivedInlineVisual,
  catalogTakesDerivedVariant,
  catalogHasAuthoredColor,
  catalogHasAuthoredVisual,
  catalogHasExplicitVisual,
  catalogHasExplicitVisualAt,
} from "./libraryVisual";
import {
  catalogFieldLabelPartsHidden,
  catalogFieldLabelRowAbsent,
  catalogPickerTimeAbsent,
  catalogSelectionCheckboxHidden,
  catalogCollectionSeparatorHidden,
  catalogPaginationPartHidden,
  catalogColumnMenuIconHidden,
  catalogItemHasSelectionMark,
} from "./presence";
import {
  catalogGroupSelection,
  catalogSelectionGroupOf,
} from "./groupSelection";
import { catalogPickerMenuWidth } from "./pickerMenuWidth";
import { catalogLayoutTokenCss, catalogNodeTokenCss } from "./nodeTokenCss";
import { catalogContainerCss } from "./containerLayer";
import {
  catalogDeviceControlCss,
  catalogDeviceLayoutCss,
  catalogDeviceTrackCss,
  catalogDeviceGlyphSize,
  catalogDeviceRowsHeightCss,
  catalogDeviceScaledCss,
  catalogDeviceTypographyCss,
  catalogFieldButtonSquareCss,
} from "./deviceTypography";
import { INHERITED_LINE, INHERITED_SIZE } from "./headingFont";
import {
  useCatalogDeviceTokenPx,
  useCatalogDeviceUnit,
} from "./deviceUnit.runtime";
import type { CatalogTableDeviceColumns } from "./virtualListLayout";

import {
  CATALOG_SLIDER_THICK_TRACK,
  catalogAbsentByValue,
  catalogActionButtonPartAbsent,
  catalogAccordionOf,
  catalogCalendarNavButton,
  catalogCalendarNavButtonGlyph,
  catalogColumnMenuContent,
  catalogColumnSortContent,
  catalogTableAuthoredSortShown,
  catalogTableTreeColumn,
  catalogColumnSortsInline,
  catalogContextualHelpOfTrigger,
  catalogIllustrationInDropZone,
  catalogDisclosureOfHeading,
  catalogDisclosureOfTrigger,
  catalogDisclosureOfTriggerPart,
  catalogFieldHintShown,
  catalogItemLabels,
  catalogTableRowOfCellContent,
  catalogItemRemoveGlyphItem,
  catalogProgressFillOwner,
  catalogProgressValueHidden,
  catalogDismissibleDialogOf,
  catalogStateConditions,
  catalogStateOwner,
  catalogStateValue,
  catalogStepperHidden,
  catalogTreeChevronButtonItem,
  catalogTreeChevronBox,
  catalogTreeChevronLevel,
  catalogTreeChevronGlyphItem,
  catalogToggleButtonGlyphOwner,
  catalogEditableCell,
  catalogCardViewOf,
  FIELD_HINT_OWNERS,
} from "./presence";

import {
  catalogDomSlot,
  racSlotProps,
  type RacSlotResolution,
} from "./racSlot";

import { RacSlotScope } from "./racSlotScope";

import {
  catalogMenuItemUnavailable,
  catalogUnavailableGlyphDomId,
  catalogUnavailableGlyphItem,
  catalogUnavailableGlyphOf,
} from "./unavailableMenuItem";

import {
  CatalogAlertGlyph,
  CatalogMoreActionsName,
  CatalogUnavailableGlyph,
} from "./unavailableMenuItem.components";
import { catalogMoreActionsTrigger } from "./actionMenu";
import { catalogAlertDialogGlyph } from "./alertDialog";

import {
  catalogValueRowKey,
  catalogValueTemplateOwner,
} from "./selectValueTemplate";

import {
  CatalogSelectValueRowGate,
  CatalogSelectValueShape,
} from "./selectValueTemplate.components";

import {
  catalogValueGate,
  catalogStateChildren,
  type CatalogDomStateCondition,
} from "./stateFrames";

import { type CatalogStateStyles } from "./stateStyles";

import {
  catalogColumnChildren,
  catalogResizableTracks,
  CatalogColumnMenuButton,
  CatalogSortIndicator,
} from "./tableOperationsDom";

import {
  catalogTableColumnKey,
  catalogTableResizable,
  catalogTableSortedRows,
  catalogTableSortOf,
  type CatalogTableSort,
} from "./tableSort";
import { catalogTableColumnRoles } from "./tableColumnRoles";
import type {
  CatalogColumnFilterView,
  CatalogColumnMenuItem,
  CatalogColumnMenuItemId,
} from "./tableColumnMenu";
import type { CatalogTableColumnFilter } from "./tableState";
import {
  CATALOG_COLUMN_MENU_PROP,
  CATALOG_COLUMN_PINNED_AT_PROP,
  CATALOG_COLUMN_PINNED_PROP,
  catalogTableExpandedKeys,
} from "../resolution/tableColumns";

import {
  CATALOG_DRAG_COLUMN_WIDTH,
  CATALOG_PINNED_ROW_PROP,
  CATALOG_ROW_PINNABLE_PROP,
  CATALOG_TABLE_PINNED_COLUMNS_PROP,
  CATALOG_TABLE_PINNED_ROWS_PROP,
  catalogCellSpan,
  catalogRowStriped,
  catalogTableSelectionColumn,
  catalogTableRowTracks,
  catalogTableSelectionPartHidden,
  catalogTrackTableOf,
  CATALOG_SELECTION_COLUMN_VAR,
  CATALOG_SELECTION_COLUMN_WIDTH,
} from "./tableTracks";
import {
  CATALOG_CELL_LINE_PROP,
  catalogCellLineWidth,
  catalogGanttListHeaderLineCss,
  CATALOG_CELL_COLUMN_PROP,
  CATALOG_CELL_EDITED_PROP,
  CATALOG_CELL_ROW_EDIT_PROP,
  CATALOG_CELL_ROW_EDIT_NOTE_PROP,
  isCatalogRowEditStatus,
  CATALOG_ROW_EDIT_PROP,
  catalogGanttLineCss,
} from "./tableCellMerge";
import { catalogCellStripe } from "./tableStripes";
import { CATALOG_TREE_ISSUE_PROP } from "./tableTreeCell";
import type { CatalogCellWrite } from "./tableCellSelection";
import type { CatalogTableCellsWrite } from "./catalogTableController";
import {
  CATALOG_COLUMN_PLACE_PROP,
  resolveTableColumnKey,
} from "../../collections/resolveCollectionItems";

import {
  CatalogAutocomplete,
  CatalogCalendarCell,
  CatalogCalendarHeaderCell,
  CatalogCalendarHeading,
  CatalogDateSegment,
} from "./domBinding.components";
import { BUTTON_FORM_FOCUS_ACCEPTS } from "../bindings/Button.binding";
import {
  catalogRacOwnsText,
  catalogValueKeysIn,
  catalogValueOwner,
  type CatalogValueTemplate,
} from "./valueBindings";
import { TableMenuOrigins } from "./tableMenuOrigin.components";
import { tableMenuKinds } from "../document/tableActionOrigins";
import { catalogOwnedPartSource } from "../document/originFork";
import { openedGanttEditor, isGanttEditor } from "./ganttDialogSurface";
import { CATALOG_SKELETON_INERT } from "./skeletonContext";

import {
  CATALOG_SKELETON_DOT_ATTR,
  CATALOG_SKELETON_LOOK_ATTR,
  CATALOG_SKELETON_LOOK_OF,
} from "../rule/skeletonLook";
import { catalogSkeletonRef } from "./skeletonAnimation";

import { loadColumnFilter, loadedColumnFilter } from "./columnFilterLoader";
import { catalogRacSlotConsumer } from "./racSlot";

import { catalogHasAuthoredProp } from "./libraryVisual";
import { CATALOG_LOCAL_SLOT_CONTEXTS } from "../racSlotContract";
import { mergeProps } from "react-aria/mergeProps";
import { mergeRefs } from "react-aria/mergeRefs";
import type { Ref } from "react";
import { COLLECTION_DRAG_DROP_EVENTS } from "../../interactions/concepts/collectionDragDrop";
import { resolveTriggers } from "../../interactions/capabilityRegistry";
import {
  CATALOG_DRAG_TYPE,
  catalogCollectionDragState,
} from "./collectionDragState";
import { catalogGroupItems, catalogItemKey } from "./groupSelection";
import { catalogVirtualGridOptions } from "./virtualGrid";

import { CATALOG_LABEL_NODE_FIELDS } from "./delegatedDom";
import { catalogShowWhenGate } from "./stateFrames";
import { withCatalogStateStyles } from "./stateStyles";
import {
  CatalogInheritedContext,
  catalogHostInherited,
  catalogInheritedFlags,
  catalogInheritedTakes,
  CATALOG_SKELETON_DISABLED_TYPES,
  catalogMergeInherited,
  type CatalogInheritedValues,
} from "./inheritedProps";
import { catalogProviderValues } from "./providerContexts";
import { catalogBoundValues, catalogRenderValue } from "./valueBindings";
import {
  CalendarMonthOffset,
  CalendarWeekday,
  DateSegmentPart,
  CalendarCellDate,
} from "./domBinding.base";
export {
  CalendarMonthOffset,
  CalendarWeekday,
  DateSegmentPart,
  CalendarCellDate,
} from "./domBinding.base";

/**
 * ADR-248 DOM binding: resolved catalog inputs → RAC / shared components with the same resolved
 * values the Canvas binding paints. Product-path code (Phase 3 test entry assembles it; Phase 4
 * cutover uses it as is). D1 stays with RAC: bindings pick the component and pass ARIA-relevant
 * props only; visual values come from the resolved node, never from a per-type stylesheet here.
 */
/**
 * A running Preview's per-record behavior (ADR-248 4e-6): the interaction rules' event handlers
 * and the prop overrides capabilities write (runtime state, never the document).
 */
const GanttSlotsController = lazy(() => import("./ganttNavigation.components"));
const GanttAddTaskPart = lazy(() =>
  import("./ganttNavigation.components").then((module) => ({
    default: module.GanttAddTaskPart,
  })),
);
const GanttTreeRow = lazy(() => import("./ganttTreeRow.components"));
const TableTimelineColumn = lazy(
  () => import("./tableTimelineColumn.components"),
);

/**
 * The slot a record's RAC part asks its context for: a connected Pagination's page button its
 * page's (`page-<key>` — the resolver's `_paginationSlot`, ADR-335), else the authored `slot`.
 */
function catalogRecordSlot(node: {
  readonly props: Readonly<Record<string, unknown>>;
}): unknown {
  return node.props._paginationSlot ?? node.props.slot;
}

export interface CatalogDomRuntime {
  readonly schedule?: import("./scheduleEditing").ScheduleSession;
  /** Moves when the record's handlers or override change (the node renders again). */
  revisionOf(id: string): number;
  handlersOf(
    id: string,
  ): Readonly<Record<string, (...args: unknown[]) => void>>;
  /** Prop patch of a record (`style` merges into its computed style). */
  overrideOf(id: string): Readonly<Record<string, unknown>> | undefined;
  /**
   * A component's own state change (a Disclosure or Tree expanded by the user) as a runtime prop
   * of the record — the same values a capability writes, never the document (ADR-250).
   */
  setRuntimeProps?(id: string, patch: Readonly<Record<string, unknown>>): void;
  /**
   * ADR-315 Phase 2 — a Table's header press: the Column RAC named (its RAC key) and whether the
   * press adds to the sort (Shift held). The session turns the Column's direction and keeps the
   * list; RAC is told the first sort back (`sortDescriptor`).
   */
  pressTableSort?(tableId: string, column: string, add: boolean): void;
  /**
   * ADR-315 Phase 5 — the group rows RAC opened · closed (its `onExpandedChange` — their row keys):
   * the Table's state (`expandedKeys`); the rows are read again.
   */
  expandTableRows?(tableId: string, keys: readonly string[]): void;
  /**
   * ADR-315 Phase 5 증분 5f — a viewer's pin from a row's menu: the row (its key) to the top, the
   * bottom, or back among the rows (`none`) — the Table's state (`pinnedRows`).
   */
  pinTableRow?(
    tableId: string,
    rowKey: string,
    side: "top" | "bottom" | "none",
  ): void;
  /**
   * S2 체크리스트 §9.3 — an S2 `EditableCell`'s save: the submitted fields (by name — the column
   * keys) onto its drawn row's item (the session's `useListData.update`).
   */
  editTableRow?(
    rowId: string,
    values: Readonly<Record<string, unknown>>,
  ): number | undefined;
  /**
   * ADR-315 Phase 6 — a cell range of a Table its viewers select cells in, as tab-separated text:
   * its rows (keys, in the order shown) by its Columns (keys) — the rows' data (breakdown §5.6).
   */
  tableCellText?(
    tableId: string,
    rows: readonly string[],
    columns: readonly string[],
  ): string;
  /**
   * ADR-317 — a Table 「Paste」's cells written at once (a paste · a cut · a clear — the session's
   * several-cell write, `CatalogTableController.editTableCells`).
   */
  editTableCells?(
    tableId: string,
    cells: readonly CatalogCellWrite[],
  ): CatalogTableCellsWrite;
  /** ADR-317 Phase 3 — the rows' values by the Columns (what a fill copies — the rows' data). */
  tableCellValues?(
    tableId: string,
    rows: readonly string[],
    columns: readonly string[],
  ): readonly (readonly unknown[])[];
  /**
   * ADR-315 Phase 4 — the widths RAC's column resize left (its `onResizeEnd` — RAC keys, px): the
   * Table's state (`columnWidths`), remembered with it.
   */
  resizeTableColumns?(
    tableId: string,
    widths: Readonly<Record<string, number>>,
  ): void;
  /**
   * ADR-315 Phase 4 — a drawn Column's menu (S2 `ColumnWithMenu`): its items as the Table's state
   * is now, and an item pressed — the session's (`tableColumnMenu.ts`); RAC's resize stays here.
   */
  tableColumnMenu?(
    tableId: string,
    racKey: string,
  ): readonly CatalogColumnMenuItem[];
  runTableColumnMenu?(
    tableId: string,
    racKey: string,
    id: CatalogColumnMenuItemId,
  ): void;
  /**
   * ADR-315 Phase 4 증분 5 — a header drag: may the Column `fromKey` drop on `toKey` (RAC keys),
   * and with `apply` the drop — the session's (`catalogColumnDropPatch`).
   */
  dropTableColumn?(
    tableId: string,
    fromKey: string,
    toKey: string,
    apply: boolean,
  ): boolean;
  /**
   * ADR-315 Phase 4 증분 4c — a drawn Column's filter dialog (its comparisons, filter now and
   * candidate values) and its write — the session's (`tableColumnMenu.ts`).
   */
  tableColumnFilter?(
    tableId: string,
    racKey: string,
  ): CatalogColumnFilterView | undefined;
  setTableColumnFilter?(
    tableId: string,
    racKey: string,
    condition: CatalogTableColumnFilter["condition"] | undefined,
  ): void;
  /** ADR-315 Phase 4 — a Table's state widths by RAC key: where a Column's resize starts. */
  tableColumnWidths?(
    tableId: string,
  ): Readonly<Record<string, number>> | undefined;
  /** `useAsyncList.loadMore()` — a bound collection's end loads the next page (the session's). */
  loadMore?(collectionId: string): void;
  /**
   * ADR-310 Decision 10 「더 보기」 — a bound list's end shows more: its display window grows over
   * the rows already loaded (`moreLoaded`), else the next page loads, then the window grows.
   */
  showMore?(collectionId: string, ownerId: string, moreLoaded: boolean): void;
  /**
   * A windowed Table's rows `[first, last]` of `total` are drawn without records — its window moves
   * to hold them (`CatalogPreviewSession.showRows`).
   */
  showRows?(owner: string, first: number, last: number, total: number): void;
  /** ADR-310 「더 보기」 — loaded rows past the list's display window (`CatalogPreviewSession.moreLoaded`). */
  moreLoaded?(collectionId: string, ownerId: string): boolean;
  /** ADR-310 Decision 11 — a collection's load (a run's own load-more spinner). */
  loadingOf?(collectionId: string): string | undefined;
  /** ADR-335 — a Pagination record's page (its list's — `CatalogPreviewInteractions`). */
  paginationPage?(recordId: string): CatalogListPage | undefined;
  /** ADR-335 — a Pagination's slot press: its list steps or shows a page (the session's). */
  paginate?(recordId: string, to: number | "previous" | "next"): void;
  /** Whether a collection pages (its endpoint gives a cursor) — only those end in a load-more item. */
  pages?(collectionId: string): boolean;
  /**
   * `inputValue={list.filterText} onInputChange={list.setFilterText}` — the collection a record's
   * text filters on the server (a ComboBox · an Autocomplete's list), and the text's load.
   */
  serverFilterOf?(recordId: string): string | undefined;
  /** ADR-320 Phase 3 — a running filter bar's scope (`CatalogPreviewInteractions.filterBarAccess`). */
  filterBarAccess?(recordId: string): CatalogFilterBarAccess | undefined;
  /** ADR-322 Phase 6 — a Cascader's levels loaded one by one (`CatalogPreviewInteractions.cascaderLevels`). */
  cascaderLevels?(recordId: string): CatalogCascaderLevels | undefined;
  setFilterText?(collectionId: string, filterText: string): void;
  subscribe(id: string, notify: () => void): () => void;
}

export interface CatalogDomContext {
  fieldOf?: import("./delegatedDom.runtime").DelegatedDomInput["fieldOf"];
  /** Undefined delegates to the enclosing owner. Null hides this part. */
  controlPart?: (
    node: CatalogConsumerNode,
    element: ReactElement,
  ) => ReactElement | null | undefined;
  slotMode?: "edit" | "page";
  /** The Preview's runtime (rules and capability overrides); absent = a static render. */
  runtime?: CatalogDomRuntime;
  /** Observation hook: called once per node binding render (initial mount and each delta). */
  onNodeRender?: (id: string) => void;
}

/** Bindings of the repeat templates RAC draws per day · date · segment (Decision 13). */
const REPEAT_TEMPLATE_BINDINGS: ReadonlySet<string> = new Set([
  "calendarcell",
  "calendarheadercell",
  "datesegment",
]);

/**
 * The child element of a repeat template (Decision 13 — a grid's cell · weekday cell, a DateInput's
 * segment): a child is its node's `CatalogDomNode` element, so it is found by the node's binding
 * (G5 example 15 — an element-type match never saw it, and RAC drew its plain cells).
 */
export function repeatTemplatePart(
  parts: ReactElement[],
  bindingId: string,
): ReactElement | undefined {
  return parts.find((part) => {
    if (!isValidElement(part) || part.type !== CatalogDomNode) return false;
    const { root, id } = part.props as CatalogDomNodeProps;
    return root.domInputs.get(id)?.bindingId === bindingId;
  });
}

const NECESSITY_PARTS: ReadonlySet<string> = new Set([
  "necessity-space",
  "necessity-icon",
  "necessity-label",
]);
/**
 * S2 `FieldLabel` (`Field.tsx`): the NBSP and the necessity mark (asterisk · "(required)") sit in
 * one `span` (`whiteSpace: nowrap`) after the label text — drawn only when a part shows. The parts
 * stay the Label's nodes (the Canvas lays them out as the Label's inline children; the span has no
 * box, so the geometry is the same).
 */
function necessityGrouped(children: ReactElement[]): ReactElement[] {
  const record = (child: ReactElement) => {
    if (!isValidElement(child) || child.type !== CatalogDomNode) return;
    const { root, id } = child.props as CatalogDomNodeProps;
    return root.domInputs.get(id);
  };
  const parts = children.filter((child) =>
    NECESSITY_PARTS.has(String(record(child)?.props.slot ?? "")),
  );
  if (!parts.length) return children;
  const rest = children.filter((child) => !parts.includes(child));
  return parts.some((child) => !record(child)?.hidden)
    ? [
        ...rest,
        createElement(
          "span",
          { key: "necessity", style: { whiteSpace: "nowrap" } },
          ...parts,
        ),
      ]
    : rest;
}

type DomBinding = (
  node: CatalogConsumerNode,
  style: CSSProperties,
  children: ReactElement[],
  context: CatalogDomContext,
  /** The composition root drawing it (a Gantt's view store is the root's). */
  root?: CatalogCompositionRoot,
) => ReactElement;

export const textBindings = new Set([
  "text",
  "heading",
  "label",
  "description",
  "paragraph",
  "button",
  "fielderror",
  "selectvalue",
]);

const CSS_VAR = /^var\(--[a-z0-9-]+\)$/;

function cssLength(value: CatalogLength | undefined): string | undefined {
  return typeof value === "number" ? `${value}px` : value;
}

function cssColor(value: unknown, alpha = 1): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (value === "transparent") return "transparent";
  // An authored CSS color (validated by the document) is its own CSS text.
  if (alpha === 1 && typeof value === "string" && !isTypedCatalogColor(value))
    return value;
  // A theme token in CSS form (`var(--accent-subtle)`) is the document's own reference.
  if (alpha === 1 && typeof value === "string" && CSS_VAR.test(value))
    return value;
  const hex =
    value === "black" ? "#000000" : value === "white" ? "#ffffff" : value;
  if (typeof hex !== "string" || !/^#[0-9a-fA-F]{6}$/.test(hex))
    throw new Error(`CATALOG_DOM_COLOR_UNSUPPORTED:${String(value)}`);
  if (alpha === 1) return hex.toLowerCase();
  const channel = (offset: number) =>
    parseInt(hex.slice(offset, offset + 2), 16);
  return `rgba(${channel(1)}, ${channel(3)}, ${channel(5)}, ${alpha})`;
}

/** Layout fields the box model does not carry, as the Rust input reads them. */
const NODE_ITEM_LAYOUT_KEYS = [
  "contain",
  "containIntrinsicWidth",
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
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridAutoRows",
  "gridTemplateAreas",
  "maxWidth",
  "maxHeight",
];

function catalogNodeLayoutCss(node: CatalogConsumerNode): CSSProperties {
  // Only author-written keys: definition/part-rule layout reaches the DOM through the component
  // stylesheet (inlining it again double-applies, e.g. a ListBox item icon's margin).
  const authored = node.authoredLayout ?? {};
  const layout: Record<string, string> = {};
  for (const key of NODE_ITEM_LAYOUT_KEYS)
    if (authored[key] !== undefined) layout[key] = authored[key];
  // ADR-298 Phase 3 — an inset · gap longhand the document wrote as a theme token: its variable (the
  // record holds the token's px for the engine).
  catalogLayoutTokenCss(layout, authored);
  for (const key of ["maxWidth", "maxHeight"] as const)
    if (layout[key] === undefined && typeof node.sizing[key] === "number")
      layout[key] = `${node.sizing[key]}px`;
  if (
    authored.position === "absolute" ||
    authored.position === "relative" ||
    authored.position === "sticky" ||
    authored.position === "fixed"
  )
    layout.position = authored.position;
  const css = catalogLayoutCss(layout) as CSSProperties;
  if (node.fillLayout) Object.assign(css, catalogLayoutCss(node.fillLayout));
  if (catalogAspectRatio(node.visual.aspectRatio) !== undefined)
    css.aspectRatio = String(node.visual.aspectRatio);
  return css;
}

/** S2 `useVisuallyHidden` — read by a screen reader, no box. */
const VISUALLY_HIDDEN: CSSProperties = {
  border: 0,
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  height: 1,
  margin: -1,
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  width: 1,
  whiteSpace: "nowrap",
};

/**
 * ADR-295 후속 — a Table's columns that follow the device as px numbers (S2 `useScale()`: the
 * selection column 40 · 52 — `{size.table.selection-column}`, not the unit × 40 — and the drag
 * column 16 · 20): RAC's Column widths and a virtual Table's `TableLayout` take numbers.
 */
export function useCatalogTableDeviceColumns(): CatalogTableDeviceColumns {
  return {
    selection: useCatalogDeviceTokenPx(
      CATALOG_SELECTION_COLUMN_VAR,
      CATALOG_SELECTION_COLUMN_WIDTH,
    ),
    drag: CATALOG_DRAG_COLUMN_WIDTH * useCatalogDeviceUnit(),
  };
}

/**
 * ADR-295 후속 C1 — the drag column's RAC Column. Its width is a px number (RAC `ColumnSize` — the
 * resizable Table's column widths are RAC's arithmetic, `CatalogTableResizeTracks`), so it takes the
 * device unit in JS as S2 does (`useScale()` — `width={scale === 'medium' ? 16 : 20}`).
 */
function CatalogTableDragColumn(): ReactElement {
  const width = useCatalogTableDeviceColumns().drag;
  return createElement(
    RAC.Column as ElementType,
    { "data-drag-column": "", width, minWidth: width },
    createElement("span", { style: VISUALLY_HIDDEN }, "Drag"),
  );
}

/**
 * ADR-295 후속 — a resizable Table's selection Column (a Column holding `Checkbox[slot=selection]`
 * with no authored width): S2's fixed checkbox column (`TableView.tsx` — `width` · `minWidth`
 * `scale === 'medium' ? 40 : 52`). RAC's column widths are px numbers, so the device value is read
 * in JS (`{size.table.selection-column}` — not the unit × 40); without it RAC gave the column its
 * default 1fr over a 75 floor. An authored floor stays the floor (the track's clamp).
 */
function CatalogTableSelectionColumn(
  props: Record<string, unknown>,
): ReactElement {
  const width = useCatalogTableDeviceColumns().selection;
  return createElement(RAC.Column as ElementType, {
    ...props,
    width,
    minWidth: props.minWidth ?? width,
  });
}

/**
 * ADR-295 후속 — S2 / RAC Table's drag column (`allowsDragging` — the Table drags,
 * `withTableDrag`): the header's first RAC Column (S2 width 16 · 20, its name for a screen reader
 * only) and each Row's first RAC Cell holding RAC's drag `Button` (S2 `DragHandleButton` — 10 × 22,
 * shown while the row has keyboard focus, `Table.css`). Not document nodes: the Canvas keeps the
 * same first track as an empty cell.
 */
function catalogTableDragPart(lower: "tableheader" | "row"): ReactElement {
  if (lower === "tableheader")
    return createElement(CatalogTableDragColumn, {
      key: "catalog:drag-column",
    });
  return createElement(
    RAC.Cell as ElementType,
    { key: "catalog:drag-cell", "data-drag-cell": "" },
    createElement(
      RAC.Button as ElementType,
      {
        slot: "drag",
        className: "react-aria-Button catalog-drag-handle",
        style: {
          width: catalogDeviceScaledCss(10),
          height: catalogDeviceScaledCss(22),
        },
      },
      createElement(Icon, {
        "aria-hidden": true,
        iconName: "grip-vertical",
        strokeWidth: 2,
        style: { fontSize: 16, width: 16, height: 16 },
      }),
    ),
  );
}

/**
 * ADR-257: a Table's Row is a grid on the Columns' shared tracks (as `styleOf`). The header row is
 * the `tr` RAC makes inside the TableHeader (no node of its own): the TableHeader carries the
 * tracks as a variable its row reads (`Table.css` `.react-aria-TableHeader > tr`).
 */
function catalogTableTrackStyle(
  node: CatalogConsumerNode,
  resizable = false,
): CSSProperties {
  // (Phase 2: a Cell's `colSpan` takes that many of its row's tracks.)
  if (node.bindingId === "cell" && catalogCellSpan(node) > 1)
    return { gridColumn: `span ${catalogCellSpan(node)}` };
  // (ADR-295 후속: a track that follows the device — the selection column's S2 40 · touch 52 —
  //  is its CSS variable here, `_tableDeviceTracks`; the Canvas reads the px list.)
  const device = node.derivedProps?._tableDeviceTracks;
  const shared =
    typeof device === "string" ? device : node.derivedProps?._tableTracks;
  if (typeof shared !== "string") return {};
  // (ADR-295 후속: a draggable Table's first track is S2's drag column — the device-scaled 16, 20 on
  //  a touch device; the Canvas reads its desktop px from the same list.)
  const derived =
    node.derivedProps?._allowsDragging === true
      ? `${catalogDeviceScaledCss(CATALOG_DRAG_COLUMN_WIDTH)} ${shared.slice(shared.indexOf(" ") + 1)}`
      : shared;
  // (Phase 4: in a resizable Table the tracks are RAC's column widths — `tableOperationsDom`.)
  const tracks = resizable ? catalogResizableTracks(derived) : derived;
  return node.bindingId === "tableheader"
    ? ({ "--table-column-tracks": tracks } as CSSProperties)
    : { display: "grid", gridTemplateColumns: tracks };
}

/**
 * ADR-315 Phase 4 — a pinned column's Column · Cell (`catalogProjectTableColumns` marks them): where
 * it stays while the Table scrolls sideways — past the pinned columns before it, whose widths the
 * pinned Columns measure (`CatalogTablePinMeasure` → `--table-pin-start-<n>` · `--table-pin-end-<n>`).
 * `Table.css` reads `--table-pin-at` (a Table drawn without the `Virtualizer`: `position: sticky`
 * at that inset; in it RAC's `TableLayout` places the start side itself and the end side reads
 * the same variable).
 */
function catalogTablePinnedStyle(node: CatalogConsumerNode): CSSProperties {
  const side = node.props[CATALOG_COLUMN_PINNED_PROP];
  const at = node.props[CATALOG_COLUMN_PINNED_AT_PROP];
  if ((side !== "start" && side !== "end") || typeof at !== "number") return {};
  return {
    "--table-pin-at": `var(--table-pin-${side}-${at}, 0px)`,
  } as CSSProperties;
}
/**
 * ADR-315 Phase 5 증분 5f — a pinned row's · a pinnable row's Cell (`CatalogTableCell`): the last
 * Cell of a pinned row measures where the Table's pinned rows stand (`measuresRowPin`), and the
 * last Cell of a data row of a Table its viewers pin rows in (`CATALOG_ROW_PINNABLE_PROP`) holds
 * the row's menu (`rowPin` — its side now and the pin).
 */
function catalogTableRowPinProps(
  node: CatalogConsumerNode,
  domGet: (id: string) => CatalogConsumerNode | undefined,
  domType: (entry: CatalogConsumerNode) => string,
  context: CatalogDomContext,
): Record<string, unknown> {
  const row = domGet(node.parentId);
  if (!row || row.rowIndex === undefined || domType(row) !== "Row") return {};
  const mark = row.props[CATALOG_PINNED_ROW_PROP];
  const side = mark === "top" || mark === "bottom" ? mark : undefined;
  const cells = row.children.filter((id) => {
    const child = domGet(id);
    return !!child && domType(child) === "Cell";
  });
  const out: Record<string, unknown> = {};
  // (The last Cell: the first may be the selection column's — not drawn in a Table that selects
  //  by highlight, `catalogTableSelectionPartHidden`; live 2026-11-21, nothing was measured.)
  if (side && cells.at(-1) === node.id) out.measuresRowPin = true;
  const table = catalogTrackTableOf(row, domGet, domType);
  const runtime = context.runtime;
  if (
    table?.props[CATALOG_ROW_PINNABLE_PROP] === true &&
    runtime?.pinTableRow &&
    cells.at(-1) === node.id
  ) {
    const key = String(row.props.id ?? row.id);
    // (A detail row is its row's — no row of its own to pin.)
    if (key.endsWith(CATALOG_DETAIL_ROW_SUFFIX)) return out;
    out.rowPin = {
      side: side ?? "none",
      pin: (to: "top" | "bottom" | "none") =>
        runtime.pinTableRow!(table.id, key, to),
    };
  }
  return out;
}
/**
 * S2 체크리스트 §9.3 — an S2 `EditableCell` (`CatalogTableCell` → `editableCell.components.tsx`): its
 * editing Form's record (drawn in the popover) and the save onto its drawn row (`editTableRow`).
 */
function catalogEditableCellProps(
  node: CatalogConsumerNode,
  domGet: (id: string) => CatalogConsumerNode | undefined,
  domType: (entry: CatalogConsumerNode) => string,
  context: CatalogDomContext,
): Record<string, unknown> {
  const form = catalogEditableCell(node, domGet, domType);
  const runtime = context.runtime;
  if (!form) return {};
  return {
    editableCell: {
      formId: form.id,
      beginDraft: () => {
        if (!runtime?.setRuntimeProps) return;
        const records: {
          node: CatalogConsumerNode;
          before: Readonly<Record<string, unknown>>;
        }[] = [];
        const visit = (part: CatalogConsumerNode) => {
          records.push({
            node: part,
            before: runtime.overrideOf(part.id) ?? {},
          });
          for (const id of part.children) {
            const child = domGet(id);
            if (child) visit(child);
          }
        };
        visit(form);
        return () => {
          for (const { node: field, before } of records) {
            const current = runtime.overrideOf(field.id);
            if (!current) continue;
            const restore: Record<string, unknown> = {};
            for (const key of [
              "value",
              "inputValue",
              "isSelected",
              "selectedKey",
              "selectedKeys",
            ]) {
              if (!Object.is(before[key], current[key]))
                restore[key] = Object.hasOwn(before, key)
                  ? before[key]
                  : field.props[key];
            }
            if (Object.keys(restore).length)
              runtime.setRuntimeProps?.(field.id, restore);
          }
        };
      },
      onSave: (values: Readonly<Record<string, unknown>>) =>
        runtime?.editTableRow?.(node.parentId, values),
    },
  };
}
/**
 * ADR-315 Phase 6 — a Table 「Cell selection」's rows and Columns, as its cell ranges read them
 * (`CatalogCellSelectionSource.order`): every row key in the order shown — a virtual Table's window
 * keys (its rows outside the window too), else its Row records, a row's nested rows after it — and
 * the drawn Columns' keys (not the selection column). Read when used: the order is the rows' now.
 */
function catalogTableCellOrder(
  tableId: string,
  domGet: (id: string) => CatalogConsumerNode | undefined,
  domType: (entry: CatalogConsumerNode) => string,
): { rows: readonly string[]; columns: readonly string[] } {
  const table = domGet(tableId);
  const parts = (table?.children ?? []).flatMap((id) => {
    const part = domGet(id);
    return part ? [part] : [];
  });
  const header = parts.find((part) => domType(part) === "TableHeader");
  const body = parts.find((part) => domType(part) === "TableBody");
  const columns = (header?.children ?? []).flatMap((id, index) => {
    const column = domGet(id);
    if (!column || domType(column) !== "Column" || column.hidden) return [];
    const selection = column.children.some(
      (part) => domGet(part)?.props.slot === "selection",
    );
    if (selection) return [];
    const place = column.props[CATALOG_COLUMN_PLACE_PROP];
    return [
      resolveTableColumnKey(
        column.props as Record<string, unknown>,
        typeof place === "number" ? place : index,
      ),
    ];
  });
  const windowed = body?.rowWindow?.keys;
  if (windowed) return { rows: windowed, columns };
  const rows: string[] = [];
  const visit = (ids: readonly string[]) => {
    for (const id of ids) {
      const row = domGet(id);
      if (!row || domType(row) !== "Row") continue;
      rows.push(
        resolveStaticItemKey(row.props as Record<string, unknown>, row.id),
      );
      visit(row.children);
    }
  };
  visit(body?.children ?? []);
  return { rows, columns };
}
/** The `data-pinned` attributes of a pinned column's Column · Cell (`Table.css`). */
function catalogTablePinnedProps(
  node: CatalogConsumerNode,
): Record<string, string | number> {
  const side = node.props[CATALOG_COLUMN_PINNED_PROP];
  const at = node.props[CATALOG_COLUMN_PINNED_AT_PROP];
  return (side === "start" || side === "end") && typeof at === "number"
    ? { "data-pinned": side, "data-pinned-at": at }
    : {};
}

/**
 * ADR-310 Phase 8: a part fills the box RAC's virtual `Layout` gives it — a Table's Row (its cells
 * sit in the row box, so its own border draws at the box's edge) and an item of a horizontal list
 * (its list's drawn flow is a flex row — `catalogVirtualFlow`: the box is the line's height, as
 * the Canvas's flex stretches the item; a vertical list's block item fills its width).
 */
function catalogFillsVirtualBox(
  root: CatalogCompositionRoot,
  /** The Row's Table · the item's list. */
  list: CatalogConsumerNode | undefined,
  row: boolean,
): boolean {
  return (
    list?.derivedProps?._rowDisplay === "virtual" &&
    (row || root.getDrawnLayoutStyle(list.id)?.flexDirection === "row")
  );
}

/** Inline CSS from the shared box model plus resolved paint/text values. */
export function catalogDomStyle(
  node: CatalogConsumerNode,
  parent?: CatalogConsumerNode,
  authoredVisual?: Readonly<Record<string, unknown>>,
): CSSProperties {
  node = catalogVisualWithBackground(node);
  for (const key of Object.keys(node.visual))
    if (!CATALOG_BINDING_VISUAL_KEYS.has(key))
      throw new Error(`CATALOG_DOM_VISUAL_UNSUPPORTED:${node.id}:${key}`);
  const box = catalogBoxModel(node, authoredVisual);
  const visual = node.visual;
  const borderWidth = Number(box.borderWidth ?? 0);
  if (borderWidth > 0 && visual.borderColor === undefined)
    throw new Error(`CATALOG_DOM_STROKE_COLOR_REQUIRED:${node.id}`);
  const fillAlpha = Number(visual.fillAlpha ?? 1);
  const isText = textBindings.has(node.bindingId ?? "");
  const style: CSSProperties = {
    boxSizing: "border-box",
    ...(node.derivedProps?._inActionGroup === true ? { flexShrink: 0 } : {}),
    ...(node.derivedProps?._justified === true
      ? { flexGrow: 1, flexBasis: "0px" }
      : {}),
    display: box.display,
    ...(box.flexDirection
      ? { flexDirection: box.flexDirection as CSSProperties["flexDirection"] }
      : {}),
    ...(box.alignItems ? { alignItems: box.alignItems } : {}),
    ...(box.justifyContent ? { justifyContent: box.justifyContent } : {}),
    ...(box.flexWrap
      ? { flexWrap: box.flexWrap as CSSProperties["flexWrap"] }
      : {}),
    ...(box.width !== undefined ? { width: cssLength(box.width) } : {}),
    ...(box.height !== undefined ? { height: cssLength(box.height) } : {}),
    ...(box.aspectRatio !== undefined
      ? { aspectRatio: String(box.aspectRatio) }
      : {}),
    ...(visual.opacity !== undefined
      ? { opacity: Number(visual.opacity) }
      : {}),
    // (ADR-315 Phase 6 — inside a Cell its row above runs into: not seen, still read.)
    ...(node.derivedProps?._cellMergedContent ? { opacity: 0 } : {}),
    ...(box.minWidth !== undefined
      ? { minWidth: cssLength(box.minWidth) }
      : {}),
    ...(box.minHeight !== undefined
      ? { minHeight: cssLength(box.minHeight) }
      : {}),
    ...(box.gap !== undefined
      ? { rowGap: cssLength(box.gap), columnGap: cssLength(box.gap) }
      : {}),
    ...(box.padding
      ? {
          paddingTop: cssLength(box.padding.top),
          paddingRight: cssLength(box.padding.right),
          paddingBottom: cssLength(box.padding.bottom),
          paddingLeft: cssLength(box.padding.left),
        }
      : {}),
    ...(borderWidth > 0
      ? {
          borderWidth,
          borderStyle: String(visual.borderStyle ?? "solid"),
          borderColor: cssColor(visual.borderColor),
        }
      : {}),
    ...(visual.fill !== undefined
      ? { backgroundColor: cssColor(visual.fill, fillAlpha) }
      : {}),
    ...(visual.radius !== undefined
      ? { borderRadius: Number(visual.radius) }
      : {}),
    ...(visual.overflow !== undefined
      ? { overflow: String(visual.overflow) as CSSProperties["overflow"] }
      : {}),
  };
  // Authored paint (effects, per-corner radius, per-side width, fill layers): the same CSS
  // record the Canvas converts (`authoredStyle.ts`).
  Object.assign(style, catalogAuthoredDomStyle(node));
  // A corner radius next to the box radius goes out as four corners: React rewrites a changed
  // shorthand over the longhands it keeps (a later re-render would round the square corners of a
  // field's stepper again — ADR-253).
  const corners = Object.values(CATALOG_RADIUS_CSS) as (keyof CSSProperties)[];
  if (
    style.borderRadius !== undefined &&
    corners.some((corner) => style[corner] !== undefined)
  ) {
    const radius = style.borderRadius;
    delete style.borderRadius;
    for (const corner of corners)
      if (style[corner] === undefined)
        (style as Record<string, unknown>)[corner] = radius;
  }
  // Item/placement layout, max sizes, aspect ratio and the fill projection: the Rust input's own
  // fields (`styleOf`), as CSS.
  Object.assign(style, catalogNodeLayoutCss(node));
  Object.assign(style, catalogTableTrackStyle(node));
  Object.assign(style, catalogTablePinnedStyle(node));
  if (
    !(borderWidth > 0) &&
    CATALOG_SIDE_WIDTH_KEYS.some((key) => visual[key] !== undefined)
  ) {
    if (visual.borderColor === undefined)
      throw new Error(`CATALOG_DOM_STROKE_COLOR_REQUIRED:${node.id}`);
    style.borderStyle = String(
      visual.borderStyle ?? "solid",
    ) as CSSProperties["borderStyle"];
    style.borderColor = cssColor(visual.borderColor);
    style.borderWidth = 0;
    Object.assign(style, catalogAuthoredPaintCss({ visual }));
  }
  if (isText) {
    const metrics = catalogTextMetrics(node, parent);
    // A size · line the Text takes from its parent (S2 `Text` — CSS inheritance) is the cascade's, not an
    // inline px: the record's number is the desktop value, and a touch device keeps it while the parent's
    // token variable grows (`headingFont.ts` `INHERITED_SIZE`). A Slot's text metric stays inline.
    const ownedBySlot = parent?.bindingId === "slot";
    const sizeInherited =
      !ownedBySlot && node.derivedProps?.[INHERITED_SIZE] === true;
    const lineInherited =
      !ownedBySlot &&
      node.visual.lineHeight === undefined &&
      (node.derivedProps?.[INHERITED_LINE] === true ||
        node.derivedProps?.lineHeight === undefined);
    // A text element's UA margin is reset; the margin its owner's rule places it with (a side
    // label field's hint indent — a part rule, in the record's layout) is written back after it,
    // or the reset would win over the owner's stylesheet (ADR-253).
    const placed = catalogLayoutCss(
      Object.fromEntries(
        (["marginTop", "marginRight", "marginBottom", "marginLeft"] as const)
          .filter((key) => node.layout[key] !== undefined)
          .map((key) => [key, node.layout[key]!]),
      ),
    ) as CSSProperties;
    Object.assign(style, {
      // (Four sides, not the shorthand: React warns on a shorthand mixed with a side.)
      marginTop: 0,
      marginRight: 0,
      marginBottom: 0,
      marginLeft: 0,
      ...placed,
      fontFamily: metrics.fontFamily ?? DEFAULT_BASE_TYPOGRAPHY.fontFamily,
      ...(sizeInherited ? {} : { fontSize: metrics.fontSize }),
      whiteSpace: (metrics.whiteSpace ??
        (CATALOG_NOWRAP_TEXT_BINDINGS.has(node.bindingId ?? "")
          ? "nowrap"
          : "normal")) as CSSProperties["whiteSpace"],
      ...(metrics.fontStyle !== undefined
        ? { fontStyle: metrics.fontStyle }
        : {}),
      ...(metrics.letterSpacing !== undefined
        ? { letterSpacing: `${metrics.letterSpacing}px` }
        : {}),
      ...(metrics.textAlign !== undefined
        ? { textAlign: metrics.textAlign as CSSProperties["textAlign"] }
        : {}),
      ...(metrics.textTransform !== undefined
        ? {
            textTransform:
              metrics.textTransform as CSSProperties["textTransform"],
          }
        : {}),
      // (ADR-299 — a range-formatted text's own decoration is on its run spans, `textRunsDom.ts`;
      //  an inherited one stays on the element — under every run, which cannot remove it.)
      ...(metrics.textDecoration !== undefined &&
      (!node.textRuns || node.visual.textDecoration === undefined)
        ? { textDecoration: metrics.textDecoration }
        : {}),
      ...(metrics.wordBreak !== undefined
        ? { wordBreak: metrics.wordBreak as CSSProperties["wordBreak"] }
        : {}),
      ...(metrics.overflowWrap !== undefined
        ? {
            overflowWrap: metrics.overflowWrap as CSSProperties["overflowWrap"],
          }
        : {}),
      ...(metrics.textOverflow !== undefined
        ? { textOverflow: metrics.textOverflow }
        : {}),
      color: cssColor(metrics.color),
      ...(metrics.fontWeight !== undefined
        ? { fontWeight: metrics.fontWeight }
        : {}),
      ...(metrics.lineHeight !== undefined && !lineInherited
        ? { lineHeight: metrics.lineHeight }
        : {}),
    } satisfies CSSProperties);
  } else if (node.bindingId === "slot") {
    // The Slot's own text metric drives its placeholder chrome (Canvas `slotChrome` reads the same).
    if (visual.fontSize !== undefined) style.fontSize = Number(visual.fontSize);
    if (visual.lineHeight !== undefined)
      style.lineHeight = Number(visual.lineHeight);
  }
  // ADR-298 D5: a value read from a theme token goes inline as the token's variable.
  catalogNodeTokenCss(style, visual);
  // ADR-303: a layer-filled frame gives its children its layer (`--container-bg`).
  catalogContainerCss(style as Record<string, unknown>, node);
  catalogSideWidths(style as Record<string, unknown>);
  return style;
}

/**
 * Side widths beside an inline `border-width` go out inside that one property (`1px 1px 1px 0px`),
 * never as longhands next to it: React writes only the keys that changed, so a side removed beside
 * an unchanged shorthand was left at the browser's `medium` (3px), and a shorthand written after
 * the sides takes their lines away.
 */
function catalogSideWidths(style: Record<string, unknown>): void {
  const width = style.borderWidth;
  if (
    width === undefined ||
    !CATALOG_SIDE_WIDTH_KEYS.some((key) => style[key] !== undefined)
  )
    return;
  style.borderWidth = CATALOG_SIDE_WIDTH_KEYS.map((key) => {
    const side = style[key] ?? width;
    delete style[key];
    return typeof side === "number" ? `${side}px` : String(side);
  }).join(" ");
}

export const element =
  (tag: string): DomBinding =>
  (node, style, children) =>
    createElement(
      tag,
      { key: node.id, "data-catalog-id": node.id, style },
      ...children,
    );

/** An `eye` Icon: inside a password button it turns to `eye-off` while the password is shown. */
function PasswordAwareIcon(props: Record<string, unknown>) {
  const name = usePasswordGlyphName(String(props.iconName));
  return createElement(Icon, {
    ...props,
    iconName: name,
    "data-icon": name,
  } as Parameters<typeof Icon>[0]);
}

const glyph =
  (
    fallbackName: string,
    fallbackSize: number,
    // (ADR-335 — the static leaf it draws: an Icon, or the IllustratedMessage's Illustration.)
    component: typeof Icon | typeof Illustration = Icon,
  ): DomBinding =>
  (node, style) => {
    // (Its glyph name: a sheet turns the chevron only — the Disclosure trigger's, Phase 8 판독 M3.)
    // (A crumb separator's glyph is its Breadcrumbs' `separatorIcon` — `presence.ts`.)
    const name = String(
      node.derivedProps?._ownerIconName ?? node.props.iconName ?? fallbackName,
    );
    // (Both take the Icon's props — an Illustration's size is its node's S · M · L.)
    return createElement(
      (name === "eye" && component === Icon
        ? PasswordAwareIcon
        : component) as typeof Icon,
      {
        key: node.id,
        "data-catalog-id": node.id,
        "data-icon": name,
        iconName: name,
        elementType:
          node.derivedProps?._fieldLabelRole === "necessity-icon"
            ? "span"
            : "div",
        ...(typeof node.props.slot === "string"
          ? { slot: node.props.slot }
          : {}),
        ...(node.derivedProps?._fieldLabelRole === "necessity-icon"
          ? {
              "aria-hidden": node.derivedProps._fieldLabelInclude !== true,
              "aria-label":
                node.derivedProps._fieldLabelInclude === true
                  ? String(node.derivedProps._fieldLabelAria)
                  : undefined,
              role:
                node.derivedProps._fieldLabelInclude === true
                  ? "img"
                  : undefined,
            }
          : {}),
        size: (node.derivedProps?._iconVariant ?? node.props.size) as
          "S" | "M" | "L" | "XL" | undefined,
        strokeWidth: Number(node.props.strokeWidth ?? 2),
        style: {
          ...style,
          // (An item's remove glyph takes the item color — `derivedOf`, ADR-256 Phase 5d.)
          color: cssColor(
            node.derivedProps?._pickerIcon === true &&
              node.derivedProps.color !== undefined
              ? "inherit"
              : ((node.derivedProps?.color as string | undefined) ??
                  node.visual.color),
          ),
          // (A Table cell's glyph follows its row's selection, as the cell's words — `bound` above.)
          ...(typeof style.color === "string" &&
          style.color.startsWith("var(--catalog-row-text")
            ? { color: style.color }
            : {}),
          // (ADR-295 Phase 3b: an S2 icon step is its device variable — the touch set reaches the glyph.)
          // (An authored px box — the Layout tab's width · height — is the glyph: `catalogGlyphBoxSize`.)
          fontSize:
            catalogGlyphBoxSize(node) ??
            (node.derivedProps?.iconSize as number | undefined) ??
            catalogDeviceGlyphSize(node.visual) ??
            catalogGlyphSize(node) ??
            fallbackSize,
          // The resolved glyph sets the natural box too. Icon.css's default M height must
          // not override XS/XL or a field-owned glyph; explicit authored boxes still win.
          width:
            style.width ??
            catalogGlyphBoxSize(node) ??
            (node.derivedProps?.iconSize as number | undefined) ??
            catalogDeviceGlyphSize(node.visual) ??
            catalogGlyphSize(node) ??
            fallbackSize,
          height:
            style.height ??
            catalogGlyphBoxSize(node) ??
            (node.derivedProps?.iconSize as number | undefined) ??
            catalogDeviceGlyphSize(node.visual) ??
            catalogGlyphSize(node) ??
            fallbackSize,
        },
      },
    );
  };

/**
 * A TreeItem chevron button's inline box: `Tree.css` states the desktop S2 40 + level indent (a manual
 * sheet reads no `--catalog-token-*`), inline writes its device formula (touch × 1.25 — S2 `size()`),
 * then what the document wrote (ADR-295 후속 B2).
 */
function treeChevronSheetBox(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
  typeOf: (entry: CatalogConsumerNode) => string,
): CSSProperties {
  const level = catalogTreeChevronLevel(node, get, typeOf);
  const box = level === undefined ? undefined : catalogTreeChevronBox(level);
  return {
    ...(box
      ? {
          width: catalogDeviceScaledCss(box.width),
          paddingLeft: catalogDeviceScaledCss(box.indent),
        }
      : {}),
    ...authoredStyle(root, node),
  };
}

function withInheritedIconColor(
  node: CatalogConsumerNode,
): CatalogConsumerNode {
  const { color: _color, ...derivedProps } = node.derivedProps ?? {};
  return {
    ...node,
    visual: withTokenRefs({ ...node.visual, color: "inherit" }, node.visual),
    derivedProps,
  };
}

/**
 * A recolored copy of a glyph's visual keeps its token refs — an S2 icon step stays its device
 * variable (`catalogDeviceGlyphSize`, ADR-295 Phase 3b).
 */
function withTokenRefs<T extends object>(copy: T, source: object): T {
  copyResolvedTokenRefs(copy, source);
  return copy;
}

const bindings: Readonly<Record<string, DomBinding>> = {
  composite: element("div"),
  // ADR-335 Phase 3 — a Gantt: the RAC-shaped `components/Gantt.tsx` (its parts' slots from the view
  //  the controller writes — `ganttViewStore`; empty until it loads, and outside a running Preview).
  gantt: (node, style, children, _context, root) =>
    createElement(
      Gantt,
      {
        key: node.id,
        "data-catalog-id": node.id,
        slot: catalogDomSlot(node),
        // (Its written style only — the rule's box is the generated sheet's `.react-aria-Gantt`, as
        //  for a type drawn by its rule, `ruleDom`.)
        style: root ? authoredStyle(root, node) : style,
        defaultScale: node.props.defaultScale as string | undefined,
        isReadOnly: node.props.isReadOnly === true,
        size: typeof node.props.size === "string" ? node.props.size : undefined,
        handleVariant: node.props.handleVariant === "pill" ? "pill" : "line",
        ...(root ? { viewSource: ganttViewStore(root, node.id) } : {}),
      } as GanttProps,
      ...children,
    ),
  // Frame is a neutral layout container: no ARIA role (ADR-130). Its element is its `elementType`
  // (사용자 결정 2026-11-24 — `section` · `nav` …, a `div` by default).
  // (A frame set as `main` is the page's main — it tells the page body, which steps back: ADR-316.)
  // (ADR-340 — a layout's landmark slot is the exception: `landmarks.components.tsx`.)
  frame: (node, style, children, context, root) => {
    const elementType = catalogFrameElementType(node.props);
    const frame =
      elementType === "main"
        ? createElement(
            CatalogMainFrame,
            {
              key: node.id,
              recordId: node.id,
              "data-catalog-id": node.id,
              style,
            },
            ...children,
          )
        : element(elementType)(node, style, children, context);
    const overflow = style.overflowY ?? style.overflow;
    const rendered =
      (overflow === "auto" || overflow === "scroll") &&
      (node.props.followScrollBottom === true ||
        node.props.showScrollEdges === true)
        ? createElement(CatalogScrollArea, {
            key: node.id,
            element: frame as Parameters<
              typeof CatalogScrollArea
            >[0]["element"],
            followBottom: node.props.followScrollBottom === true,
            showScrollEdges: node.props.showScrollEdges === true,
          })
        : frame;
    const landmark = root && catalogLandmarkOf(root, node);
    return landmark
      ? createElement(CatalogLandmarkElement, {
          key: node.id,
          landmark,
          element: rendered as ReactElement,
        })
      : rendered;
  },
  rectangle: element("div"),
  box: element("div"),
  group: (node, style, children, _context, root) => {
    const text = (key: string) =>
      typeof node.props[key] === "string"
        ? (node.props[key] as string)
        : undefined;
    const role = text("role");
    const element = createElement(Group, {
      key: node.id,
      "data-catalog-id": node.id,
      role: role === "region" || role === "presentation" ? role : "group",
      label: text("label"),
      isDisabled: node.props.isDisabled === true,
      isInvalid: node.props.isInvalid === true,
      isReadOnly: node.props.isReadOnly === true,
      "aria-label": text("aria-label") ?? node.name,
      "aria-labelledby": text("aria-labelledby"),
      // (The old layout group's orientation — RAC's Group itself has none, ADR-256 Phase 6a.)
      ...(typeof node.props.orientation === "string"
        ? {
            "aria-orientation":
              node.props.orientation === "horizontal"
                ? "horizontal"
                : "vertical",
          }
        : {}),
      style,
      // (Its render props are the state frame of the `showWhen` nodes inside — ADR-256
      // Decision 7.)
      children: catalogStateChildren(node.id, () => children),
    } as unknown as Parameters<typeof Group>[0]);
    return root &&
      root.domInputs.get(node.parentId)?.bindingId === "carousel" &&
      catalogCarouselControlOf(root, node) === "indicators"
      ? createElement(CatalogCarouselIndicators, { key: node.id, element })
      : element;
  },
  slot: (node, style, children, context) =>
    createElement(
      Slot,
      {
        key: node.id,
        "data-element-id": node.id,
        ...{ "data-catalog-id": node.id },
        name: node.slot?.name ?? node.name ?? "Slot",

        required: node.slot?.required ?? false,
        ...(typeof node.props.description === "string"
          ? { description: node.props.description }
          : {}),
        isEditMode: context.slotMode !== "page",
        style,
      },
      ...children,
    ),
  // Text = RAC `Text` (`span.react-aria-Text`) in its parent's Text context (ADR-256 Decision 4 —
  // a ListBoxItem's label slot names the option). A slot the context does not provide (or none
  // where it has no default) renders the plain span RAC would refuse, keeping the authored name.
  text: (node, style, _children, _context, root) =>
    createElement(CatalogPickerValueTypography, {
      key: node.id,
      style,
      // (The render's one element takes no key — keyed by the record id, a data row's view reused
      //  for another row remounted RAC's Text and its span, ADR-310 G8 ⑤.)
      render: (style) =>
        createElement(RacSlotScope, {
          context: "Text",
          authored: node.props.slot,
          render: (resolution) => {
            const props = {
              "data-catalog-id": node.id,
              className: "react-aria-Text",
              ...(node.derivedProps?._fieldLabelRole === "necessity-label"
                ? {
                    "aria-hidden":
                      node.derivedProps._fieldLabelInclude !== true &&
                      node.derivedProps._fieldLabelRequired === true
                        ? true
                        : undefined,
                  }
                : {}),
              // (A DateRangePicker's dash — `presence.ts` `_decorative`, the reference's `aria-hidden`.)
              ...(node.derivedProps?._decorative === true
                ? { "aria-hidden": true }
                : {}),
              ...(typeof node.props.size === "string"
                ? { "data-size": node.props.size }
                : {}),
              style,
            };
            // (The author's HTML tag — RAC `Text` `elementType`, `textElementType.ts`. ADR-323: a
            //  TimelineItem's ISO date is a `time` with its `dateTime` — `presence.ts`.)
            const dateTime = node.derivedProps?._timeDateTime;
            const element =
              typeof dateTime === "string"
                ? "time"
                : catalogTextElementType(node.props);
            if (typeof dateTime === "string")
              (props as Record<string, unknown>).dateTime = dateTime;
            const text =
              catalogTextRunsContent(
                node.textRuns,
                node.visual.textDecoration,
              ) ??
              String(node.derivedProps?.children ?? node.props.children ?? "");
            // ADR-314 Phase 3 — S2 `useSkeletonText`: in a loading Skeleton the words sit in the
            //   look's inline span (`skeletonAnimation.ts`).
            const words =
              node.derivedProps?.isSkeleton === true
                ? catalogSkeletonText(text)
                : node.derivedProps?._cascaderCrumb === true
                  ? // (ADR-326 §4.4 — a trail crumb's text: the open level's path.)
                    createElement(CatalogCascaderCrumbText, {
                      crumb: node.parentId,
                      fallback: text,
                    })
                  : node.derivedProps?._cascaderCount === true
                    ? // (A branch row's item count — the running table's, 사용자 결정 2026-11-29.)
                      createElement(CatalogCascaderCount, {
                        item: node.parentId,
                        fallback: text,
                      })
                    : node.derivedProps?._cascaderOwnLabel === true
                      ? // (ADR-326 Phase 5 — a `drill` own row's label: the level name in that
                        //  row only — the derived words are the Canvas's.)
                        createElement(CatalogCascaderOwnLabel, {
                          // (The record's own words — its runs' marks kept (수리 검증 #5), not the
                          //  Canvas's derived level name.)
                          fallback:
                            catalogTextRunsContent(
                              node.textRuns,
                              node.visual.textDecoration,
                            ) ?? String(node.props.children ?? ""),
                        })
                      : node.props.slot === "label" &&
                          root?.domInputs.get(node.parentId)?.props.slot ===
                            "carousel-autoplay"
                        ? createElement(CatalogCarouselAutoplayLabel, { text })
                        : text;
            return detachedSlot(resolution)
              ? createElement(
                  element,
                  {
                    ...props,
                    ...(resolution.kind === "unconnected" && resolution.slot
                      ? { slot: resolution.slot }
                      : {}),
                    // (No Text provider above — RAC's Text writes its `slot` as is: a selected item's
                    // label in a SelectValue, which clears the context — G5 example 3.)
                    ...(resolution.kind === "none" &&
                    typeof node.props.slot === "string" &&
                    node.props.slot !== ""
                      ? { slot: node.props.slot }
                      : {}),
                  },
                  words,
                )
              : createElement(
                  Text,
                  {
                    ...props,
                    ...(element !== "span" ? { elementType: element } : {}),
                    ...racSlotProps(resolution),
                  } as Parameters<typeof Text>[0],
                  words,
                );
          },
        }),
    }),
  // (`slot`: a Dialog's title — RAC connects it as the dialog's name, ADR-254. A slot the Heading
  // context does not provide renders detached instead of throwing — ADR-256 Decision 4.)
  heading: (node, style, children) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Heading",
      authored: node.props.slot,
      render: (resolution, inherited) =>
        createElement(
          Heading,
          {
            "data-catalog-id": node.id,
            ...racSlotProps(resolution),
            // S2 `level` — the heading element (unset = RAC's 3).
            ...(typeof node.props.level === "number"
              ? { level: node.props.level }
              : {}),
            style,
          } as Parameters<typeof Heading>[0],
          // (Its element children after its text — a Disclosure's header holds its trigger Button,
          // ADR-256 Phase 8c.)
          ...(node.props.slot === "title" &&
          typeof inherited?.children === "string"
            ? [inherited.children]
            : children.length && !node.props.children
              ? []
              : (catalogTextRunsContent(
                  node.textRuns,
                  node.visual.textDecoration,
                ) ?? [String(node.props.children ?? "")])),
          ...children,
        ),
    }),
  // (`children`: what its field appends to the Label — the necessity indicator, ADR-253.)
  label: (node, style, children) =>
    createElement(
      Label,
      {
        key: node.id,
        "data-catalog-id": node.id,
        // (S2 LabeledValue: a `span` — `_labelElement`.)
        elementType: node.derivedProps?._labelElement,
        style,
      } as Parameters<typeof Label>[0],
      // (A ColorSlider's Label without its own text shows the channel's name — RAC's, ADR-258.)
      ...(catalogRacOwnsText(node) || node.derivedProps?._fieldComposed === true
        ? []
        : [String(node.props.children ?? "")]),
      ...necessityGrouped(children),
    ),
  description: (node, style) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Text",
      authored: node.props.slot ?? "description",
      render: (resolution) =>
        createElement(
          CatalogFieldDescription,
          {
            "data-catalog-id": node.id,
            "data-disabled": node.derivedProps?.isDisabled || undefined,
            className: "react-aria-Description",
            "data-variant": "default",
            ...racSlotProps(resolution),
            style,
          } as Parameters<typeof Text>[0],
          // (A derived text — ADR-322 Phase 4: a Cascader's repeated-key notice — wins.)
          String(
            (typeof node.derivedProps?.children === "string"
              ? node.derivedProps.children
              : undefined) ??
              node.props.children ??
              "",
          ),
        ),
    }),
  paragraph: (node, style) =>
    createElement(
      "p",
      { key: node.id, "data-catalog-id": node.id, style },
      ...(catalogTextRunsContent(node.textRuns, node.visual.textDecoration) ?? [
        String(node.props.children ?? ""),
      ]),
    ),
  fielderror: (node, style) =>
    createElement(
      "span",
      {
        key: node.id,
        "data-catalog-id": node.id,
        className: "react-aria-FieldError",
        role: "alert",
        style,
      },
      String(node.props.children ?? ""),
    ),
  actionbutton: (node, style, children) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Button",
      authored: catalogRecordSlot(node),
      render: (resolution: RacSlotResolution) =>
        createElement(
          ActionButton,
          {
            "data-catalog-id": node.id,
            "data-icon-only": node.derivedProps?._actionIconOnly || undefined,
            size: node.props.size,
            staticColor: catalogEffectiveStaticColor(node),
            isQuiet: node.props.isQuiet,
            type: node.props.type,
            isPending: node.props.isPending,
            autoFocus: node.props.autoFocus,
            // (A Pagination's shown page · an icon-only step button's word — 2026-11-19.)
            "aria-current": node.props["aria-current"],
            "aria-label": node.props["aria-label"],
            isDisabled: buttonDisabled(node) || node.props.isDisabled,
            ...buttonFormFocusProps(node),
            ...racSlotProps(resolution),
            style,
          } as Parameters<typeof ActionButton>[0],
          ...children,
          typeof node.props.children === "string" ? node.props.children : null,
        ),
    }),
  labeledvalue: (node, style, children) =>
    createElement(
      LabeledValue,
      {
        key: node.id,
        "data-catalog-id": node.id,
        size: node.props.size,
        labelPosition: node.props.labelPosition,
        labelAlign: node.props.labelAlign,
        style,
      } as Parameters<typeof LabeledValue>[0],
      ...children,
    ),
  linkbutton: (node, style, children) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Link",
      authored: node.props.slot,
      render: (resolution) =>
        createElement(
          LinkButton,
          {
            key: node.id,
            "data-catalog-id": node.id,
            variant: node.props.variant,
            size: node.props.size,
            fillStyle: node.props.fillStyle,
            staticColor: catalogEffectiveStaticColor(node),
            "data-size": node.props.size,
            "data-variant": node.props.variant,
            "data-fill-style": node.props.fillStyle,
            "data-static-color": catalogEffectiveStaticColor(node),
            href: node.props.href as string | undefined,
            target: node.props.target as string | undefined,
            rel: node.props.rel as string | undefined,
            download: node.props.download,
            hrefLang: node.props.hrefLang,
            ping: node.props.ping,
            referrerPolicy: node.props.referrerPolicy,
            "aria-current": node.props["aria-current"],
            "aria-label": node.props["aria-label"],
            "aria-labelledby": node.props["aria-labelledby"],
            "aria-describedby": node.props["aria-describedby"],
            "aria-details": node.props["aria-details"],
            ...(node.props.isDisabled === true ? { isDisabled: true } : {}),
            autoFocus: node.props.autoFocus,
            ...racSlotProps(resolution),
            style,
          } as Parameters<typeof LinkButton>[0],
          ...children,
          typeof node.props.children === "string" ? node.props.children : null,
        ),
    }),
  button: (node, style, children) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Button",
      authored: node.props.slot,
      render: (resolution) => {
        const element = buttonElement(node, style, children, resolution);
        if (typeof node.props._carouselPage === "number")
          return createElement(CatalogCarouselPageButton, {
            page: node.props._carouselPage,
            element,
            defaultVariant: node.props._carouselDefaultVariant === true,
            defaultFillStyle: node.props._carouselDefaultFillStyle === true,
          });
        if (node.props.slot === "carousel-autoplay")
          return createElement(CatalogCarouselAutoplayButton, { element });
        return node.props.slot === PASSWORD_VISIBILITY_SLOT
          ? createElement(PasswordVisibilityButton, { element })
          : element;
      },
    }),
  // RAC `SelectValue` inside a Select's trigger Button (ADR-253): RAC writes the selected item's
  // text, or the Select's placeholder.
  selectvalue: (node, style, children) => {
    const invalid = node.derivedProps?._pickerInvalid === true;
    const glyph = pickerInvalidGlyph(node.props.size);
    const invalidGlyph = invalid
      ? createElement(Icon, {
          "aria-hidden": true,
          "data-picker-invalid": "",
          iconName: PICKER_INVALID_ICON,
          style: {
            position: "absolute",
            right: 0,
            top: "50%",
            transform: "translateY(-50%)",
            width: glyph.size,
            height: glyph.size,
            fontSize: glyph.size,
            color:
              node.derivedProps?.isDisabled === true
                ? "var(--fg-picker-disabled)"
                : "var(--negative)",
          },
        })
      : null;
    const valueStyle = {
      ...style,
      ...(node.derivedProps?.color !== undefined ? { color: "inherit" } : {}),
      ...(invalid ? { position: "relative" } : {}),
    };
    // ADR-322 Phase 1: a Cascader's value — no RAC Select state; the start value's path, or the
    //  placeholder (`presence.ts` writes the path as the record's derived text).
    if (node.derivedProps?._cascaderValue === true) {
      const derived = node.derivedProps?.children;
      return createElement(
        CascaderValue,
        {
          key: node.id,
          "data-catalog-id": node.id,
          style: valueStyle,
          placeholder: typeof derived !== "string",
          text:
            typeof derived === "string"
              ? derived
              : String(node.props.children ?? ""),
        },
        invalidGlyph,
      );
    }
    return createElement(RAC.SelectValue, {
      key: node.id,
      "data-catalog-id": node.id,
      style: valueStyle,
      children: ({
        defaultChildren,
        selectedItems,
        state,
      }: {
        defaultChildren: ReactNode;
        selectedItems: unknown[];
        state?: {
          selectionManager?: { selectedKeys?: Iterable<unknown> };
        };
      }) =>
        createElement(
          Fragment,
          null,
          // S2 체크리스트 §9.3 (S2 `renderValue`): its nodes are the value's shape while something is
          // selected — the copies of the selected items (RAC's running keys); else S2's default.
          children.length > 0 && selectedItems.length > 0
            ? createElement(
                CatalogSelectValueShape,
                {
                  keys: new Set(
                    [...(state?.selectionManager?.selectedKeys ?? [])].map(
                      String,
                    ),
                  ),
                },
                ...children,
              )
            : createElement(
                CatalogPickerValueContent,
                { count: selectedItems.length },
                defaultChildren,
              ),
          invalidGlyph,
        ),
    } as Parameters<typeof RAC.SelectValue>[0]);
  },
  icon: glyph("circle", 24, Icon),
  // The S2 IllustratedMessage's picture: its own class (the owner sheet places it) and its glyph
  // box (the Icon sheet's `.react-aria-Icon` height is the Icon scale's).
  illustration: (node, style, children, context) => {
    // (ADR-295 후속: the S2 picture is `scaled(n)` — its box is the device formula.)
    // (An authored px box is the picture — `catalogGlyphBoxSize`, the Icon's contract.)
    const size =
      catalogGlyphBoxSize(node) ??
      catalogDeviceGlyphSize(node.visual) ??
      catalogGlyphSize(node) ??
      96;
    return glyph("image", 96, Illustration)(
      node,
      { ...style, width: style.width ?? size, height: style.height ?? size },
      children,
      context,
    );
  },
  // ADR-256 Phase 5e: RAC `SelectionIndicator` in its item's context (there while the item is
  // selected); its box is the item sheet's (`.react-aria-Tab .react-aria-SelectionIndicator`).
  // (A Card's is S2's own `SelectionIndicator` div — `CatalogCardSelectionIndicator`.)
  selectionindicator: (node, style) =>
    node.derivedProps?._cardIndicator === true
      ? createElement(CatalogCardSelectionIndicator, {
          key: node.id,
          id: node.id,
          isSelected:
            typeof node.derivedProps._isSelected === "boolean"
              ? node.derivedProps._isSelected
              : undefined,
          style,
        })
      : createElement(RAC.SelectionIndicator, {
          key: node.id,
          "data-catalog-id": node.id,
          "data-variant": "default",
          "data-disabled": node.derivedProps?.isDisabled === true || undefined,
          style,
        } as Parameters<typeof RAC.SelectionIndicator>[0]),
  // ADR-256 Phase 5g: RAC `SubmenuTrigger` — no element of its own; it reads its item (the first
  // child — RAC gives it `aria-haspopup`) and the Popover holding the submenu (the second).
  submenutrigger: (node, _style, children) =>
    children.length < 2
      ? createElement(Fragment, { key: node.id }, ...children)
      : createElement(
          RAC.SubmenuTrigger as ElementType,
          { key: node.id },
          ...children,
        ),
  // S2 체크리스트 §9.3: S2 `UnavailableMenuItemTrigger` (`Menu.tsx:1074-1091`) — unavailable, RAC's
  // `SubmenuTrigger` around the item and its help Popover (named by its title Heading — the Popover's
  // own `aria-labelledby`, below); available, the item alone. No element of its own.
  unavailablemenuitemtrigger: (node, _style, children) =>
    node.props.isUnavailable !== true || children.length < 2
      ? createElement(Fragment, { key: node.id }, children[0])
      : createElement(
          RAC.SubmenuTrigger as ElementType,
          { key: node.id },
          ...children,
        ),
  // ADR-256 Phase 6g: RAC `Autocomplete` — no element of its own; it gives the text field inside
  // its input props and the collection beside it the filter · virtual focus.
  // ADR-314: S2 `Skeleton` — a loading context with no element of its own; only its children.
  // ADR-314 Phase 4: a CardView draws its SkeletonCollection's template as loading items itself
  //   (`delegatedDom.runtime.ts` `cardview`); anywhere else it is nothing.
  skeletoncollection: (node) => createElement(Fragment, { key: node.id }),
  skeleton: (node, _style, children) =>
    createElement(Fragment, { key: node.id }, ...children),
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 `ImageCoordinator` — no element; the Images in it are
  //   revealed together (`imageCoordinator.components.tsx`).
  imagecoordinator: (node, _style, children) =>
    createElement(
      CatalogImageCoordinator,
      {
        key: node.id,
        timeout:
          typeof node.props.timeout === "number"
            ? node.props.timeout
            : undefined,
        group:
          typeof node.props.group === "string" ? node.props.group : undefined,
      },
      ...children,
    ),
  autocomplete: (node, _style, children, context, root) => {
    // (Its list filtered on the server — `inputValue={list.filterText}
    // onInputChange={list.setFilterText}`, no client filter.)
    const runtime = context?.runtime;
    const serverCollection = runtime?.serverFilterOf?.(node.id);
    const command = root && catalogCommandOwner(root, node);
    const authoredQuery = command?.props.commandDefaultQuery;
    const initialQuery =
      typeof authoredQuery === "string"
        ? authoredQuery
        : node.props.defaultInputValue;
    const text =
      runtime?.setRuntimeProps &&
      catalogControlledProps(
        node.id,
        (id, patch) => runtime.setRuntimeProps!(id, patch),
        INPUT_VALUE,
        String(runtime.overrideOf(node.id)?.inputValue ?? initialQuery ?? ""),
      );
    return createElement(
      CatalogAutocomplete as ElementType,
      {
        key: node.id,
        // (A running Preview: its text controlled from the record's runtime value — ADR-280.)
        ...(text
          ? serverCollection && runtime?.setFilterText
            ? {
                ...text,
                onInputChange: (value: string) => {
                  (text.onInputChange as (next: string) => void)(value);
                  runtime.setFilterText!(serverCollection, value);
                },
                serverFiltered: true,
              }
            : text
          : typeof initialQuery === "string"
            ? { defaultInputValue: initialQuery }
            : {}),
        disableAutoFocusFirst:
          command?.props.commandAutoHighlight === false ||
          node.props.disableAutoFocusFirst === true,
        disableVirtualFocus: node.props.disableVirtualFocus === true,
        ...(root && command
          ? {
              commandFilter: command.props.commandFilter ?? "contains",
              commandKeywords: catalogCommandKeywords(root, node),
            }
          : {}),
      },
      ...children,
    );
  },
  // ADR-256 Phase 5h: RAC `TreeItemContent` — no element of its own; its children are the row's
  // (RAC gives them the row's chevron `Button` and selection `Checkbox` contexts).
  treeitemcontent: (node, _style, children) =>
    createElement(
      RAC.TreeItemContent as ElementType,
      { key: node.id },
      ...children,
      node.props[CATALOG_TREE_ISSUE_PROP]
        ? createElement(TreeIssue, {
            issue: node.props[CATALOG_TREE_ISSUE_PROP],
          })
        : null,
    ),
  // ADR-300 Phase 2: the SideNav row's parts — RAC `NavigationTreeItemContent` (no element), RAC
  // `Link` in the row's `LinkContext`, RAC `NavigationTreeHeader` (`sideNav.components.tsx`).
  //   (In the lazy chunk its SideNav loaded — `sideNav.lazy.ts`.)
  sidenavitemcontent: (node, _style, children) =>
    catalogSideNavPart((parts) =>
      parts.catalogSideNavItemContent(node.id, children),
    ),
  sidenavitemlink: (node, style, children) =>
    catalogSideNavPart((parts) =>
      parts.catalogSideNavItemLink(node.id, style, children),
    ),
  sidenavheader: (node, style, children) =>
    catalogSideNavPart((parts) =>
      parts.catalogSideNavHeader(node.id, style, children),
    ),
  // (A Select · ComboBox draws its node tree — `delegatedDom` `select` · `combobox`, ADR-256 Phase
  // 6c · 6d.)
  // ADR-256 Phase 7a: a ProgressBar's parts in its RAC children — the reference's value text and
  // `div.track > div.fill`, with the classes the ProgressBar sheet styles (`.value` · `.bar` ·
  // `.fill`). Their bound text · width are the owner's render props (`valueBindings.ts`).
  progressbarvalue: (node, style) =>
    progressValue(ProgressBarValue, node, style),
  progressbartrack: (node, style, children) =>
    progressPart(node, style, "bar", children),
  progressbarfill: (node, style, _children, _context, root) => {
    const owner =
      root &&
      catalogProgressFillOwner(
        node,
        (id) => root.domInputs.get(id),
        root.typeOf,
      );
    const fillStyle =
      root && owner && catalogCarouselControlOf(root, owner) === "progress"
        ? {
            ...style,
            width: "calc(var(--carousel-progress, 0) * 100%)",
            // The native scroll already animates this width on every frame.
            transitionProperty: "none",
          }
        : style;
    return progressPart(node, fillStyle, "fill");
  },
  // ADR-256 Phase 7b: a Meter's parts — the same elements (the Meter sheet's `.value` · `.bar` · `.fill`).
  metervalue: (node, style) => progressValue(MeterValue, node, style),
  metertrack: (node, style, children) =>
    progressPart(node, style, "bar", children),
  meterfill: (node, style) => progressPart(node, style, "fill"),
  // ADR-256 Phase 7c: a Slider's parts are RAC's, in the Slider's context. The output writes RAC's
  // value text unless the node has its own; the fill and the thumbs keep RAC's placement (the
  // node's own style never moves them — `RAC_PLACED_KEYS`).
  slideroutput: (node, style) =>
    createElement(
      RAC.SliderOutput as ElementType,
      // (Its type size is the Slider sheet's — `.react-aria-Slider[data-size] .react-aria-SliderOutput`;
      //  its variant named, so the sheet's disabled color — `[data-variant][data-disabled]` — reaches it.)
      {
        key: node.id,
        "data-catalog-id": node.id,
        "data-variant": "default",
        style: sliderValueStyle(node, style),
      },
      ...(catalogRacOwnsText(node) || node.derivedProps?._fieldComposed === true
        ? []
        : [String(node.props.children ?? "")]),
    ),
  slidertrack: (node, style, children) =>
    createElement(RAC.SliderTrack as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      "data-size": String(node.props.size ?? "M"),
      style,
      // S2 ColorSlider: the channel gradient over the checkerboard, the face outline (none while
      // disabled) — `colorHandle.ts`, the Canvas `color_slider_track`.
      ...(typeof node.derivedProps?._colorGradient === "string"
        ? {
            style: ({
              defaultStyle,
              isDisabled,
            }: {
              defaultStyle: CSSProperties;
              isDisabled: boolean;
            }) => ({
              ...defaultStyle,
              ...style,
              ...(isDisabled
                ? {}
                : {
                    ...COLOR_FACE_OUTLINE,
                    background: `${defaultStyle.background}, ${CATALOG_COLOR_CHECKER_CSS}`,
                  }),
            }),
          }
        : {}),
      children: catalogStateChildren(node.id, () => children),
    }),
  // S2 `upperTrack` (2026-11-18): the bar in the track row, holding the fill (`SliderTrackBar` — its
  // disabled look is the Slider's RAC state). A thick bar is 16 with the S2 sm corner (the Canvas
  // reads the same values: `CATALOG_SLIDER_THICK_TRACK` in `styleOf`, the rule's `track-style` block).
  // S2 `labelContainer` · field input `div` (2026-11-18): a Slider's two rows — plain `div`s.
  sliderlabelcontainer: (node, style, children) =>
    createElement(
      CatalogSliderLabelContainer as ElementType,
      { key: node.id, "data-catalog-id": node.id, style },
      ...children,
    ),
  sliderfieldinput: (node, style, children) =>
    createElement(
      CatalogSliderFieldInput as ElementType,
      {
        key: node.id,
        "data-catalog-id": node.id,
        size: String(node.props.size ?? "M"),
        style,
      },
      ...children,
    ),
  slidertrackbar: (node, style, children) =>
    createElement(
      CatalogSliderTrackBar as ElementType,
      {
        key: node.id,
        "data-catalog-id": node.id,
        ...sliderThickTrack(node, style, true),
      },
      ...children,
    ),
  sliderfill: (node, style) =>
    createElement(RAC.SliderFill as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      // (S2 `isEmphasized` — the SliderFill sheet's variant, derived from the Slider; always named, so
      //  the sheet's disabled branch — `[data-variant][data-disabled]` — reaches the default fill.)
      "data-variant":
        node.derivedProps?.variant === "emphasized" ? "emphasized" : "default",
      ...(node.derivedProps?.trackStyle === "thick"
        ? { "data-track-style": "thick" }
        : {}),
      // (S2 `fillOffset` — RAC's own fill placement starts there; derived from the Slider.)
      ...(typeof node.derivedProps?._fillOffset === "number"
        ? { offset: node.derivedProps._fillOffset }
        : {}),
      style: ({ defaultStyle }: { defaultStyle: CSSProperties }) => ({
        ...withoutRacPlacement(sliderThickTrack(node, style, false).style),
        ...defaultStyle,
      }),
    }),
  // ADR-256 Phase 8a: RAC `OverlayArrow` with the reference starter's svg (its overlay's size —
  // `_arrowSize`); RAC places it from the trigger and the overlay's sheet turns the svg. Its paint
  // is its overlay's surface (`catalogOverlayArrowPaint` — the Canvas reads the same values).
  overlayarrow: (node, style) => {
    const size = Number(node.derivedProps?._arrowSize ?? 12);
    const color = (value: unknown) =>
      typeof value !== "string"
        ? undefined
        : value.startsWith("{")
          ? tokenToCSSVar(value as TokenRef)
          : value;
    const fill = color(node.derivedProps?._arrowFill);
    const stroke = color(node.derivedProps?._arrowStroke);
    return createElement(
      RAC.OverlayArrow as ElementType,
      { key: node.id, "data-catalog-id": node.id, style },
      createElement(
        "svg",
        {
          width: size,
          height: size,
          viewBox: `0 0 ${size} ${size}`,
          ...(fill
            ? {
                style: {
                  fill,
                  stroke: stroke ?? "none",
                  ...(stroke
                    ? { strokeWidth: node.derivedProps?._arrowStrokeWidth }
                    : {}),
                },
              }
            : {}),
        },
        createElement("path", {
          d: `M0 0 L${size / 2} ${size / 2} L${size} 0`,
        }),
      ),
    );
  },
  // ADR-256 Phase 9 · S2 1.8.2 `Calendar.tsx` (2026-11-18): a calendar's parts — `header > div (one
  // heading group per shown month: Button[previous] + CalendarHeading + Button[next]) + div >
  // CalendarGrid (one per shown month) > CalendarCell`. A heading group · grid is one copy per shown
  // month (the resolver's — its `monthIndex`); its heading · grid show the month at that offset.
  calendarmonth: (node, style, children) =>
    createElement(
      CalendarMonthOffset.Provider,
      { key: node.id, value: node.monthIndex ?? 0 },
      createElement(
        "div",
        { "data-catalog-id": node.id, className: "month", style },
        ...children,
      ),
    ),
  calendarheader: (node, style, children) =>
    createElement(
      "header",
      { key: node.id, "data-catalog-id": node.id, style },
      ...children,
    ),
  calendarheading: (node, style) =>
    createElement(CatalogCalendarHeading, { key: node.id, node, style }),
  // (A grid repeated on its own in the grid row — S2's, 2026-11-18 — is its own month's copy.)
  calendargrid: (node, style, children) => {
    const grid = createElement(CatalogCalendarGrid, {
      key: node.id,
      node,
      style,
      parts: children,
    });
    return node.monthIndex === undefined
      ? grid
      : createElement(
          CalendarMonthOffset.Provider,
          { key: node.id, value: node.monthIndex },
          grid,
        );
  },
  calendarcell: (node, style, children) =>
    createElement(CatalogCalendarCell, {
      key: node.id,
      node,
      style,
      cellChildren: children,
    }),
  // The weekday cell · date segment templates (Decision 13): RAC draws them per day · segment.
  calendarheadercell: (node, style, children) =>
    createElement(CatalogCalendarHeaderCell, {
      key: node.id,
      node,
      style,
      cellChildren: children,
    }),
  datesegment: (node, style) =>
    createElement(CatalogDateSegment, { key: node.id, node, style }),
  // RAC's month · year pickers (no element): their render props reach their Select (its name,
  // value and move) and its ListBox (the items — `CatalogCalendarPickerContext`).
  calendarmonthpicker: (node, _style, children) =>
    createElement(RAC.CalendarMonthPicker as ElementType, {
      key: node.id,
      format: catalogCalendarMonthPickerFormat(node.props.format),
      children: (aria: CatalogCalendarPickerAria) =>
        createElement(
          CatalogCalendarPickerContext.Provider,
          { value: { ownerId: node.id, aria } },
          ...children,
        ),
    }),
  calendaryearpicker: (node, _style, children) =>
    createElement(RAC.CalendarYearPicker as ElementType, {
      key: node.id,
      visibleYears: catalogCalendarVisibleYears(node.props.visibleYears),
      children: (aria: CatalogCalendarPickerAria) =>
        createElement(
          CatalogCalendarPickerContext.Provider,
          { value: { ownerId: node.id, aria } },
          ...children,
        ),
    }),
  // 2026-11-18: S2 `DisclosureHeader` — the title Heading's row (a plain `div`; RAC's Disclosure
  // contexts reach the Heading through it).
  disclosureheader: (node, style, children) =>
    createElement(
      "div",
      {
        key: node.id,
        "data-catalog-id": node.id,
        className: "react-aria-DisclosureHeader",
        style,
      },
      ...children,
    ),
  // ADR-256 Phase 8c: RAC `DisclosurePanel` around the starter's content `div`, which is the
  // node's box (the Disclosure sheet's `.react-aria-DisclosurePanel > div` padding).
  disclosurepanel: (node, style, children) =>
    createElement(
      RAC.DisclosurePanel as ElementType,
      { key: node.id, "data-catalog-id": node.id },
      createElement("div", { style }, ...children),
    ),
  // (A thumb's `index` is its place among its track's thumbs — `renderNode` gives it.)
  sliderthumb: (node, style) => {
    // S2 `thumbStyle: precise` — a narrow bar (width 6, size + 2 tall; the Canvas layout's values).
    const size = Number(node.visual.height ?? node.visual.width ?? 18);
    const precise = node.derivedProps?.thumbStyle === "precise";
    return createElement(CatalogSliderThumb as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      ...(precise ? { "data-thumb-style": "precise" } : {}),
      index: Number(node.props.index ?? node.props._thumbIndex ?? 0),
      name:
        typeof node.derivedProps?.name === "string"
          ? node.derivedProps.name
          : undefined,
      form:
        typeof node.derivedProps?.form === "string"
          ? node.derivedProps.form
          : undefined,
      "aria-label":
        typeof node.derivedProps?.thumbLabel === "string"
          ? node.derivedProps.thumbLabel
          : undefined,
      // (ADR-295 후속: S2 `size()` numbers — the device formula of the desktop px.)
      style: precise
        ? {
            ...withoutRacPlacement(style),
            width: catalogDeviceScaledCss(6),
            height: catalogDeviceScaledCss(size + 2),
          }
        : withoutRacPlacement(style),
    });
  },
  // ADR-258 Phase 2: a Color control's parts are RAC's, in its context — RAC places the thumb at
  // the value and paints it the displayed color, and sizes · paints · clips the wheel's ring (the
  // node's own style never moves or repaints them — `RAC_COLOR_PART_KEYS`).
  // (S2 `ColorHandle` — the inner ring, checkerboard and drag Loupe: `colorHandleDom.runtime.ts`.)
  colorthumb: (node, style) =>
    createElement(CatalogColorHandle as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      style: withoutRacColorPart(withoutRacPlacement(style)),
    }),
  // S2 ColorWheel: the track's outline (offset −1) and the inner border `div` (inset = the track,
  // its outline outside) — none while disabled (`colorHandle.ts`, the Canvas `color_wheel_track`).
  colorwheeltrack: (node, style) =>
    createElement(
      Fragment,
      { key: node.id },
      createElement(RAC.ColorWheelTrack as ElementType, {
        "data-catalog-id": node.id,
        style: ({ isDisabled }: { isDisabled: boolean }) => ({
          ...withoutRacColorPart(style),
          ...(isDisabled ? {} : COLOR_FACE_OUTLINE),
        }),
      }),
      // (Hidden while the wheel is disabled — the ColorWheel rule's `[data-disabled]` selector.)
      createElement("div", {
        "aria-hidden": true,
        className: "color-wheel-inner-ring",
        style: {
          position: "absolute",
          inset: CATALOG_COLOR_WHEEL_TRACK,
          pointerEvents: "none",
          borderRadius: "50%",
          outline: CATALOG_COLOR_CONTROL_OUTLINE_CSS,
        },
      }),
    ),
};

/** S2's Color control face outline (`outline 1px gray-1000/10`, offset −1 — `colorHandle.ts`). */
/** S2 `ColorSwatch.tsx`'s background for the swatch color (`#rrggbbaa` — `_swatchColor`). */
function colorSwatchBackground(color: unknown): CSSProperties {
  if (typeof color !== "string" || !/^#[0-9a-f]{8}$/i.test(color)) return {};
  const alpha = Number.parseInt(color.slice(7), 16);
  if (alpha === 255) return {};
  if (alpha > 0)
    return {
      background: `linear-gradient(${color}, ${color}), ${CATALOG_COLOR_SWATCH_CHECKER_CSS}`,
    };
  const half = CATALOG_COLOR_SWATCH_SLASH.width / 2;
  const red = tokenToCSSVar(CATALOG_COLOR_SWATCH_SLASH.token as TokenRef);
  return {
    background: `linear-gradient(to bottom right, transparent calc(50% - ${half}px), ${red} calc(50% - ${half}px) calc(50% + ${half}px), transparent calc(50% + ${half}px)) no-repeat`,
  };
}

const COLOR_FACE_OUTLINE: CSSProperties = {
  outline: CATALOG_COLOR_CONTROL_OUTLINE_CSS,
  outlineOffset: -CATALOG_COLOR_CONTROL_OUTLINE.width,
};

/** Keys RAC writes on a ColorThumb · ColorWheelTrack from the control's state (`useColorWheel` · `ColorThumb`). */
const RAC_COLOR_PART_KEYS = [
  "width",
  "height",
  "background",
  "backgroundColor",
  "backgroundImage",
  "clipPath",
] as const;

function withoutRacColorPart(style: CSSProperties): CSSProperties {
  const out = { ...style };
  for (const key of RAC_COLOR_PART_KEYS) delete out[key];
  return out;
}

/** Keys RAC's SliderFill · SliderThumb place by the Slider's state (`useSliderThumb` · `SliderFill`). */
const RAC_PLACED_KEYS = [
  "position",
  "left",
  "right",
  "top",
  "bottom",
  "insetInlineStart",
  "transform",
] as const;

/**
 * S2 `trackStyle: thick` on a Slider's bar · fill (the derived `trackStyle`): the S2 sm corner, and
 * the bar's 16 height (ADR-295 후속: an S2 `size()` number — the device formula of the desktop px).
 */
function sliderThickTrack(
  node: CatalogConsumerNode,
  style: CSSProperties,
  bar: boolean,
): { style: CSSProperties; "data-track-style"?: "thick" } {
  if (node.derivedProps?.trackStyle !== "thick") return { style };
  return {
    "data-track-style": "thick",
    style: {
      ...style,
      ...(bar
        ? { height: catalogDeviceScaledCss(CATALOG_SLIDER_THICK_TRACK.height) }
        : {}),
      borderRadius: CATALOG_SLIDER_THICK_TRACK.radius,
    },
  };
}

/**
 * S2 1.8.2 Slider value text (`Slider.tsx` — the presence's `_valueChars` · `_valueAlign`): `${n}ch`
 * wide and at least as wide (an authored width wins), tabular digits, its text at its row's side.
 * The SliderOutput rule's box is a flex box, where `text-align` does not move the text (its
 * anonymous item is only as wide as the text) — `justify-content` does, as S2's `textAlign` on its
 * blockified `<output>`. The Canvas reads the same (`sliderValueWidth`, `sliderValueText`).
 */
function sliderValueStyle(
  node: CatalogConsumerNode,
  style: CSSProperties,
): CSSProperties {
  const chars = node.derivedProps?._valueChars;
  if (typeof chars !== "number") return style;
  const align = node.derivedProps?._valueAlign;
  return {
    width: `${chars}ch`,
    minWidth: `${chars}ch`,
    ...style,
    fontVariantNumeric: "tabular-nums",
    justifyContent: align === "end" ? "flex-end" : "flex-start",
  };
}

function withoutRacPlacement(style: CSSProperties): CSSProperties {
  const out = { ...style };
  for (const key of RAC_PLACED_KEYS) delete out[key];
  return out;
}

/** A progress part's element (a ProgressBar's · Meter's value text, track and fill). */
function progressPart(
  node: CatalogConsumerNode,
  style: CSSProperties,
  className: string,
  children: ReactElement[] = [],
): ReactElement {
  return createElement(
    "div",
    { key: node.id, "data-catalog-id": node.id, className, style },
    ...children,
  );
}

/** ADR-335 — a Meter's · ProgressBar's value text: its static leaf (`span.value`). */
function progressValue(
  component: typeof MeterValue | typeof ProgressBarValue,
  node: CatalogConsumerNode,
  style: CSSProperties,
): ReactElement {
  return createElement(
    component,
    {
      key: node.id,
      "data-catalog-id": node.id,
      // (Its own class: an authored class follows it — `withHtmlId` — as on the `span` before.)
      className: "value",
      style:
        node.visual.whiteSpace !== undefined
          ? {
              ...style,
              whiteSpace: node.visual.whiteSpace as CSSProperties["whiteSpace"],
            }
          : style,
    },
    String(node.props.children ?? ""),
  );
}

/**
 * The element of a node-tree field's control Group, by the field's binding (ADR-256 Phase 2c ·
 * 6b · 6d): RAC's `Group` — a ComboBox's also carries its container class (the field rule's
 * selector for the box · the parts' row). Like any Group it passes the author's `role`
 * and its render props as the state frame of the `showWhen` nodes inside (Decision 7); its states
 * go only when the author set them — `false` would override the field's own (RAC's `GroupContext`).
 */
const NODE_TREE_CONTROL_CLASSES: Readonly<Record<string, string | undefined>> =
  {
    numberfield: undefined,
    // (RAC's DatePicker · DateRangePicker · ComboBox take this Group as their Popover's trigger —
    // `GroupContext` ref, ADR-256 Phase 6d · 6e.)
    datepicker: undefined,
    daterangepicker: undefined,
    combobox: "react-aria-Group combobox-container",
    // (S2 `FieldGroup` around a TextField's · TextArea's · ColorField's Input and a DateField's ·
    //  TimeField's DateInput — 2026-11-14.)
    textfield: undefined,
    textarea: undefined,
    // (S2 체크리스트 §4.1: a TokenField's box around its TokenInput — S2 TextArea's `FieldGroup`.)
    tokenfield: undefined,
    colorfield: undefined,
    datefield: undefined,
    timefield: undefined,
    // (2026-11-13: S2 SearchField's `FieldGroup` around its glyph · Input · clear button.)
    searchfield: undefined,
  };
/**
 * Fields whose control Group is S2's `FieldGroup role="presentation"` taking the field's invalid ·
 * disabled itself: RAC's TextField · SearchField give no `GroupContext`, and a DateField's · TimeField's
 * is its DateInput's (`DATE_BOX_GROUP_BINDINGS` — S2 `DateField.tsx` passes `role="presentation"` ·
 * `isDisabled` · `isInvalid` to the `FieldGroup`).
 */
/** Date fields whose RAC `GroupContext` belongs to their DateInput, not to the box Group around it. */
const DATE_BOX_GROUP_BINDINGS: ReadonlySet<string> = new Set([
  "datefield",
  "timefield",
]);
const PREFIX_GROUP_BINDINGS: ReadonlySet<string> = new Set([
  "textfield",
  "textarea",
  // (RAC's TokenField gives no `GroupContext` either.)
  "tokenfield",
  "colorfield",
  "searchfield",
  "datefield",
  "timefield",
]);

/** The DOM id of a prefix (its author id, else one from the node) — the input names it (S2). */
export function catalogFieldPrefixDomId(node: CatalogConsumerNode): string {
  return node.htmlId ?? `prefix-${node.id.replace(/[^A-Za-z0-9_-]/g, "_")}`;
}

/**
 * ADR-259 Phase 2 — S2 `FieldGroup` (`Field.tsx:258-273`): a press on the box that is not on a
 * button or the input (the prefix, the padding) focuses the input — mouse `pointerdown`, touch
 * `touchend`.
 */
function forwardFocus(event: {
  target: EventTarget | null;
  currentTarget: EventTarget;
  preventDefault: () => void;
}): void {
  const target = event.target as Element | null;
  if (
    !target ||
    (target as HTMLElement).isContentEditable ||
    target.closest('button,input,textarea,[role="button"]')
  )
    return;
  event.preventDefault();
  // (A TokenField's TokenInput is RAC's contenteditable `div`.)
  (event.currentTarget as Element)
    .querySelector<HTMLElement>('input, textarea, [contenteditable="true"]')
    ?.focus();
}

/**
 * S2 `FieldErrorIcon` in an invalid field's box (`fieldPrefix.ts` `catalogFieldErrorIcon`): the glyph
 * element after its input. The input keeps the glyph's room at its end (its end padding), so the glyph
 * takes no room of its own — its start margin pulls it back over that room (and the box's gap before
 * it), its end margin is the rest: the Canvas draws it at the same place on the input.
 */
function withFieldErrorIcon(
  root: CatalogCompositionRoot,
  group: CatalogConsumerNode,
  field: CatalogConsumerNode,
  box: { buttoned: boolean },
  children: ReactElement[],
): ReactElement[] {
  const at = children.findIndex(
    (child) =>
      isValidElement(child) &&
      child.type === CatalogDomNode &&
      typeof root.domInputs.get((child.props as CatalogDomNodeProps).id)
        ?.derivedProps?._fieldErrorIcon === "number",
  );
  if (at < 0) return children;
  const input = root.domInputs.get(
    (children[at]!.props as CatalogDomNodeProps).id,
  )!;
  const size = Number(input.derivedProps!._fieldErrorIcon);
  const end = Number(input.derivedProps!._fieldErrorIconEnd ?? 0);
  const authored = authoredStyle(root, group) as CSSProperties;
  const gap =
    authored.columnGap ??
    authored.gap ??
    catalogFieldBoxStyle(
      field.props.size,
      catalogTypeName(root, field),
      box.buttoned,
    ).gap ??
    0;
  const gapCss = typeof gap === "number" ? `${gap}px` : String(gap);
  return [
    ...children.slice(0, at + 1),
    createElement(Icon, {
      key: "field-error-icon",
      "aria-hidden": true,
      "data-field-error-icon": "",
      iconName: CATALOG_FIELD_ERROR_ICON,
      style: {
        flexShrink: 0,
        width: size,
        height: size,
        fontSize: size,
        color: "var(--negative)",
        alignSelf:
          input.derivedProps?._fieldErrorIconTop === true
            ? "flex-start"
            : "center",
        marginInlineStart: `calc(${-(end + size)}px - ${gapCss})`,
        marginInlineEnd: end,
      },
    }),
    ...children.slice(at + 1),
  ];
}

function nodeTreeControlGroup(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  field: CatalogConsumerNode,
  className: string | undefined,
  children: ReactElement[],
): ReactElement {
  const role = node.props.role;
  const box = catalogFieldBox(
    node,
    (id) => root.domInputs.get(id),
    (record) => catalogTypeName(root, record),
  );
  const ownGroup = PREFIX_GROUP_BINDINGS.has(field.bindingId ?? "");
  const disabled = field.props.isDisabled === true;
  if (box) children = withFieldErrorIcon(root, node, field, box, children);
  // The input's name: its label, then the prefix (S2 `FieldGroup` extends `InputContext` — not a
  // TextArea's, S2 G0 oracle).
  const prefixId =
    box?.prefix &&
    !CATALOG_PREFIX_UNNAMED_FIELDS.has(catalogTypeName(root, field))
      ? catalogFieldPrefixDomId(box.prefix)
      : undefined;
  const content = prefixId
    ? createElement(RAC.InputContext.Consumer as ElementType, {
        children: (ctx: Record<string, unknown> | null) =>
          createElement(
            RAC.InputContext.Provider,
            {
              value: {
                ...(ctx ?? {}),
                "aria-labelledby": ctx?.["aria-labelledby"]
                  ? `${String(ctx["aria-labelledby"])} ${prefixId}`
                  : prefixId,
              },
            },
            ...children,
          ),
      })
    : undefined;
  // A DateField's · TimeField's `GroupContext` (the field props · ref RAC gives its DateInput) passes
  //   this box to the DateInput inside: the box takes only its own presentation role and the field's
  //   states — one element carries the field's id, role and key handling.
  const passesGroupContext = DATE_BOX_GROUP_BINDINGS.has(field.bindingId ?? "");
  const group = (fieldGroupContext?: unknown) =>
    createElement(RAC.Group, {
      key: node.id,
      "data-catalog-id": node.id,
      ...(className || box
        ? {
            className: [
              className ?? "react-aria-Group",
              box && CATALOG_FIELD_BOX_CLASS,
            ]
              .filter(Boolean)
              .join(" "),
          }
        : {}),
      ...(role === "region" || role === "presentation"
        ? { role }
        : ownGroup
          ? { role: "presentation" }
          : {}),
      ...Object.fromEntries(
        (["isDisabled", "isInvalid", "isReadOnly"] as const)
          .filter(
            (key) =>
              node.props[key] === true ||
              (ownGroup && field.props[key] === true),
          )
          .map((key) => [key, true]),
      ),
      // ADR-259 Phase 2: the prefix box (S2 `FieldGroup`) — the Input rule's sheet draws it
      // (`FieldBox`) at the field's size and quiet state; a press on it focuses the input.
      ...(box
        ? {
            "data-size": String(field.props.size ?? "M"),
            "data-variant": "default",
            ...(field.props.isQuiet === true ? { "data-quiet": "true" } : {}),
            style: (() => {
              const style = catalogFieldBoxStyle(
                field.props.size,
                catalogTypeName(root, field),
                box.buttoned,
              );
              const device = catalogFieldBoxDeviceLengths(
                field.props.size,
                catalogTypeName(root, field),
                style,
              );
              return {
                display: style.display,
                flexDirection: style.flexDirection,
                alignItems: style.alignItems,
                width: style.width,
                ...(style.height !== undefined ? { height: style.height } : {}),
                ...(style.minWidth !== undefined
                  ? { minWidth: style.minWidth }
                  : {}),
                paddingTop: device.paddingTop ?? style.paddingTop,
                paddingRight: device.paddingRight ?? style.paddingRight,
                paddingBottom: device.paddingBottom ?? style.paddingBottom,
                paddingLeft: device.paddingLeft ?? style.paddingLeft,
                // (S2 NumberField: the stepper gap is the Group's own — authored rowGap · columnGap win.)
                ...(style.gap !== undefined
                  ? {
                      rowGap: device.gap ?? style.gap,
                      columnGap: device.gap ?? style.gap,
                    }
                  : {}),
                // (A quiet box's corners · fill are the quiet state's — a SearchField's pill stays out.)
                ...quietStyle(node, authoredStyle(root, node)),
              };
            })(),
            ...(disabled
              ? {}
              : {
                  onPointerDown: (event: {
                    pointerType: string;
                    target: EventTarget | null;
                    currentTarget: EventTarget;
                    preventDefault: () => void;
                  }) => {
                    if (event.pointerType === "mouse") forwardFocus(event);
                  },
                  onTouchEnd: forwardFocus,
                }),
          }
        : { style: authoredStyle(root, node) }),
      children: catalogStateChildren(node.id, () => {
        const parts = content ? [content] : children;
        return passesGroupContext
          ? [
              createElement(
                RAC.GroupContext.Provider,
                { key: "field-group", value: fieldGroupContext as never },
                ...parts,
              ),
            ]
          : parts;
      }),
    } as unknown as Parameters<typeof RAC.Group>[0]);
  if (!passesGroupContext) return group();
  return createElement(RAC.GroupContext.Consumer as ElementType, {
    key: node.id,
    children: (fieldGroupContext: unknown) =>
      createElement(
        RAC.GroupContext.Provider,
        { value: null },
        group(fieldGroupContext),
      ),
  });
}

/** A toggle's text in its RAC button (ADR-256 Phase 3): a `span` with the Label rule's look. */
const toggleTextBinding: DomBinding = (node, style, children) =>
  createElement(
    "span",
    {
      key: node.id,
      "data-catalog-id": node.id,
      className: "react-aria-Label",
      style,
    },
    String(node.props.children ?? ""),
    ...children,
  );

// S2 HelpText shows description only while valid, including RAC client validation.
function CatalogFieldDescription(props: Parameters<typeof Text>[0]) {
  const validation = useContext(RAC.FieldErrorContext);
  return validation?.isInvalid ? null : createElement(Text, props);
}

const fieldErrorBinding: DomBinding = (node, style) =>
  createElement(
    RAC.FieldError,
    {
      key: node.id,
      "data-catalog-id": node.id,
      "data-disabled": node.derivedProps?.isDisabled || undefined,
      "data-variant": "default",
      style,
    } as Parameters<typeof RAC.FieldError>[0],
    String(node.props.children ?? "") || undefined,
  );

/**
 * S2 체크리스트 §4.1 TokenField Phase 4 — a TokenField's error part: RAC TokenField has no FieldError
 * context, so its text at the id the field's `aria-describedby` names (`CatalogTokenFieldError`). It
 * shows while the field is invalid with a message (`catalogFieldHintShown`).
 */
const tokenFieldErrorBinding: DomBinding = (node, style) =>
  createElement(
    CatalogTokenFieldError,
    { key: node.id, "data-catalog-id": node.id, style },
    String(node.props.children ?? ""),
  );

/**
 * ADR-256 Phase 5d — a TagGroup's error part (a FieldError origin instance): the reference's
 * `Text[slot=errorMessage]` in the TagGroup's text context (a TagGroup has no validation, so no
 * RAC FieldError context — the part shows while it has a message, `presentWhen`).
 */
const tagGroupErrorBinding: DomBinding = (node, style) =>
  createElement(
    RAC.Text,
    {
      key: node.id,
      "data-catalog-id": node.id,
      slot: "errorMessage",
      className: "react-aria-FieldError",
      style,
    } as Parameters<typeof RAC.Text>[0],
    String(node.props.children ?? ""),
  );

/**
 * Hint hosts RAC gives no validation (S2 HelpText — the DOM hides their hint parts by the Canvas
 * predicate, `catalogFieldHintShown`) → their FieldError part's binding.
 */
const UNVALIDATED_HINT_ERROR_BINDINGS: Readonly<Record<string, DomBinding>> = {
  TagGroup: tagGroupErrorBinding,
  TokenField: tokenFieldErrorBinding,
};

/**
 * The quiet state of a field's box part (`data-quiet` — the part rule's `&[data-quiet]`): the
 * part of a quiet field (`derivedProps.isQuiet`, `presence.ts`).
 */
const quietState = (node: CatalogConsumerNode) =>
  node.derivedProps?.isQuiet === true ? { "data-quiet": "true" } : {};

/**
 * What the quiet state itself draws — no fill, an underline, square corners: a rest value the
 * document wrote for those (a SearchField's pill radius on its Input) stays out of the inline
 * style while the part is quiet, so the part sheet's state shows (as a Button's state paint).
 */
const QUIET_STATE_KEYS: ReadonlySet<string> = new Set([
  "background",
  "backgroundColor",
  "borderColor",
  "borderRadius",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomRightRadius",
  "borderBottomLeftRadius",
  "boxShadow",
]);

const quietStyle = (
  node: CatalogConsumerNode,
  style: CSSProperties,
): CSSProperties =>
  node.derivedProps?.isQuiet === true
    ? (Object.fromEntries(
        Object.entries(style).filter(([key]) => !QUIET_STATE_KEYS.has(key)),
      ) as CSSProperties)
    : style;

/**
 * A field's Input node (ADR-253): a RAC `Input` — the `<textarea>` of a TextArea — inside the
 * field's RAC context, which gives it its id, value and state. Its box is the Input rule's sheet
 * at the node's size (`data-size`, the field's); `style` carries only what the document wrote
 * (the Input origin's override, this node's own values). Nothing the field's context already
 * provides is passed.
 */
function fieldInputBinding(
  node: CatalogConsumerNode,
  style: CSSProperties,
  field: CatalogConsumerNode,
): ReactElement {
  const text = (key: string) =>
    typeof node.props[key] === "string" && node.props[key]
      ? { [key]: node.props[key] }
      : {};
  const multiline = field.bindingId === "textarea";
  const rows = typeof field.props.rows === "number" ? field.props.rows : 3;
  // ADR-295 Phase 3: the rows box over the device variables (the touch set's line and height).
  if (multiline) {
    style = { ...style };
    catalogDeviceRowsHeightCss(style, node.visual, rows);
  }
  const component = multiline
    ? RAC.TextArea
    : field.bindingId === "otpinput"
      ? OtpCodeInput
      : field.bindingId === "textfield" && node.props.type === "password"
        ? PasswordVisibilityInput
        : RAC.Input;
  return createElement(component as ElementType, {
    key: node.id,
    "data-catalog-id": node.id,
    ...(typeof node.props.size === "string"
      ? { "data-size": node.props.size }
      : {}),
    ...quietState(node),
    // (`type` is a TextField's own prop: any other field's RAC context sets its input's type —
    // a SearchField's `search`.)
    ...(multiline
      ? { rows }
      : field.bindingId === "textfield"
        ? text("type")
        : {}),
    ...text("placeholder"),
    "data-authored-color": style.color !== undefined || undefined,
    style: quietStyle(node, style),
  });
}

/**
 * A date field's DateInput node (ADR-253): a RAC `DateInput` — its segments are RAC's — inside
 * the field's RAC context. Its box is the DateInput rule's sheet at the node's size
 * (`data-size`); `style` carries only what the document wrote. `slot` is RAC's named slot of a
 * range picker's pair (`start` · `end`).
 */
/**
 * ADR-259 Phase 2 — an Input (DateInput) in a field box (S2 `FieldGroup`): the Group draws the box, the
 * Input lays its own down (`CATALOG_FIELD_BOX_INPUT_STYLE` — the Canvas layout · paint read the same).
 * These are its defaults there: what the author wrote on it comes after and wins. Empty elsewhere.
 */
function laidFieldBoxInput(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CSSProperties {
  return catalogFieldBoxInputDomStyle(
    node,
    (id) => root.domInputs.get(id),
    (entry) => catalogTypeName(root, entry),
  );
}

function fieldDateInputBinding(
  node: CatalogConsumerNode,
  style: CSSProperties,
  children: ReactElement[] = [],
): ReactElement {
  // ADR-256 Phase 9 (Decision 13): its segment node is the template RAC draws per segment.
  const segment = repeatTemplatePart(children, "datesegment");
  return createElement(
    RAC.DateInput,
    {
      key: node.id,
      "data-catalog-id": node.id,
      ...(typeof node.props.size === "string"
        ? { "data-size": node.props.size }
        : {}),
      ...quietState(node),
      ...(typeof node.props.slot === "string" && node.props.slot
        ? { slot: node.props.slot }
        : {}),
      style: quietStyle(node, style),
    } as unknown as Parameters<typeof RAC.DateInput>[0],
    ((part: Parameters<typeof RAC.DateSegment>[0]["segment"]) =>
      segment
        ? createElement(DateSegmentPart.Provider, { value: part }, segment)
        : createElement(RAC.DateSegment, { segment: part })) as never,
  );
}

/** A Button's own `isDisabled`, or its ButtonGroup's (S2 — every Button in the group, `presence.ts`). */
const buttonDisabled = (node: CatalogConsumerNode) =>
  node.props.isDisabled === true || node.derivedProps?.isDisabled === true;

/** A Button node's element (its RAC slot resolved in the parent's Button context). */
/** S2 form · focus props of a Button · ActionButton (binding — editorHidden): the authored ones. */
function buttonFormFocusProps(
  node: CatalogConsumerNode,
): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const key of Object.keys(BUTTON_FORM_FOCUS_ACCEPTS))
    if (node.props[key] !== undefined) props[key] = node.props[key];
  return props;
}

function buttonElement(
  node: CatalogConsumerNode,
  style: CSSProperties,
  children: ReactElement[],
  resolution: RacSlotResolution,
): ReactElement {
  // A TreeItem's expand button (RAC's `chevron` slot — ADR-256 Phase 5h): the reference's plain
  // RAC Button, which `Tree.css` styles (`.react-aria-Button[slot=chevron] { all: unset }`) — the
  // filled `.button-base` paint of a later layer stays off.
  // A Disclosure's trigger (RAC's `trigger` slot — ADR-256 Phase 8c) is the reference's plain RAC
  // Button too: the Disclosure sheet styles it (`.react-aria-Button[slot='trigger']`).
  // A calendar's previous · next Buttons (RAC's `previous` · `next` slots — ADR-256 Phase 9) are the
  // reference starter's plain RAC Buttons too: the calendar sheets style them
  // (`.react-aria-Calendar header > .react-aria-Button`). Only in a calendar (`_calendarNav` — the
  // Canvas' `catalogCalendarNavButton`): an EventCalendar's `previous` · `next` are full Buttons,
  // as the Canvas draws them.
  if (
    resolution.kind === "named" &&
    (resolution.slot === "chevron" ||
      resolution.slot === "trigger" ||
      ((resolution.slot === "previous" || resolution.slot === "next") &&
        node.derivedProps?._calendarNav === true))
  )
    return createElement(
      RAC.Button,
      {
        "data-catalog-id": node.id,
        slot: resolution.slot,
        // (What the document says, as below — Phase 8 판독 M2.)
        ...(buttonDisabled(node) ? { isDisabled: true } : {}),
        ...(node.props.autoFocus === true ? { autoFocus: true } : {}),
        style,
      } as Parameters<typeof RAC.Button>[0],
      ...children,
      ...(node.props.children === undefined || node.props.children === ""
        ? []
        : [String(node.props.children)]),
    );
  return createElement(
    Button,
    {
      "data-catalog-id": node.id,
      variant: node.props.variant,
      size: node.props.size,
      fillStyle: node.props.fillStyle,
      staticColor: catalogEffectiveStaticColor(node),
      type: node.props.type,
      // Only what the document says (ADR-253 Decision 5): RAC puts an explicit prop over its
      // parent's context, so a default `false` would undo a field's disabled stepper.
      ...(buttonDisabled(node) ? { isDisabled: true } : {}),
      // (S2 `isPending` — the shared Button hides its content and shows the pending circle,
      //  `buttonPending.ts`; RAC marks the element and blocks the press.)
      ...(node.props.isPending === true ? { isPending: true } : {}),
      ...(node.props.autoFocus === true ? { autoFocus: true } : {}),
      ...buttonFormFocusProps(node),
      // RAC's named slot of the parent this Button belongs to (a NumberField's steppers) —
      // ADR-256 Decision 4: the slot the context resolves to (`null` = detached).
      ...racSlotProps(resolution),
      // (A quiet Select's trigger: the field sheet draws the quiet box — `data-quiet` keeps the
      // filled Button paint off, and a rest paint the document wrote stays out while quiet, as
      // on a quiet field's Input.)
      ...quietState(node),
      // (A field's own button keeps its size's corner — the Button rule's `field-button` blocks;
      //  a Button elsewhere is S2's pill.)
      ...(typeof node.derivedProps?.fieldButton === "string"
        ? { "data-field-button": node.derivedProps.fieldButton }
        : {}),
      ...(node.derivedProps?._searchFieldPart === true
        ? { "data-search-field-part": "true" }
        : {}),
      ...(node.derivedProps?._pickerTrigger === true
        ? {
            "data-picker": "true",
            "data-invalid": node.derivedProps._pickerInvalid || undefined,
          }
        : {}),
      style: quietStyle(node, style),
    } as unknown as Parameters<typeof Button>[0],
    ...children,
    ...(node.props.children === undefined || node.props.children === ""
      ? []
      : [String(node.props.children)]),
  );
}

/**
 * A resolution with no context to connect to — detached, not connected, or no provider above
 * (rendered as the plain element, the DOM it had before ADR-256).
 */
function detachedSlot(resolution: RacSlotResolution): boolean {
  return (
    resolution.kind === "detached" ||
    resolution.kind === "unconnected" ||
    resolution.kind === "none"
  );
}

/** Binding ids with a product DOM binding (census and consumers read this, not a copy). */
export const CATALOG_DOM_BINDING_IDS: ReadonlySet<string> = new Set(
  Object.keys(bindings),
);

/**
 * RAC overlays render nothing while closed (D1): a Tooltip/Popover/Modal without an open trigger,
 * and a Dialog inside a DialogTrigger. Their Canvas nodes stay; their DOM is absent.
 */
function isClosedOverlay(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  if (CATALOG_DOM_OVERLAY_BINDINGS.has(node.bindingId ?? "")) return true;
  return (
    node.bindingId === "dialog" &&
    root.domInputs.get(node.parentId)?.bindingId === "dialogtrigger"
  );
}

export const CATALOG_DOM_OVERLAY_BINDINGS: ReadonlySet<string> = new Set([
  "tooltip",
  "popover",
  "modal",
  "sheetoverlay",
]);

/**
 * Whether `id` renders its own DOM element: false inside a child-owning RAC parent and for a
 * closed overlay and its subtree.
 */
export function catalogDomRendersNode(
  root: CatalogCompositionRoot,
  id: string,
): boolean {
  const self = root.domInputs.get(id);
  if (self && isClosedOverlay(root, self)) return false;
  if (self && catalogOwnerDrawnPart(root, self)) return false;
  const selfParent = self ? root.domInputs.get(self.parentId) : undefined;
  if (
    self &&
    selfParent &&
    CATALOG_DELEGATED_DOM[selfParent.bindingId ?? ""]?.absorbsChild?.(
      self,
      selfParent,
      root,
    )
  )
    return false;
  let child = self;
  let parentId = self?.parentId;
  const path: CatalogConsumerNode[] = [];
  while (child && parentId) {
    path.push(child);
    const parent = root.domInputs.get(parentId);
    if (!parent) return true;
    const delegated = CATALOG_DELEGATED_DOM[parent.bindingId ?? ""];
    if (
      isClosedOverlay(root, parent) ||
      delegated?.ownsChild?.(child, parent, root) ||
      path.some((node) => delegated?.ownsDescendant?.(node, parent, root))
    )
      return false;
    child = parent;
    parentId = parent.parentId;
  }
  return true;
}

/** Authored visual writes → inline CSS for rule-backed nodes (library values are class CSS). */
const TYPOGRAPHY_KEYS: ReadonlySet<string> = new Set([
  "fontFamily",
  "fontStyle",
  "letterSpacing",
  "textAlign",
  "textTransform",
  "textDecoration",
  "whiteSpace",
  "wordBreak",
  "overflowWrap",
  "textOverflow",
]);

/**
 * ADR-257 Phase 3 — a Table cell's text box (the rule's S2 `align` · `overflowMode` blocks): the
 * Canvas paints these on a cell · column text leaf (`canvasBinding` `text`), so its DOM element
 * takes them inline too. A Badge's (ADR-257 후속 — S2 `overflowMode`) the same way: its rule
 * painter draws its text with them.
 */
const RULE_TEXT_BOX_BINDINGS: ReadonlySet<string> = new Set([
  "cell",
  "column",
  "badge",
]);

const RULE_TEXT_BOX_CSS: Readonly<
  Record<string, (value: unknown) => CSSProperties>
> = {
  textAlign: (value) => ({
    textAlign: String(value) as CSSProperties["textAlign"],
  }),
  whiteSpace: (value) => ({
    whiteSpace: String(value) as CSSProperties["whiteSpace"],
  }),
  textOverflow: (value) => ({ textOverflow: String(value) }),
  overflowWrap: (value) => ({
    overflowWrap: String(value) as CSSProperties["overflowWrap"],
  }),
};

const AUTHORED_CSS: Readonly<
  Record<string, (value: unknown) => CSSProperties>
> = {
  fill: (value) => ({ backgroundColor: cssColor(value) }),
  backgroundColor: (value) => ({ backgroundColor: cssColor(value) }),
  color: (value) => ({ color: cssColor(value) }),
  borderColor: (value) => ({ borderColor: cssColor(value) }),
  radius: (value) => ({ borderRadius: Number(value) }),
  // (A length string — an origin's `"1px"` — as written; a number is px.)
  borderWidth: (value) => ({
    borderWidth:
      typeof value === "string" && Number.isNaN(Number(value))
        ? value
        : Number(value),
  }),
  fontSize: (value) => ({ fontSize: Number(value) }),
  fontWeight: (value) => ({ fontWeight: Number(value) }),
  width: (value) => ({ width: cssLength(value as CatalogLength) }),
  height: (value) => ({ height: cssLength(value as CatalogLength) }),
  minWidth: (value) => ({ minWidth: cssLength(value as CatalogLength) }),
  minHeight: (value) => ({ minHeight: cssLength(value as CatalogLength) }),
  // ADR-909: shorthands go out as their longhands — React writes inline styles key by key, so a
  // shorthand next to its longhands lets a later shorthand change overwrite the longhand the
  // Canvas keeps (`AUTHORED_PRECEDENCE` orders them like `catalogBoxModel`).
  gap: (value) => ({
    rowGap: cssLength(value as CatalogLength),
    columnGap: cssLength(value as CatalogLength),
  }),
  padding: (value) => ({
    paddingTop: cssLength(value as CatalogLength),
    paddingRight: cssLength(value as CatalogLength),
    paddingBottom: cssLength(value as CatalogLength),
    paddingLeft: cssLength(value as CatalogLength),
  }),
  paddingX: (value) => ({
    paddingLeft: cssLength(value as CatalogLength),
    paddingRight: cssLength(value as CatalogLength),
  }),
  paddingY: (value) => ({
    paddingTop: cssLength(value as CatalogLength),
    paddingBottom: cssLength(value as CatalogLength),
  }),
  paddingTop: (value) => ({ paddingTop: cssLength(value as CatalogLength) }),
  paddingRight: (value) => ({
    paddingRight: cssLength(value as CatalogLength),
  }),
  paddingBottom: (value) => ({
    paddingBottom: cssLength(value as CatalogLength),
  }),
  paddingLeft: (value) => ({ paddingLeft: cssLength(value as CatalogLength) }),
  lineHeight: (value) => ({ lineHeight: Number(value) }),
  opacity: (value) => ({ opacity: Number(value) }),
  overflow: (value) => ({
    overflow: String(value) as CSSProperties["overflow"],
  }),
  borderStyle: (value) => ({
    borderStyle: String(value) as CSSProperties["borderStyle"],
  }),
  ...Object.fromEntries(
    [...CATALOG_AUTHORED_PAINT_KEYS].map((key) => [
      key,
      (value: unknown) =>
        catalogAuthoredPaintCss({
          visual: { [key]: value as never },
        }) as CSSProperties,
    ]),
  ),
};

/**
 * Whether a Column is a row header: a column marked `isRowHeader`, else the first named column not
 * marked `false` (Round 12 — RAC throws without one, so a header whose columns are all marked
 * `false` still has its first named column name the rows).
 */
function columnIsRowHeader(
  root: CatalogCompositionRoot,
  column: CatalogConsumerNode,
): boolean {
  if (column.props.isRowHeader === true) return true;
  const header = root.domInputs.get(column.parentId);
  const columns = (header?.children ?? [])
    .map((id) => root.domInputs.get(id))
    .filter(
      (child): child is CatalogConsumerNode =>
        !!child && catalogTypeName(root, child) === "Column",
    );
  // (Not a selection column — its `Checkbox[slot=selection]` names no row, ADR-256 Phase 5i-2.
  //  One rule with the session's Table state — `catalogTableColumnRoles`, ADR-315.)
  const roles = catalogTableColumnRoles(columns, (id) => {
    const box = root.domInputs.get(id);
    return (
      !!box &&
      catalogTypeName(root, box) === "Checkbox" &&
      box.props.slot === "selection"
    );
  });
  return (
    roles[columns.findIndex((child) => child.id === column.id)]?.rowHeader ===
    true
  );
}

/**
 * A SubmenuTrigger's children as RAC reads them — its item, then the Popover holding the submenu
 * (`children[0]` · `children[1]`), whatever the authored order (ADR-256 Phase 5 Round 12). Without
 * a Popover yet the item alone is drawn, as a plain item.
 */
function submenuTriggerChildren(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): readonly string[] {
  const first = (type: string) =>
    node.children.find((id) => {
      const child = root.domInputs.get(id);
      return !!child && catalogTypeName(root, child) === type;
    });
  const item = first("MenuItem");
  const popover = first("Popover");
  return item ? (popover ? [item, popover] : [item]) : [];
}

/** The overlays between a Dialog and its DialogTrigger (RAC's trigger context reaches through). */
const DIALOG_TRIGGER_OVERLAYS = new Set(["Modal", "ModalOverlay", "Popover"]);

/** The Dialog sits in a DialogTrigger's overlay (layout frames skipped — `catalogDomPartParent`). */
function inDialogTrigger(
  root: CatalogCompositionRoot,
  dialog: CatalogConsumerNode,
): boolean {
  for (
    let parent = catalogDomPartParent(root, dialog);
    parent;
    parent = catalogDomPartParent(root, parent)
  ) {
    const type = catalogTypeName(root, parent);
    if (type === "DialogTrigger") return true;
    if (!type || !DIALOG_TRIGGER_OVERLAYS.has(type)) return false;
  }
  return false;
}

/**
 * The Dialog sits in a DatePicker's · DateRangePicker's Popover (S2 `CalendarPopover`, 2026-11-18):
 * RAC's picker names it (`DialogContext` — `aria-labelledby` = the picker's label), so no fallback.
 */
function inPickerPopover(
  root: CatalogCompositionRoot,
  dialog: CatalogConsumerNode,
): boolean {
  const popover = catalogDomPartParent(root, dialog);
  if (!popover || catalogTypeName(root, popover) !== "Popover") return false;
  const picker = catalogDomPartParent(root, popover);
  return (
    picker?.bindingId === "datepicker" ||
    picker?.bindingId === "daterangepicker"
  );
}

/** A Dialog's title: a Heading below it with RAC's `title` slot (not one of a nested Dialog). */
function dialogTitleOf(
  root: CatalogCompositionRoot,
  dialog: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  const visit = (id: string): CatalogConsumerNode | undefined => {
    const record = root.domInputs.get(id);
    if (!record || record.hidden || record.bindingId === "dialog")
      return undefined;
    if (record.bindingId === "heading" && record.props.slot === "title")
      return record;
    for (const child of record.children) {
      const found = visit(child);
      if (found) return found;
    }
    return undefined;
  };
  for (const child of dialog.children) {
    const found = visit(child);
    if (found) return found;
  }
  return undefined;
}

/**
 * ADR-259 Phase 3 — a ContextualHelp's Popover holds a `slot="title"` Heading (S2 names the
 * Popover by it). The closed Popover is a hidden record (the Canvas draws no closed overlay), so
 * the search goes in regardless — a Heading the document hides itself (`showWhen`) is not a title.
 */
/** The title Heading id of an unavailable item's help Popover (its HTML id), when it has one. */
function catalogUnavailableHelpTitle(
  root: CatalogCompositionRoot,
  popover: CatalogConsumerNode,
): string | undefined {
  const owner = root.domInputs.get(popover.parentId);
  if (
    !owner ||
    owner.bindingId !== "unavailablemenuitemtrigger" ||
    owner.props.isUnavailable !== true
  )
    return undefined;
  const visit = (id: string): string | undefined => {
    const record = root.domInputs.get(id);
    if (!record) return undefined;
    if (record.bindingId === "heading" && record.props.slot === "title")
      return !record.showWhen && !catalogAbsentByValue(record)
        ? record.htmlId
        : undefined;
    for (const child of record.children) {
      const found = visit(child);
      if (found) return found;
    }
    return undefined;
  };
  for (const child of popover.children) {
    const found = visit(child);
    if (found) return found;
  }
  return undefined;
}

function contextualHelpTitled(
  root: CatalogCompositionRoot,
  help: CatalogConsumerNode,
): boolean {
  const visit = (id: string): boolean => {
    const record = root.domInputs.get(id);
    if (!record || record.bindingId === "contextualhelp") return false;
    if (record.bindingId === "heading" && record.props.slot === "title")
      return !record.showWhen && !catalogAbsentByValue(record);
    return record.children.some(visit);
  };
  return help.children.some(visit);
}

/** Menu item triggers RAC draws as a `SubmenuTrigger`, by binding id (the traits table's family). */
const SUBMENU_TRIGGER_BINDINGS: ReadonlySet<string> = componentTypeSet(
  "submenuTrigger",
  { lowercase: true },
);

/** Parents whose RAC `PopoverContext` places their Popover (ADR-256 Phase 5g · 6c · 6d · 6e). */
const CONTEXT_PLACED_POPOVER_PARENTS: ReadonlySet<string> = new Set([
  "MenuTrigger",
  ...componentTypeSet("submenuTrigger"),
  "Select",
  "ComboBox",
  "DatePicker",
  "DateRangePicker",
  // ADR-326 §5 — the field's `PopoverContext` places its open content (`bottom start`).
  "Cascader",
]);

/**
 * S2 1.8.0 Picker · ComboBox · MenuTrigger place their Popover from their own `direction` + `align`
 * (S2 `placement={`${direction} ${align}`}`, defaults bottom · start — RAC's `bottom start`). A
 * MenuTrigger's sideways direction (`left` · `right` · `start` · `end`) takes its other half from
 * `align`: start → top, end → bottom (S2 `MenuTrigger`).
 */
const S2_OVERLAY_POSITION_OWNERS: ReadonlySet<string> = new Set([
  "Select",
  "ComboBox",
  "MenuTrigger",
]);

/**
 * S2 1.8.0 `menuWidth` (px): a Picker's Popover takes it as its width (not when quiet — the trigger
 * width stays its minimum), a ComboBox's as `--trigger-width` (its width and minimum).
 * The viewport collision cap below constrains both the requested width and minimum.
 */
function s2MenuWidthStyle(
  ownerType: string,
  props: Readonly<Record<string, unknown>>,
): CSSProperties | undefined {
  const width = props.menuWidth;
  if (typeof width !== "number" || !(width > 0)) return undefined;
  if (ownerType === "Select")
    return props.isQuiet === true ? undefined : { width: `${width}px` };
  if (ownerType === "ComboBox")
    return { "--trigger-width": `${width}px` } as CSSProperties;
  return undefined;
}

/**
 * Registered components that drop DOM rest props: the marker is a `display: contents` wrapper.
 * (None now — the shared data Table was the one; the catalog Table is RAC's, ADR-256 Phase 5i.)
 */
const MARKER_WRAPPED_RULE_TYPES: ReadonlySet<string> = new Set<string>();

/**
 * DOM for a rule-backed node without a type binding: the registered RAC component
 * (`source.kind: "rac"`) or shared internal renderer, with `toRacProps` data attributes so the
 * generated class CSS applies. Components that compose their children from an element context
 * (the Preview's delegating renderers) need their own binding and fail here explicitly.
 */
/**
 * An Image's `img` source and text (S2 `Image` — `src` only when set, `alt=""` without one: no
 * text = decorative). The picture covers the box (S2 Card's image · `Avatar.tsx`), as the Canvas
 * image shape fits it (`ruleShapes` — cover).
 */
function imageElementProps(
  props: Readonly<Record<string, unknown>>,
): Record<string, string | number> & { alt: string; src?: string } {
  // ADR-235: an uploaded `asset:` ref resolves to its URL (`Avatar.tsx`); not ready yet = no src.
  const src =
    typeof props.src === "string" && props.src !== ""
      ? (resolveAssetUrl(props.src) ?? undefined)
      : undefined;
  // (S2 `Image`'s `img` attributes — 부록 D.2: the fetch hints and the intrinsic size, as authored.)
  const attributes: Record<string, string | number> = {};
  for (const key of Object.keys(IMAGE_ELEMENT_PROP_CONTRACTS)) {
    const value = props[key];
    if (typeof value === "string" ? value !== "" : typeof value === "number")
      attributes[key] = value as string | number;
  }
  return {
    ...attributes,
    ...(src ? { src } : {}),
    alt: typeof props.alt === "string" ? props.alt : "",
  };
}

/** ADR-316 — the page body is a layout's instance (its content slot is the layout's — ADR-304). */
function catalogPageBodyIsLayout(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  return !!catalogPageLayoutOf(root.runtime.graph, node.sourceId);
}

/** ADR-316 — a frame set as `main` is among the page body's records (the first render's answer). */
function catalogPageHasMainFrame(
  root: CatalogCompositionRoot,
  body: CatalogConsumerNode,
): boolean {
  const pending = [...body.children];
  while (pending.length) {
    const record = root.domInputs.get(pending.pop()!);
    if (!record) continue;
    if (
      record.bindingId === "frame" &&
      catalogFrameElementType(record.props) === "main"
    )
      return true;
    pending.push(...record.children);
  }
  return false;
}

function ruleDom(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  children: ReactElement[],
  context: CatalogDomContext,
): ReactElement {
  const type = node.ruleId!;
  const binding = getPrimitiveBinding(type);
  const delegating =
    binding?.source.kind === "internal"
      ? DELEGATING_INTERNAL_RENDERERS.has(binding.source.renderer)
      : binding?.source.kind === "rac" && DELEGATING_RAC_RENDERERS.has(type);
  if (delegating)
    throw new Error(`CATALOG_DOM_BINDING_REQUIRED:${node.definitionId}`);
  // ADR-257 Phase 4 — the RAC Table these parts belong to, and whether one of its Columns resizes
  // (the Preview wraps it in RAC's `ResizableTableContainer` — the Canvas has no operations).
  const domGet = (recordId: string) => root.domInputs.get(recordId);
  const domType = (entry: CatalogConsumerNode) => catalogTypeName(root, entry);
  const operationsTable =
    type === "Table"
      ? node
      : type === "Column"
        ? domGet(domGet(node.parentId)?.parentId ?? "")
        : type === "TableHeader" || type === "Row"
          ? catalogTrackTableOf(node, domGet, domType)
          : undefined;
  // (ADR-277: the table is one type — only a Table with a resizing Column is in RAC's container.)
  const resizable =
    !!operationsTable &&
    domType(operationsTable) === "Table" &&
    catalogTableResizable(operationsTable, domGet, domType);
  // (ADR-315 Phase 4 — a pinned column's edge line is the Column · Cell rule's derived
  //  `pinned-edge` block: Column · Cell have no sheet of their own, so it goes inline as their
  //  other rule values do — the same rest values the Canvas paints, `catalogDerivedRestVisual`.)
  // (ADR-315 Phase 6 — a merged Table's body Row · Cell line is the Row · Cell rule's derived
  //  `cell-lines` · `merge-line` block, inline the same way.)
  const edged: CatalogConsumerNode = catalogTakesDerivedVariant(node, "dom")
    ? {
        ...node,
        visual: withResolvedTokenRefs(
          {
            ...node.visual,
            // (ADR-317 Phase 5 — a stripe is the Table sheet's, never inline: the row's hover ·
            //  selection · a cell's own paint go over it.)
            ...catalogDerivedInlineVisual(root, node),
          } as CatalogConsumerNode["visual"],
          node.visual,
        ),
      }
    : node;
  let style = {
    ...authoredStyle(root, edged),
    ...catalogTableTrackStyle(node, resizable),
    ...catalogTablePinnedStyle(node),
    // (ADR-310 Phase 8: a virtual-scrolled Table's Row fills the row box RAC's `TableLayout` gives
    //  it — its cells are placed in that box, so the Row's own border draws at the box's edge.)
    ...(catalogFillsVirtualBox(
      root,
      type === "Row" ? operationsTable : domGet(node.parentId),
      type === "Row",
    )
      ? { height: "100%" }
      : {}),
    // (ADR-295 후속 C7: S2's checkbox column part ends 8 in — `catalogBoxModel`; an authored end wins.)
    ...(node.derivedProps?._tableSelectionPart === true &&
    catalogAuthoredVisual(root, node).paddingRight === undefined
      ? { paddingRight: cssLength(catalogBoxModel(node).padding?.right ?? 0) }
      : {}),
    // (A nested group row's cell without row lines: the line's pixel under the cell — the same
    //  room the Canvas lays out, `compositionRoot.ts`. `tableColumns.ts` `gap` marks the Builder's
    //  nested rows alone: a Preview's rows are flat, their line their Row's.)
    ...(node.props[CATALOG_CELL_LINE_PROP] === "gap"
      ? { marginBottom: catalogCellLineWidth() }
      : {}),
  };
  // (The resolved static scheme — an `auto`'s backdrop scheme, a group's — over the prop; an empty
  //  one is none, 2026-11-14.)
  const staticColor = catalogEffectiveStaticColor(node);
  const bindingProps =
    staticColor !== node.props.staticColor
      ? { ...node.props, staticColor }
      : node.props;
  const racProps = binding ? toRacProps({ props: bindingProps }, binding) : {};
  const { children: textChildren, ...rest } = racProps;
  // Separator has no authorable variant, but its size/staticColor paint branches belong to
  // the default catalog variant. Match that sheet without adding a public variant prop.
  if (type === "Separator") rest["data-variant"] = "default";
  // (A scheme a record takes without accepting the prop — an ActionButton's count badge, S2
  //  `NotificationBadgeContext`; the Canvas paint reads the same derived value, 2026-11-14.)
  if (staticColor && rest["data-static-color"] === undefined)
    rest["data-static-color"] = staticColor;
  if (node.domSlot) rest.slot = catalogDomSlot(node);
  const lower = type.toLowerCase();
  // ADR-280 Decision 3 · 4 (Phase 0 probe P1) — an overlay's open state is its trigger's: a
  // running Preview controls the trigger's `isOpen` from the record's runtime value (a rule's
  // `open` · `close`, the user's press · dismiss). A body owns it only standing without a trigger
  // (its own `isOpen` beats the trigger's context — giving it one inside would kill the press).
  if (
    context.runtime?.setRuntimeProps &&
    (CATALOG_OPEN_TRIGGER_TYPES.has(type) ||
      (CATALOG_OPEN_BODY_TYPES.has(type) &&
        catalogOpenOwnerOf(root, node.id, domType) === undefined))
  ) {
    const declared = root.domInputs.get(node.id)?.props ?? node.props;
    Object.assign(
      rest,
      catalogControlledProps(
        node.id,
        (id, patch) => context.runtime!.setRuntimeProps!(id, patch),
        IS_OPEN,
        Boolean(
          catalogRuntimeStateOf(
            root,
            root.domInputs.get(node.id) ?? node,
            context.runtime.overrideOf(node.id),
            "isOpen",
          ) ??
          declared.defaultOpen ??
          false,
        ),
      ),
    );
    delete rest.defaultOpen;
  }
  // `useAsyncList`'s load (resolver — a bound Table): S2's TableBody shows it, not RAC's Table.
  // S2 체크리스트 §9.2 — a MenuSection with its own selection mode: its stored keys (ADR-308 — the
  // Canvas reads the same, `catalogGroupSelection`); RAC runs the selection from them.
  const sectionSelected =
    lower === "menusection" &&
    typeof rest.selectionMode === "string" &&
    rest.selectionMode !== "none"
      ? catalogGroupSelection(node, domGet, domType)
      : undefined;
  if (sectionSelected !== undefined) rest.defaultSelectedKeys = sectionSelected;
  if (lower === "table") {
    delete rest.loadingState;
    delete rest.dataNotice;
  }
  // S2 TableView `loadingState: "loading"` — an empty body draws the progress circle (S2
  // `TableBody`'s `renderEmptyState`; rows keep showing while they reload).
  // S2 TableView `TableBody` `renderEmptyState` (S2 체크리스트 부록 D.3 2단계, 2026-11-23): the
  // Table's IllustratedMessage child (the body's children are its rows) is what RAC draws in the body
  // while it has no rows — the Table does not draw it.
  const tableEmptyStateId = (table: CatalogConsumerNode | undefined) =>
    table?.children.find((id) => {
      const child = root.domInputs.get(id);
      return (
        !!child && catalogIsEmptyState(catalogTypeName(root, child), "Table")
      );
    });
  const emptyStateId =
    lower === "tablebody"
      ? tableEmptyStateId(root.domInputs.get(node.parentId))
      : undefined;
  const bodyEmptyState = emptyStateId
    ? createElement(CatalogDomNode, {
        key: catalogChildKey(node, emptyStateId),
        root,
        id: emptyStateId,
        context,
      })
    : undefined;
  const ownEmptyStateId =
    lower === "table" ? tableEmptyStateId(node) : undefined;
  const tableProps =
    lower === "tablebody"
      ? root.domInputs.get(node.parentId)?.props
      : undefined;
  const loadStateRenderer = tableProps
    ? catalogLoadStateRenderer(tableProps.loadingState, tableProps.dataNotice)
    : undefined;
  if (loadStateRenderer) rest.renderEmptyState = loadStateRenderer;
  else if (bodyEmptyState) rest.renderEmptyState = () => bodyEmptyState;
  // A resizable Column's document width is where its drag starts (S2 `width` is controlled — the
  // widths a drag leaves are the Preview's, 사용자 결정 5).
  if (lower === "column" && resizable) {
    if (rest.width !== undefined) rest.defaultWidth = rest.width;
    delete rest.width;
    // (ADR-315 Phase 4 — the width the Table's state holds, a resize's or a remembered one, wins
    //  over the document's.)
    const kept =
      operationsTable &&
      context.runtime?.tableColumnWidths?.(operationsTable.id)?.[
        catalogTableColumnKey(node)
      ];
    if (typeof kept === "number") rest.defaultWidth = kept;
  }
  // (ADR-315 Phase 4 — a pinned Column measures its header: the pinned columns after it stand
  //  past its width, `CatalogTablePinMeasure`.)
  const pinnedColumn =
    lower === "column" &&
    (node.props[CATALOG_COLUMN_PINNED_PROP] === "start" ||
      node.props[CATALOG_COLUMN_PINNED_PROP] === "end");
  const childId = (element: ReactElement) =>
    (element.props as { id?: unknown }).id;
  // (S2 Column `menuItems` — a Column's MenuItem children go to its menu, after the Table's
  //  items; RAC renders them there, each with its own rules, §9.2.)
  const isColumnMenuItem = (element: ReactElement) => {
    if (lower !== "column") return false;
    const id = childId(element);
    const record = typeof id === "string" ? domGet(id) : undefined;
    return !!record && domType(record) === "MenuItem";
  };
  // (Made from the records — RAC items of the column menu's own collection, with each one's rules;
  //  the elements drawn for the Column's children belong to the Table's collection.)
  const columnMenuItems =
    lower === "column"
      ? node.children.flatMap((id) => {
          const record = domGet(id);
          if (!record || domType(record) !== "MenuItem") return [];
          // (Its `label` Text, else its Text children's words.)
          const label =
            itemLabelText(root, record) ||
            record.children
              .map((id) => domGet(id))
              .filter((child) => child && domType(child) === "Text")
              .map((child) => String(child?.props.children ?? ""))
              .join(" ");
          const element = withRuntime(
            createElement(
              RAC.MenuItem as ElementType,
              {
                key: record.id,
                id: resolveStaticItemKey(
                  record.props as Record<string, unknown>,
                  record.id,
                ),
                textValue: label,
                "data-catalog-id": record.id,
                ...(record.props.isDisabled === true
                  ? { isDisabled: true }
                  : {}),
                ...catalogS2RacProps(
                  RULE_TYPE_PROP_CONTRACTS.MenuItem,
                  record.props,
                ),
              },
              label,
            ),
            context.runtime?.handlersOf(record.id),
          );
          return element ? [element] : [];
        })
      : [];
  const columnOperations =
    lower === "column" &&
    (node.props.allowsSorting === true ||
      resizable ||
      pinnedColumn ||
      node.props[CATALOG_COLUMN_MENU_PROP] === true) &&
    operationsTable
      ? {
          measuresPin: pinnedColumn,
          sortable: node.props.allowsSorting === true,
          sortsInline: catalogColumnSortsInline(node, domGet, domType),
          // (ADR-315 Phase 2 — this Column's place in a sort of several: its order mark.)
          sortEntry: columnSortEntry(root, node, operationsTable, context),
          resizable: node.props.allowsResizing === true,
          // (2026-12-06 — a Gantt's list: its resizer goes down the whole Table — `rule/gantt.ts`.)
          resizerOutside:
            node.props.allowsResizing === true &&
            typeof operationsTable.props.catalogTimelineSource === "string",
          // (ADR-315 Phase 4 — S2 `isMenu`, the resolver's: the same value the rule's `is-menu`
          //  block and the Table's end line read.)
          menu: node.props[CATALOG_COLUMN_MENU_PROP] === true,
          ...(columnMenuItems.length ? { authorItems: columnMenuItems } : {}),
          // (ADR-315 Phase 4 — its items and their writes are the session's, by the Column's RAC
          //  key: `tableColumnMenu.ts`.)
          ...(node.props[CATALOG_COLUMN_MENU_PROP] === true &&
          context.runtime?.tableColumnMenu &&
          context.runtime.runTableColumnMenu
            ? (() => {
                const runtime = context.runtime!;
                const racKey = catalogTableColumnKey(node);
                return {
                  // (ADR-315 Phase 4 증분 5 — a Table that reorders: each data Column's header
                  //  drags by its handle and takes a drop — the session's write.)
                  ...(operationsTable.props.allowsColumnReordering === true &&
                  runtime.dropTableColumn
                    ? {
                        drag: {
                          table: operationsTable.id,
                          key: racKey,
                          drop: (from: string, apply: boolean) =>
                            runtime.dropTableColumn!(
                              operationsTable.id,
                              from,
                              racKey,
                              apply,
                            ),
                        },
                      }
                    : {}),
                  menuItems: () =>
                    runtime.tableColumnMenu!(operationsTable.id, racKey),
                  runMenu: (id: CatalogColumnMenuItemId) =>
                    runtime.runTableColumnMenu!(operationsTable.id, racKey, id),
                  // (ADR-315 Phase 4 증분 4c — 「Filter…」's dialog reads · writes the session's.)
                  ...(runtime.tableColumnFilter && runtime.setTableColumnFilter
                    ? {
                        openFilter: (anchor: string) => {
                          const surface = operationsTable.children
                            .map((id) => root.domInputs.get(id))
                            .find(
                              (part) =>
                                part?.props.catalogColumnFilter === true,
                            );
                          if (!surface) return;
                          root.setDialogBodyExpanded(surface.id, true);
                          runtime.setRuntimeProps?.(surface.id, {
                            isOpen: true,
                            catalogDialogTarget: racKey,
                            catalogDialogColumn: anchor,
                            catalogDialogUnavailable: false,
                          });
                        },
                      }
                    : {}),
                };
              })()
            : {}),
          // (One Column of a resizable Table writes RAC's widths as the rows' tracks.)
          writesTracks:
            resizable &&
            (domGet(node.parentId)?.children ?? []).find((columnId) => {
              const column = domGet(columnId);
              return (
                !!column &&
                domType(column) === "Column" &&
                !catalogTableSelectionPartHidden(column, domGet, domType)
              );
            }) === node.id,
        }
      : undefined;
  // ADR-256 Phase 5g · 6c · 6d · 6e: a submenu's · picker's Popover takes its place from RAC's
  // SubmenuTrigger · Select · ComboBox · DatePicker · DateRangePicker (`end top` · `bottom start`,
  // their `PopoverContext`) — the type's default `placement` would override it (the reference
  // passes none). A placement the author chose wins (Phase 6 Round 14 m4); the record carries the
  // default when none was chosen, so the default value stands for "none". The trigger owner is
  // found through layout frames (RAC's context reaches the Popover there).
  const placementOwner =
    lower === "popover" ? catalogDomPartParent(root, node) : undefined;
  const placementOwnerType =
    placementOwner && catalogTypeName(root, placementOwner);
  if (
    placementOwner &&
    placementOwnerType &&
    CONTEXT_PLACED_POPOVER_PARENTS.has(placementOwnerType) &&
    rest.placement === binding?.props.accepts.placement?.default
  ) {
    // S2 Picker · ComboBox · MenuTrigger: the owner's `direction` · `align` (the Popover's own
    // placement, when chosen, still wins).
    if (S2_OVERLAY_POSITION_OWNERS.has(placementOwnerType))
      rest.placement = catalogS2OverlayPlacement(placementOwner.props);
    else delete rest.placement;
  }
  // S2 MenuTrigger `shouldFlip` (§9 숨김, 2026-11-24 — S2 hands it to the menu's `PopoverContext`):
  // the trigger's `false` stands where the Popover keeps its default.
  if (
    placementOwnerType === "MenuTrigger" &&
    placementOwner?.props.shouldFlip === false &&
    rest.shouldFlip === binding?.props.accepts.shouldFlip?.default
  )
    rest.shouldFlip = false;
  // S2 ContextualHelp's popover place (§9 패널, 2026-11-24 — S2 hands them to its Popover): the
  // help's value stands where the Popover keeps its default.
  if (placementOwnerType === "ContextualHelp")
    for (const key of [
      "placement",
      "offset",
      "crossOffset",
      "containerPadding",
      "shouldFlip",
    ]) {
      const owned = placementOwner?.props[key];
      if (
        owned !== undefined &&
        rest[key] === binding?.props.accepts[key]?.default
      )
        rest[key] = owned;
    }
  // S2 `menuWidth` — the Popover's own authored width wins.
  const menuWidth =
    placementOwner &&
    placementOwnerType &&
    s2MenuWidthStyle(placementOwnerType, placementOwner.props);
  if (menuWidth) style = { ...menuWidth, ...style };
  // CSS min-width wins over max-width. A full-viewport picker trigger must not
  // force its menu beyond the space left by RAC's collision padding.
  if (placementOwnerType && PICKER_POPOVER_TYPES.has(placementOwnerType)) {
    const defaults = catalogPickerMenuWidth(
      placementOwnerType,
      placementOwner!.props,
      "var(--trigger-width)",
      catalogTextEntryHugs(placementOwner!),
    );
    if (
      defaults.width === "max-content" ||
      (placementOwnerType === "Select" &&
        placementOwner!.props.isQuiet === true)
    )
      style = { width: cssLength(defaults.width), ...style };
    const authoredWidth = node.sizing.width ?? node.visual.width;
    if (
      catalogHasAuthoredVisual(root, node, "width") &&
      (typeof authoredWidth === "number" || typeof authoredWidth === "string")
    )
      style.width = cssLength(authoredWidth);
    const available = "var(--catalog-overlay-available-width)";
    const ownMax = style.maxWidth;
    style = {
      ...style,
      minWidth: `min(${cssLength(style.minWidth ?? defaults.minWidth)}, ${available})`,
      maxWidth:
        ownMax && ownMax !== "none"
          ? `min(${cssLength(ownMax)}, ${available})`
          : available,
    };
  }
  // A Dialog is named by its title (RAC `Heading slot="title"` → `aria-labelledby`, ADR-254); one
  // without a title (and without the author's name) keeps the fallback name. RAC drops the title
  // link whenever an `aria-label` is given (`useDialog`), so the fallback is decided here. In a
  // DialogTrigger RAC names a titleless Dialog by its trigger (`aria-labelledby` = the trigger's
  // id): no fallback there (G5 example 4).
  if (
    lower === "dialog" &&
    !node.ariaLabel &&
    !dialogTitleOf(root, node) &&
    !inDialogTrigger(root, node) &&
    !inPickerPopover(root, node)
  )
    rest["aria-label"] = "Dialog";
  // S2 Dialog `isDismissible` gives its Modal RAC's `isDismissable` (`_dialogDismissible`).
  if (lower === "modal" && node.derivedProps?._dialogDismissible === true)
    rest.isDismissable = true;
  // S2 Dialog `isKeyboardDismissDisabled` gives its Modal RAC's (`_dialogKeyboardDismissDisabled`).
  if (
    lower === "modal" &&
    node.derivedProps?._dialogKeyboardDismissDisabled === true
  )
    rest.isKeyboardDismissDisabled = true;
  // An open modal's underlay is the Modal rule's (`_modalUnderlay` — the Canvas backdrop paints the
  // same): the shared Modal · a Dialog opening its own modal put it on their `ModalOverlay`.
  const underlay = node.derivedProps?._modalUnderlay;
  if ((lower === "modal" || lower === "dialog") && typeof underlay === "string")
    rest.underlay = underlay.startsWith("{")
      ? tokenToCSSVar(underlay as TokenRef)
      : underlay;
  // ADR-256 Phase 8a: an overlay's arrow is its `OverlayArrow` child node — the shared overlay
  // draws none of its own.
  if (lower === "popover" || lower === "tooltip") rest.hideArrow = true;
  // shared wrapper는 size prop으로 data-size를 쓰므로 catalog 값을 함께 전달한다.
  if (lower === "popover" || lower === "tooltip" || lower === "dialog")
    rest.size = node.props.size;
  // S2 체크리스트 §9.3: an unavailable item's help Popover is named by its `slot="title"` Heading
  // (S2 `ContextualHelpPopover` `aria-labelledby={titleId}` over the item RAC's SubmenuTrigger names
  // it by) — the Heading's element id, which an automatic HTML id always gives.
  if (node.props.catalogDialogUnavailable) rest.isOpen = false;
  if (lower === "popover") {
    if (typeof node.props.catalogDialogColumn === "string")
      rest.anchorRecordId = node.props.catalogDialogColumn;
    const title = catalogUnavailableHelpTitle(root, node);
    if (title) rest["aria-labelledby"] = title;
  }
  // ADR-259 Phase 3: S2 names a ContextualHelp's Popover by its `slot="title"` Heading (without
  // one RAC names it by the trigger).
  if (lower === "contextualhelp")
    rest.titled = contextualHelpTitled(root, node);
  // S2 ColorWheel `size` → RAC's required radii (outer = half the diameter, inner = outer − the
  // track) — the raw number must not reach the DOM element. The box is the diameter square: S2
  // writes width/height from `size` over the style (ColorWheel.tsx), so a box sizing never parts
  // the wheel from its track (ADR-258 후속 — the Canvas `styleOf` square is the same).
  if (lower === "colorwheel") {
    const diameter = catalogColorWheelDiameter(node.props.size);
    rest.outerRadius = diameter / 2;
    rest.innerRadius = diameter / 2 - CATALOG_COLOR_WHEEL_TRACK;
    delete rest.size;
    style = { ...style, width: diameter, height: diameter };
  }
  // S2 ColorArea's face outline (offset −1, none while disabled — `colorHandle.ts`; the Canvas
  // `color_area_fill`).
  if (lower === "colorarea" && node.props.isDisabled !== true)
    style = { ...COLOR_FACE_OUTLINE, ...style };
  // S2 ColorSwatch: its border over its color (the rule's own is transparent), a translucent color
  // over the swatch checkerboard, alpha 0 = the red slash (`colorHandle.ts` — the Canvas `color_swatch`).
  if (lower === "colorswatch") {
    style = {
      ...style,
      border: CATALOG_COLOR_SWATCH_BORDER_CSS,
      ...colorSwatchBackground(node.derivedProps?._swatchColor),
    };
    rest.color = catalogRacColor(rest.color);
  }
  // ADR-258 Decision 1 · 8 — the Color controls get the props the Canvas reads
  //   (`catalogColorControlProps`): a RAC color value (the binding default when empty or not one)
  //   and channels of the effective space — one fallback for both consumers (RAC throws on the
  //   rest; a ColorSlider without a value took the whole Preview down).
  const colorType = CATALOG_COLOR_CONTROL_TYPES.has(type)
    ? (type as CatalogColorControlType)
    : undefined;
  const pickerColor =
    colorType && colorType !== "ColorWheel"
      ? catalogSharedColorOf(node, domGet, domType)
      : undefined;
  if (colorType) {
    for (const key of ["colorSpace", "channel", "xChannel", "yChannel"])
      delete rest[key];
    if (pickerColor && colorType !== "ColorWheel") {
      const { defaultValue: _start, ...channels } = catalogColorControlProps(
        colorType,
        catalogPickerControlProps(colorType, node.props, pickerColor),
      );
      Object.assign(rest, channels);
      delete rest.defaultValue;
      delete rest.value;
    } else {
      Object.assign(rest, catalogColorControlProps(colorType, node.props));
    }
    // ADR-280 Decision 4 — a running Preview controls the color from the record's runtime `value`
    // (a rule's `setValue`, the user's drag); a static render keeps RAC's default.
    if (!pickerColor && context.runtime?.setRuntimeProps) {
      const runtimeValue = node.props.value;
      Object.assign(
        rest,
        catalogControlledProps(
          node.id,
          (id, patch) => context.runtime!.setRuntimeProps!(id, patch),
          VALUE,
          catalogColorInSpace(runtimeValue, rest.defaultValue),
          (next) =>
            next &&
            typeof (next as { toString?: unknown }).toString === "function"
              ? String(next)
              : null,
        ),
      );
      delete rest.defaultValue;
    }
  }
  // ADR-327 Phase 3 — a Chart with its mark selection on: a running Preview controls the selection
  //   from the record's runtime `selectedKeys` (a rule's select · deselect, the user's press · key),
  //   as a ListBox does. Off (`none`) = no selection state (HC1 — `onAction` alone needs none).
  if (
    type === "Chart" &&
    context.runtime?.setRuntimeProps &&
    (rest.selectionMode === "single" || rest.selectionMode === "multiple")
  ) {
    const declared = root.domInputs.get(node.id)?.props ?? node.props;
    Object.assign(
      rest,
      catalogControlledProps(
        node.id,
        (id, patch) => context.runtime!.setRuntimeProps!(id, patch),
        SELECTED_KEYS,
        catalogRuntimeStateOf(
          root,
          root.domInputs.get(node.id) ?? node,
          context.runtime.overrideOf(node.id),
          "selectedKeys",
        ) ??
          declared.defaultSelectedKeys ??
          [],
        catalogSelectionValue,
      ),
    );
    delete rest.defaultSelectedKeys;
  }
  // ADR-327 Phase 4 — a Chart's hidden legend items: a running Preview controls them from the record's
  //   runtime `hiddenSeries` (the legend toggle, a rule's hide · show · show all), starting from the
  //   authored `defaultHiddenSeries`. Nothing hidden = `[]` (the same drawing as no value — HC1).
  if (type === "Chart" && context.runtime?.setRuntimeProps) {
    const declared = root.domInputs.get(node.id)?.props ?? node.props;
    Object.assign(
      rest,
      catalogControlledProps(
        node.id,
        (id, patch) => context.runtime!.setRuntimeProps!(id, patch),
        HIDDEN_SERIES,
        catalogRuntimeStateOf(
          root,
          root.domInputs.get(node.id) ?? node,
          context.runtime.overrideOf(node.id),
          "hiddenSeries",
        ) ??
          declared.defaultHiddenSeries ??
          [],
        (next) => (Array.isArray(next) ? next.map(String) : []),
      ),
    );
    delete rest.defaultHiddenSeries;
  }
  // (A Breadcrumb draws its node tree — `delegatedDom` `breadcrumb`, ADR-256 Phase 5a.)
  // S2 TableView `renderActionBar` (부록 D.3 2단계, 2026-11-23): its ActionBar child is drawn beside
  //   the table in S2's wrapper (`CatalogActionBarHost`), not inside it.
  const tableActionBar =
    lower === "table"
      ? catalogLinkedActionBarOf(node, domGet, domType)
      : undefined;
  const tableActionBarElement = tableActionBar
    ? children.find((element) => childId(element) === tableActionBar.id)
    : undefined;
  const ownChildren =
    ownEmptyStateId || tableActionBar || columnMenuItems.length
      ? children.filter(
          (element) =>
            childId(element) !== ownEmptyStateId &&
            childId(element) !== tableActionBar?.id &&
            !isColumnMenuItem(element),
        )
      : children;
  // ADR-259 Phase 1: S2 `hideLinkOutIcon` is an owner's context value (its items carry a copy) —
  // no RAC prop.
  delete rest.hideLinkOutIcon;
  // (S2 ListView's `hasChildItems` draws the chevron below — no RAC prop.)
  delete rest.hasChildItems;
  // (An emptied link field is no link — RAC makes any `href` one.)
  for (const key of ["href", "target", "rel"])
    if (rest[key] === "") delete rest[key];
  // S2's link-out glyph of an item opening a new tab, or a ListView item's chevron while it has
  // child items — the box the Canvas draws (`ruleShapes`).
  const trailingIcon = catalogItemTrailingIcon(type, node.props);
  if (trailingIcon) {
    const ownRight = catalogLinkOutOwnRight(node);
    style = {
      ...style,
      position: style.position ?? "relative",
      ...(catalogLinkOutCardEndInset(type) === undefined
        ? {
            paddingRight: catalogLinkOutPaddingRight(
              type,
              node.props.size,
              ownRight,
            ),
          }
        : {}),
    };
  }
  const content = [
    ...(ownChildren.length > 0
      ? ownChildren
      : textChildren === undefined
        ? []
        : // (ADR-299 — a Link's range-formatted text: a span per run.)
          (catalogTextRunsContent(
            node.textRuns,
            node.visual.textDecoration,
          ) ?? [String(textChildren)])),
    ...(trailingIcon
      ? [catalogLinkOutGlyphElement(node, type, trailingIcon)]
      : []),
  ];
  if (node.props.catalogGanttListHeader) {
    style = { ...style, position: "relative" };
    const label = createElement(
      "span",
      {
        key: "list-header",
        "data-gantt-list-header": "",
        style: {
          position: "absolute",
          insetInline: 0,
          top: 0,
          height: "100%",
          boxSizing: "border-box",
          alignContent: "center",
          paddingInline: "inherit",
          overflow: "hidden",
          borderBottom: `${catalogGanttListHeaderLineCss()} solid var(--border)`,
          // (The start side's edge column: its end line in its last pixel, where its body cells
          //  draw their pinned edge — the time axis right after it draws no start tick line.)
          ...(node.props._pinnedEdge === true && node.props._pinned === "start"
            ? {
                borderInlineEnd: `${catalogGanttLineCss()} solid var(--border)`,
              }
            : {}),
        },
      },
      ...content,
    );
    content.splice(0, content.length, label);
  }
  if (typeof node.props.catalogGanttTreeRow === "string" && context.runtime) {
    const owner = timelineOwner(node, domGet);
    if (owner) {
      const inner = content.slice();
      content.splice(
        0,
        content.length,
        createElement(
          Suspense,
          { key: "gantt-tree", fallback: inner },
          createElement(
            GanttTreeRow,
            {
              root,
              owner: owner.id,
              part: node.props.catalogGanttTreeRow,
              runtime: context.runtime,
            },
            ...inner,
          ),
        ),
      );
    }
  }
  if (typeof node.props.catalogTimelinePart === "string") {
    const owner = timelineOwner(node, domGet);
    if (owner) {
      style = {
        ...style,
        position: "relative",
        padding: 0,
        ...(type === "Cell" ? { overflow: "visible" } : {}),
      };
      content.splice(
        0,
        content.length,
        createElement(
          Suspense,
          { key: "axis", fallback: null },
          createElement(TableTimelineColumn, {
            root,
            owner: owner.id,
            runtime: context.runtime,
            part: node.props.catalogTimelinePart,
            header: type === "Column",
            afterEdge: node.props.catalogGanttAxisAfterEdge === true,
          }),
        ),
      );
    }
  }
  if (lower === "sheet" && node.derivedProps?._sheetHandle === true)
    content.unshift(
      createElement("div", {
        key: "sheet-handle",
        className: "sheet-handle",
        "aria-hidden": true,
      }),
    );
  // ADR-295 후속: a draggable Table's header row · Row — S2's drag column first.
  if (
    (lower === "tableheader" || lower === "row") &&
    node.derivedProps?._allowsDragging === true
  )
    content.unshift(catalogTableDragPart(lower));
  const collection = collectionAncestor(root, node);
  // A collection-only item outside its collection is not a RAC item (Preview catalog path).
  const outsideCollection =
    binding?.source.kind === "internal" &&
    COLLECTION_ONLY_RENDERERS[binding.source.renderer] !== undefined &&
    COLLECTION_ONLY_RENDERERS[binding.source.renderer] !== collection;
  // MenuItem has no standalone primitive binding: inside a Menu it is a RAC collection item.
  const Component: ElementType | undefined =
    lower === "menuitem"
      ? (RAC.MenuItem as ElementType)
      : !binding
        ? undefined
        : type === "Header" && collection === "gridlist"
          ? (RAC.GridListHeader as ElementType)
          : binding.source.kind === "rac"
            ? CATALOG_RAC_COMPONENTS[binding.source.component]
            : outsideCollection && lower === "tab"
              ? undefined
              : INTERNAL_RENDERERS[binding.source.renderer];
  if (!Component) {
    // No registered component: the generated class CSS still owns the box (Preview fallback).
    const dataAttrs: Record<string, string> = {};
    for (const key of ["size", "variant", "orientation"] as const)
      if (typeof node.props[key] === "string")
        dataAttrs[`data-${key}`] = String(node.props[key]);
    // (S2 InlineAlert `fillStyle` — the generated `[data-fill-style]` blocks.)
    if (typeof node.props.fillStyle === "string")
      dataAttrs["data-fill-style"] = String(node.props.fillStyle);
    // S2 `Image` (2026-11-18 — every Image, a Card preview's too): a box around its `img`. The box
    // carries the placeholder — the Image rule's rest paint, S2 wrapper `gray-100` (S2 Card's
    // `ImageContext` styles leave it), the Canvas box's; the rule has no generated sheet, so it goes
    // inline under an authored fill (ADR-297 후속 ⑤). S2's wrapper clips — `overflow: hidden` is the
    // Image's box value (`manualBoxRules`), in the record's style.
    const imageRule =
      type === "Image" && node.ruleId
        ? root.runtime.graph.library.rules.get(node.ruleId)
        : undefined;
    const imagePlaceholder = paintAt(
      imageRule?.variants[imageRule.defaultVariant ?? "default"]?.paint
        .backgroundColor,
    );
    const imageBox: CSSProperties | undefined =
      type === "Image"
        ? {
            ...(imagePlaceholder?.startsWith("{")
              ? {
                  backgroundColor: tokenToCSSVar(imagePlaceholder as TokenRef),
                }
              : {}),
          }
        : undefined;
    // S2 InlineAlert's variant icon — first, as S2 renders it (`catalogInlineAlertIcon`; the
    // Canvas draws the same box, `ruleShapes`).
    const alertIcon =
      type === "InlineAlert" ? catalogInlineAlertIcon(node.props) : undefined;
    const alertPadding = alertIcon ? catalogBoxModel(node).padding : undefined;
    // ADR-316 — the page's body is its `<main>` unless a layout owns it or a frame inside is the main.
    const pageBody = isBodyType(type) && node.parentId === "catalog:root";
    return createElement(
      (type === "Image"
        ? CatalogImageBox
        : pageBody
          ? CatalogPageBody
          : (CATALOG_TEXT_BOX_ELEMENTS[type] ?? "div")) as ElementType,
      {
        key: node.id,
        "data-catalog-id": node.id,
        slot: catalogDomSlot(node),
        className: `react-aria-${isBodyType(type) ? "Body" : type}`,
        ...(pageBody
          ? {
              layoutBody: catalogPageBodyIsLayout(root, node),
              explicitMain: catalogPageHasMainFrame(root, node),
              skipLink:
                catalogPageBodyIsLayout(root, node) &&
                catalogHasMainSlot(root, node),
            }
          : {}),
        ...(type === "Image"
          ? {
              imgProps: imageElementProps(node.props),
              // (S2 `Image` `group` — its ImageCoordinator group, by name)
              group:
                typeof node.props.group === "string"
                  ? node.props.group
                  : undefined,
            }
          : {}),
        ...dataAttrs,
        // The type's fixed ARIA (InlineAlert `role="alert"` — a plain box carries the D1 role).
        ...binding?.staticAttrs,
        style: alertIcon
          ? { ...style, position: style.position ?? "relative" }
          : imageBox
            ? { ...imageBox, ...style }
            : style,
      },
      ...(alertIcon
        ? [
            createElement(InlineAlertIcon, {
              key: "inline-alert-icon",
              variant: alertIcon.variant,
              iconName: alertIcon.iconName,
              size: alertIcon.size,
              color: alertIcon.color.startsWith("{")
                ? tokenToCSSVar(alertIcon.color as TokenRef)
                : alertIcon.color,
              top: cssLength(alertPadding?.top ?? 0) ?? 0,
              end: cssLength(alertPadding?.right ?? 0) ?? 0,
            }),
          ]
        : []),
      // The Image is S2's: a box around its `img` (`@react-spectrum/s2` 1.8.2 `Image.tsx`) — the `img`
      // fills the box (S2 `imgStyles`, cover); its nodes are what it shows without a picture (S2
      // `renderError` — `CatalogImageBox` by load state). The box keeps the placeholder fill.
      ...content,
    );
  }
  if (MARKER_WRAPPED_RULE_TYPES.has(type))
    // The component takes no DOM rest props: the marker is a `display: contents` wrapper.
    return createElement(
      "div",
      {
        key: node.id,
        "data-catalog-id": node.id,
        style: { display: "contents" },
      },
      createElement(Component, { ...rest, style }, ...content),
    );
  // ADR-257 Phase 2: RAC keeps a cell's column index from when its row was built — a row whose
  // spans change (`colSpan`, a cell taken or left) is built again (RAC throws on a stale index).
  // (A selection cell a highlight Table leaves out moves the others' indices too — Phase 3; so does
  //  the drag cell a draggable Table puts first — ADR-295 후속.)
  const rowSpans = lower === "row" ? catalogRowSpans(root, node) : undefined;
  // ADR-257 Phase 5: RAC's resizable container keeps the column widths it started with (a Column's
  // document width is RAC's `defaultWidth` there) — a document change of a width builds the Table
  // again (the widths a drag left are runtime state: they give way to the document's edit).
  // (ADR-315 Phase 4 — so does a state width set from outside the drag: a rule's, the browser's
  //  memory — `_widthsRevision`, the session's echo. A drag's own widths are RAC's already.)
  const widthKey =
    resizable && lower === "table"
      ? `${tableColumnWidthKey(root, node)}|${String(
          context.runtime?.overrideOf(node.id)?._widthsRevision ?? 0,
        )}`
      : undefined;
  // A collection item's RAC id is its key (`resolveStaticItemKey`); RAC refuses an item whose id
  // changes in place ("Cannot change the id of an item" — an open Preview while the author sets a
  // Tab's id, G5 example 8): the key remounts the item instead. (A Table's Row too — ADR-310 Phase 4:
  // its first data row is its template's element, whose id turns into the row's key when the rows come.)
  const itemKey =
    STATIC_ITEM_TYPES.has(type) || lower === "menuitem" || lower === "row"
      ? resolveStaticItemKey(node.props as Record<string, unknown>, node.id)
      : undefined;
  // ADR-258 Decision 7 — RAC's Color state keeps its first `defaultValue`: a document edit of the
  //   value (or its undo) starts the Preview again from the new one (the Slider's `key` rule). The
  //   key part keeps the value's own space and exact channels (`catalogColorKey`) — no other prop.
  // A Table's rows set Selected start RAC's selection (2026-10-13 — its `defaultSelectedKeys`, which
  // RAC keeps from the first render: a changed set builds the Table again).
  // ADR-280 — a running Preview controls it from the record's runtime value (`catalogRuntimeStateOf`
  // — the dispatcher reads the same); no key part then.
  const tableSelected =
    lower !== "table"
      ? undefined
      : context.runtime?.setRuntimeProps
        ? (catalogRuntimeStateOf(
            root,
            root.domInputs.get(node.id) ?? node,
            context.runtime.overrideOf(node.id),
            "selectedKeys",
          ) as string[])
        : catalogCollectionSelectedKeys(root, node);
  const ownKey =
    itemKey !== undefined && itemKey !== node.id
      ? `${node.id}#${itemKey}`
      : colorType && !context.runtime?.setRuntimeProps
        ? `${node.id}:${catalogColorKey(colorType, node.props.defaultValue)}`
        : tableSelected?.length && !context.runtime?.setRuntimeProps
          ? `${node.id}|selected:${tableSelected.join(",")}`
          : sectionSelected !== undefined
            ? `${node.id}|selected:${String(sectionSelected)}`
            : node.id;
  // (ADR-295 후속: a resizable Table's selection Column without a width of its own is S2's
  //  fixed device-width column — `CatalogTableSelectionColumn`.)
  const selectionColumn =
    lower === "column" &&
    resizable &&
    node.props.width === undefined &&
    node.props.defaultWidth === undefined &&
    catalogTableSelectionColumn(node, domGet, domType);
  const tableActionBarCount =
    tableActionBarElement && tableSelected !== undefined
      ? catalogSelectionCountOf(tableSelected as CatalogGroupKeys)
      : 0;
  const element = createElement(
    pickerColor && type === "ColorArea"
      ? CatalogSharedColorArea
      : pickerColor && type === "ColorSlider"
        ? CatalogSharedColorSlider
        : lower === "link"
          ? // (In a Nav it is current at the Nav's route — `navRoute.components.tsx`.)
            CatalogNavLink
          : lower === "sheettrigger"
            ? CatalogSheetTrigger
            : selectionColumn
              ? CatalogTableSelectionColumn
              : tableActionBarElement
                ? CatalogActionBarHost
                : Component,
    {
      ...(tableActionBarElement
        ? {
            host: Component,
            actionBar: tableActionBarElement,
            actionBarSpace:
              tableActionBarCount === 0
                ? undefined
                : catalogActionBarSpaceCss("Table", node.props),
          }
        : {}),
      key:
        widthKey !== undefined
          ? `${ownKey}|${widthKey}`
          : rowSpans === undefined
            ? ownKey
            : `${ownKey}|${rowSpans}`,
      "data-catalog-id": node.id,
      ...binding?.staticAttrs,
      ...rest,
      ...(lower === "link" && typeof node.props.closeOnSelect === "boolean"
        ? { "data-catalog-close-on-select": String(node.props.closeOnSelect) }
        : {}),
      ...(lower === "sheettrigger"
        ? { triggerHidden: sheetTriggerHidden(root, node) }
        : {}),
      ...(lower === "menuitem"
        ? {
            id: resolveStaticItemKey(
              node.props as Record<string, unknown>,
              node.id,
            ),
            textValue: itemLabelText(root, node),
            // (Only a disabled item says so — an explicit `false` beats its Menu's `disabledKeys`
            //  in RAC, 2026-11-18.)
            ...(node.props.isDisabled === true ? { isDisabled: true } : {}),
            // S2 체크리스트 §9.3: an unavailable item is described by its info glyph (S2
            //  `aria-describedby={infoIconId}`).
            ...(catalogMenuItemUnavailable(node, domGet, domType) &&
            catalogUnavailableGlyphOf(node, domGet)
              ? { "aria-describedby": catalogUnavailableGlyphDomId(node.id) }
              : {}),
            // ADR-295 Phase 3c-3c ③: its Menu's size (the resolver carries it) — the sheet's
            // `[data-size]` blocks (S2 control height · padding · label font).
            "data-size": String(node.props.size ?? "M"),
            // ADR-259 Phase 1: the MenuItem's link (RAC draws an `<a>`).
            ...catalogItemLinkProps(node.props),
            ...catalogS2RacProps(RULE_TYPE_PROP_CONTRACTS.MenuItem, node.props),
            // The author's selection mark (a node shown while `isSelected` — the reference's
            // Check / Dot) stands in for the sheet's glyph (`Menu.css`).
            ...(hasSelectionMark(root, node)
              ? { "data-selection-mark": "" }
              : {}),
          }
        : {}),
      // ADR-256 Phase 5i: a RAC Table names each row by its row header columns' cells — RAC throws
      // without one, so a header with none set makes its first column the row header.
      // ADR-315 Phase 4: a pinned column's Column · Cells say so (`Table.css` keeps them in view).
      ...(lower === "column" || lower === "cell"
        ? catalogTablePinnedProps(node)
        : {}),
      ...(lower === "cell"
        ? catalogTableRowPinProps(node, domGet, domType, context)
        : {}),
      ...(lower === "cell" && node.props[CATALOG_TREE_ISSUE_PROP]
        ? { treeIssue: node.props[CATALOG_TREE_ISSUE_PROP] }
        : {}),
      // (S2 체크리스트 §9.3 — S2 `EditableCell`: a Cell holding its editing Form.)
      ...(lower === "cell"
        ? catalogEditableCellProps(node, domGet, domType, context)
        : {}),
      // ADR-315 Phase 6 — a Cell of a Table 「Cell selection」 names its Column (its range's point).
      ...(lower === "cell" &&
      typeof node.props[CATALOG_CELL_COLUMN_PROP] === "string"
        ? { "data-column-key": node.props[CATALOG_CELL_COLUMN_PROP] }
        : {}),
      // ADR-317 Phase 4 — a Table 「Edit marks」's changed Cell (data, not ARIA — `Table.css`) and
      // its row's status said in the row's first Cell (`CatalogTableCell` — a screen reader's text).
      ...(lower === "cell" && node.props[CATALOG_CELL_EDITED_PROP] === true
        ? { "data-edited": "" }
        : {}),
      ...(lower === "cell" &&
      isCatalogRowEditStatus(node.props[CATALOG_CELL_ROW_EDIT_PROP])
        ? {
            rowEdit: node.props[CATALOG_CELL_ROW_EDIT_PROP],
            "data-row-edit": node.props[CATALOG_CELL_ROW_EDIT_PROP],
            // (ADR-324 — a save status's words: the server's values · the fields' messages.)
            ...(typeof node.props[CATALOG_CELL_ROW_EDIT_NOTE_PROP] === "string"
              ? { rowEditNote: node.props[CATALOG_CELL_ROW_EDIT_NOTE_PROP] }
              : {}),
          }
        : {}),
      // ADR-317 Phase 5 — a striped Table's merged run's Cell whose stripe is not its row's (the
      // Table rule's `data-stripe` block — under its row's hover · selection).
      ...(lower === "cell" && catalogCellStripe(node.props)
        ? { "data-stripe": catalogCellStripe(node.props) }
        : {}),
      ...(lower === "column"
        ? {
            isRowHeader: columnIsRowHeader(root, node),
            // ADR-257 Phase 4: the key RAC's sort names (`catalogTableColumnKey` — an author's HTML
            // id takes its place, `withHtmlId`).
            id: node.id,
          }
        : {}),
      // ADR-257 Phase 4: RAC sorts through the Table (`onSortChange`) — the Preview's runtime
      // state (사용자 결정 4); a Column's resizing needs the Table in RAC's container.
      ...(lower === "table"
        ? {
            // (ADR-315 Phase 4 증분 6 — no sort of its own: the sort its rows are in as authored.)
            sortDescriptor:
              catalogTableSortOf(node.props.sortDescriptor) ??
              catalogTableAuthoredSortShown(node, domGet, domType)?.[0],
            // (ADR-284 Decision 5: a Table its view's variable sorts — the header press is the
            // rule's, which writes the variable; no runtime sort of its own.)
            ...(context.runtime?.setRuntimeProps && !node.props._sortByVariable
              ? context.runtime.pressTableSort
                ? {
                    // (ADR-315 Phase 2 — `CatalogTable` adds whether Shift was held: RAC's
                    //  `onSortChange` names the Column only.)
                    onSortPress: (column: string, add: boolean) =>
                      context.runtime!.pressTableSort!(node.id, column, add),
                  }
                : {
                    onSortChange: (sortDescriptor: unknown) =>
                      context.runtime!.setRuntimeProps!(node.id, {
                        sortDescriptor: catalogTableSortOf(sortDescriptor),
                      }),
                  }
              : {}),
            // (ADR-315 Phase 5 — a grouped Table: its rows expand from the outer grouped Column,
            //  RAC `treeColumn`; the open group rows are the session's — controlled.)
            ...(() => {
              const expanded = catalogTableExpandedKeys(node.props);
              const tree = expanded
                ? catalogTableTreeColumn(node, domGet, domType)
                : undefined;
              return expanded && tree
                ? {
                    treeColumn: tree,
                    expandedKeys: expanded,
                    ...(context.runtime?.expandTableRows
                      ? {
                          onExpandedChange: (keys: Iterable<unknown>) =>
                            context.runtime!.expandTableRows!(
                              node.id,
                              [...keys].map(String),
                            ),
                        }
                      : {}),
                  }
                : {};
            })(),
            tableResizable: resizable,
            // (ADR-315 Phase 7 — the Table's pinned columns · pinned rows · row pinning: the sheet's
            //  rules for them are scoped to these, so a Table without them pays none of their
            //  `:has()` style work — `Table.css`.)
            ...(node.props[CATALOG_TABLE_PINNED_COLUMNS_PROP] === true
              ? { "data-pinned-columns": "" }
              : {}),
            ...(node.props[CATALOG_TABLE_PINNED_ROWS_PROP]
              ? { "data-pinned-rows": "" }
              : {}),
            ...(node.props[CATALOG_ROW_PINNABLE_PROP] === true
              ? { "data-row-pinning": "" }
              : {}),
            // (ADR-315 Phase 6 — 「Cell selection」, never with row selection: 사용자 결정 5.)
            ...(node.props.allowsCellSelection === true &&
            node.props.selectionMode !== "single" &&
            node.props.selectionMode !== "multiple" &&
            context.runtime?.tableCellText
              ? {
                  cellSelection: {
                    order: () =>
                      catalogTableCellOrder(node.id, domGet, domType),
                    text: (
                      rows: readonly string[],
                      columns: readonly string[],
                    ) =>
                      context.runtime!.tableCellText!(node.id, rows, columns),
                    // (ADR-317 — 「Paste」 · 「Fill handle」: the Table writes its cells;
                    //  `CatalogTable` says the result in its status region.)
                    ...((node.props.allowsPasting === true ||
                      node.props.allowsFilling === true) &&
                    context.runtime.editTableCells
                      ? {
                          pastes: node.props.allowsPasting === true,
                          fills: node.props.allowsFilling === true,
                          write: (cells: readonly CatalogCellWrite[]) =>
                            context.runtime!.editTableCells!(node.id, cells),
                          values: (
                            rows: readonly string[],
                            columns: readonly string[],
                          ) =>
                            context.runtime!.tableCellValues?.(
                              node.id,
                              rows,
                              columns,
                            ) ?? [],
                        }
                      : {}),
                  },
                }
              : {}),
            ...(resizable && context.runtime?.resizeTableColumns
              ? {
                  onColumnsResized: (widths: Record<string, number>) =>
                    context.runtime!.resizeTableColumns!(node.id, widths),
                }
              : {}),
            ...catalogControlledProps(
              node.id,
              context.runtime?.setRuntimeProps
                ? (id, patch) => context.runtime!.setRuntimeProps!(id, patch)
                : undefined,
              SELECTED_KEYS,
              tableSelected,
              catalogSelectionValue,
            ),
          }
        : {}),
      // (A Row's RAC key — its Table's selection names it.)
      ...(lower === "row"
        ? {
            id: resolveStaticItemKey(
              node.props as Record<string, unknown>,
              node.id,
            ),
            // (ADR-315 Phase 5 증분 5f — a pinned row stays in view: `Table.css`.)
            ...(node.props[CATALOG_PINNED_ROW_PROP] === "top" ||
            node.props[CATALOG_PINNED_ROW_PROP] === "bottom"
              ? { "data-pinned-row": node.props[CATALOG_PINNED_ROW_PROP] }
              : {}),
            // (ADR-317 Phase 4 — a Table 「Edit marks」's row with an edit not saved.)
            ...(isCatalogRowEditStatus(node.props[CATALOG_ROW_EDIT_PROP])
              ? { "data-edit-status": node.props[CATALOG_ROW_EDIT_PROP] }
              : {}),
            // (ADR-317 Phase 5 — a 「Striped rows」 Table's shaded row: the Table rule's
            //  `data-striped` block, under the row's hover · selection — never inline.)
            ...(catalogRowStriped(
              node,
              (id) => root.domInputs.get(id),
              root.typeOf,
            )
              ? { "data-striped": "" }
              : {}),
          }
        : {}),
      ...(STATIC_ITEM_TYPES.has(type)
        ? {
            id: resolveStaticItemKey(
              node.props as Record<string, unknown>,
              node.id,
            ),
          }
        : {}),
      ...(lower === "tab" &&
      node.props.labelBehavior === "hide" &&
      !node.ariaLabel
        ? { "aria-label": itemTextChildren(root, node) }
        : {}),
      // A ListBoxItem's text is its label part's (RAC reads `textValue` for a picker's input
      // value and filter, type-ahead and the hidden native select — its children are elements).
      ...(lower === "listboxitem" && itemLabelText(root, node)
        ? { textValue: itemLabelText(root, node) }
        : {}),
      // ADR-256 Phase 6f: a picker item's author mark (the reference DropdownItem's Check) stands in
      // for the sheet's glyph (`ListBox.css`), as a MenuItem's does.
      ...(lower === "listboxitem" &&
      (node.derivedProps?._pickerOption === true ||
        hasSelectionMark(root, node))
        ? { "data-selection-mark": "" }
        : {}),
      // A Tag's · GridListItem's text is its label Text's (the reference's plain children ·
      // `textValue={image.title}` — the row's name).
      ...(lower === "tag" || lower === "gridlistitem"
        ? { textValue: itemTextChildren(root, node) }
        : {}),
      // (ADR-335 Phase 3 — a Gantt row header cell's text for RAC's collection: a row's name is its
      //  row header cells' (`TableCollection.getTextValue`). A drag's drop target is said by it —
      //  「Insert after Planning」 — the keyboard row move said 「Insert after 」 before: the cell's
      //  children are its tree row part. Only the Gantt's: on another Table a cell's text would also
      //  turn on RAC's type-to-select, which the editing grid's typing does not expect.)
      ...(lower === "cell" && typeof node.props.catalogGanttTreeRow === "string"
        ? { textValue: cellText(root, node) }
        : {}),
      ...(usesButtonBaseUtility(type)
        ? { className: `react-aria-${type} button-base` }
        : {}),
      style,
    },
    // ADR-256 Decision 7: an item whose parts are conditioned on its state (a Tag's remove button
    // — `allowsRemoving`) passes its RAC render props down as their frame.
    ...(STATE_FRAME_ITEMS.has(lower)
      ? [
          // (RAC takes a render function as an item's children.)
          catalogStateChildren(
            node.id,
            () => content,
            // (S2 체크리스트 §9.3: an unavailable item shows its info glyph, not the chevron RAC's
            //  SubmenuTrigger would give it — S2 `UnavailableIconWrapper`.)
            lower === "menuitem" &&
              catalogMenuItemUnavailable(node, domGet, domType)
              ? { isUnavailable: true, hasSubmenu: false }
              : undefined,
          ) as unknown as ReactNode,
        ]
      : columnOperations
        ? [
            // (RAC's Column passes its sort direction to a render function.)
            catalogColumnChildren(
              content,
              columnOperations,
            ) as unknown as ReactNode,
          ]
        : content),
  );
  if (lower === "link")
    return createElement(RacSlotScope, {
      key: node.id,
      context: "Link",
      authored: node.props.slot,
      render: (resolution) =>
        cloneElement(
          element,
          { slot: undefined, ...racSlotProps(resolution) },
          // ADR-314 Phase 3 — S2 Link `useSkeletonText`: in a loading Skeleton the words sit in
          //   the look's inline span.
          ...(node.derivedProps?.isSkeleton === true
            ? [
                catalogSkeletonText(
                  (element.props as { children?: ReactNode }).children,
                ),
              ]
            : []),
        ),
    });
  // Preview `hostOrphanRadio` / `hostOrphanCollectionItem`: RAC items need their host.
  if (lower === "radio" && collection !== "radiogroup")
    return createElement(
      RAC.RadioGroup,
      {
        key: `host:${node.id}`,
        "aria-label": "Radio sample",
        value:
          node.props.isSelected === true
            ? String(node.props.value ?? "")
            : null,
        style: { display: "contents" },
      },
      element,
    );
  const host = ORPHAN_ITEM_HOST[lower];
  if (!host || collection === host.toLowerCase()) return element;
  const Host = CATALOG_RAC_COMPONENTS[host];
  if (!Host) return element;
  return createElement(
    Host,
    {
      key: `host:${node.id}`,
      "aria-label": `${type} sample`,
      style: { display: "contents" },
    },
    // A RAC Tag is a TagList item; the Preview host (TagGroup alone) cannot render one.
    lower === "tag"
      ? createElement(RAC.TagList, { style: { display: "contents" } }, element)
      : element,
  );
}

/** A link-out item's own right padding (its box model — the Rust input reads the same). */
function catalogLinkOutOwnRight(node: CatalogConsumerNode): number {
  const right = catalogBoxModel(node).padding?.right;
  return typeof right === "number"
    ? right
    : Number.parseFloat(String(right ?? 0)) || 0;
}

/** The leaf text boxes drawn without a renderer that are their own HTML element (D1 — their bindings). */
const CATALOG_TEXT_BOX_ELEMENTS: Readonly<Record<string, string | undefined>> =
  {
    Code: "code",
    Kbd: "kbd",
  };

/**
 * ADR-259 Phase 1 — S2's link-out glyph (`ui-icons/LinkOut`, here the Lucide `external-link`): a
 * decorative svg in the item's end padding, its own right padding outside it, centred on the box
 * (a card's in its bottom padding — `catalogLinkOutCardEndInset`) and in the item's text color
 * (`currentColor`).
 */
/**
 * S2 Card `SelectionIndicator` (2026-11-18): a plain `div` over the card while it is selected — its
 * RAC item's selection in a CardView (RAC `SelectionIndicatorContext`, live in the Preview), else
 * the standalone Card's (`isSelected`). Presses go through to what it covers (S2 `pointerEvents:
 * 'none'`). Not RAC's `SelectionIndicator` — that one needs a `SharedElementTransition`.
 */
function CatalogCardSelectionIndicator({
  id,
  isSelected,
  style,
}: {
  id: string;
  isSelected?: boolean;
  style?: CSSProperties;
}): ReactNode {
  const item = useContext(RAC.SelectionIndicatorContext) as
    { isSelected?: boolean } | null | undefined;
  if (!(isSelected ?? item?.isSelected)) return null;
  return createElement("div", {
    "data-catalog-id": id,
    className: "react-aria-SelectionIndicator",
    "data-variant": "default",
    style: { pointerEvents: "none", ...style },
  });
}

function catalogLinkOutGlyphElement(
  node: CatalogConsumerNode,
  type: string,
  icon: string,
): ReactNode {
  const glyph = catalogLinkOutGlyph(type, node.props.size);
  const data = getIconData(icon);
  const cardEnd = catalogLinkOutCardEndInset(type);
  const bottom = catalogBoxModel(node).padding?.bottom;
  const place =
    cardEnd === undefined
      ? {
          right: catalogLinkOutOwnRight(node),
          top: "50%",
          transform: "translateY(-50%)",
        }
      : {
          // A card: in its bottom padding, its end at the texts' end.
          right: cardEnd,
          bottom:
            typeof bottom === "number"
              ? (bottom - glyph.size) / 2
              : `calc((${bottom ?? "0px"} - ${glyph.size}px) / 2)`,
        };
  return createElement(
    "span",
    {
      key: `${node.id}::link-out`,
      className: "link-out",
      "aria-hidden": "true",
      style: {
        position: "absolute",
        ...place,
        width: glyph.size,
        height: glyph.size,
        display: "flex",
        pointerEvents: "none",
      },
    },
    data &&
      createElement(
        "svg",
        {
          width: glyph.size,
          height: glyph.size,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 2,
          strokeLinecap: "round",
          strokeLinejoin: "round",
        },
        ...data.paths.map((d, i) => createElement("path", { key: i, d })),
        ...(data.circles ?? []).map((c, i) =>
          createElement("circle", { key: `c${i}`, cx: c.cx, cy: c.cy, r: c.r }),
        ),
      ),
  );
}

/** Collection items that pass their RAC render props to their parts (`catalogStateChildren`). */
const STATE_FRAME_ITEMS: ReadonlySet<string> = new Set([
  "tag",
  "menuitem",
  // ADR-256 Phase 6f: a picker item's mark shown while it is selected.
  "listboxitem",
]);

/** Whether an item holds a node shown while it is selected (a MenuItem's · picker item's Check / Dot). */
function hasSelectionMark(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  return catalogItemHasSelectionMark(
    node,
    (id) => root.domInputs.get(id),
    root.typeOf,
  );
}

/** A Table cell's texts, through its frames and parts (a Gantt row header's task name). */
function cellText(
  root: CatalogCompositionRoot,
  cell: CatalogConsumerNode,
): string {
  const texts: string[] = [];
  const walk = (node: CatalogConsumerNode | undefined, depth: number) => {
    if (!node || depth > 6) return;
    // (A cell's own text — a Gantt row header's task name, drawn inside its tree row part.)
    if (catalogTypeName(root, node) === "Text" || depth === 0) {
      const text = node.props.children;
      if (typeof text === "string" && text.trim()) texts.push(text.trim());
      if (depth > 0) return;
    }
    for (const id of node.children) walk(root.domInputs.get(id), depth + 1);
  };
  walk(cell, 0);
  return texts.join(" ");
}

/** An item's text: its Text children's without a slot name (a Tag's · GridListItem's label). */
function itemTextChildren(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string {
  // (Through layout frames — a Tag's text sits in its content `div`, S2 `TagWrapper`, 2026-11-18.)
  return node.children
    .map((id) => root.domInputs.get(id))
    .flatMap((child) =>
      child && catalogTypeName(root, child) === "frame"
        ? child.children.map((id) => root.domInputs.get(id))
        : [child],
    )
    .filter(
      (child) =>
        !!child &&
        catalogTypeName(root, child) === "Text" &&
        // (Not a description — `Text slot="description"`.)
        !child.props.slot,
    )
    .map((child) => String(child?.props.children ?? ""))
    .join(" ");
}

/** A collection item's text: its label part's (the `label` slot role child). */
function itemLabelText(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string {
  return node.children
    .map((id) => root.domInputs.get(id))
    .filter((child) => child?.props.slot === "label")
    .map((child) => String(child?.props.children ?? ""))
    .join("");
}

/**
 * The RAC components a binding (`source.kind: "rac"`) or an orphan item host draws, one static
 * member each — `racSlotStaticLookup.test.ts` checks every binding's and host's name is here.
 * Never a computed read of the namespace (by a name string): it keeps every RAC export in the shared
 * chunk the Builder loads first.
 */
export const CATALOG_RAC_COMPONENTS: Readonly<
  Record<string, ElementType | undefined>
> = {
  Breadcrumbs: RAC.Breadcrumbs,
  Button: RAC.Button,
  Checkbox: RAC.Checkbox,
  CheckboxGroup: RAC.CheckboxGroup,
  ColorArea: RAC.ColorArea,
  ColorField: RAC.ColorField,
  ColorSlider: RAC.ColorSlider,
  ColorSwatch: RAC.ColorSwatch,
  ColorWheel: RAC.ColorWheel,
  DateField: RAC.DateField,
  FileTrigger: RAC.FileTrigger,
  Form: RAC.Form,
  GridList: RAC.GridList,
  GridListSection: RAC.GridListSection,
  Header: RAC.Header,
  Input: RAC.Input,
  Link: RAC.Link,
  ListBox: RAC.ListBox,
  ListBoxSection: RAC.ListBoxSection,
  Menu: RAC.Menu,
  MenuSection: RAC.MenuSection,
  NumberField: RAC.NumberField,
  PreviewTrigger: RAC.PreviewTrigger,
  Radio: RAC.Radio,
  RadioGroup: RAC.RadioGroup,
  SearchField: RAC.SearchField,
  Separator: RAC.Separator,
  Sheet: RAC.Sheet,
  SheetBackdrop: RAC.SheetBackdrop,
  SheetContent: RAC.SheetContent,
  SheetOverlay: RAC.SheetOverlay,
  SheetTrigger: RAC.SheetTrigger,
  Slider: RAC.Slider,
  Switch: RAC.Switch,
  TagGroup: RAC.TagGroup,
  TextField: RAC.TextField,
  TimeField: RAC.TimeField,
  ToggleButton: RAC.ToggleButton,
  ToggleButtonGroup: RAC.ToggleButtonGroup,
  Token: RAC.Token,
  Tree: RAC.Tree,
} as Readonly<Record<string, ElementType | undefined>>;

/** The SheetTrigger's trigger button has no box at this width. */
function sheetTriggerHidden(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  const trigger = node.children
    .map((id) => root.domInputs.get(id))
    .find((child) => child && /Button$/.test(root.typeOf(child)));
  return !!trigger && !catalogHasDisplayedLayout(trigger, root.domInputs);
}

/** Preview `ORPHAN_ITEM_HOST`: RAC host of each collection item/section type (lower-case). */
export const ORPHAN_ITEM_HOST: Readonly<Record<string, string>> = {
  listboxsection: "ListBox",
  gridlistsection: "GridList",
  menusection: "Menu",
  selectbox: "SelectBoxGroup",
  listboxitem: "ListBox",
  gridlistitem: "GridList",
  menuitem: "Menu",
  tag: "TagGroup",
  treeitem: "Tree",
  breadcrumb: "Breadcrumbs",
};

/** Internal item renderers that are RAC items only inside their collection. */
const COLLECTION_ONLY_RENDERERS: Readonly<Record<string, string>> = {
  tab: "tabs",
  tag: "taggroup",
  selectbox: "selectboxgroup",
  listboxitem: "listbox",
  gridlistitem: "gridlist",
  breadcrumb: "breadcrumbs",
};

const COLLECTION_HOSTS: ReadonlySet<string> = new Set([
  ...Object.values(ORPHAN_ITEM_HOST).map((host) => host.toLowerCase()),
  "radiogroup",
  ...Object.values(COLLECTION_ONLY_RENDERERS),
]);

/**
 * Preview `itemSlotAttr`: a collection item child's slot role reaches the DOM as its `slot`
 * attribute only inside a ListBox/Menu/GridList/TagGroup (the stylesheets' `[slot=…]` rules).
 */
const ITEM_SLOT_COLLECTIONS: ReadonlySet<string> = componentTypeSet(
  "itemSlotCollection",
  { lowercase: true },
);

const ITEM_SLOT_ROLES: ReadonlySet<string> = new Set([
  "icon",
  "avatar",
  "label",
  "description",
]);

function itemSlotRole(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string | undefined {
  const role = node.props.slot;
  if (typeof role !== "string" || !ITEM_SLOT_ROLES.has(role)) return undefined;
  const collection =
    collectionAncestor(root, node) ?? orphanItemHost(root, node);
  return collection && ITEM_SLOT_COLLECTIONS.has(collection) ? role : undefined;
}

/**
 * The RAC host (lower-case) a standalone collection item above `node` renders in
 * (`ORPHAN_ITEM_HOST`): its children are items' children like inside the collection (4e-11).
 */
function orphanItemHost(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string | undefined {
  for (
    let cursor = root.domInputs.get(node.parentId);
    cursor;
    cursor = root.domInputs.get(cursor.parentId)
  ) {
    const host = ORPHAN_ITEM_HOST[catalogTypeName(root, cursor).toLowerCase()];
    if (host) return host.toLowerCase();
  }
  return undefined;
}

const STATIC_ITEM_TYPES: ReadonlySet<string> = componentTypeSet(
  "staticCollectionItem",
);

/** Nearest collection host type above `node` (lower-case), as the Preview passes it down. */
function collectionAncestor(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string | undefined {
  for (
    let parent = root.domInputs.get(node.parentId);
    parent;
    parent = root.domInputs.get(parent.parentId)
  ) {
    const type = catalogTypeName(root, parent).toLowerCase();
    if (COLLECTION_HOSTS.has(type)) return type;
  }
  return undefined;
}

function bindingOf(node: CatalogConsumerNode): DomBinding | undefined {
  const bindingId =
    node.bindingId ??
    (node.definitionMode === "composite" ? "composite" : undefined);
  const binding = bindingId ? bindings[bindingId] : undefined;
  if (!binding && !node.ruleId && !CATALOG_DELEGATED_DOM[bindingId ?? ""])
    throw new Error(`CATALOG_DOM_BINDING_REQUIRED:${node.definitionId}`);
  return binding;
}

/**
 * Write order of authored keys whose CSS overlaps: the whole box, then an axis, then a side — the
 * box model's precedence (`paddingTop` > `paddingY` > `padding`), not the document's key order.
 */
const AUTHORED_PRECEDENCE: Readonly<Record<string, number>> = {
  gap: 0,
  padding: 0,
  paddingX: 1,
  paddingY: 1,
};

const authoredRank = ([key]: [string, unknown]) =>
  AUTHORED_PRECEDENCE[key] ?? 2;

/** Authored visual writes of a node as inline CSS (library visuals are class CSS). */
function authoredStyle(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  /** Layout keys the author wrote over an owner's part rule (`catalogAuthoredLayout`). */
  overRule?: ReadonlySet<string>,
): CSSProperties {
  // (ADR-318: a Resizable Group's direction · Handle's thickness · Panel's flex share · min · max —
  //  derived values the Canvas writes in `styleOf` the same way; the authored values below win.)
  // (ADR-321: a Step's share, minimum and the room for its visual · track — the Canvas's same
  //  values, `styleOf` · `catalogBoxModel`.)
  const style: CSSProperties = {
    ...(catalogResizableLayout(node.derivedProps) as CSSProperties),
    ...(catalogStepDomStyle(node.derivedProps) as CSSProperties),
    // (ADR-323 Phase 2: a Timeline's row · an item's share, alignment and room for its marker ·
    //  connector — the Canvas's same values, `styleOf` · `catalogBoxModel`.)
    ...(catalogTimelineDomStyle(node.derivedProps) as CSSProperties),
  };
  // A rule without `structure` has no generated sheet: its catalog values reach the DOM only
  // inline (the whole resolved box and layout, not just the authored layer).
  const rule = node.ruleId
    ? root.runtime.graph.library.rules.get(node.ruleId)
    : undefined;
  const noSheet = !!rule && !rule.structure;
  const carriesText = CATALOG_TEXT_STYLE_CONTAINERS.has(
    catalogTypeName(root, node),
  );
  const localeLineHeight = Number(node.visual.lineHeight);
  if (
    rule?.localeTypography &&
    Number.isFinite(localeLineHeight) &&
    localeLineHeight > 0
  )
    style.lineHeight = localeLineHeight;
  for (const [key, value] of Object.entries(
    noSheet ? node.visual : catalogAuthoredVisual(root, node),
  ).sort((a, b) => authoredRank(a) - authoredRank(b))) {
    if (key === "aspectRatio") continue; // written below from the resolved ratio
    // (ADR-299 — a range-formatted text's own decoration is on its run spans; an authored `none`
    //  stays on the element — it turns off a rule's line (a Link's) that no span could remove.)
    if (
      key === "textDecoration" &&
      node.textRuns &&
      !/^none\b/.test(String(value))
    )
      continue;
    const textCss =
      TYPOGRAPHY_KEYS.has(key) &&
      carriesText &&
      CATALOG_INHERITED_TEXT_KEYS.some((inherited) => inherited === key)
        ? (value: unknown) =>
            ({
              [key]:
                key === "fontFamily"
                  ? catalogCssFontFamily(String(value))
                  : value,
            }) as CSSProperties
        : undefined;
    const css =
      AUTHORED_CSS[key] ??
      textCss ??
      // (A TextArea's Input: its part rule's `pre-wrap` and word breaking — the `<textarea>`'s.)
      (node.bindingId === "input" &&
      (key === "whiteSpace" || key === "overflowWrap")
        ? RULE_TEXT_BOX_CSS[key]
        : undefined) ??
      (RULE_TEXT_BOX_BINDINGS.has(node.bindingId ?? "")
        ? RULE_TEXT_BOX_CSS[key]
        : undefined);
    if (!css) {
      // Typography on a rule executor is not painted by the Canvas yet: fail on both sides.
      if (noSheet && !TYPOGRAPHY_KEYS.has(key)) continue; // paint-only catalog value
      throw new Error(`CATALOG_DOM_VISUAL_UNSUPPORTED:${node.id}:${key}`);
    }
    Object.assign(style, css(value));
  }
  // A side width with no box width (a Cell's divider · a pinned column's edge — ADR-315 Phase 4):
  // the other sides draw nothing, as on the Canvas. Under the inline `border-style` CSS would
  // draw them at `medium` (live 2026-11-20: a pinned cell stood in a 3px frame).
  if (
    style.borderStyle !== undefined &&
    !(Number(node.visual.borderWidth) > 0) &&
    CATALOG_SIDE_WIDTH_KEYS.some((side) => style[side] !== undefined)
  )
    for (const side of CATALOG_SIDE_WIDTH_KEYS)
      if (style[side] === undefined) style[side] = 0;
  // (A count badge's line is its height — S2 `NotificationBadge`: the height's device formula, not the
  //  desktop ratio.)
  const badgeLine = catalogActionBadgeLineCss(node.derivedProps, node.visual);
  if (
    badgeLine &&
    typeof style.lineHeight === "number" &&
    // (A line the document records — even the rule's number — is the author's: it stays.)
    !catalogHasExplicitVisualAt(root, node, "lineHeight")
  )
    style.lineHeight = badgeLine.lineHeight;
  // ADR-295 Phase 2: a token font size over the rule sheet (a part rule's) — its device variable. (A
  //  line the document records stays the author's ratio — Codex 종료 리뷰 2026-12-06.)
  const keepLine = catalogWrittenLineNumber(root, node);
  if (node.bindingId !== "icon")
    catalogDeviceTypographyCss(style, node.visual, keepLine);
  catalogDeviceControlCss(style, node.visual, keepLine);
  // (S2 `centerPadding()` over the box's own line — a line written on a Disclosure trigger. The record's
  //  whole visual: a node here may carry its authored values only.)
  const centered = root.domInputs.get(node.id) ?? node;
  catalogLineCenterPaddingCss(style, centered.visual, centered.sizing);
  // ADR-298 D5: a value read from a theme token goes inline as the token's variable.
  catalogNodeTokenCss(style, node.visual);
  for (const key of ["width", "height", "minWidth", "minHeight"] as const) {
    const value = node.sizing[key];
    if (typeof value === "number") style[key] = value;
  }
  // Template/instance-authored layout (origin style) inline over the class CSS.
  // (2026-11-14: an ActionButton's count badge — its place, the Canvas engine's same input
  //   (`catalogActionBadgeNodeLayout`); an authored place wins.)
  if (!catalogIsAuthoredPlaced(node))
    Object.assign(
      style,
      // (Over the device variables — the badge moves with the touch button and badge, × 1.25.)
      catalogLayoutCss(catalogActionBadgeNodeLayoutCss(node.derivedProps)),
    );
  Object.assign(
    style,
    catalogLayoutCss(
      noSheet ? node.layout : catalogAuthoredLayout(root, node, overRule),
    ),
  );
  catalogDeviceLayoutCss(style, node.layout);
  // (Authored keys stay as written — a layout key, or a maximum the Styles panel keeps in `sizing`.)
  catalogDeviceTrackCss(
    style,
    rule as unknown as Readonly<Record<string, unknown>> | undefined,
    {
      ...node.authoredLayout,
      ...(node.sizing.maxWidth !== undefined
        ? { maxWidth: node.sizing.maxWidth }
        : {}),
      ...(node.sizing.maxHeight !== undefined
        ? { maxHeight: node.sizing.maxHeight }
        : {}),
    },
  );
  // (An authored maximum — the Styles panel's px, in `sizing` — wins over the rule's inline one, as on
  //  the Canvas — `containerTracks`; an authored layout value wins over both.)
  for (const key of ["maxWidth", "maxHeight"] as const) {
    const value = node.sizing[key];
    // (An authored layout value — a breakpoint's `60%` — stays over the base px.)
    if (typeof value === "number" && node.authoredLayout?.[key] === undefined)
      style[key] = value;
  }
  if (node.fillLayout) Object.assign(style, catalogLayoutCss(node.fillLayout));
  // (S2 체크리스트 §9.3 (6-7): an S2 Card's Content · Footer spacing — `catalogCardSection`, the
  //  Canvas's same `catalogBoxModel` value; an authored padding wins.)
  Object.assign(style, catalogCardSectionStyle(root, node));
  // (An OtpInput's box at a set's cell height — the device formula.)
  catalogOtpDeviceStyle(style, node);
  // (A Card's selection Checkbox plate at a set's card spacing — the inset follows the device set.)
  if (typeof node.derivedProps?._cardSpacingRef === "string") {
    const inset = ruleLengthCss(node.derivedProps._cardSpacingRef);
    const px = `${node.derivedProps._cardSpacing}px`;
    for (const key of ["top", "left"] as const)
      if (inset && style[key] === px) style[key] = inset;
  }
  const ratio = catalogAspectRatio(node.visual.aspectRatio);
  if (ratio !== undefined) style.aspectRatio = String(node.visual.aspectRatio);
  // Authored fill layers over the class CSS background.
  if (node.fills?.length)
    Object.assign(
      style,
      catalogAuthoredDomStyle({ visual: {}, fills: node.fills }),
    );
  // ADR-297 후속 ⑥: an authored background is the box's background — the rule's gradient (class
  //   `background-image`, S2 premium · genai Button) does not paint over it. The Canvas drops it the same
  //   way (`resolveCatalogPaint` · `catalogRulePaint`).
  if (
    style.backgroundImage === undefined &&
    (style.backgroundColor !== undefined || style.background !== undefined) &&
    ruleHasPaintImage(rule?.variants)
  )
    style.backgroundImage = "none";
  // ADR-303: a container gives its children its layer — they read `var(--container-bg, var(--bg))`
  //   (`{color.container}`); the value is the layer token's own variable (no hand-written name).
  catalogContainerCss(style as Record<string, unknown>, node);
  // An authored absolute box's position · insets came with its authored layout (ADR-275).
  if (!catalogIsAuthoredPlaced(node)) containingBlock(root, node, style);
  if (node.derivedProps?._fieldLabelRole) {
    for (const key of [
      "fontSize",
      "fontWeight",
      "lineHeight",
      "color",
    ] as const) {
      const value = node.derivedProps[key];
      // (The label part's size · line are its `Label`'s by inheritance — `INHERITED_SIZE` · `INHERITED_LINE`.)
      if (
        (key === "fontSize" && node.derivedProps[INHERITED_SIZE] === true) ||
        (key === "lineHeight" && node.derivedProps[INHERITED_LINE] === true)
      )
        continue;
      if (value !== undefined)
        Object.assign(style, {
          [key]: key === "color" ? cssColor(String(value)) : value,
        });
    }
    if (node.derivedProps._fieldPartWidth !== undefined)
      style.width = Number(node.derivedProps._fieldPartWidth);
    if (node.derivedProps._fieldPartHeight !== undefined)
      style.height = Number(node.derivedProps._fieldPartHeight);
  }
  return style;
}

const STRUCTURAL_TYPES = containerTypeSet("structural", { lowercase: true });

/**
 * A structural container holding an absolutely placed child is its containing block, as the layout
 * engine places it (from the parent) — otherwise the DOM measures it from the nearest positioned
 * ancestor (the page body) and the Preview drifts from the Canvas (2026-10-15).
 */
function containingBlock(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  style: CSSProperties,
): void {
  if (
    !style.position &&
    STRUCTURAL_TYPES.has(catalogTypeName(root, node).toLowerCase()) &&
    node.children.some((id) => {
      const child = root.domInputs.get(id);
      return !!child && catalogIsAuthoredAbsolute(child);
    })
  )
    style.position = "relative";
}

export interface CatalogDomNodeProps {
  root: CatalogCompositionRoot;
  id: string;
  context: CatalogDomContext;
  /**
   * A windowed Table's row (`CatalogWindowRows`): its RAC key, and the cells a row without a
   * record draws. The node draws the row's record when it has one (`id`), else the empty row — in
   * the same element, so RAC's collection keeps the row as the window moves.
   */
  windowRow?: string;
  rowShape?: CatalogRowShape;
  /**
   * ADR-315 Phase 5 — a grouped windowed Table's row: the rows inside it (its group's rows, or a
   * closed group's empty child row — `CatalogWindowRowNest`), after its cells. Absent = a flat
   * Table's row (its element as it was).
   */
  nestedRows?: readonly ReactElement[];
}
/** A windowed Table's rows' cells: how many, and their spans (`catalogRowSpans` — the Row's key). */
export interface CatalogRowShape {
  readonly cells: number;
  readonly spans: string;
}

/** Each bound key's owner record id (`catalogValueOwner` — the Canvas's). */
export function catalogDomValueOwners(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  template: CatalogValueTemplate,
): Record<string, string | undefined> {
  const owners: Record<string, string | undefined> = {};
  for (const text of Object.values({ ...template.props, ...template.visual }))
    for (const key of catalogValueKeysIn(text))
      owners[key] = catalogValueOwner(
        node,
        key,
        (id) => root.domInputs.get(id),
        (entry) => catalogTypeName(root, entry),
      )?.id;
  return owners;
}

/** A conditioned node's conditions against the DOM records (`catalogStateOwner` — the Canvas's). */
export function catalogDomStateConditions(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogDomStateCondition[] {
  const get = (id: string) => root.domInputs.get(id);
  const typeOf = (record: CatalogConsumerNode) => catalogTypeName(root, record);
  return catalogStateConditions(node.showWhen!).map((condition) => {
    const owner = catalogStateOwner(
      node,
      condition.key,
      condition.from,
      get,
      typeOf,
    );
    return {
      ownerId: owner?.id,
      key: condition.key,
      not: condition.not,
      recordValue: owner
        ? catalogStateValue(owner, condition.key, get, typeOf)
        : false,
    };
  });
}

export const NO_CHILDREN: readonly string[] = [];

/**
 * A component that renders from its children's values (an Accordion's expansion) renders
 * again when a child's record or runtime props change.
 */
export function useWatchedChildren(
  root: CatalogCompositionRoot,
  runtime: CatalogDomRuntime | undefined,
  ids: readonly string[],
): void {
  const key = ids.join("\n");
  const version = useRef(0);
  const subscribe = useCallback(
    (notify: () => void) => {
      const changed = () => {
        version.current += 1;
        notify();
      };
      const offs = (key ? key.split("\n") : []).flatMap((childId) => [
        root.subscribeDom(childId, changed),
        ...(runtime ? [runtime.subscribe(childId, changed)] : []),
      ]);
      return () => offs.forEach((off) => off());
    },
    [root, runtime, key],
  );
  const read = useCallback(() => version.current, []);
  useSyncExternalStore(subscribe, read, read);
}

/**
 * ADR-280 — a runtime color (a rule's `#00FF00`, a drag's value) in the control's own space: a
 * ColorSlider's channel (`hue`) exists only in its space, and RAC throws on the rest.
 */
function catalogColorInSpace(runtime: unknown, fallback: unknown): unknown {
  if (typeof runtime !== "string" || !runtime) return fallback;
  try {
    const space = parseColor(String(fallback)).getColorSpace();
    return parseColor(runtime).toFormat(space).toString();
  } catch {
    return fallback;
  }
}

/** A capability's prop patch over the record (its `style` goes over the computed style). */
export function withOverride(
  node: CatalogConsumerNode,
  override: Readonly<Record<string, unknown>> | undefined,
): { rendered: CatalogConsumerNode; styleOverride?: CSSProperties } {
  if (!override) return { rendered: node };
  const { style, ...props } = override;
  return {
    rendered: Object.keys(props).length
      ? ({
          ...node,
          props: { ...node.props, ...props } as CatalogConsumerNode["props"],
        } as CatalogConsumerNode)
      : node,
    ...(style && typeof style === "object"
      ? { styleOverride: style as CSSProperties }
      : {}),
  };
}

/** The rules' handlers on the node's element, after any handler the binding set itself. */
export function withRuntime(
  element: ReactElement | null,
  handlers: Readonly<Record<string, (...args: unknown[]) => void>> | undefined,
): ReactElement | null {
  return element && handlers
    ? catalogForwardHandlers(element, handlers)
    : element;
}

/** A Table's Columns' document widths (their ids and S2 width props). */
function tableColumnIds(
  root: CatalogCompositionRoot,
  table: CatalogConsumerNode,
): string[] {
  return table.children.flatMap((childId) => {
    const child = root.domInputs.get(childId);
    return child && catalogTypeName(root, child) === "TableHeader"
      ? [childId, ...child.children]
      : [];
  });
}

function tableColumnWidthKey(
  root: CatalogCompositionRoot,
  table: CatalogConsumerNode,
): string {
  return tableColumnIds(root, table)
    .map((id) => {
      const column = root.domInputs.get(id);
      if (!column || catalogTypeName(root, column) !== "Column") return "";
      const { width, defaultWidth, minWidth, maxWidth } = column.props;
      return `${id}:${String(width)}:${String(defaultWidth)}:${String(minWidth)}:${String(maxWidth)}`;
    })
    .join(";");
}

/**
 * A Row's cells as RAC keeps them (ADR-257 Phase 2): each cell's span, a selection cell left out
 * as `-`, the drag cell first — a row whose spans change is built again (the Row's key).
 */
function catalogRowSpans(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string {
  return (
    (node.derivedProps?._allowsDragging === true ? "drag," : "") +
    node.children
      .map((childId) => {
        const child = root.domInputs.get(childId);
        if (!child) return 1;
        return catalogTableSelectionPartHidden(
          child,
          (recordId) => root.domInputs.get(recordId),
          (entry) => catalogTypeName(root, entry),
        )
          ? "-"
          : catalogCellSpan(child);
      })
      .join(",")
  );
}

/** No record: a windowed row outside its Table's record window (`CatalogDomNodeProps.id`). */
const CATALOG_ROW_PENDING_ID = "catalog:row-pending";
/**
 * A windowed Table's Row element key — the same for the row's record and its empty row, so the
 * RAC Row (its collection node) stays when the window moves over it. A row whose RAC id or spans
 * differ from the empty row's is built again (RAC refuses an id · a cell index changing in place):
 * a record row whose spans are not its Table's row shape keys them too.
 *
 * (ADR-315 Phase 4 — an empty row has no cells, so its key is its row key alone. A change of the
 *  row shape — a column hidden or shown — builds every row again through its chunk's key
 *  (`catalogWindowRowChunkKey`): keyed by the shape, each of 10,000 empty rows was re-keyed in
 *  place, and React placed them one by one — live, sorted, CPU 4x: a column hide 2,104 ms, 1,435
 *  of them `getHostSibling`.)
 */
const windowRowKey = (rowKey: string, spans: string, shapeSpans: string) =>
  spans === shapeSpans
    ? `catalog:row|${rowKey}`
    : `catalog:row|${rowKey}|${spans}`;
/** A row chunk's element key: its name and the Table's row shape (`windowRowKey`). */
export const catalogWindowRowChunkKey = (name: string, shapeSpans: string) =>
  `${name}|${shapeSpans}`;
/** A windowed row's record element under that key (`catalogWindowRowPending` — the same key). */
export function catalogWindowRowElement(
  root: CatalogCompositionRoot,
  record: CatalogConsumerNode,
  element: ReactElement | null,
  shape: CatalogRowShape,
  nested?: readonly ReactElement[],
): ReactElement | null {
  if (!element) return element;
  const key = windowRowKey(
    resolveStaticItemKey(record.props as Record<string, unknown>, record.id),
    catalogRowSpans(root, record),
    shape.spans,
  );
  // (ADR-315 Phase 5 — a grouped Table's row holds its rows after its cells: RAC's nested Row.)
  return nested
    ? cloneElement(
        element,
        { key },
        (element.props as { children?: ReactNode }).children,
        nested,
      )
    : cloneElement(element, { key });
}
/**
 * A windowed Table's row outside its record window (2026-11-19 — `CatalogRowWindowKeys`): RAC's
 * collection holds every row (keys · order — keyboard, selection, the scroll height), so each is a
 * keyed RAC Row without cells. The `Layout` reports the rows coming into view
 * (`CatalogTableLayout`), and the window moves over them before the frame paints — one of these
 * is drawn only as an empty row for the frames a move takes (`CatalogTableLayout.buildRow` gives
 * it a row's height).
 *
 * (2026-11-20: no Cells. An empty Cell per column made the collection of a 6-column Table of
 *  10,000 rows 70,000 nodes — RAC copies its key map on every change (a window move, a sort) and
 *  a sort mounts them all again. RAC counts a row's cells only when it has one.)
 */
export function catalogWindowRowPending(
  rowKey: string,
  shape: CatalogRowShape,
  nested?: readonly ReactElement[],
): ReactElement {
  return createElement(
    RAC.Row as ElementType,
    {
      key: windowRowKey(rowKey, shape.spans, shape.spans),
      id: rowKey,
      "data-row-pending": "",
    },
    nested,
  );
}

/** Rows a chunk: a window move re-renders the chunks it crosses, not every row of the Table. */
const WINDOW_ROW_CHUNK = 64;
const NO_ROW_IDS: readonly string[] = [];
interface WindowRowChunkProps {
  root: CatalogCompositionRoot;
  context: CatalogDomContext;
  keys: readonly string[];
  from: number;
  to: number;
  /** The first row of `[from, to)` with a record, and those rows' record ids. */
  at: number;
  ids: readonly string[];
  shape: CatalogRowShape;
}
const CatalogWindowRowChunk = memo(
  function CatalogWindowRowChunk({
    root,
    context,
    keys,
    from,
    to,
    at,
    ids,
    shape,
  }: WindowRowChunkProps): ReactElement {
    const rows: ReactElement[] = [];
    for (let index = from; index < to; index += 1)
      rows.push(
        createElement(CatalogDomNode, {
          key: keys[index],
          root,
          id: ids[index - at] ?? CATALOG_ROW_PENDING_ID,
          context,
          windowRow: keys[index]!,
          rowShape: shape,
        }),
      );
    return createElement(Fragment, null, rows);
  },
  (before, after) =>
    before.root === after.root &&
    before.context === after.context &&
    before.keys === after.keys &&
    before.from === after.from &&
    before.to === after.to &&
    before.at === after.at &&
    before.shape === after.shape &&
    before.ids.length === after.ids.length &&
    before.ids.every((id, index) => id === after.ids[index]),
);

/**
 * A windowed TableBody's data rows — every row of the data, in RAC's collection: the window's as
 * their records, the rest as empty rows, each under its row key so a row keeps its RAC Row as the
 * window moves over it (2026-11-19: an empty row swapped for its record's element took the row out
 * of RAC's collection and put it back — RAC then renumbers every row after it, 10,000 rows a move).
 * Inside the `Virtualizer` only (`CatalogRowWindowMode`): until its chunk loads the Table draws its
 * window's rows, and a Table its `Layout` refuses draws as it is — every row a record (asked once).
 */
const CatalogWindowRows = memo(function CatalogWindowRows({
  root,
  context,
  keys,
  start,
  ids,
  cells,
  spans,
  owner,
  depths,
  closed,
  base = 0,
  count,
}: {
  root: CatalogCompositionRoot;
  context: CatalogDomContext;
  keys: readonly string[];
  start: number;
  ids: readonly string[];
  cells: number;
  spans: string;
  owner: string;
  depths?: readonly number[];
  closed?: ReadonlySet<string>;
  /** ADR-315 Phase 5 증분 5f — the first of `keys` in the whole run (after its pinned rows). */
  base?: number;
  /** The whole run's rows (`keys` and the pinned rows). */
  count?: number;
}): ReactElement {
  const mode = useContext(CatalogRowWindowMode);
  const runtime = context.runtime;
  useLayoutEffect(() => {
    if (mode === "refused")
      runtime?.showRows?.(
        owner,
        base,
        base + keys.length - 1,
        count ?? keys.length,
      );
  }, [mode, runtime, owner, keys, base, count]);
  const shape = useMemo(() => ({ cells, spans }), [cells, spans]);
  // ADR-315 Phase 5 — a grouped Table's rows nest by depth (`CatalogRowWindowKeys.depths`). In
  // the `Virtualizer` every row is drawn (empty outside the window); before it, the window's rows
  // and the groups they are in.
  if (depths)
    return createElement(CatalogWindowRowNest, {
      root,
      context,
      keys,
      ends: windowRowEnds(depths),
      closed: closed ?? NO_CLOSED_GROUPS,
      from: 0,
      to: keys.length,
      start,
      ids,
      shape,
      all: mode === "virtual",
    });
  const rows: ReactElement[] = [];
  if (mode !== "virtual" || !cells) {
    ids.forEach((id, place) =>
      rows.push(
        createElement(CatalogDomNode, {
          key: keys[start + place],
          root,
          id,
          context,
        }),
      ),
    );
    return createElement(Fragment, null, rows);
  }
  for (const chunk of catalogWindowRowChunks(keys, start, ids))
    rows.push(
      createElement(CatalogWindowRowChunk, {
        ...chunk,
        key: catalogWindowRowChunkKey(chunk.key, spans),
        root,
        context,
        keys,
        shape,
      }),
    );
  return createElement(Fragment, null, rows);
});

/** A key list's chunks by name (`windowRowChunkNames`) — the list is the same through a window move. */
const CHUNK_NAMES = new WeakMap<readonly string[], readonly string[]>();
/**
 * Each chunk's name: its place and a hash of its rows' keys — a chunk whose rows are other rows
 * is another chunk (React mounts it whole), one whose rows are the same is the same chunk.
 *
 * Why (2026-11-20, live — a sort click of 10,000 rows, 186 of its 486 ms in React's
 * `getHostSibling`): under a chunk named by its place alone, a sort put other rows in every chunk
 * — each one an insertion, and React looks for the element after an inserted one by walking the
 * siblings past every other inserted one: the rows squared. A chunk mounted whole is placed once.
 * (Two key lists hashing alike only keep a chunk: its rows are then placed one by one, as before.)
 */
function windowRowChunkNames(keys: readonly string[]): readonly string[] {
  let names = CHUNK_NAMES.get(keys);
  if (!names) {
    const out: string[] = [];
    for (let from = 0; from < keys.length; from += WINDOW_ROW_CHUNK) {
      const to = Math.min(keys.length, from + WINDOW_ROW_CHUNK);
      let hash = 0x811c9dc5;
      for (let index = from; index < to; index += 1) {
        const key = keys[index]!;
        for (let at = 0; at < key.length; at += 1)
          hash = Math.imul(hash ^ key.charCodeAt(at), 0x01000193);
        hash = Math.imul(hash ^ 0x1f, 0x01000193);
      }
      out.push(`${from}:${(hash >>> 0).toString(36)}`);
    }
    CHUNK_NAMES.set(keys, (names = out));
  }
  return names;
}
/**
 * A windowed Table's rows as chunks: `[from, to)` of the key list under the chunk's name, with the
 * record ids of its rows in the window (`at` = the first of them).
 */
export function catalogWindowRowChunks(
  keys: readonly string[],
  start: number,
  ids: readonly string[],
): {
  key: string;
  from: number;
  to: number;
  at: number;
  ids: readonly string[];
}[] {
  const names = windowRowChunkNames(keys);
  const end = start + ids.length;
  return names.map((key, place) => {
    const from = place * WINDOW_ROW_CHUNK;
    const to = Math.min(keys.length, from + WINDOW_ROW_CHUNK);
    const lo = Math.max(from, start);
    const hi = Math.min(to, end);
    return {
      key,
      from,
      to,
      at: lo < hi ? lo : from,
      ids: lo < hi ? ids.slice(lo - start, hi - start) : NO_ROW_IDS,
    };
  });
}

const NO_CLOSED_GROUPS: ReadonlySet<string> = new Set();
/** Each row's subtree end in a depth list (the index after its last nested row) — by the list. */
const WINDOW_ROW_ENDS = new WeakMap<readonly number[], readonly number[]>();
function windowRowEnds(depths: readonly number[]): readonly number[] {
  let ends = WINDOW_ROW_ENDS.get(depths);
  if (!ends) {
    const out = new Array<number>(depths.length);
    const open: number[] = [];
    depths.forEach((depth, index) => {
      while (open.length && depths[open.at(-1)!]! >= depth)
        out[open.pop()!] = index;
      open.push(index);
    });
    for (const index of open) out[index] = depths.length;
    WINDOW_ROW_ENDS.set(depths, (ends = out));
  }
  return ends;
}
interface WindowRowNestProps {
  root: CatalogCompositionRoot;
  context: CatalogDomContext;
  keys: readonly string[];
  /** Each row's subtree end (`windowRowEnds`). */
  ends: readonly number[];
  closed: ReadonlySet<string>;
  /** The rows `[from, to)` — whole subtrees, siblings at one depth. */
  from: number;
  to: number;
  /** The window: its first row and its rows' record ids. */
  start: number;
  ids: readonly string[];
  shape: CatalogRowShape;
  /** Every row (the `Virtualizer`'s) — else the window's rows and their groups only. */
  all: boolean;
}
/**
 * ADR-315 Phase 5 — a grouped windowed Table's sibling rows `[from, to)`, each holding its own
 * rows (RAC's nested Row) — the records' rows and empty rows alike, by key, so a row keeps its
 * RAC Row as the window moves (`CatalogWindowRows`). More siblings than a chunk are cut into
 * chunks (each one this component): a window move re-renders the chunks it crosses — inside an
 * open group of thousands of rows too (Phase 0 시제품 S2 — 「묶음의 자식도 부모 Row 안에서 chunk」).
 */
const CatalogWindowRowNest = memo(
  function CatalogWindowRowNest(props: WindowRowNestProps): ReactElement {
    const { keys, ends, closed, from, to, start, ids, shape, all } = props;
    const end = start + ids.length;
    const siblings: number[] = [];
    for (let index = from; index < to; index = ends[index]!)
      // (Before the `Virtualizer`: only the rows the window reaches.)
      if (all || (index < end && ends[index]! > start)) siblings.push(index);
    const rows: ReactElement[] = [];
    if (siblings.length > WINDOW_ROW_CHUNK) {
      for (let at = 0; at < siblings.length; at += WINDOW_ROW_CHUNK) {
        const first = siblings[at]!;
        const last =
          siblings[Math.min(siblings.length, at + WINDOW_ROW_CHUNK) - 1]!;
        rows.push(
          createElement(CatalogWindowRowNest, {
            ...props,
            key: windowRowNestKey(keys, siblings, at),
            from: first,
            to: ends[last]!,
          }),
        );
      }
      return createElement(Fragment, null, rows);
    }
    for (const index of siblings) {
      const key = keys[index]!;
      const nested: ReactElement[] = [];
      if (ends[index]! > index + 1)
        nested.push(
          createElement(CatalogWindowRowNest, {
            ...props,
            key: "catalog:nested-rows",
            from: index + 1,
            to: ends[index]!,
          }),
        );
      // (A closed group's one empty child row — RAC opens a row that has one.)
      if (closed.has(key))
        nested.push(
          catalogWindowRowPending(
            `${key}${CATALOG_GROUP_PLACEHOLDER_SUFFIX}`,
            shape,
          ),
        );
      rows.push(
        createElement(CatalogDomNode, {
          key,
          root: props.root,
          id:
            index >= start && index < end
              ? ids[index - start]!
              : CATALOG_ROW_PENDING_ID,
          context: props.context,
          windowRow: key,
          rowShape: shape,
          nestedRows: nested,
        }),
      );
    }
    return createElement(Fragment, null, rows);
  },
  (before, after) => {
    if (
      before.root !== after.root ||
      before.context !== after.context ||
      before.keys !== after.keys ||
      before.ends !== after.ends ||
      before.closed !== after.closed ||
      before.from !== after.from ||
      before.to !== after.to ||
      before.shape !== after.shape ||
      before.all !== after.all
    )
      return false;
    // (The same records in `[from, to)`: the window's ids there — read in place, no copy.)
    const span = (props: WindowRowNestProps) => {
      const lo = Math.max(props.from, props.start);
      const hi = Math.min(props.to, props.start + props.ids.length);
      return lo < hi ? { lo, hi } : { lo: 0, hi: 0 };
    };
    const a = span(before);
    const b = span(after);
    if (a.lo !== b.lo || a.hi !== b.hi) return false;
    for (let index = a.lo; index < a.hi; index += 1)
      if (before.ids[index - before.start] !== after.ids[index - after.start])
        return false;
    return true;
  },
);
/** A nest chunk's name: its first row's key and a hash of its siblings' keys (`windowRowChunkNames`). */
function windowRowNestKey(
  keys: readonly string[],
  siblings: readonly number[],
  at: number,
): string {
  let hash = 0x811c9dc5;
  const to = Math.min(siblings.length, at + WINDOW_ROW_CHUNK);
  for (let place = at; place < to; place += 1) {
    const key = keys[siblings[place]!]!;
    for (let index = 0; index < key.length; index += 1)
      hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
    hash = Math.imul(hash ^ 0x1f, 0x01000193);
  }
  return `catalog:nest|${at}:${(hash >>> 0).toString(36)}`;
}

/** The key lists of a window's rows between its pinned rows (a run's key lists are cached by list). */
const BETWEEN_PINS = new WeakMap<
  readonly string[],
  { pinned: string; keys: readonly string[]; depths?: readonly number[] }
>();
/**
 * ADR-315 Phase 5 증분 5f — a windowed body's rows between its pinned rows (`CatalogWindowRows`):
 * their keys · depths and the window's start among them, and where they sit in the whole run
 * (`base` · `count` — the rows in view the session is told are the whole run's places).
 */
function catalogWindowBetweenPins(window: CatalogRowWindowKeys): {
  keys: readonly string[];
  start: number;
  depths?: readonly number[];
  base?: number;
  count?: number;
} {
  const pinned = window.pinned;
  if (!pinned)
    return {
      keys: window.keys,
      start: window.start,
      ...(window.depths ? { depths: window.depths } : {}),
    };
  const end = window.keys.length - pinned.bottom;
  const name = `${pinned.top}:${pinned.bottom}`;
  let held = BETWEEN_PINS.get(window.keys);
  if (held?.pinned !== name || !held.depths !== !window.depths) {
    held = {
      pinned: name,
      keys: window.keys.slice(pinned.top, end),
      ...(window.depths
        ? { depths: window.depths.slice(pinned.top, end) }
        : {}),
    };
    BETWEEN_PINS.set(window.keys, held);
  }
  return {
    keys: held.keys,
    start: window.start - pinned.top,
    ...(held.depths ? { depths: held.depths } : {}),
    base: pinned.top,
    count: window.keys.length,
  };
}

/**
 * A windowed TableBody's children: its other children as they are, its data rows as one
 * `CatalogWindowRows` (the records' rows are one run — the resolver's window).
 */
function windowRowChildren(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  ids: readonly string[],
  context: CatalogDomContext,
  childElement: (childId: string) => ReactElement[],
): ReactElement[] | undefined {
  const window = node.rowWindow;
  if (!window) return undefined;
  // (ADR-315 Phase 5 증분 5f — the pinned rows are records first · last, drawn as they are: the
  //  window's rows are the ones between them, `CatalogRowWindowKeys.pinned`.)
  const data = ids.map((id) => {
    const record = root.domInputs.get(id);
    return (
      record?.rowIndex !== undefined &&
      record.props[CATALOG_PINNED_ROW_PROP] === undefined
    );
  });
  const first = data.indexOf(true);
  const last = data.lastIndexOf(true);
  if (first < 0) return undefined;
  const get = (id: string) => root.domInputs.get(id);
  const row = get(ids[first]!)!;
  // (The tracks are read from a Row — `catalogTrackTableOf` takes a Row or the header.)
  const cells =
    (catalogTableRowTracks(row, get, (entry) => catalogTypeName(root, entry))
      ?.list.length ?? 0) +
    (row.derivedProps?._allowsDragging === true ? 1 : 0);
  return [
    ...ids.slice(0, first).flatMap(childElement),
    createElement(CatalogWindowRows, {
      key: "catalog:window-rows",
      root,
      context,
      ...catalogWindowBetweenPins(window),
      ids: ids.slice(first, last + 1),
      cells,
      spans: catalogRowSpans(root, row),
      owner: window.owner,
      ...(window.closed ? { closed: window.closed } : {}),
    }),
    ...ids.slice(last + 1).flatMap(childElement),
  ];
}

/**
 * ADR-257 Phase 4 — an authored TableBody's Rows in its Table's Preview sort (the text of their
 * cell in the sorted column). Data rows come sorted by value from the resolver (the rows a fixed
 * height shows are the sorted data's first — `boundTableRows`).
 */
/** A Table record's sort entries as its view reads them (RAC keys): the list, else the one sort. */
function tableSortEntries(
  override: Readonly<Record<string, unknown>> | undefined,
): readonly CatalogTableSort[] | undefined {
  const entries = override?._sortEntries;
  if (Array.isArray(entries)) {
    const list = entries.flatMap((entry) => catalogTableSortOf(entry) ?? []);
    if (list.length) return list;
  }
  const one = catalogTableSortOf(override?.sortDescriptor);
  return one ? [one] : undefined;
}

/**
 * A Column's place in its Table's sort of several columns (ADR-315 Phase 2): its 1-based order and
 * direction. Undefined = the Table has one sort or none (RAC's own direction draws the arrow).
 */
function columnSortEntry(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  table: CatalogConsumerNode,
  context: CatalogDomContext,
): { order: number; direction: "ascending" | "descending" } | undefined {
  // (ADR-315 Phase 4 증분 6 — no sort of its own: the sort its rows are in as authored.)
  const entries =
    tableSortEntries(context.runtime?.overrideOf(table.id)) ??
    catalogTableAuthoredSortShown(
      table,
      (id) => root.domInputs.get(id),
      (entry) => catalogTypeName(root, entry),
    );
  if (!entries || entries.length < 2) return undefined;
  const key = catalogTableColumnKey(node);
  const index = entries.findIndex((entry) => entry.column === key);
  return index < 0
    ? undefined
    : { order: index + 1, direction: entries[index]!.direction };
}

function tableBodyOrder(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  context: CatalogDomContext,
): readonly string[] {
  if (node.children.some((id) => id.includes(CATALOG_ROW_SEPARATOR)))
    return node.children;
  return (
    catalogTableSortedRows(
      node,
      tableSortEntries(context.runtime?.overrideOf(node.parentId)),
      (recordId) => root.domInputs.get(recordId),
      (entry) => catalogTypeName(root, entry),
    ) ?? node.children
  );
}

/**
 * ADR-310 G8 ⑤ — a child's React key under a data row's copy (`…#row:<key>`): the child's identity
 * without that row's suffix, so the key is the child's template position. RAC reuses an item's view
 * for another row as the list scrolls (its reference re-renders the same item component); keyed by
 * the row's record id, every child of the reused row unmounted and mounted again (live, 4x: our
 * virtual list dropped 79 % of scroll frames, RAC's own list 20 %). Siblings stay unique — one row's
 * children differ by template position, and a list's rows (different suffixes) keep their ids.
 */
export function catalogChildKey(
  parent: CatalogConsumerNode,
  childId: string,
): string {
  const at = parent.id.indexOf(CATALOG_ROW_SEPARATOR);
  if (at < 0) return childId;
  const suffix = parent.id.slice(at);
  return childId.endsWith(suffix) ? childId.slice(0, -suffix.length) : childId;
}

/**
 * The same for the element a data row's copy draws: a binding keys its element by the record id
 * (`key: node.id`) — under a reused row view that key changed with the row and React remounted the
 * element (Icon · Text · their spans). The row's suffix leaves the key.
 */
export function catalogRowStableElement<T extends ReactElement | null>(
  record: CatalogConsumerNode,
  element: T,
): T {
  const at = record.id.indexOf(CATALOG_ROW_SEPARATOR);
  const key = element?.key;
  if (at < 0 || typeof key !== "string") return element;
  const suffix = record.id.slice(at);
  return key.includes(suffix)
    ? (cloneElement(element!, { key: key.replace(suffix, "") }) as T)
    : element;
}

export function renderNode(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  context: CatalogDomContext,
  parentInput: CatalogConsumerNode | undefined,
  partParent: CatalogConsumerNode | undefined,
  watchedParent: CatalogConsumerNode | undefined,
  styleOverride: CSSProperties | undefined,
): ReactElement | null {
  // ADR-256 Decision 7: an optional text part with nothing to say is not there.
  if (
    (node.props.catalogDialogHidden === true && !context.controlPart) ||
    catalogAbsentByValue(node) ||
    (node.props.slot === "create" && node.hidden) ||
    // (2026-11-14: an ActionButton's unfilled Avatar · count Badge.)
    catalogActionButtonPartAbsent(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    ) ||
    catalogFieldLabelPartsHidden(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    ) ||
    // (A field's label row without label text — S2 `FieldLabel`, the Canvas's predicate.)
    catalogFieldLabelRowAbsent(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    ) ||
    // (A picker's time field off its time granularity — S2 `showTimeField`. An editor's picker
    //  takes its granularity from the draft, `fieldOf` — the record has none.)
    catalogPickerTimeAbsent(
      node,
      (id) => {
        const record = root.domInputs.get(id);
        const granularity = record && context.fieldOf?.(record)?.granularity;
        return granularity
          ? { ...record, props: { ...record.props, granularity } }
          : record;
      },
      root.typeOf,
    ) ||
    // (An item's selection Checkbox · a Card's checkbox plate off checkbox selection — S2.)
    catalogSelectionCheckboxHidden(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    ) ||
    // (S2 Menu · ListBox Divider: none first, last or before another.)
    catalogCollectionSeparatorHidden(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    ) ||
    // (A Pagination's first · last page and gaps: around its page window.)
    catalogPaginationPartHidden(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    ) ||
    // (S2 `ColumnWithMenu`: a Column's ⋮ only while it has its menu.)
    catalogColumnMenuIconHidden(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    )
  )
    return null;
  if (
    catalogPickerSelectionHidden(
      node,
      (id) => root.domInputs.get(id),
      root.typeOf,
    )
  )
    return null;
  // (A TagGroup's error text while the group is not invalid — the Canvas's predicate, S2. A
  //  TokenField's hint parts too (S2 체크리스트 §4.1 Phase 4): RAC TokenField has no validation to
  //  swap its Description for the error — S2 HelpText shows one of them.)
  const partHost = partParent && catalogTypeName(root, partParent);
  if (
    partParent &&
    partHost &&
    Object.hasOwn(UNVALIDATED_HINT_ERROR_BINDINGS, partHost) &&
    catalogFieldHintShown(catalogTypeName(root, node), partParent, partHost) ===
      false
  )
    return null;
  // (A NumberField's stepper Buttons while `hideStepper` — the Canvas's predicate, S2.)
  if (
    catalogStepperHidden(
      node,
      (recordId) => root.domInputs.get(recordId),
      (entry) => catalogTypeName(root, entry),
    )
  )
    return null;
  // (A highlight-selection Table's selection checkbox column — the Canvas's predicate, S2.)
  if (
    catalogTableSelectionPartHidden(
      node,
      (recordId) => root.domInputs.get(recordId),
      (entry) => catalogTypeName(root, entry),
    )
  )
    return null;
  // (A dismissible Dialog's ButtonGroup — its close button replaces it, the Canvas's predicate, S2.)
  if (
    catalogDismissibleDialogOf(
      node,
      (recordId) => root.domInputs.get(recordId),
      (entry) => catalogTypeName(root, entry),
    )
  )
    return null;
  if (
    catalogSelectBoxDescriptionHidden(
      node,
      (id) => root.domInputs.get(id),
      (entry) => catalogTypeName(root, entry),
    )
  )
    return null;
  // (A ProgressBar's · Meter's value text without a label or while indeterminate (S2), a Slider's while
  //  `showValueLabel` is false — the Canvas's predicate.)
  if (
    catalogProgressValueHidden(
      node,
      (id) => root.domInputs.get(id),
      (entry) => catalogTypeName(root, entry),
    )
  )
    return null;
  const childIds = SUBMENU_TRIGGER_BINDINGS.has(node.bindingId ?? "")
    ? submenuTriggerChildren(root, node)
    : node.ruleId === "TableBody"
      ? tableBodyOrder(root, node, context)
      : // A derived show order (a calendar header's pickers in its locale order).
        (catalogChildOrder(node.derivedProps) ?? node.children);
  const childElement = (childId: string): ReactElement[] => {
    const child = root.domInputs.get(childId);
    // A part its owner draws has no element of its own — but a toggle indicator in a layout
    // frame inside its button is drawn there by the button's state (ADR-256 Phase 3 review m1).
    if (child && catalogOwnerDrawnPart(root, child)) {
      const indicator = catalogToggleIndicatorElement(root, child);
      return indicator ? [indicator] : [];
    }
    const key = catalogChildKey(node, childId);
    const element = createElement(CatalogDomNode, {
      key,
      root,
      id: childId,
      context,
    });
    // (A PreviewTrigger's trigger keeps its authored style — RAC's guard goes to the sheet.)
    return [
      node.bindingId === "previewtrigger"
        ? createElement(CatalogPreviewTriggerTarget, {
            key,
            children: element,
          })
        : element,
    ];
  };
  // (A windowed Table's data rows: every row under its key — `CatalogWindowRows`.)
  const children: ReactElement[] =
    (node.ruleId === "TableBody"
      ? windowRowChildren(root, node, childIds, context, childElement)
      : undefined) ?? childIds.flatMap(childElement);
  // A sortable Column's sort arrow opens its content wrapper, before the name (S2
  // `ColumnContents` — drawn only while sorted, `CatalogSortIndicator`).
  if (
    catalogColumnSortContent(
      node,
      (id) => root.domInputs.get(id),
      (entry) => catalogTypeName(root, entry),
    )
  )
    children.unshift(
      createElement(CatalogSortIndicator, { key: "sort-indicator" }),
    );
  // A bound Table's end loads its next page (`TableLoadMoreItem` — `onLoadMore`, S2 TableView).
  if (node.ruleId === "TableBody") {
    const table = root.domInputs.get(node.parentId);
    if (table)
      children.push(
        ...catalogLoadMoreItem(
          root,
          table,
          context.runtime?.loadMore || context.runtime?.showMore
            ? (collectionId, ownerId, moreLoaded) =>
                context.runtime!.showMore
                  ? context.runtime!.showMore(collectionId, ownerId, moreLoaded)
                  : !moreLoaded
                    ? context.runtime!.loadMore?.(collectionId)
                    : undefined
            : undefined,
          TableLoadMoreItem,
          (collectionId) => context.runtime?.pages?.(collectionId) ?? false,
          (collectionId, ownerId) =>
            context.runtime?.moreLoaded?.(collectionId, ownerId) ?? false,
        ),
      );
  }
  // S2 Picker · ComboBox `loadingState` (`useAsyncList.loadingState`): a bound picker's field shows
  // its spinner — in the Select's trigger before the chevron, in the ComboBox's Group before its
  // button (`catalogPickerSpinner`).
  const pickerType =
    (node.bindingId === "button" && partHost === "Select") ||
    (node.bindingId === "group" && partHost === "ComboBox")
      ? partHost
      : undefined;
  const pickerSpinner = catalogPickerSpinner(pickerType, partParent?.props);
  if (pickerSpinner)
    children.splice(Math.max(children.length - 1, 0), 0, pickerSpinner);
  // ADR-334 §5.1 · ADR-335 Phase 3 — a Gantt root: the Gantt component (`bindings.gantt`) gives its
  // parts their RAC contexts by slot from its running view; here its parts (not its Table) take the
  // add-task DialogTrigger's dialog (332's part control) and the controller writes the view.
  if (node.ruleId === "Gantt" && context.runtime) {
    const get = (id: string) => root.domInputs.get(id);
    const axis = ganttAxisPart(
      node.children,
      (id) => get(id)?.props,
      (id) => get(id)?.children[0],
    );
    const part = axis?.part;
    const table = axis?.table;
    const runtime = context.runtime;
    const partContext: CatalogDomContext = {
      ...context,
      controlPart: (record, element) =>
        table &&
        record.ruleId === "DialogTrigger" &&
        ganttAddTaskTrigger(record.children.flatMap((id) => get(id) ?? []))
          ? createElement(
              Suspense,
              { fallback: element },
              createElement(GanttAddTaskPart, {
                root,
                owner: table,
                runtime,
                node: record,
                element,
              }),
            )
          : context.controlPart?.(record, element),
    };
    // (Its Table — the time axis' owner, or the Table of a Gantt without one — stays as it is.)
    const tablePart =
      part ??
      node.children.find(
        (id) =>
          get(id)?.ruleId === "Table" ||
          get(get(id)?.children[0] ?? "")?.ruleId === "Table",
      );
    for (const [index, element] of children.entries()) {
      if ((element.props as { id?: unknown }).id === tablePart) continue;
      children[index] = cloneElement(
        element as ReactElement<{ context?: unknown }>,
        { context: partContext },
      );
    }
    if (table)
      children.push(
        createElement(
          Suspense,
          { key: "gantt-slots", fallback: null },
          createElement(GanttSlotsController, {
            root,
            owner: table,
            runtime,
            store: ganttViewStore(root, node.id),
          }),
        ),
      );
  }
  const delegated = CATALOG_DELEGATED_DOM[node.bindingId ?? ""];
  if (delegated && !bindings[node.bindingId ?? ""])
    return withHtmlId(
      root,
      node,
      delegated.render({
        fieldOf: context.fieldOf,
        root,
        node,
        style: styleOverride
          ? { ...authoredStyle(root, node), ...styleOverride }
          : OWNER_SHEET_BOX_BINDINGS.has(node.bindingId ?? "") && partParent
            ? // (A group's items wrapper: the group's sheet gives its orientation box — only what
              //  the document wrote goes inline, 2026-11-13 전수 감사. A SelectBox the same: its
              //  group's orientation block is its own sheet's, and inline it covered the sheet's
              //  `:has()` rows — a horizontal box without an illustration kept three rows and its
              //  title and description overlapped, 2026-12-24.)
              ownerSheetBoxStyle(root, node, partParent)
            : authoredStyle(root, node),
        renderChild: (childId, scope) =>
          createElement(CatalogDomNode, {
            key: catalogChildKey(node, childId),
            root,
            id: childId,
            context: scope ? { ...context, ...scope } : context,
          }),
        ...(context.runtime
          ? {
              runtimeProps: (recordId: string) =>
                context.runtime!.overrideOf(recordId),
              handlersOf: (recordId: string) =>
                context.runtime!.handlersOf(recordId),
            }
          : {}),
        schedule: context.runtime?.schedule,
        styleOf: (recordId: string) => {
          const record = root.domInputs.get(recordId);
          return record ? authoredStyle(root, record) : {};
        },
        writtenStyleOf: (recordId: string) => {
          const record = root.domInputs.get(recordId);
          if (!record) return {};
          const written = <T extends object>(values: T | undefined) =>
            Object.fromEntries(
              Object.entries(values ?? {}).filter(([key]) =>
                root.wroteStyleKey(record, key),
              ),
            ) as T;
          return authoredStyle(root, {
            ...record,
            visual: written(record.visual),
            layout: written(record.layout),
          });
        },
        ...(context.runtime?.setRuntimeProps
          ? {
              setRuntimeProps: (
                recordId: string,
                patch: Readonly<Record<string, unknown>>,
              ) => context.runtime!.setRuntimeProps!(recordId, patch),
            }
          : {}),
        ...(context.runtime?.loadMore || context.runtime?.showMore
          ? {
              loadMore: (
                collectionId: string,
                ownerId: string,
                moreLoaded: boolean,
              ) =>
                context.runtime!.showMore
                  ? context.runtime!.showMore(collectionId, ownerId, moreLoaded)
                  : !moreLoaded && context.runtime!.pages?.(collectionId)
                    ? context.runtime!.loadMore?.(collectionId)
                    : undefined,
              pages: (collectionId: string) =>
                context.runtime!.pages?.(collectionId) ?? false,
              moreLoaded: (collectionId: string, ownerId: string) =>
                context.runtime!.moreLoaded?.(collectionId, ownerId) ?? false,
              loadingOf: (collectionId: string) =>
                context.runtime!.loadingOf?.(collectionId),
            }
          : {}),
        ...(context.runtime?.paginate
          ? {
              paginationPage: (recordId: string) =>
                context.runtime!.paginationPage?.(recordId),
              paginate: (recordId: string, to: number | "previous" | "next") =>
                context.runtime!.paginate!(recordId, to),
            }
          : {}),
        ...(context.runtime?.cascaderLevels
          ? {
              cascaderLevels: (recordId: string) =>
                context.runtime!.cascaderLevels!(recordId),
            }
          : {}),
        ...(context.runtime?.filterBarAccess
          ? {
              filterBar: (recordId: string) =>
                context.runtime!.filterBarAccess!(recordId),
            }
          : {}),
        ...(context.runtime?.serverFilterOf && context.runtime.setFilterText
          ? {
              serverFilterOf: (recordId: string) =>
                context.runtime!.serverFilterOf!(recordId),
              setFilterText: (collectionId: string, filterText: string) =>
                context.runtime!.setFilterText!(collectionId, filterText),
            }
          : {}),
      }),
    );
  // A field's control Group in a field drawn as its node tree (ADR-256 Phase 2c · 6b): RAC's Group
  // of a NumberField · SearchField — its parts in it, in order. Its box is the field sheet's (the
  // field owns the Group's look — no inline style).
  const controlOf = partParent?.bindingId ?? "";
  if (node.bindingId === "group" && controlOf in NODE_TREE_CONTROL_CLASSES)
    return withHtmlId(
      root,
      node,
      nodeTreeControlGroup(
        root,
        node,
        partParent!,
        NODE_TREE_CONTROL_CLASSES[controlOf],
        children,
      ),
    );
  // A field's Input node is a RAC Input inside the field's context (ADR-253).
  const field = watchedParent ?? catalogPartField(root, node);
  if (
    field &&
    CATALOG_INPUT_NODE_FIELDS.has(field.bindingId ?? "") &&
    node.ruleId === "Input"
  ) {
    const inputStyle = { ...authoredStyle(root, node), ...styleOverride };
    return fieldInputBinding(
      node,
      {
        // ADR-259 Phase 2: in a prefix box the Group draws the box — the Input lays its own down
        // (`CATALOG_FIELD_BOX_INPUT_STYLE`, the Rust input reads the same). These are the Input's
        // defaults there: what the author wrote on the Input (`inputStyle`) comes after and wins.
        ...laidFieldBoxInput(root, node),
        ...inputStyle,
      },
      field,
    );
  }
  // A date field's DateInput node is a RAC DateInput inside the field's context (ADR-253).
  if (
    field &&
    CATALOG_DATE_INPUT_NODE_FIELDS.has(field.bindingId ?? "") &&
    node.ruleId === "DateInput"
  )
    return fieldDateInputBinding(
      node,
      {
        // (A DatePicker's DateInput lays its box down in the Group — the same set as an Input's.)
        ...laidFieldBoxInput(root, node),
        ...authoredStyle(root, node),
        ...styleOverride,
      },
      children,
    );
  // A field's FieldError node is a RAC FieldError inside the field's context (ADR-253): RAC shows
  // it while the field is invalid — the authored message, else what its validation raised.
  // (A host RAC gives no validation draws its own error text — `UNVALIDATED_HINT_ERROR_BINDINGS`.)
  const errorBinding =
    node.bindingId === "fielderror" && partHost
      ? (UNVALIDATED_HINT_ERROR_BINDINGS[partHost] ??
        (FIELD_HINT_OWNERS.has(partHost) ? fieldErrorBinding : undefined))
      : undefined;
  const binding =
    errorBinding ??
    // A toggle's text in its RAC button (ADR-256 Phase 3 — the reference's button children): an
    // element of its own, not RAC's `Label` (a label inside the button's `label`; in a group it
    // would take the group's label context).
    (node.bindingId === "label" && partHost && OWNER_DRAWN_PART_HOSTS[partHost]
      ? toggleTextBinding
      : bindingOf(node));
  // A Slider's thumb (ADR-256 Phase 7c): RAC's thumb of its place among the track's thumbs; its
  // ring is the slider sheet's (`.react-aria-SliderThumb` border — its color is the sheet's), not
  // inline — unless the author wrote one (2026-11-14 감사: the written width was dropped).
  if (node.bindingId === "sliderthumb" && parentInput) {
    const { borderWidth: _ring, ...sheetRing } = node.visual;
    const visual = catalogHasExplicitVisual(root, node, "borderWidth")
      ? node.visual
      : sheetRing;
    // (The copy keeps the token refs — the thumb's `scaled` sides go inline as the device formula.)
    copyResolvedTokenRefs(visual, node.visual, Object.keys(visual));
    node = {
      ...node,
      visual,
      props: {
        ...node.props,
        _thumbIndex: parentInput.children
          .map((childId) => root.domInputs.get(childId))
          .filter((child) => child?.bindingId === "sliderthumb")
          .findIndex((child) => child!.id === node.id),
      },
    };
  }
  // A field's own Button (derived `fieldButton`) draws its size's corner and no border (S2 — ADR-295
  // 후속), not the rule's pill and 1px: the same rest values the Canvas paints (`catalogDerivedRestVisual`). The record's pill went inline
  // and beat the sheet's `[data-field-button]` block — Select trigger · NumberField stepper ·
  // Pagination were pills in the Preview (2026-10-30 live).
  const rest =
    node.derivedProps?.fieldButton || node.bindingId === "actionbutton"
      ? catalogDerivedRestVisual(root, node)
      : undefined;
  const stepper: CatalogConsumerNode = rest
    ? {
        ...node,
        visual: withResolvedTokenRefs(
          { ...node.visual, ...rest } as CatalogConsumerNode["visual"],
          node.visual,
        ),
      }
    : node;
  const bound = binding
    ? {
        ...catalogDomStyle(
          stepper,
          node.bindingId === "button" || watchedParent?.id !== node.parentId
            ? parentInput
            : watchedParent,
          node.derivedProps?._actionIconOnly === true
            ? catalogAuthoredVisual(root, node)
            : undefined,
        ),
      }
    : undefined;
  if (bound && !catalogIsAuthoredPlaced(node))
    containingBlock(root, node, bound);
  // A frame's written font is its words' by inheritance (`text-font.md` §1 층 3) and its own `em`
  // base. The Canvas reads what the author wrote on it as declared (`compositionRoot.ts`
  // `declaredFont` — the frame rule's size block is no sheet), and an inherited Text writes no size
  // of its own (`catalogDomStyle`) — so the frame element carries it. **Why (2026-12-22)**: a frame
  // written 24 drew its Text 24 on the Canvas, 16 in the Preview.
  if (bound && node.bindingId === "frame") {
    const authored = catalogAuthoredVisual(root, node);
    for (const key of ["fontSize", "fontWeight", "lineHeight"] as const)
      if (authored[key] !== undefined) bound[key] = Number(authored[key]);
  }
  // ADR-295 Phase 2: a font size the resolver read from a typography token goes out as the token's
  //   variable, so the touch set reaches it as it reaches the generated sheets (a literal stays px). An
  //   Icon's font size is its glyph size, not a text step (S2 icon sizes — Phase 3).
  const keepLine = !!bound && catalogWrittenLineNumber(root, node);
  if (bound && node.bindingId !== "icon")
    catalogDeviceTypographyCss(bound, node.visual, keepLine);
  // ADR-295 Phase 3: an S2 control box (`{size.height.<S>}` minimum) — its height and centring padding
  //   as the device variables.
  if (bound) catalogDeviceControlCss(bound, node.visual, keepLine);
  // A field's own button square (S2 `inputButton` — the Button rule's `field-button` block's width · height,
  // `{size.field-button.<S>}`): the rest value above went inline as its desktop px; the block's own variable
  // is the device set's (`catalogFieldButtonSquareCss`).
  if (bound) catalogFieldButtonSquareCss(bound, node.derivedProps?.fieldButton);
  // (S2 `centerPadding()` over the box's own line — a line written on a Disclosure trigger.)
  if (bound) catalogLineCenterPaddingCss(bound, node.visual, node.sizing);
  // ADR-295 Phase 3c-3b: a part rule's length margin (a field button's overlap) — its device formula.
  if (bound) catalogDeviceLayoutCss(bound, node.layout);
  // (2026-11-15: a grouped Checkbox's help text — S2 `isInCheckboxGroup`, over its own field margins;
  //  the Canvas's same margins as the refs' device formulas, `toggleLayout.ts`.)
  const toggleHelp =
    bound && node.derivedProps?._toggleItemHelp
      ? catalogToggleItemHelpRefs(
          node.derivedProps,
          activeComponentRulesTable().Checkbox,
        )
      : undefined;
  if (bound && toggleHelp) {
    bound.marginTop = ruleLengthCss(toggleHelp.marginTop);
    bound.marginLeft = ruleLengthCss(toggleHelp.marginLeft);
  }
  if (bound && node.derivedProps?._fieldLabelRole)
    // Label skips stylesheet generation. Its typed part defaults (including inline/flex
    // baseline participation) must reach DOM as well as authored edits, just as Canvas reads them.
    Object.assign(bound, catalogLayoutCss(node.layout));
  // Hint states belong to their catalog sheet; a resolved resting color inline would
  // override disabled. Explicitly authored text colors still win, and so does an owner-derived
  // one (2026-11-09: an InlineAlert boldFill description is white on both consumers — deleting it
  // left the sheet's `--fg-muted` gray on the bold fill).
  if (
    bound &&
    ["description", "fielderror"].includes(node.bindingId ?? "") &&
    !catalogHasAuthoredColor(root, node)
  ) {
    if (typeof node.derivedProps?.color === "string")
      bound.color = node.derivedProps.color;
    else delete bound.color;
  }
  // A Table cell's words: RAC marks a row selected while it runs, and the row recolors them
  //   (`--catalog-row-text` — the Table rule); a resting color inline alone would stay over it.
  // (A glyph with no color of its own gets the variable too: its binding would else write the Canvas's
  //   selected color, which stays after the row is unselected.)
  if (
    bound &&
    (node.bindingId === "icon" || (node.bindingId === "text" && bound.color)) &&
    !catalogHasAuthoredColor(root, node) &&
    catalogTableRowOfCellContent(
      node,
      (id) => root.domInputs.get(id),
      (entry) => catalogTypeName(root, entry),
    )
  )
    bound.color = `var(--catalog-row-text, ${String(bound.color ?? "currentColor")})`;
  // A Select's value takes its trigger Button's text color and the field sheet's placeholder
  // paint (`[data-placeholder]`): its color goes inline only when the document wrote it.
  // A Disclosure's title Text takes its trigger's color the same way (`… > .react-aria-Text
  // { color: inherit }` — the trigger's hover color reaches it), and so does a Tab's · Tag's label
  // (`.react-aria-Tag .react-aria-Text { color: inherit }`): RAC's run selection recolors the item
  // in the Preview, and the Canvas's item color (`derivedOf`) is the authored state's (2026-10-09).
  const itemOfLabel = () => {
    const item = catalogDomPartParent(root, node);
    return (
      item &&
      catalogItemLabels(
        item,
        (id) => root.domInputs.get(id),
        (entry) => catalogTypeName(root, entry),
      ).some((label) => label.id === node.id)
    );
  };
  if (
    bound &&
    (node.bindingId === "selectvalue" ||
      (node.bindingId === "text" &&
        (catalogDisclosureOfTriggerPart(
          node,
          (id) => root.domInputs.get(id),
          (entry) => catalogTypeName(root, entry),
        ) !== undefined ||
          itemOfLabel()))) &&
    catalogAuthoredVisual(root, node).color === undefined
  )
    delete bound.color;
  // A ToggleButton's label Text (ADR-276 — the button owns it) takes the button's color, which the
  // sheet changes with RAC's runtime selection (`[data-selected]`): a resting color inline stayed
  // when the user toggled it in the Preview, so the selected label vanished (2026-10-30).
  const glyphOwner = catalogToggleButtonGlyphOwner(
    node,
    (id) => root.domInputs.get(id),
    (entry) => catalogTypeName(root, entry),
  );
  // (A Button's label color its rule's part block gives is the Button's paint, not a write — the
  //  Canvas reads the same: `compositionRoot` `toggleGlyphOwner`.)
  const glyphColorWritten = (entry: CatalogConsumerNode) =>
    glyphOwner && catalogTypeName(root, glyphOwner) === "Button"
      ? catalogHasExplicitVisual(root, entry, "color")
      : catalogHasAuthoredColor(root, entry);
  if (
    bound &&
    (node.bindingId === "text" || node.bindingId === "label") &&
    glyphOwner &&
    !glyphColorWritten(node)
  )
    bound.color = "inherit";
  // ADR-323 Phase 2 — a TimelineItem's date · description: the subdued color as the theme's variable
  //   (the Canvas Text reads the same TokenRef — `catalogTimelineTextColor`).
  if (
    bound &&
    node.bindingId === "text" &&
    (node.props.slot === "date" || node.props.slot === "description") &&
    typeof root.domInputs.get(node.parentId)?.derivedProps
      ?._timelineItemStatus === "string" &&
    !catalogHasAuthoredColor(root, node)
  )
    bound.color = tokenToCSSVar(TIMELINE_COLORS.secondaryText);
  // ADR-321 — a Step's label · description take their color from the step's element
  //   (`components/StepList.tsx` writes the pair from the list's state as it stands): a press in a
  //   running Preview moves the current step, and a resting color inline would stay (the
  //   ToggleButton label's reason above). The Canvas Text keeps the record's (`catalogStepTextColor`).
  if (
    bound &&
    node.bindingId === "text" &&
    typeof root.domInputs.get(node.parentId)?.derivedProps?._stepState ===
      "string" &&
    !catalogHasAuthoredColor(root, node)
  )
    bound.color =
      node.props.slot === "description"
        ? "var(--step-description-color)"
        : "inherit";
  if (bound && node.bindingId === "text") {
    const owner = catalogToggleButtonGlyphOwner(
      node,
      (id) => root.domInputs.get(id),
      (entry) => catalogTypeName(root, entry),
    );
    if (owner && catalogTypeName(root, owner) === "SegmentedControlItem") {
      const authored = catalogAuthoredVisual(root, node);
      for (const key of ["fontSize", "fontWeight", "lineHeight"] as const)
        if (authored[key] === undefined) bound[key] = "inherit";
    }
  }
  // ADR-300 — a header's own written type goes on its element: its Text inherits it (below), as the
  //   Canvas Text takes the header's (`compositionRoot.ts` `sideNavText` · owner color). A binding's
  //   box style (`catalogDomStyle`) carries no type, so without this the DOM kept the rule's 12 · grey.
  //   **Why (2026-11-27)**: a header written 16 · red was 16 · red on the Canvas, 12 · grey in the
  //   Preview (G3 `incremental-header-edit`).
  if (bound && node.bindingId === "sidenavheader") {
    const authored = catalogAuthoredVisual(root, node);
    for (const key of ["fontSize", "lineHeight", "fontWeight", "color"])
      if (authored[key] !== undefined)
        Object.assign(bound, AUTHORED_CSS[key](authored[key]));
  }
  // ADR-300 — a SideNav row's · header's Text takes its owner's type and color (S2 `treeCellGrid`:
  // `font: ui`, `neutral-subdued`, the current row `neutral` bold — the rules' `& .react-aria-Text`):
  // RAC marks the current row at run time (`data-current` — a navigation moves it), so the Text's
  // resting values do not go inline.
  if (
    bound &&
    node.bindingId === "text" &&
    catalogSideNavTextOwner(
      node,
      (id) => root.domInputs.get(id),
      (entry) => catalogTypeName(root, entry),
    )
  ) {
    const authored = catalogAuthoredVisual(root, node);
    for (const key of ["color", "fontSize", "fontWeight", "lineHeight"])
      if (authored[key] === undefined) delete bound[key as keyof CSSProperties];
    // (A collapsed panel hides it — the panel rule's `display: none`; an inline box display would
    //  beat that.)
    if (node.authoredLayout?.display === undefined) delete bound.display;
  }
  // The repeat templates RAC draws per day · date · segment (Decision 13) are RAC's `th` · cell ·
  // segment: their display is the element's (a table cell, the sheet's) unless the document wrote
  // one — the box default `flex` made every weekday `th` a flex box (G5 example 15: the grid 380
  // tall, the Canvas's 200).
  if (
    bound &&
    REPEAT_TEMPLATE_BINDINGS.has(node.bindingId ?? "") &&
    node.authoredLayout?.display === undefined
  )
    delete bound.display;
  // A Button's paint is its rule's sheet (`data-variant` · `data-fill-style` …), which also
  // changes it by state (hover · pressed · disabled): the background, border color and text color
  // go inline only when the document wrote them (an origin override, the node's own value) —
  // an inline rest color would keep every state at rest (ADR-253: a field's stepper and trigger
  // are Button instances).
  //
  // A Button the document disables keeps its resolved paint inline. A Button RAC's context
  // disables (a disabled field's own button) is not authored: its props here carry the context
  // (`isDisabled`, ids, aria), so "authored" is read against the document record — otherwise the
  // rule's disabled paint differs from the rest `visual` and the rest color went inline over the
  // sheet's `[data-disabled]` paint (2026-11-09: a disabled Select drew #292929, the Canvas gray).
  // ADR-259 Phase 3: a ContextualHelp's trigger is S2's quiet ActionButton, detached from any
  // Button context (S2 `slot={null}`) and named by its help — its box and quiet paint are the
  // ActionButton sheet's, as for any ActionButton (S2 마이그레이션 2026-11-18).
  const helpOwner =
    node.bindingId === "actionbutton"
      ? catalogContextualHelpOfTrigger(
          node,
          (id) => root.domInputs.get(id),
          (entry) => catalogTypeName(root, entry),
        )
      : undefined;
  if (
    bound &&
    // (A LinkButton paints with the Button rule's tree — its generated sheet owns the same colors and
    //  states. Left out, its resolved fill went inline over them: a static scheme's fill, 2026-11-25.)
    (node.bindingId === "button" ||
      node.bindingId === "actionbutton" ||
      node.bindingId === "linkbutton")
  ) {
    const partField = catalogPartField(root, node);
    const declared = root.domInputs.get(node.id) ?? node;
    // The sheet owns fill/outline and field borders; only an authored removal goes inline.
    // A derived fill border of 0 must not erase a quiet Select's CSS underline.
    if (
      Number(node.visual.borderWidth) === 0 &&
      catalogAuthoredVisual(root, declared, true).borderWidth !== undefined
    )
      bound.borderWidth = 0;
    // A SearchField's sheet hides its clear button (in its control Group) while the input is empty
    // or read-only (RAC's run state): that Button's display stays the sheet's.
    if (partField?.bindingId === "searchfield") delete bound.display;
    if (
      node.derivedProps?._pickerTrigger === true ||
      node.derivedProps?._searchFieldPart === true ||
      declared.props.isDisabled !== true
    ) {
      // The rule's colors and their states are the generated sheet's (the variant's condition tree —
      // ADR-297); only a color the document wrote goes inline, over every state, as the Canvas
      // paints it (`resolveCatalogPaint` — the authored style wins over the tree). Not the
      // `.button-base` variables: that ramp skips catalog nodes since ADR-297 3e, so a fill written
      // as `--button-color` reached nothing (2026-11-02 — the Tag remove button drew the variant's
      // dark fill in the Preview, transparent on the Canvas). Fill layers are their own background.
      const authored = catalogAuthoredVisual(root, declared, true);
      const fillAuthored =
        authored.fill !== undefined || authored.backgroundColor !== undefined;
      if (!fillAuthored && !node.fills?.length) delete bound.backgroundColor;
      // ADR-297 후속 ⑥: the variant's gradient (the definition's `backgroundImage` — S2 premium · genai)
      //   is the sheet's too, by state; an authored background turns it off (the Canvas the same —
      //   `catalogPaintedVisual`), authored fill layers paint their own.
      if (
        authored.backgroundImage === undefined &&
        typeof node.visual.backgroundImage === "string"
      ) {
        const layers = node.fills?.length
          ? catalogAuthoredDomStyle({ visual: {}, fills: node.fills })
          : undefined;
        if (layers?.backgroundImage !== undefined)
          bound.backgroundImage = layers.backgroundImage;
        else if (fillAuthored || layers) bound.backgroundImage = "none";
        else delete bound.backgroundImage;
      }
      if (authored.borderColor === undefined) delete bound.borderColor;
      if (authored.color === undefined) delete bound.color;
    }
  }
  // Compact의 개별 코너는 생성 CSS가 담당한다. 기본 radius를 inline으로 덮지 않는다.
  if (
    bound &&
    node.bindingId === "actionbutton" &&
    node.derivedProps?.density === "compact" &&
    catalogAuthoredVisual(root, node).borderRadius === undefined
  )
    delete bound.borderRadius;
  // A TreeItem's chevron button (ADR-256 Phase 5h) is the reference's plain RAC Button: `Tree.css`
  // gives its box (`all: unset` · 20px · the level indent), so only what the document wrote goes
  // inline — not the Button type's resolved box, which would override the sheet.
  // So are a Disclosure's header Heading and trigger Button (ADR-256 Phase 8c — the Disclosure
  // sheet's `.react-aria-Heading` · `.react-aria-Button[slot='trigger']`; the Canvas reads the same
  // values from the Disclosure's part rules).
  const domGet = (id: string) => root.domInputs.get(id);
  const domType = (entry: CatalogConsumerNode) => catalogTypeName(root, entry);
  const disclosureOwner =
    catalogDisclosureOfTrigger(node, domGet, domType) ??
    catalogDisclosureOfHeading(node, domGet, domType);
  // (A calendar's nav Button: the header row's part rule gives its box on the Canvas —
  // `.react-aria-Calendar header > .react-aria-Button` in the DOM, ADR-256 Phase 9.)
  const calendarNavHeader =
    node.bindingId === "button" &&
    catalogCalendarNavButton(node, domGet, domType)
      ? domGet(node.parentId)
      : undefined;
  const sheetBox = disclosureOwner
    ? authoredStyle(root, withoutOwnerPartValues(root, node, disclosureOwner))
    : calendarNavHeader
      ? authoredStyle(
          root,
          withoutOwnerPartValues(root, node, calendarNavHeader),
        )
      : node.bindingId === "button" &&
          catalogTreeChevronButtonItem(node, domGet, domType)
        ? treeChevronSheetBox(root, node, domGet, domType)
        : // (A SideNav row's chevron: the `SideNavItem` rule's sheet box — ADR-300.)
          node.bindingId === "button" &&
            catalogSideNavChevronItem(node, domGet, domType)
          ? authoredStyle(root, node)
          : undefined;
  // Its glyph takes the button's color (`all: unset` inherits the row's — selected, disabled), so
  // the Canvas resting color (the item's, `derivedOf`) does not go inline.
  // (A Disclosure trigger's chevron takes the trigger's color — hover included — the same way.)
  const sheetColored =
    // (S2 DropZone — its IllustratedMessage's picture turns accent while a drag is over the zone
    //  (`--iconPrimary` · `isDropTarget`): the color is the sheet's, rest `--fg` as the Canvas
    //  paints it — S2 마이그레이션 2026-11-18.)
    (node.bindingId === "illustration" &&
      !glyphColorWritten(node) &&
      catalogIllustrationInDropZone(node, domGet, domType)) ||
    (node.bindingId === "icon" &&
      (catalogTreeChevronGlyphItem(node, domGet, domType) ||
        catalogDisclosureOfTriggerPart(node, domGet, domType) ||
        // (A calendar nav Button's chevron takes the Button's `--fg` — ADR-256 Phase 9.)
        catalogCalendarNavButtonGlyph(node, domGet, domType) ||
        // (A Tag's remove X takes the Tag's color through its button — `TagGroup.css`.)
        catalogItemRemoveGlyphItem(node, domGet, domType)))
      ? {
          ...node,
          visual: withTokenRefs(
            { ...node.visual, color: undefined },
            node.visual,
          ),
          derivedProps: { ...node.derivedProps, color: undefined },
        }
      : undefined;
  const toggleColored =
    node.bindingId === "icon" &&
    // (ADR-300 — a SideNav row's chevron glyph is S2's `currentColor`, the row's: always — the
    //  Button's part rule colors an icon in it, which reads as a write. The Icon sheet's own `--fg`
    //  would win over the button's inherit.)
    (catalogSideNavChevronGlyphItem(node, domGet, domType) ||
      (!glyphColorWritten(node) &&
        (glyphOwner ||
          // (A SideNav row's icon: the row's color, current included.)
          catalogSideNavRowItemOf(node, domGet, domType) ||
          // (A ListBox item's icon: the item's color — RAC's selection recolors the item, S2
          //  `currentColor`; `catalogItemLabels`.)
          itemOfLabel())))
      ? withInheritedIconColor(node)
      : undefined;
  const rendered = helpOwner
    ? createElement(
        ContextualHelpButton,
        {
          "data-catalog-id": node.id,
          "data-icon-only":
            node.derivedProps?._actionIconOnly === true || undefined,
          size: node.props.size as ActionButtonProps["size"],
          isQuiet: node.props.isQuiet === true,
          style: { ...bound, ...styleOverride },
          ...(buttonDisabled(node) || node.props.isDisabled === true
            ? { isDisabled: true }
            : {}),
          ...(node.props.autoFocus === true ? { autoFocus: true } : {}),
        },
        ...children,
      )
    : binding
      ? binding(
          toggleColored ??
            (sheetColored as CatalogConsumerNode | undefined) ??
            (calendarNavHeader
              ? {
                  ...node,
                  derivedProps: { ...node.derivedProps, _calendarNav: true },
                }
              : node),
          sheetBox ?? (styleOverride ? { ...bound, ...styleOverride } : bound!),
          children,
          context,
          root,
        )
      : ruleDom(root, node, children, context);
  const slot = itemSlotRole(root, node);
  // S2 `ColumnWithMenu`: a resizable Column's content wrapper is its menu Button (Preview).
  const menuWrapped = catalogColumnMenuContent(node, domGet, domType)
    ? createElement(CatalogColumnMenuButton, {
        key: node.id,
        element: rendered as ReactElement,
      })
    : rendered;
  const named = withHtmlId(
    root,
    node,
    slot
      ? cloneElement(menuWrapped as ReactElement<{ slot?: string }>, { slot })
      : menuWrapped,
  );
  // ADR-259 Phase 2: a field's prefix carries the id its input's name points at (S2 `FieldGroup`).
  const prefixParent =
    catalogIsFieldPrefix(node, domType) && domGet(node.parentId);
  // (Its `slot` too — an Icon passes only an item's slot role — so the field sheet's prefix
  // selectors reach it: its gap, its shrink.)
  const element =
    prefixParent &&
    catalogFieldBox(prefixParent, domGet, domType)?.prefix?.id === node.id
      ? cloneElement(named as ReactElement<{ id?: string; slot?: string }>, {
          slot: "prefix",
          ...(node.htmlId ? {} : { id: catalogFieldPrefixDomId(node) }),
        })
      : named;
  // S2 체크리스트 §9.3: an unavailable item's info glyph — the item's description (its id, its
  // localized name — S2 `UnavailableIconWrapper`).
  const unavailableItem =
    node.bindingId === "icon"
      ? catalogUnavailableGlyphItem(node, domGet, domType)
      : undefined;
  // S2 체크리스트 §9.3: a copy of a SelectValue's repeated node shows while its row is selected.
  const valueRow =
    node.rowIndex !== undefined &&
    catalogValueTemplateOwner(node, domGet, domType)
      ? catalogValueRowKey(node)
      : undefined;
  if (valueRow !== undefined)
    return createElement(CatalogSelectValueRowGate, {
      key: node.id,
      rowKey: valueRow,
      element: element as ReactElement,
    });
  // S2 ActionMenu (§9.3): an unnamed icon-only menu trigger is named 「More actions」 in the site's
  // language (S2 `menu.moreActions`).
  if (
    node.bindingId === "actionbutton" &&
    catalogMoreActionsTrigger(node, domGet, domType)
  )
    return createElement(CatalogMoreActionsName, {
      key: node.id,
      element: element as ReactElement,
    });
  // S2 AlertDialog (§9.3): its title glyph is named 「Alert」 in the site's language.
  if (
    node.bindingId === "icon" &&
    catalogAlertDialogGlyph(node, domGet, domType)
  )
    return createElement(CatalogAlertGlyph, {
      key: node.id,
      element: element as ReactElement,
    });
  if (unavailableItem)
    return createElement(CatalogUnavailableGlyph, {
      key: node.id,
      id: catalogUnavailableGlyphDomId(unavailableItem.id),
      element: element as ReactElement,
    });
  const selectionItem =
    node.bindingId === "icon"
      ? catalogPickerSelectionItem(node, domGet, domType)
      : undefined;
  if (selectionItem)
    return createElement(CatalogPickerSelectionSlot, {
      children: catalogValueGate(
        node.id,
        { isSelected: selectionItem.id },
        (read) =>
          cloneElement(
            element as ReactElement<{ slot?: string; style?: CSSProperties }>,
            {
              slot: "selection",
              style: {
                ...(element.props as { style?: CSSProperties }).style,
                visibility:
                  read("isSelected").value === true ? "visible" : "hidden",
              },
            },
          ),
      ),
    });
  return element;
}

/**
 * ADR-256 Phase 8c — `node` without the values its owner's part rules give it: the owner's sheet
 * draws those in the DOM (a Disclosure's `.react-aria-Heading` · `.react-aria-Button[slot='trigger']`
 * — inline, the trigger's transparent rest fill would cover the sheet's hover background). A value
 * the document wrote over a part rule's stays.
 */
/** A group's items wrapper (ADR-251 — `div.checkbox-items` · `div.radio-items`). */
const ITEMS_WRAPPER_BINDINGS: ReadonlySet<string> = new Set([
  "checkboxitems",
  "radioitems",
]);
/**
 * A box its owner's part rules shape and its own sheet draws by the same block (the owner's
 * `orientation`): the items wrappers, and a SelectBox (`selectBoxPartRules` — the SelectBox rule's
 * orientation blocks, with the sheet's `:has()` blocks over them).
 */
const OWNER_SHEET_BOX_BINDINGS: ReadonlySet<string> = new Set([
  ...ITEMS_WRAPPER_BINDINGS,
  "selectbox",
]);

/** An `OWNER_SHEET_BOX_BINDINGS` box's inline style: what the document wrote, over its sheet. */
function ownerSheetBoxStyle(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  owner: CatalogConsumerNode,
): CSSProperties {
  const written = new Set<string>();
  return authoredStyle(
    root,
    withoutOwnerPartValues(root, node, owner, written),
    written,
  );
}

function withoutOwnerPartValues(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  owner: CatalogConsumerNode,
  /**
   * Given, it takes the layout keys the author wrote over a part rule's, and those stay: the
   * owner's rules differ by its state (an orientation), so a written value may equal another
   * state's rule — or the definition's own — and still not be what the sheet draws.
   */
  written?: Set<string>,
): CatalogConsumerNode {
  const graph = root.runtime.graph;
  const definition = graph.getDefinition(owner.definitionId as DefinitionId);
  const rules =
    definition && "partRules" in definition ? (definition.partRules ?? []) : [];
  const value = (raw: unknown) =>
    raw && typeof raw === "object" && "tokenId" in raw
      ? (() => {
          const token = graph.getToken((raw as { tokenId: TokenId }).tokenId);
          return token && catalogTokenValue(token, root.colorMode);
        })()
      : raw;
  const visual: Record<string, unknown> = { ...node.visual };
  const layout: Record<string, string> = { ...node.layout };
  // (The rules of the owner's state now — the resolver's own condition (`applyTypedRules`): another
  //  state's rule gave this node nothing, and a value equal to it is the document's. A vertical
  //  SelectBox's written padding equal to the horizontal block's came off the inline style and the
  //  sheet drew the vertical one — 리뷰 2026-12-24.)
  const conditions: Readonly<Record<string, unknown>> = definition
    ? catalogPartConditionProps(definition.name, owner.props)
    : owner.props;
  for (const rule of rules) {
    if (rule.child.definitionId !== node.definitionId) continue;
    if (
      rule.when &&
      !Object.entries(rule.when).every(
        ([key, value]) => conditions[key] === value,
      )
    )
      continue;
    for (const [key, raw] of Object.entries(rule.visual ?? {}))
      if (Object.is(visual[key], value(raw))) delete visual[key];
    for (const [key, raw] of Object.entries(rule.layout ?? {})) {
      // (The resolver's own record of what was written, `authoredLayout`.)
      if (written && node.authoredLayout?.[key] !== undefined) written.add(key);
      else if (layout[key] === raw) delete layout[key];
    }
  }
  return {
    ...node,
    visual: withResolvedTokenRefs(visual as typeof node.visual, node.visual),
    layout,
  };
}

/** Explicit state keys survive even when equal to rest (the rule sheet can change rest paint). */
export function catalogDomStateStyles(
  node: CatalogConsumerNode,
): CatalogStateStyles | undefined {
  if (!node.stateVisual) return undefined;
  const out: CatalogStateStyles = {};
  for (const [state, values] of Object.entries(node.stateVisual)) {
    const merged = catalogVisualWithBackground({
      ...node,
      visual: { ...node.visual, ...values },
    });
    const box = catalogBoxModel(merged);
    const style: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(values).sort(
      (a, b) => authoredRank(a) - authoredRank(b),
    )) {
      const css = AUTHORED_CSS[key];
      const declared = css
        ? css(value)
        : TYPOGRAPHY_KEYS.has(key)
          ? {
              [key]:
                key === "fontFamily"
                  ? catalogCssFontFamily(String(value))
                  : value,
            }
          : key === "aspectRatio"
            ? { aspectRatio: String(value) }
            : key === "iconSize"
              ? { "--icon-size": `${Number(value)}px` }
              : key === "iconGap"
                ? { "--icon-gap": `${Number(value)}px` }
                : key === "fillAlpha"
                  ? {}
                  : undefined;
      if (!declared)
        throw new Error(`CATALOG_DOM_VISUAL_UNSUPPORTED:${node.id}:${key}`);
      Object.assign(style, declared);
      // A rest side/corner still refines a state shorthand, as in the Canvas box model.
      for (const [side, property] of Object.entries({
        top: "paddingTop",
        right: "paddingRight",
        bottom: "paddingBottom",
        left: "paddingLeft",
      }))
        if (property in declared && box.padding)
          style[property] = cssLength(
            box.padding[side as keyof typeof box.padding],
          );
      if (
        key === "radius" &&
        Object.keys(CATALOG_RADIUS_CSS).some(
          (corner) => merged.visual[corner] !== undefined,
        )
      ) {
        delete style.borderRadius;
        for (const [corner, property] of Object.entries(CATALOG_RADIUS_CSS))
          style[property] = Number(merged.visual[corner] ?? value);
      }
    }
    if (values.fillAlpha !== undefined && merged.visual.fill !== undefined)
      style.backgroundColor = cssColor(
        merged.visual.fill,
        Number(values.fillAlpha),
      );
    out[state as StateName] = style as CSSProperties;
  }
  return out;
}

type ClassNameValue =
  | string
  | ((values: { defaultClassName?: string }) => string | undefined)
  | undefined;

/**
 * The author's DOM attributes (`metadata` — every element) on the node's own element, for every
 * binding: `id`, `aria-label`, and class names after the element's own. An element without a
 * class of its own takes `react-aria-{Type}` first — a class passed to a RAC component replaces
 * its default (the old Preview's root class + author class rule); a DOM tag takes the author's.
 */
function withHtmlId(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  element: ReactElement,
): ReactElement {
  if (!node.htmlId && !node.className && !node.ariaLabel) return element;
  // (A binding with no element of its own — S2 `Skeleton` · `SkeletonCollection`, a lone
  //  SubmenuTrigger — draws a Fragment: no element to name. Why (2026-11-19): every record has an
  //  automatic id, and a Skeleton's reached its Fragment — React 「Invalid prop `id` supplied to
  //  React.Fragment」.)
  if (element.type === Fragment) return element;
  const patch: Record<string, unknown> = {};
  // (A collection item's and a TabPanel's `id` is RAC's key — RAC writes their element id and pairs
  // a TabPanel with its Tab by it: the author's HTML id would change the key, not the element id.
  // ADR-256 Phase 5e-2 — a detached Tabs' panel lost its Tab.)
  const type = catalogTypeName(root, node);
  // (RAC gives a Select's `id` to its trigger: with the Select's own id the trigger Button's would
  // be a second id for one element — RAC's id merging then swaps the two forever, ADR-256 후속 5.)
  const parent = root.domInputs.get(node.parentId);
  const selectTrigger =
    node.bindingId === "button" &&
    parent?.bindingId === "select" &&
    Boolean(parent.htmlId);
  // (A Slider's thumb input takes its id from the label's at mount (`getSliderThumbId` — RAC's
  // `useId` keeps the first value): the author's label id would rename the label and the
  // SliderOutput's `for` but not the input — the output lost its thumb. A detached Slider's Label
  // has an automatic id — G5 example 12.)
  const sliderLabel =
    type === "Label" &&
    (() => {
      const owner = catalogDomPartParent(root, node);
      return (
        owner !== undefined &&
        ["Slider", "RangeSlider"].includes(catalogTypeName(root, owner))
      );
    })();
  // (A Card in a CardView is the view's RAC GridListItem: its `id` is the item key the view's
  // selection names — `cardview` — so the author's HTML id would unselect it. A Card the view
  // starts with is an owned node with an automatic id since 2026-10-14.)
  const cardViewItem = !!catalogCardViewOf(
    node,
    (id) => root.domInputs.get(id),
    (record) => catalogTypeName(root, record),
  );
  // (ADR-308 R9: a selection · expansion item's `id` is its RAC key — a Table's Row, a group's
  //  ToggleButton, an Accordion's Disclosure — as a CardView's Card above.)
  const selectionItem =
    (type === "Row" || type === "ToggleButton" || type === "Disclosure") &&
    (type === "Disclosure"
      ? !!catalogAccordionOf(
          node,
          (id) => root.domInputs.get(id),
          (record) => catalogTypeName(root, record),
        )
      : !!catalogSelectionGroupOf(
          node,
          (id) => root.domInputs.get(id),
          (record) => catalogTypeName(root, record),
        ));
  // (ADR-310: a data row's copy of its template — the rows after the first — takes no author id: an
  // HTML id names one element, and a Table cell's id is its RAC key, which a collection keeps unique.)
  const rowCopy = node.id.includes(CATALOG_ROW_SEPARATOR);
  if (
    node.htmlId &&
    !rowCopy &&
    !selectTrigger &&
    !sliderLabel &&
    !cardViewItem &&
    !selectionItem &&
    !STATIC_ITEM_TYPES.has(type) &&
    type !== "TabPanel"
  ) {
    patch.id = node.htmlId;
    // (RAC's `useLabel` keeps the id it mounted with in `useId` state — a Select's trigger kept the
    // first id — so a new author id remounts the RAC component.)
    if (typeof element.type !== "string")
      patch.key = `${element.key ?? ""}#${node.htmlId}`;
  }
  if (node.ariaLabel) patch["aria-label"] = node.ariaLabel;
  // (S2 체크리스트 §9.3 — S2 `TableFooter`'s row is out of the selection, not dimmed: S2 Row
  //  `isDisabled` + `disabledBehavior: "selection"` (react-stately's per-item disabled behavior —
  //  never selected, no `data-disabled`). The record keeps no `isDisabled`: the Canvas has nothing
  //  to dim.)
  if (type === "Row" && node.derivedProps?.inFooter) {
    patch.isDisabled = true;
    patch.disabledBehavior = "selection";
  }
  const authored = node.className;
  if (authored) {
    const own = (element.props as { className?: ClassNameValue }).className;
    const join = (...names: (string | undefined)[]) =>
      names.filter(Boolean).join(" ");
    patch.className =
      typeof own === "function"
        ? (values: { defaultClassName?: string }) => join(own(values), authored)
        : own !== undefined || typeof element.type === "string"
          ? join(own, authored)
          : join(`react-aria-${type}`, authored);
  }
  return cloneElement(element, patch);
}

/**
 * Render one resolved subtree from the composition root's DOM inputs. The initial render walks
 * the subtree once; later edits reach only the subscribed nodes whose input changed.
 */
export function renderCatalogDom(
  root: CatalogCompositionRoot,
  id: string,
  context: CatalogDomContext = {},
): ReactElement {
  const node = root.domInputs.get(id);
  if (!node) throw new Error(`CATALOG_DOM_INPUT_REQUIRED:${id}`);
  bindingOf(node);
  return createElement(CatalogDomNode, { key: id, root, id, context });
}
export function useCatalogDomInput(
  root: CatalogCompositionRoot,
  id: string | undefined,
) {
  const read = useCallback(
    () => (id ? root.domInputs.get(id) : undefined),
    [root, id],
  );
  const subscribe = useCallback(
    (notify: () => void) => (id ? root.subscribeDom(id, notify) : () => {}),
    [root, id],
  );
  return useSyncExternalStore(subscribe, read, read);
}

function catalogCardSectionStyle(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CSSProperties {
  const derived = node.derivedProps;
  // The thumbnail and the clearance below it scale together on touch.
  const out: CSSProperties = {};
  if (
    typeof derived?._cardOverlapRef === "string" &&
    typeof derived._cardMarginTop === "number" &&
    node.layout.marginTop === undefined
  ) {
    const side = ruleLengthCss(derived._cardOverlapRef);
    if (side)
      out.marginTop = `calc(${side} / ${derived._cardMarginTop < 0 ? -2 : 2})`;
  }
  // (The image starts where the sections do — a set states that spacing as a length.)
  if (
    typeof derived?._cardImageLeftRef === "string" &&
    node.layout.marginLeft === undefined &&
    node.layout.insetLeft === undefined &&
    node.layout.insetRight === undefined
  ) {
    const start = ruleLengthCss(derived._cardImageLeftRef);
    if (start) out.marginLeft = start;
  }
  // (A quiet Card's preview: the card's corner — the CardPreview rule's derived `card-radius`
  //  block, the rest value the Canvas paints, `catalogDerivedRestVisual`.)
  if (typeof derived?.cardRadius === "string") {
    const radius = catalogDerivedRestVisual(root, node).radius;
    return typeof radius === "number" ? { borderRadius: `${radius}px` } : {};
  }
  if (typeof derived?._cardPadding !== "number") return out;
  const authored = catalogAuthoredVisual(root, node);
  if (authored.padding !== undefined) return out;
  const padding = catalogBoxModel(node, authored).padding;
  // (A design system set states the card's spacing as a length — a side still at it is its device formula.)
  const spacing =
    typeof derived._cardPaddingRef === "string"
      ? ruleLengthCss(derived._cardPaddingRef)
      : undefined;
  const side = (value: NonNullable<typeof padding>["top"]) =>
    spacing !== undefined && value === derived._cardPadding
      ? spacing
      : cssLength(value);
  if (authored.paddingY === undefined) {
    if (authored.paddingTop === undefined)
      out.paddingTop = side(padding?.top ?? 0);
    if (authored.paddingBottom === undefined)
      out.paddingBottom = side(padding?.bottom ?? 0);
  }
  if (authored.paddingX === undefined) {
    if (authored.paddingLeft === undefined)
      out.paddingLeft = side(padding?.left ?? 0);
    if (authored.paddingRight === undefined)
      out.paddingRight = side(padding?.right ?? 0);
  }
  return out;
}

/**
 * A line the document records as a number at this breakpoint — the author's ratio, which stays inline
 * (`catalogDeviceTypographyCss` `keepLine`). A written line-height token is the token's: it follows the
 * touch set as the rule's line does (Codex 종료 리뷰 2026-12-06).
 */
function catalogWrittenLineNumber(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  const ref = catalogResolvedTokenRef(node.visual, "lineHeight");
  if (ref && /--line-height\}$/.test(ref)) return false;
  return catalogHasExplicitVisualAt(root, node, "lineHeight");
}

// CatalogDomNode 와 CatalogCalendarGrid — renderNode 와 서로를 부르는 재귀라 같은 파일에 둔다 (domBinding.components.tsx 와
// domBinding.runtime.ts 가 서로를 import 하던 순환). JSX 없이 createElement 로 쓴다.
/** A Gantt's row reorder — RAC `useDragAndDrop` on its Table (2026-12-03). */
/** The Table's dialog parts, by the end of their template id. */
export const TABLE_DIALOG_PARTS = [...tableMenuKinds, "cell-editor"] as const;

export const ColumnFilterOrigin = lazy(loadColumnFilter);

export const GanttTaskEditorOrigin = lazy(
  () => import("./ganttTaskEditorOrigin.components"),
);

export const GanttRowDragAndDrop = lazy(
  () => import("./ganttRowDragAndDrop.components"),
);

export type GanttRuleDrags = Parameters<
  typeof import("./catalogDragAndDrop.components").catalogDragAndDropOptions
>;

/** ADR-284 Phase 5 — `useDragAndDrop` and its drop indicator load with the first list that drags. */
export const CatalogDragAndDrop = lazy(
  () => import("./catalogDragAndDrop.components"),
);

/** ADR-310 Phase 8 — RAC's `Virtualizer` loads with the first list that virtual-scrolls. */
export const CatalogVirtualizer = lazy(
  () => import("./catalogVirtualizer.components"),
);

/**
 * ADR-310 Phase 8 (Decision 10) — a list whose row display is `virtual` draws inside RAC's
 * `Virtualizer` (only its visible rows in the DOM); until the chunk loads it draws as it is.
 */
export function withVirtualizer(
  root: CatalogCompositionRoot,
  record: CatalogConsumerNode,
  element: ReactElement | null,
  showRows:
    | ((owner: string, first: number, last: number, total: number) => void)
    | undefined,
): ReactElement | null {
  if (!element) return element;
  const source = root.runtime.graph.getEntry(record.sourceId as never);
  if (source?.kind !== "node" || source.rowDisplay?.mode !== "virtual")
    return element;
  return createElement(
    Suspense,
    { fallback: element },
    createElement(CatalogVirtualizer, {
      root,
      record,
      readers: {
        typeOf: (node: CatalogConsumerNode) => catalogTypeName(root, node),
        itemsOf: catalogGroupItems,
        gridOptions: catalogVirtualGridOptions,
        deviceColumns: useCatalogTableDeviceColumns,
        rowTracks: catalogTableRowTracks,
      },
      element,
      ...(showRows ? { showRows } : {}),
    }),
  );
}

/**
 * A collection whose rules handle a drag and drop (`onInsert` …) gets `dragAndDropHooks` — the
 * drags carry the bound collection's type (else the node's) and a list accepts its own collection
 * and the ones its drop rules write. A list no rule drops onto but whose collection another
 * list's drop rule writes drags only (the photo grid). Until the chunk loads the list draws
 * without them.
 */
export function withDragAndDrop(
  root: CatalogCompositionRoot,
  record: CatalogConsumerNode,
  element: ReactElement | null,
  handlers: Readonly<Record<string, (...args: unknown[]) => void>> | undefined,
  runtime: CatalogDomRuntime | undefined,
): ReactElement | null {
  if (!element) return element;
  // (A Gantt's Table reorders its rows — RAC `useDragAndDrop`, its rules' drags beside it.)
  const gantt =
    runtime && typeof record.props.catalogTimelineSource === "string"
      ? (ruleDrags?: GanttRuleDrags) =>
          createElement(
            Suspense,
            { fallback: element },
            createElement(GanttRowDragAndDrop, {
              root,
              record,
              runtime,
              element,
              typeOf: (node: CatalogConsumerNode) =>
                catalogTypeName(root, node),
              ...(ruleDrags ? { ruleDrags } : {}),
            }),
          )
      : undefined;
  const dnd = Object.fromEntries(
    COLLECTION_DRAG_DROP_EVENTS.flatMap((name) =>
      handlers?.[name] ? [[name, handlers[name]]] : [],
    ),
  );
  // (Only a collection component drags — a Text bound to the same data, a kanban column's count,
  //  takes no `dragAndDropHooks`.)
  if (!resolveTriggers(catalogTypeName(root, record)).includes("onReorder"))
    return gantt ? gantt() : element;
  const state = catalogCollectionDragState(
    root.runtime.graph,
    record,
    Object.keys(dnd),
  );
  if (!state) return gantt ? gantt() : element;
  const { dragType, acceptedTypes, draggable } = state;
  // ADR-310 Phase 6 — the items at drop time: a data row (its source is a repeated item — the
  // first row draws at the template's own record) carries its run's collection type, a fixed item
  // none (사용자 결정 4 · 구간별 끌기 type). A list with no repeated item gives no order.
  const graph = root.runtime.graph;
  const typeOf = (node: CatalogConsumerNode) => catalogTypeName(root, node);
  const runOf = (item: CatalogConsumerNode) => {
    const source = graph.getEntry(item.sourceId as never);
    if (source?.kind !== "node" || !source.repeat) return undefined;
    return source.binding && source.binding.key === undefined
      ? `${CATALOG_DRAG_TYPE}${source.binding.collectionId}`
      : dragType;
  };
  const listed = () =>
    catalogGroupItems(record, (id) => root.domInputs.get(id), typeOf);
  const items = () => {
    const all = listed().map((item) => ({
      key: catalogItemKey(item, typeOf),
      ...(runOf(item) ? { type: runOf(item) } : {}),
    }));
    return all.some((item) => item.type) ? all : [];
  };
  const reorders = !!dnd.onReorder || !!dnd.onMove;
  const own = [
    ...new Set(
      listed().flatMap((item) => {
        const type = runOf(item);
        return type && type !== dragType ? [type] : [];
      }),
    ),
  ];
  // (A list's own runs reorder within it: their types too.)
  const accepted = reorders
    ? [...new Set([...acceptedTypes, ...own])]
    : acceptedTypes;
  if (gantt)
    return gantt([
      dnd,
      dragType,
      (name, event) => dnd[name]?.(event),
      accepted,
      draggable,
      items,
    ]);
  return createElement(
    Suspense,
    { fallback: element },
    createElement(CatalogDragAndDrop, {
      element,
      handlers: dnd,
      dragType,
      acceptedTypes: accepted,
      draggable,
      items,
    }),
  );
}

/**
 * RAC `CalendarGrid` at its month block's offset; its cell node is the template RAC draws per date
 * (Decision 13 — RAC makes the dates; a grid without one draws RAC's plain cell).
 */
export function CatalogCalendarGrid({
  node,
  style,
  parts,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
  parts: ReactElement[];
}): ReactElement {
  const offset = useContext(CalendarMonthOffset);
  const cell = repeatTemplatePart(parts, "calendarcell");
  const weekday = repeatTemplatePart(parts, "calendarheadercell");
  // (RAC's `table` stays a table: its cells follow its fixed layout — `CalendarCommon.css`; the box's
  //  default `block` is the Canvas leaf's, 2026-11-18.)
  const { display, ...rest } = style;
  const tableStyle = display === "block" ? rest : style;
  const cellOf = (date: RAC.CalendarCellProps["date"]) =>
    cell
      ? createElement(CalendarCellDate.Provider, { value: date }, cell)
      : createElement(RAC.CalendarCell, { date });
  return createElement(RAC.CalendarGrid as ElementType, {
    "data-catalog-id": node.id,
    ...(offset ? { offset: { months: offset } } : {}),
    style: tableStyle,
    // (With a weekday template: RAC's header · body around the templates — the same DOM as RAC's
    // own function form.)
    children: weekday
      ? [
          createElement(RAC.CalendarGridHeader as ElementType, {
            key: "header",
            children: (day: string) =>
              createElement(CalendarWeekday.Provider, { value: day }, weekday),
          }),
          createElement(RAC.CalendarGridBody as ElementType, {
            key: "body",
            children: cellOf,
          }),
        ]
      : cellOf,
  });
}

/**
 * One node's binding, subscribed to that node's `subscribeDom` delta through
 * `useSyncExternalStore`: React re-reads the record when it registers the subscription, so an
 * edit that lands between this render and the subscription is not lost. A leaf edit re-renders
 * only the edited node: `memo` stops the parent re-render at children whose props are unchanged,
 * and structure changes arrive as the parent's own delta (its `children` list) and reconcile by
 * key. A text node under a Slot also reads the Slot's text metric (`catalogTextMetrics`), so it
 * subscribes to that parent too.
 */
export const CatalogDomNode = memo(function CatalogDomNode({
  root,
  id,
  context,
  windowRow,
  rowShape,
  nestedRows,
}: CatalogDomNodeProps): ReactElement | null {
  const read = useCallback(() => root.domInputs.get(id), [root, id]);
  // ADR-281 Decision 3 — what this node's ancestors pass down (a host merges its own on top).
  const outerInherited = useContext(CatalogInheritedContext);
  const node = useSyncExternalStore(
    useCallback(
      (notify: () => void) => root.subscribeDom(id, notify),
      [root, id],
    ),
    read,
    read,
  );
  const runtime = context.runtime;
  const readRevision = useCallback(
    () => runtime?.revisionOf(id) ?? 0,
    [runtime, id],
  );
  useSyncExternalStore(
    useCallback(
      (notify: () => void) =>
        runtime ? runtime.subscribe(id, notify) : () => {},
      [runtime, id],
    ),
    readRevision,
    readRevision,
  );
  const parentInput = node ? root.domInputs.get(node.parentId) : undefined;
  // A field's part keeps its field through a layout frame (ADR-256 G2 — `catalogDomPartParent`).
  const partParent =
    (parentInput?.bindingId === "frame" ||
      parentInput?.bindingId === "fieldlabel") &&
    node
      ? catalogDomPartParent(root, node)
      : parentInput;
  // A text leaf in a slot reads the slot's values; a field's Label node shows what its field
  // appends to it (the necessity indicator of the field's `isRequired` — ADR-253).
  const watchedParentId =
    node &&
    textBindings.has(node.bindingId ?? "") &&
    parentInput?.bindingId === "slot"
      ? node.parentId
      : node &&
          ((node.bindingId === "label" &&
            CATALOG_LABEL_NODE_FIELDS[partParent?.bindingId ?? ""] !==
              undefined) ||
            // A TextArea's Input node is its `<textarea rows>` (the field's `rows`).
            (partParent?.bindingId === "textarea" && node.ruleId === "Input"))
        ? partParent!.id
        : // A Button inside a field's control wrapper is drawn by the field's state (disabled).
          node?.bindingId === "button" &&
            partParent?.bindingId === "group" &&
            catalogPartField(root, node) !== partParent
          ? catalogPartField(root, node)?.id
          : // (A Select's · a Cascader's trigger Button is the field's direct child.)
            node?.bindingId === "button" &&
              (partParent?.bindingId === "select" ||
                partParent?.bindingId === "cascader")
            ? partParent!.id
            : undefined;
  const watchedParent = useCatalogDomInput(root, watchedParentId);
  const watches =
    node && CATALOG_DELEGATED_DOM[node.bindingId ?? ""]?.watchesChildren;
  useWatchedChildren(
    root,
    runtime,
    !node || !watches
      ? NO_CHILDREN
      : watches === true
        ? node.children
        : watches(node, root),
  );
  // ADR-257 Phase 4: a TableBody orders its Rows by its Table's Preview sort (runtime props).
  // ADR-315 Phase 2: a Column draws its place in its Table's sort of several columns — the same
  // Table record's runtime props (`_sortEntries`). One watcher for both: a hook of its own for the
  // Column was one more store subscription in every record's component (+9 MB at 10,000 rows —
  // production heap 154 → 163 MB, 2026-11-20 A/B).
  const sortTableId =
    node?.ruleId === "TableBody"
      ? node.parentId
      : node?.ruleId === "Column" && parentInput?.ruleId === "TableHeader"
        ? parentInput.parentId
        : undefined;
  useWatchedChildren(root, runtime, sortTableId ? [sortTableId] : NO_CHILDREN);
  // A Column's row-header default reads its sibling columns (`columnIsRowHeader` — RAC throws
  // when an edit to another column leaves the table without one, ADR-256 Phase 5 Round 12).
  const columnHeaderId = node?.ruleId === "Column" ? node.parentId : undefined;
  const readColumns = useCallback(
    () =>
      (columnHeaderId && root.domInputs.get(columnHeaderId)?.children) ||
      NO_CHILDREN,
    [root, columnHeaderId],
  );
  useWatchedChildren(
    root,
    runtime,
    useSyncExternalStore(
      useCallback(
        (notify: () => void) =>
          columnHeaderId ? root.subscribeDom(columnHeaderId, notify) : () => {},
        [root, columnHeaderId],
      ),
      readColumns,
      readColumns,
    ),
  );
  // A removed node disappears through its parent's children delta; until then it renders nothing.
  // (A windowed Table's row without a record is its empty row — `CatalogWindowRows`.)
  if (!node)
    return windowRow !== undefined && rowShape
      ? catalogWindowRowPending(windowRow, rowShape, nestedRows)
      : null;
  context.onNodeRender?.(id);
  const override = runtime?.overrideOf(id);
  const { rendered: overridden, styleOverride } = withOverride(node, override);
  // ADR-281 Decision 3 — the flags a page root · frame passes down (ORed into the receiver's props).
  const inheritedProps = catalogInheritedFlags(
    overridden.props,
    catalogInheritedTakes(catalogTypeName(root, overridden), outerInherited),
    outerInherited,
  );
  const shown =
    inheritedProps === overridden.props
      ? overridden
      : ({
          ...overridden,
          props: inheritedProps,
        } as CatalogConsumerNode);
  const draw = (record: CatalogConsumerNode) => {
    // RAC Table builds its collection in a synthetic DOM. Its dialogs are document children
    // of the table, but their portals must mount beside the completed RAC collection.
    if (record.ruleId === "Table") {
      const bodies = record.children.filter((id) => {
        const type = root.domInputs.get(id)?.ruleId;
        return type === "Modal" || type === "Popover";
      });
      if (bodies.length) {
        const table = drawElement({
          ...record,
          children: record.children.filter((id) => !bodies.includes(id)),
        });
        const menus = Object.fromEntries(
          bodies.flatMap((id) => {
            const source = catalogOwnedPartSource(
              root.runtime.graph,
              root.domInputs.get(id)!.sourceId,
            );
            const kind = TABLE_DIALOG_PARTS.find((name) =>
              source.endsWith("__" + name),
            );
            return kind ? [[kind, id]] : [];
          }),
        );
        return createElement(
          Fragment,
          null,
          Object.keys(menus).length
            ? createElement(
                TableMenuOrigins.Provider,
                {
                  value: {
                    root,
                    ids: menus,
                    render: (id, scope) =>
                      createElement(CatalogDomNode, {
                        root,
                        id,
                        context: { ...context, ...scope },
                      }),
                  },
                },
                table,
              )
            : table,
          ...bodies
            .filter((id) => !Object.values(menus).includes(id))
            .map((id) =>
              createElement(CatalogDomNode, { key: id, root, id, context }),
            ),
        );
      }
    }
    if (
      runtime &&
      (record.props.isOpen ?? record.props.defaultOpen) &&
      isGanttEditor(root, record)
    ) {
      return createElement(
        Suspense,
        { fallback: null },
        createElement(openedGanttEditor ?? GanttTaskEditorOrigin, {
          root,
          node: record,
          runtime,
          draw: (scoped) => drawElement(record, { ...context, ...scoped }),
        }),
      );
    }
    if (
      runtime &&
      record.ruleId === "Popover" &&
      (record.props.isOpen ?? record.props.defaultOpen) &&
      record.props.catalogColumnFilter === true
    ) {
      return createElement(
        Suspense,
        { fallback: null },
        createElement(loadedColumnFilter() ?? ColumnFilterOrigin, {
          key: String(record.props.catalogDialogTarget),
          root,
          node: record,
          runtime,
          draw: (scope) => drawElement(record, { ...context, ...scope }),
        }),
      );
    }
    const element = imageCoordinated(record, drawElement(record));
    const controlled = element && context.controlPart?.(record, element);
    return controlled === undefined ? element : controlled;
  };
  // S2 `CardView.tsx`: its GridList inside an `ImageCoordinator` (부록 D.2, 2026-11-24) — around the
  // finished element, so the rules' handlers · HTML id · state styles still reach the GridList.
  const imageCoordinated = (
    record: CatalogConsumerNode,
    element: ReactElement | null,
  ) =>
    element && catalogTypeName(root, record) === "CardView"
      ? createElement(
          CatalogImageCoordinator,
          { key: element.key ?? record.id },
          element,
        )
      : element;
  const drawElement = (record: CatalogConsumerNode, scopedContext = context) =>
    (windowRow === undefined || !rowShape
      ? catalogRowStableElement
      : (row: CatalogConsumerNode, element: ReactElement | null) =>
          catalogWindowRowElement(root, row, element, rowShape, nestedRows))(
      record,
      withVirtualizer(
        root,
        record,
        withDragAndDrop(
          root,
          record,
          withRuntime(
            withCatalogStateStyles(
              // (ADR-314: on the node's own element — inside a value gate · slot scope, which are
              //  components that would not pass the marks on.)
              catalogSkeletonMarked(
                root,
                record,
                renderNode(
                  root,
                  record,
                  scopedContext,
                  parentInput,
                  partParent,
                  watchedParent,
                  styleOverride,
                ),
              ),
              catalogDomStateStyles(record),
            ),
            runtime?.handlersOf(id),
          ),
          runtime?.handlersOf(id),
          runtime,
        ),
        runtime?.showRows
          ? (owner: string, first: number, last: number, total: number) =>
              runtime.showRows!(owner, first, last, total)
          : undefined,
      ),
    );
  const drawWithSlot = (record: CatalogConsumerNode): ReactElement | null => {
    const consumer = catalogRacSlotConsumer(catalogTypeName(root, record));
    if (!consumer) return draw(record);
    return createElement(RacSlotScope, {
      context: consumer,
      // (ADR-335 — a connected Pagination's page button takes its page's slot, the resolver's
      //  `_paginationSlot`; every other part its authored one.)
      authored: catalogRecordSlot(record),
      render: (resolution, inherited) => {
        const inheritedProps = Object.fromEntries(
          Object.entries(inherited ?? {}).filter(
            ([key]) =>
              key !== "slot" &&
              key !== "children" &&
              key !== "ref" &&
              key !== "style" &&
              key !== "className" &&
              // (A picker's · trigger's PopoverContext `placement` stays RAC's: the Popover binding
              // reads the record's own value as "the author chose none" and then places it from
              // the S2 owner's `direction` · `align` — Why (2026-11-09): merged here, Select ·
              // ComboBox · MenuTrigger menus always opened `bottom start` in Preview.)
              key !== "placement" &&
              !key.startsWith("on") &&
              !catalogHasAuthoredProp(root, record, key) &&
              !(key in (runtime?.overrideOf(id) ?? {})),
          ),
        );
        const element = draw({
          ...record,
          domSlot: racSlotProps(resolution),
          props: {
            ...record.props,
            ...inheritedProps,
          } as CatalogConsumerNode["props"],
        });
        // Local DOM controllers consume their context here. Public local components read it
        // before their own defaults, and native RAC components consume their real context.
        if (
          element &&
          inherited &&
          (CATALOG_LOCAL_SLOT_CONTEXTS as readonly string[]).includes(
            consumer,
          ) &&
          !["Badge", "Avatar", "StatusLight", "ProgressCircle"].includes(
            consumer,
          )
        ) {
          const own = element.props as Record<string, unknown>;
          // S2 `Image`: the context's picture props (`alt` · `src`) are the inner `img`'s (they
          // reach it as the record's props above); the box takes the rest (ref · class · slot).
          const { alt: _alt, src: _src, ...box } = inherited;
          const given = consumer === "Image" ? box : inherited;
          return cloneElement(
            element as ReactElement<Record<string, unknown>>,
            {
              ...mergeProps(given, own),
              style: {
                ...(given.style as CSSProperties),
                ...(own.style as CSSProperties),
              },
              ref: mergeRefs(
                given.ref as Ref<HTMLElement>,
                own.ref as Ref<HTMLElement>,
              ),
            },
          );
        }
        return element;
      },
    });
  };
  // ADR-256 Decision 12: a node bound to its owner's value draws RAC's render props value (the
  // owner's frame); the record holds the record's value where no frame passes it.
  const template = shown.valueTemplate;
  const element = template
    ? catalogValueGate(
        id,
        catalogDomValueOwners(root, shown, template),
        (read) =>
          drawWithSlot({
            ...shown,
            ...catalogBoundValues(shown, template, (key) => {
              const frame = read(key);
              if (frame.found) return { linked: true, value: frame.value };
              const owner = catalogValueOwner(
                shown,
                key,
                (ownerId) => root.domInputs.get(ownerId),
                (entry) => catalogTypeName(root, entry),
              );
              return owner
                ? { linked: true, value: catalogRenderValue(owner, key) }
                : { linked: false, value: undefined };
            }),
          }),
      )
    : drawWithSlot(shown);
  // ADR-256 Decision 7: a node is there only in the states its `showWhen` names — its owners'
  // RAC state where they pass it down (`stateFrames.tsx`), else their records.
  const inherited = catalogHostInherited(
    catalogTypeName(root, shown),
    shown.props,
  );
  // (S2 `Provider` `locale` sets its element's `lang` — a frame of another language is read,
  //  shaped and given its fonts in that language, not only formatted by RAC. 2026-11-24 S2 대조.)
  const spoken =
    inherited?.locale && element
      ? cloneElement(element as ReactElement<Record<string, unknown>>, {
          lang: inherited.locale,
        })
      : element;
  const gated =
    shown.showWhen && spoken
      ? catalogShowWhenGate(id, catalogDomStateConditions(root, shown), spoken)
      : spoken;
  return gated && inherited
    ? catalogInheritanceProvider(
        catalogMergeInherited(outerInherited, inherited),
        gated,
      )
    : gated;
});

/**
 * ADR-314 Phase 2 — S2 `SkeletonContext` on the DOM: a participant inside a loading Skeleton carries
 * `data-skeleton` and S2's `inert` where S2 sets it (Text · Link · the wrapped Icon · Badge · Meter
 * track · Card). The record's derived `isSkeleton` is the Canvas's same reading (`skeletonContext.ts`).
 * Phase 3 — its loading look (`rule/skeletonLook.ts`, the generated `CatalogSkeleton.css`): a text
 * participant's words in S2's `SkeletonText` span (line boxes), a wrapped one marked on itself, a
 * StatusLight's dot · words — each look element running the shared animation (`skeletonAnimation.ts`).
 */
export function catalogSkeletonMarked(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  element: ReactElement | null,
): ReactElement | null {
  if (!element || node.derivedProps?.isSkeleton !== true) return element;
  const type = catalogTypeName(root, node);
  const look = CATALOG_SKELETON_LOOK_OF[type];
  const props = element.props as { children?: ReactNode; ref?: Ref<Element> };
  // (A text participant whose element holds its words — a Meter's value, a StatusLight's label —
  //  gets the span here; the Text binding wraps its own words, `domBinding.runtime.ts` `text`.)
  const words =
    (look === "text" || look === "statusLight") &&
    (typeof props.children === "string" || typeof props.children === "number");
  return cloneElement(
    element,
    {
      "data-skeleton": "true",
      ...(CATALOG_SKELETON_INERT.has(type) ? { inert: true } : {}),
      ...(look === "box" || look === "icon"
        ? {
            [CATALOG_SKELETON_LOOK_ATTR]: look,
            ref: catalogSkeletonRef(props.ref),
          }
        : {}),
      ...(look === "statusLight"
        ? { [CATALOG_SKELETON_DOT_ATTR]: "true" }
        : {}),
    } as Record<string, unknown>,
    ...(words ? [catalogSkeletonText(props.children)] : []),
  );
}

/**
 * ADR-281 Decision 3 — a page root's · frame's descendants under RAC's own context: `Provider`
 * fills the contexts that take each inherited flag (`providerContexts.ts`), `I18nProvider` the
 * locale; RAC's rules decide inside (a component's own value and an inner context win).
 */
export function catalogInheritanceProvider(
  values: CatalogInheritedValues,
  element: ReactElement,
): ReactElement {
  let inner = element;
  if (values.locale)
    inner = createElement(
      RAC.I18nProvider as ElementType,
      { locale: values.locale },
      inner,
    );
  const provided = catalogProviderValues(
    values,
    CATALOG_SKELETON_DISABLED_TYPES,
  );
  if (provided.length)
    inner = createElement(
      RAC.Provider as ElementType,
      { values: provided },
      inner,
    );
  return createElement(
    CatalogInheritedContext.Provider,
    { value: values },
    inner,
  );
}
