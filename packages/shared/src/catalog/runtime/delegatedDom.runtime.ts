import {
  eventCalendarParts,
  eventCalendarSelectedView,
} from "./eventCalendarSource";
import {
  catalogOwnedPartSource,
  catalogPartSource,
} from "../document/originFork";
import { EVENT_EDITOR_TEMPLATE } from "../document/dialogIdentity";
import { scheduleToday } from "../../collections/scheduleTimeZone";
import { CATALOG_COMPONENT_SLOT_CONTEXTS } from "../../components/catalogSlotContexts";
import type { CatalogFilterBarAccess } from "./filterBarAccess";
import type { CatalogCascaderLevels } from "./cascaderLevels";
import {
  catalogRegisterResizablePanelEvents,
  catalogResizableStartCollapsed,
  catalogResizableDisplay,
  catalogResizableHandleStateProps,
  catalogResizablePanelDomId,
  RESIZABLE_HANDLE_TYPE,
  RESIZABLE_PANEL_TYPE,
} from "./resizablePanels";
import { CatalogImageCoordinator } from "./imageCoordinator.components";
import { getPrimitiveBinding } from "../bindings";
import { catalogS2RacProps } from "../bindings/s2RacProps";
import { catalogUnavailableDateTest } from "./unavailableDates";
import { catalogEffectiveStaticColor } from "./staticBackdrop";
import { catalogSelectBoxText } from "./selectBoxText";
import { selectBoxDisabledKeys } from "./selectBoxSelection";
import { ActionBar } from "../../components/ActionBar";
import {
  catalogSelectionCountFits,
  catalogSelectionCountText,
} from "../document/selectionCountValue";
import { ListBoxItem as AriaSelectBoxItem } from "react-aria-components/ListBox";
import {
  SegmentedControlItem as AriaSegmentButton,
  SegmentedControl as AriaSegmentGroup,
} from "../../components/SegmentedControl";
import { RangeSlider as CatalogRangeSlider } from "../../components/RangeSlider";
import { catalogSegmentItems } from "./segmentedSelection";
import { catalogRangeValue } from "./rangeSliderValue";
import {
  catalogPickerSelectionItem,
  LISTBOX_PICKER_TYPES,
} from "./pickerSelection";
import { CatalogPickerSelectionSlot } from "./pickerSelection.components";
import {
  CatalogToken,
  CatalogTokenField,
  CatalogTokenInput,
} from "./tokenField.components";
import { catalogFieldBoxInputDomStyle } from "./fieldPrefix";
import { catalogLucideGlyph } from "./lucideGlyph";
import {
  catalogStepSize,
  STEP_CHECK_ICON,
  STEP_CHECK_STROKE,
  STEP_GLYPH_SIZE,
  STEP_LIST_TYPE,
} from "../rule/stepList";
import { CatalogStep, CatalogStepListGroup } from "./stepList.components";
import { catalogTimelineChromeDom } from "./timeline";
import {
  CatalogCascaderField,
  CatalogCascaderListHost,
  CatalogCascaderRow,
} from "./cascader.components";
import {
  CASCADER_COUNT_SLOT,
  CASCADER_ITEM_TYPE,
  CASCADER_TYPE,
  catalogCascaderItems,
  catalogCascaderList,
  cascaderMode,
  cascaderMultiple,
  cascaderStartKeys,
  cascaderValueKeys,
  cascaderTableMemo,
} from "./cascader";
import {
  catalogRatingBox,
  catalogRatingSize,
  catalogRatingStarColor,
  catalogRatingStarFills,
  catalogRatingStarPaths,
  catalogRatingTrack,
  RATING_STAR_COUNT,
} from "../rule/rating";
import { catalogRatingStart, catalogRatingValue } from "./rating";
import { catalogStepListStates, type StepListPatch } from "./stepListState";
import { isPropVar } from "../document/valueType";
import {
  CATALOG_COLOR_SWATCH_SELECTION,
  resolveTextSourceText,
  tokenToCSSVar,
  type TokenRef,
} from "@composition/rendering";
import {
  CATALOG_TOAST_CLOSE_ICON,
  CATALOG_TOAST_CLOSE_LABELS,
  catalogToastIcon,
} from "../document/toastChrome";
import { CatalogWaterfallGrid } from "./waterfall.components";
import {
  CatalogSkeletonFill,
  CatalogSkeletonItem,
} from "./skeletonCollection.components";
import { catalogWaterfallLayout } from "./waterfall";
import { catalogItemLinkProps } from "../document/itemLinks";
import type {
  CatalogSideNavEntry,
  CatalogSideNavItemEntry,
} from "./sideNav.components";
import { catalogSideNavLazy } from "./sideNav.lazy";
import {
  catalogSideNavCollapsed,
  catalogSideNavItemExpanded,
  catalogSideNavPanelCollapsed,
  catalogSideNavStoredKeys,
} from "./sideNav";
import { catalogDeviceValueCss } from "./deviceTypography";

import {
  OWNER_DRAWN_PART_HOSTS,
  OWNER_DRAWN_PART_OWNERS,
} from "../resolvers/resolveDelegatedChildFontSize";

import {
  getLocalTimeZone,
  Time,
  toCalendarDateTime,
  today,
} from "@internationalized/date";

import {
  Fragment,
  Suspense,
  createContext,
  createElement,
  lazy,
  useContext,
  type CSSProperties,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";
import { CatalogToastShapeContext } from "./toastShapeContext";
import {
  catalogActionBarCollectionOf,
  catalogActionBarSpace,
  catalogLinkedActionBarOf,
  catalogSelectionCountOf,
} from "./actionBarContainer";
import {
  CatalogActionBarHost,
  CatalogLinkedActionBar,
} from "./actionBarHost.components";
import { mergeProps } from "react-aria/mergeProps";
import { CATALOG_BUTTON_GROUP_GAP } from "../document/manualBoxRules";

import {
  DEFAULT_SLOT,
  TextContext,
  ButtonContext,
  LinkContext,
} from "react-aria-components";

import {
  Breadcrumb as AriaBreadcrumb,
  Breadcrumbs as AriaBreadcrumbs,
} from "react-aria-components/Breadcrumbs";
import { Link as AriaLink } from "react-aria-components/Link";

import { Button as AriaButton } from "react-aria-components/Button";
import { useLocale } from "react-aria-components/I18nProvider";

import { Calendar as RacCalendar } from "react-aria-components/Calendar";

import {
  CheckboxButton as AriaCheckboxButton,
  CheckboxField as AriaCheckboxField,
} from "react-aria-components/Checkbox";

import { CheckboxGroup as AriaCheckboxGroup } from "react-aria-components/CheckboxGroup";

import { Collection, type Key } from "react-aria-components/Collection";

import { ColorField as AriaColorField } from "react-aria-components/ColorField";

import { parseColor } from "react-aria-components/ColorPicker";

import { ColorSwatchPickerItem as AriaColorSwatchPickerItem } from "react-aria-components/ColorSwatchPicker";

import { CatalogComboBox } from "./comboBoxSelectionText";
import {
  catalogFormFieldsOf,
  catalogFormOf,
  catalogValidationErrors,
  catalogValidationReads,
  catalogValidationRulesOf,
  catalogValidationStateProp,
} from "./fieldValidation";

import { DateField as AriaDateField } from "react-aria-components/DateField";

import {
  DatePicker as AriaDatePicker,
  DatePickerStateContext,
} from "react-aria-components/DatePicker";

import {
  DateRangePicker as AriaDateRangePicker,
  DateRangePickerStateContext,
} from "react-aria-components/DateRangePicker";

import { Disclosure as RacDisclosure } from "react-aria-components/Disclosure";

import { DisclosureGroup as RacDisclosureGroup } from "react-aria-components/DisclosureGroup";

import {
  GridList as AriaGridList,
  GridListItem as AriaGridListItem,
} from "react-aria-components/GridList";

import {
  ListBox as AriaListBox,
  ListBoxLoadMoreItem,
} from "react-aria-components/ListBox";
import { GridListLoadMoreItem } from "react-aria-components/GridList";
import { TreeLoadMoreItem } from "react-aria-components/Tree";

import { Menu as AriaMenu, MenuLoadMoreItem } from "react-aria-components/Menu";

import { Meter as AriaMeter } from "react-aria-components/Meter";

import { NumberField as AriaNumberField } from "react-aria-components/NumberField";

import { ProgressBar as AriaProgressBar } from "react-aria-components/ProgressBar";

import {
  RadioButton as AriaRadioButton,
  RadioField as AriaRadioField,
  RadioGroup as AriaRadioGroup,
} from "react-aria-components/RadioGroup";

import { RangeCalendar as RacRangeCalendar } from "react-aria-components/RangeCalendar";

import { SearchField as AriaSearchField } from "react-aria-components/SearchField";

import { Select as AriaSelect } from "react-aria-components/Select";

import { Slider as AriaSlider } from "react-aria-components/Slider";

import {
  SwitchButton as AriaSwitchButton,
  SwitchField as AriaSwitchField,
} from "react-aria-components/Switch";

import { TabPanels as AriaTabPanels } from "react-aria-components/Tabs";

import { Text as AriaText } from "react-aria-components/Text";

import { TextField as AriaTextField } from "react-aria-components/TextField";

import {
  TimeField as AriaTimeField,
  TimeFieldContext,
} from "react-aria-components/TimeField";

import { TreeItem as AriaTreeItem } from "react-aria-components/Tree";

import { ProgressCircle } from "../../components/ProgressCircle";
import {
  CatalogLoadMoreSpinner,
  type CatalogLoadMoreLook,
} from "./loadMoreSpinner.components";

import { Card } from "../../components/Card";

import { CheckboxIndicatorBox } from "../../components/Checkbox";

import { ColorSwatchPicker } from "../../components/ColorSwatchPicker";

import { DataField } from "../../components/Field";

import {
  FILE_UPLOAD_INPUT_CHILD_TYPES,
  FileUpload,
} from "../../components/FileUpload";

import { Form } from "../../components/Form";

import { GridList } from "../../components/GridList";

import { ListBox } from "../../components/ListBox";

import { TabList, TabPanel, Tabs } from "../../components/Tabs";

import { type TagRowsState } from "../../components/TagGroup";

import { ActionButtonGroup } from "../../components/ActionButtonGroup";
import { CatalogNavRouteContext } from "./navRoute.components";
import { ToggleButton } from "../../components/ToggleButton";

import { ToggleButtonGroup } from "../../components/ToggleButtonGroup";

import { Tree, TreeItem } from "../../components/Tree";

import { FileTriggerIntake } from "../../upload/intakeAdapters";

import {
  catalogCalendarFirstDate,
  catalogCalendarOverride,
  catalogCalendarValue,
  catalogDateRange,
  catalogDateStartValue,
  catalogDateValue,
  catalogTimeValue,
} from "./dateValueRead";

import { allowsMultipleExpanded } from "../../utils/accordionExpansion";

import type { DefinitionId } from "../document/types";

import { catalogCalendarDurationFits } from "../document/valueType";
import { catalogNumberFormatOptions } from "../document/numberFormatValue";

import {
  CATALOG_SECTION_TYPES,
  isCollectionItemOf,
  isCollectionWrapperOf,
} from "../document/collectionItems";
import { resolveStaticItemKey } from "../slotRoles";
import {
  CATALOG_SELECTION_GROUP_TYPES,
  catalogGroupDisabledKeys,
  catalogGroupExpansion,
  catalogGroupSelection,
  catalogItemKey,
} from "./groupSelection";

import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import {
  catalogControlledProps,
  catalogRuntimeStateOf,
  catalogSelectionValue,
  catalogSelectValue,
  EXPANDED_KEYS,
  INPUT_VALUE,
  IS_OPEN,
  IS_SELECTED,
  SELECTED_KEY,
  SELECTED_KEYS,
  VALUE,
  FOCUSED_VALUE,
  type CatalogStateProp,
} from "./runtimeStateProps";

import {
  catalogCardViewOf,
  CATALOG_LABEL_NODE_FIELDS,
  catalogAbsentByValue,
  catalogDisclosureExpanded,
  catalogAccordionOf,
  catalogGroupDisclosures,
  catalogNumberFieldValue,
  catalogPartParent,
  catalogPickerTimeFieldOf,
  catalogPickerTimeGranularity,
  catalogSliderRange,
  catalogStepListInput,
  catalogStepPanelWaiting,
  catalogStepperModel,
  catalogStepperOf,
  catalogTabsSelection,
  catalogToggleGroupItems,
  catalogToggleGroupOf,
  catalogTreeItemExpanded,
  catalogSelectionCheckboxHidden,
} from "./presence";
import {
  catalogEmptyStateType,
  RAC_COLLECTION_CHILD_TYPES,
} from "../nesting/nestingRules";

import { catalogDomSlot, racSlotProps } from "./racSlot";

import { RacSlotScope } from "./racSlotScope";

import {
  catalogStateChildren,
  catalogStateFrame,
  catalogValueGate,
} from "./stateFrames";

import {
  CalendarPickerList,
  CalendarPickerSelect,
  ForwardingI18nProvider,
  ForwardingMarker,
  GroupToggleFrame,
  SelfToggleButton,
  TagGroupRun,
  TagListRun,
  BreadcrumbsRun,
  ToggleIndicatorPart,
} from "./delegatedDom.components";
import { catalogValueTemplateOf } from "./valueBindings";
import { catalogLocalized } from "./localizedStrings";

/**
 * ADR-248 DOM bindings for the types whose Preview renderer composes from an element context
 * (the Preview's delegating renderers, `renderFacetDeclaration.ts`). Each binding reads the
 * resolved node and its resolved children and renders the same shared/RAC component the Preview
 * renderer renders; D1 stays with RAC, and the class CSS carries the library visuals. Product-path
 * code (Phase 4 uses it as is); a binding per execution id, not per test.
 *
 * `ownsChild` says which direct children have no DOM of their own (their values are read by the
 * parent, or the component composes that part itself); every other child renders through
 * `renderChild` (its own binding, with its `data-catalog-id`).
 */
/** An owner supplies the draft directly to the RAC field, inside its locale provider. */
export interface CatalogFieldControl {
  readonly inputType?: "number" | "date" | "text" | "search";
  readonly autoFocus?: boolean;
  readonly granularity?: "day" | "minute";
  readonly value: unknown;
  readonly onChange: (value: unknown) => void;
  readonly isDisabled?: boolean;
  readonly isReadOnly?: boolean;
}

export interface DelegatedDomInput {
  readonly fieldOf?: (
    node: CatalogConsumerNode,
  ) => CatalogFieldControl | undefined;
  readonly schedule?: import("./scheduleEditing").ScheduleSession;
  readonly root: CatalogCompositionRoot;
  readonly node: CatalogConsumerNode;
  /** Authored inline style (library visuals come from the class CSS). */
  readonly style: CSSProperties;
  readonly renderChild: (
    id: string,
    scope?: Pick<
      import("./domBinding.runtime").CatalogDomContext,
      "controlPart" | "fieldOf"
    >,
  ) => ReactElement;
  /**
   * A running Preview's runtime props (ADR-250): the component's own state (expansion) goes here
   * and comes back as the node's props; absent = a static render of the declared state.
   */
  readonly setRuntimeProps?: (
    recordId: string,
    patch: Readonly<Record<string, unknown>>,
  ) => void;
  /**
   * `useAsyncList.loadMore()` of a running Preview (the session's): a bound collection's end
   * (`*LoadMoreItem` — `onLoadMore`) loads its next page. Absent = a static render.
   */
  readonly loadMore?: (
    collectionId: string,
    ownerId: string,
    moreLoaded: boolean,
  ) => void;
  /** Whether a collection pages (its endpoint gives a cursor). */
  readonly pages?: (collectionId: string) => boolean;
  /**
   * ADR-310 「더 보기」 — whether a bound list holds loaded rows past its display window (the
   * session's — it owns the window): its end shows the sentinel, which grows the window.
   */
  readonly moreLoaded?: (collectionId: string, ownerId: string) => boolean;
  /** ADR-310 Decision 11 — a collection's load (a run's own load-more spinner). */
  readonly loadingOf?: (collectionId: string) => string | undefined;
  /** ADR-310 Phase 7 — a click in a Pagination (a running Preview's — it steps its list). */
  readonly paginationClick?: (
    recordId: string,
    target: Element,
    nav: Element,
  ) => void;
  /** ADR-320 Phase 3 — a running filter bar's scope (absent = a static render). */
  readonly filterBar?: (recordId: string) => CatalogFilterBarAccess | undefined;
  /** ADR-322 Phase 6 — a Cascader's levels loaded one by one (absent = a static render · all rows). */
  readonly cascaderLevels?: (
    recordId: string,
  ) => CatalogCascaderLevels | undefined;
  /** The collection the record's text filters on the server · that text's load (`setFilterText`). */
  readonly serverFilterOf?: (recordId: string) => string | undefined;
  readonly setFilterText?: (collectionId: string, filterText: string) => void;
  /** A record's runtime props (another record's — a group reads its children's). */
  readonly runtimeProps?: (
    recordId: string,
  ) => Readonly<Record<string, unknown>> | undefined;
  /**
   * A running Preview's rule handlers of a record this binding draws itself (a Tree's RAC TreeItems
   * are not their own nodes — `withRuntime` never sees them).
   */
  readonly handlersOf?: (
    recordId: string,
  ) => Readonly<Record<string, (...args: unknown[]) => void>>;
  /**
   * The authored inline style of a record this binding draws itself (a SideNav's RAC items ·
   * sections — the DOM pass never sees them).
   */
  readonly styleOf?: (recordId: string) => CSSProperties;
  /**
   * Only what the document wrote on a record this binding draws itself, inline (a Tree's RAC rows —
   * the record also carries rule values the sheet draws: `wroteStyleKey`).
   */
  readonly writtenStyleOf?: (recordId: string) => CSSProperties;
}

/**
 * `onInputChange={list.setFilterText}` beside a record's controlled text when its collection is
 * filtered on the server; the collection then shows what the server gave (`defaultFilter` keeps
 * every item — the reference passes `items`, which RAC does not filter).
 */
/** S2 `ColorSwatchPicker`'s selection `div` (`colorHandle.ts`). */
function swatchSelectionRing(): ReactElement {
  const { border, outline } = CATALOG_COLOR_SWATCH_SELECTION;
  return createElement("div", {
    key: "__selection",
    "aria-hidden": true,
    className: "color-swatch-selection",
    style: {
      position: "absolute",
      pointerEvents: "none",
      inset: 0,
      boxSizing: "border-box",
      border: `${border.width}px solid ${tokenToCSSVar(border.token as TokenRef)}`,
      outline: `${outline.width}px solid ${tokenToCSSVar(outline.token as TokenRef)}`,
      outlineOffset: outline.offset,
      forcedColorAdjust: "none",
      borderRadius: "inherit",
    },
  });
}

function serverFiltered(
  input: DelegatedDomInput,
  props: Record<string, unknown>,
): Record<string, unknown> {
  const collectionId = input.serverFilterOf?.(input.node.id);
  const setFilterText = input.setFilterText;
  if (!collectionId || !setFilterText) return props;
  const onInputChange = props.onInputChange as
    ((value: string) => void) | undefined;
  return {
    ...props,
    onInputChange: (value: string) => {
      onInputChange?.(value);
      setFilterText(collectionId, value);
    },
    defaultFilter: () => true,
  };
}

/** The record whose binding a collection shows: its own, or its picker's · MenuTrigger's (through the Popover). */
function boundOwnerOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  const own = root.runtime.graph.getEntry(node.sourceId as never);
  if (own?.kind === "node" && own.binding) return node;
  const popover = root.domInputs.get(node.parentId);
  if (!popover || catalogTypeName(root, popover) !== "Popover")
    return undefined;
  const picker = root.domInputs.get(popover.parentId);
  // (ADR-310 Phase 1: a palette Menu's binding is its MenuTrigger's — the rows reach the Menu.)
  const pickerType = picker && catalogTypeName(root, picker);
  return picker &&
    (LISTBOX_PICKER_TYPES.has(pickerType!) || pickerType === "MenuTrigger")
    ? picker
    : undefined;
}

/** S2's first-load spinner in an empty collection (`loadingState: "loading"` — S2 `centeredWrapper`). */
export function catalogLoadingEmptyState(): ReactElement {
  return createElement(
    "div",
    // (The Canvas loads nothing, so it has no counterpart.)
    {
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
      },
    },
    createElement(ProgressCircle, {
      isIndeterminate: true,
      "aria-label": "Loading…",
    }),
  );
}

/**
 * A collection's RAC `renderEmptyState` (2026-10-23 사용자 결정): its IllustratedMessage child —
 * RAC draws it while the collection has no items, as the Canvas does (`catalogHiddenAtRest`). While
 * a bound collection's first load runs, S2's spinner instead (ListView · TreeView · TableView).
 */
export function catalogEmptyState(
  input: DelegatedDomInput,
  loadingState: unknown = input.node.props.loadingState,
): { renderEmptyState?: () => ReactNode } {
  if (loadingState === "loading")
    return { renderEmptyState: catalogLoadingEmptyState };
  const emptyType = catalogEmptyStateType(
    catalogTypeName(input.root, input.node),
  );
  const content = children(input).find(
    (child) => catalogTypeName(input.root, child) === emptyType,
  );
  return content
    ? { renderEmptyState: () => input.renderChild(content.id) }
    : {};
}

/** Whether a collection child is its empty state (rendered by `catalogEmptyState`, not as an item). */
const isEmptyStateChild = (
  child: CatalogConsumerNode,
  root: CatalogCompositionRoot,
) => {
  const parent = root.domInputs.get(child.parentId);
  return (
    catalogTypeName(root, child) ===
    catalogEmptyStateType(parent ? catalogTypeName(root, parent) : "")
  );
};

/**
 * The reference's load-more item at a bound collection's end (S2 passes `onLoadMore` and draws it
 * itself): RAC's `*LoadMoreItem` sentinel loads the next page when it is seen —
 * `useAsyncList.loadMore()`, nothing without a cursor — its spinner while `loadingMore`.
 * ADR-310 Decision 10 「더 보기」: rows loaded past the display window (`rowCount` > `rowsShown` —
 * a 250-row mock list, the 101st row a page brought) end the list in the sentinel too; it grows the
 * window first.
 */
export function catalogLoadMoreItem(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  loadMore: DelegatedDomInput["loadMore"],
  Item: ElementType,
  pages: (collectionId: string) => boolean,
  moreLoadedOf?: (collectionId: string, ownerId: string) => boolean,
  /** ADR-314 — skeleton items stand for the loading: no spinner (S2 loader height 0). */
  quiet = false,
): ReactElement[] {
  if (!loadMore) return [];
  // (A picker's list shows the picker's collection — `Select · ComboBox > Popover > ListBox`, S2
  // Picker · ComboBox `onLoadMore`.)
  const owner = boundOwnerOf(root, node);
  if (!owner) return [];
  const source = root.runtime.graph.getEntry(owner.sourceId as never);
  const binding = source?.kind === "node" ? source.binding : undefined;
  if (!binding) return [];
  const collectionId = binding.collectionId.replace(/^data:collection:/, "");
  const moreLoaded =
    moreLoadedOf?.(collectionId, owner.sourceId) ??
    (owner.rowCount ?? 0) > (owner.rowsShown ?? 0);
  if (!moreLoaded && !pages(collectionId)) return [];
  const isLoading = !quiet && owner.props.loadingState === "loadingMore";
  const look = loadMoreLook(Item, catalogTypeName(root, node));
  return [
    createElement(
      Item,
      {
        key: "__load-more",
        onLoadMore: () => loadMore(collectionId, owner.sourceId, moreLoaded),
        isLoading,
      },
      isLoading && look
        ? createElement(CatalogLoadMoreSpinner, { look })
        : null,
    ),
  ];
}

/**
 * The S2 spinner of a load-more item (`CatalogLoadMoreSpinner`): by RAC item kind; a CardView draws
 * none (S2 `CardView` — an empty sentinel).
 */
function loadMoreLook(
  Item: ElementType,
  ownerType: string,
): CatalogLoadMoreLook | undefined {
  if (Item === TreeLoadMoreItem) return "tree";
  if (Item === GridListLoadMoreItem)
    return ownerType === "CardView" ? undefined : "list";
  if (Item === ListBoxLoadMoreItem || Item === MenuLoadMoreItem) return "menu";
  return "table";
}

/**
 * ADR-310 Decision 11 — a run over an item's own data (①) loads its own next rows: its load-more
 * item (`__load-more:<item>`) asks its collection, grows its window (keyed by the item) and spins
 * while that collection loads more — beside the owner's (`catalogLoadMoreItem`).
 */
function runLoadMoreItem(
  input: DelegatedDomInput,
  last: CatalogConsumerNode,
  Item: ElementType,
): ReactElement | undefined {
  const loadMore = input.loadMore;
  if (!loadMore || last.rowIndex === undefined) return undefined;
  const source = input.root.runtime.graph.getEntry(last.sourceId as never);
  if (
    source?.kind !== "node" ||
    !source.repeat ||
    !source.binding ||
    source.binding.key !== undefined
  )
    return undefined;
  const collectionId = source.binding.collectionId.replace(
    /^data:collection:/,
    "",
  );
  const moreLoaded = input.moreLoaded?.(collectionId, source.id) ?? false;
  if (!moreLoaded && !(input.pages?.(collectionId) ?? false)) return undefined;
  const isLoading = input.loadingOf?.(collectionId) === "loadingMore";
  const look = loadMoreLook(Item, catalogTypeName(input.root, input.node));
  return createElement(
    Item,
    {
      key: `__load-more:${source.id}`,
      onLoadMore: () => loadMore(collectionId, source.id, moreLoaded),
      isLoading,
    },
    isLoading && look ? createElement(CatalogLoadMoreSpinner, { look }) : null,
  );
}

/**
 * ADR-310 Decision 11 — a list's children with each run over data of its own (①) ending in its own
 * load-more item, right after its rows (RAC takes several). A run inside a section ends the list
 * (the section is RAC's own render); the owner's rows end in `catalogLoadMoreItem` as before.
 */
export function catalogRenderRuns(
  input: DelegatedDomInput,
  list: readonly CatalogConsumerNode[],
  Item: ElementType,
): ReactElement[] {
  const out: ReactElement[] = [];
  const tail: ReactElement[] = [];
  const runEnds = (
    records: readonly CatalogConsumerNode[],
    each: (record: CatalogConsumerNode, end: boolean) => void,
  ) =>
    records.forEach((record, index) =>
      each(
        record,
        record.rowIndex !== undefined &&
          records[index + 1]?.sourceId !== record.sourceId,
      ),
    );
  runEnds(list, (record, end) => {
    out.push(input.renderChild(record.id));
    const sentinel = end && runLoadMoreItem(input, record, Item);
    if (sentinel) out.push(sentinel);
    if (
      record.rowIndex === undefined &&
      CATALOG_SECTION_TYPES.has(catalogTypeName(input.root, record))
    )
      runEnds(
        record.children
          .map((id) => input.root.domInputs.get(id))
          .filter((child): child is CatalogConsumerNode => !!child),
        (child, childEnd) => {
          const inner = childEnd && runLoadMoreItem(input, child, Item);
          if (inner) tail.push(inner);
        },
      );
  });
  return [...out, ...tail];
}

export interface DelegatedDomBinding {
  render(input: DelegatedDomInput): ReactElement;
  /**
   * Renders from its children's values: it renders again when a child changes (or, as a function,
   * when one of the records it names changes).
   */
  watchesChildren?:
    | boolean
    | ((
        node: CatalogConsumerNode,
        root: CatalogCompositionRoot,
      ) => readonly string[]);
  ownsChild?(
    child: CatalogConsumerNode,
    parent: CatalogConsumerNode,
    root: CatalogCompositionRoot,
  ): boolean;
  /**
   * The child has no element of its own but its children still render (a structural layer the
   * component replaces, e.g. Tabs' TabPanels).
   */
  absorbsChild?(
    child: CatalogConsumerNode,
    parent: CatalogConsumerNode,
    root: CatalogCompositionRoot,
  ): boolean;
  /**
   * A deeper descendant the component leaves unrendered in its current state (e.g. Tabs renders
   * only the selected TabPanel). Called for every node on the path below the ancestor.
   */
  ownsDescendant?(
    node: CatalogConsumerNode,
    ancestor: CatalogConsumerNode,
    root: CatalogCompositionRoot,
  ): boolean;
}

// ── resolved-value helpers ─────────────────────────────────────────────
/** Registered type name of a resolved node (definition name). */
export function catalogTypeName(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string {
  return (
    node.ruleId ??
    root.runtime.graph.getDefinition(node.definitionId as DefinitionId)?.name ??
    ""
  );
}

/**
 * A part node its owner draws (`OWNER_DRAWN_PART_OWNERS`, 2026-10-04): a toggle's indicator (the
 * RAC toggle draws `div.checkbox` · `::before` · `div.indicator`) and a Disclosure's chevron (the
 * shared Disclosure's trigger draws `svg.disclosure-chevron`). The record renders no element —
 * the owner absorbs it, so the delegated renderers never see it as a child.
 */
export function catalogOwnerDrawnPart(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  return OWNER_DRAWN_PART_OWNERS[catalogTypeName(root, node)] !== undefined;
}

export const childrenOf = (
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogConsumerNode[] =>
  node.children
    .map((id) => root.domInputs.get(id)!)
    .filter((child) => child && !catalogOwnerDrawnPart(root, child));

export const children = (input: DelegatedDomInput): CatalogConsumerNode[] =>
  childrenOf(input.root, input.node);

/** A DOM record's type, as `groupSelection.ts` reads it. */
const groupTypeOf =
  (root: CatalogCompositionRoot) => (record: CatalogConsumerNode) =>
    catalogTypeName(root, record);

/**
 * A collection's selected keys (ADR-308 — its own `selectedKeys` · `defaultSelectedKeys`, the
 * Canvas reads the same): `"all"` spelled out as its item keys.
 */
export function catalogCollectionSelectedKeys(
  root: CatalogCompositionRoot,
  collection: CatalogConsumerNode,
): string[] {
  const keys = catalogGroupSelection(
    collection,
    domGet(root),
    groupTypeOf(root),
  );
  return keys === "all"
    ? catalogCollectionItemKeys(root, collection).itemKeys
    : [...keys];
}

/**
 * ADR-280 Decision 8 — a collection's item keys: every key (to spell out a `"all"` selection) and
 * the disabled ones (RAC refuses to select those). The key is `catalogItemKey` — the item's `id`,
 * not its HTML id (ADR-308 R9).
 */
export function catalogCollectionItemKeys(
  root: CatalogCompositionRoot,
  collection: CatalogConsumerNode,
): { itemKeys: string[]; disabledKeys: string[] } {
  const type = catalogTypeName(root, collection);
  // (ADR-321 — a StepList's Steps: not a RAC selection's items, the state rule's keys.)
  if (type === STEP_LIST_TYPE) {
    const { keys, disabledKeys = [] } = catalogStepListInput(
      collection,
      domGet(root),
      groupTypeOf(root),
    );
    return { itemKeys: [...keys], disabledKeys: [...disabledKeys] };
  }
  const itemKeys: string[] = [];
  const disabledKeys: string[] = [];
  const visit = (node: CatalogConsumerNode) => {
    for (const child of node.children) {
      const record = root.domInputs.get(child);
      if (!record) continue;
      const childType = catalogTypeName(root, record);
      if (isCollectionItemOf(childType, type)) {
        const key = catalogItemKey(record, groupTypeOf(root));
        itemKeys.push(key);
        if (record.props.isDisabled === true) disabledKeys.push(key);
      }
      if (isCollectionWrapperOf(childType, type)) visit(record);
    }
  };
  visit(collection);
  return { itemKeys, disabledKeys };
}

/** What a StepList starts with: its two keys through the state rule (the Canvas draws the same). */
function catalogStepListStart(
  root: CatalogCompositionRoot,
  list: CatalogConsumerNode,
) {
  return catalogStepListStates(
    catalogStepListInput(list, domGet(root), groupTypeOf(root)),
  );
}

/** RAC keeps its first `defaultSelectedKeys`: a changed authored set builds the collection again. */

/**
 * S2 · RAC `disabledKeys` of a collection (부록 D.3 2단계, 2026-11-23): the keys its group stores
 * (a bound one's with its disabled field's rows — the resolver's). None = RAC's own (none).
 */
function disabledKeysProp(props: Readonly<Record<string, unknown>>): {
  disabledKeys?: string[];
} {
  const keys = catalogGroupDisabledKeys(props);
  return keys.length ? { disabledKeys: keys } : {};
}

const selectionKey = (base: string, keys: readonly string[] | "all") =>
  keys.length ? `${base}|selected:${JSON.stringify(keys)}` : base;

/**
 * ADR-280 Decision 4 — a node's RAC state in this render: the running Preview's runtime value
 * (a rule's write, the user's change), else what it starts with (`catalogRuntimeStateOf` — the
 * dispatcher reads the same).
 */
const runtimeState = (input: DelegatedDomInput, prop: string): unknown =>
  catalogRuntimeStateOf(
    input.root,
    input.root.domInputs.get(input.node.id) ?? input.node,
    input.runtimeProps?.(input.node.id),
    prop,
    input.runtimeProps,
  );

/** ADR-280 Decision 4 — the state prop to RAC: controlled in a running Preview, else its default. */
const controlled = (
  input: DelegatedDomInput,
  names: CatalogStateProp,
  value: unknown,
  toOverride?: (next: unknown) => unknown,
) =>
  catalogControlledProps(
    input.node.id,
    input.setRuntimeProps,
    names,
    value,
    toOverride,
  );

/** A record's DOM lookup · type name (the shared runtime functions' `get` · `typeOf`). */
const domLookup = (input: DelegatedDomInput) => ({
  get: (id: string) => input.root.domInputs.get(id),
  typeOf: (entry: CatalogConsumerNode) => catalogTypeName(input.root, entry),
});

/**
 * S2 `useActionBarContainer` — a collection's selection count in the DOM: its running Preview's
 * selection (the record's runtime value), else the declared one.
 */
function catalogDomSelectionCount(
  input: DelegatedDomInput,
  collection: CatalogConsumerNode,
): number | "all" {
  const keys = catalogRuntimeStateOf(
    input.root,
    input.root.domInputs.get(collection.id) ?? collection,
    input.runtimeProps?.(collection.id),
    "selectedKeys",
    input.runtimeProps,
  );
  if (keys === "all") return "all";
  return catalogSelectionCountOf(
    Array.isArray(keys) || keys instanceof Set ? [...keys].map(String) : [],
  );
}

/**
 * S2 `renderActionBar` (CardView · TableView · TreeView — 부록 D.3 2단계, 2026-11-23): a collection
 * with an ActionBar child is drawn in S2's wrapper with its bar (`CatalogActionBarHost`) — `element`
 * keeps its props (rule handlers reach the collection through it).
 */
function catalogWithActionBar(
  input: DelegatedDomInput,
  host: ElementType,
  props: Record<string, unknown>,
  ...content: ReactNode[]
): ReactElement {
  const { get, typeOf } = domLookup(input);
  const bar = catalogLinkedActionBarOf(input.node, get, typeOf);
  if (!bar) return createElement(host, props, ...content);
  const count = catalogDomSelectionCount(input, input.node);
  return createElement(
    CatalogActionBarHost,
    {
      ...props,
      host,
      actionBar: input.renderChild(bar.id),
      actionBarSpace:
        count === 0
          ? undefined
          : catalogActionBarSpace(typeOf(input.node), input.node.props),
    },
    ...content,
  );
}

/**
 * A field an Autocomplete drives (its SearchField · TextField): RAC gives it the text through the
 * Autocomplete's context — a value of its own would beat it (the Autocomplete's `inputValue` is
 * the controlled state, ADR-280).
 */
const inAutocomplete = (input: DelegatedDomInput) => {
  const owner = catalogDomPartParent(input.root, input.node);
  if (!owner) return false;
  const type = catalogTypeName(input.root, owner);
  if (type === "Autocomplete") return true;
  // (ADR-326 Phase 2 — a Cascader's search field: the field's search scope is the Autocomplete over
  //  its Popover node's children — a runtime value would outlive the closed popover's query.)
  if (type !== "Popover") return false;
  const field = catalogDomPartParent(input.root, owner);
  return !!field && catalogTypeName(input.root, field) === CASCADER_TYPE;
};

/** ADR-280 — a picker's open state: controlled in a running Preview (RAC's own otherwise). */
const openState = (input: DelegatedDomInput): Record<string, unknown> =>
  input.setRuntimeProps
    ? controlled(input, IS_OPEN, runtimeState(input, "isOpen") === true)
    : { defaultOpen: input.node.props.isOpen ?? input.node.props.defaultOpen };

/** The element's key: one key while controlled; else (a static render) the start state re-keys. */
const stateKey = (input: DelegatedDomInput, uncontrolledKey: string) =>
  input.setRuntimeProps ? marker(input).key : uncontrolledKey;

export const str = (value: unknown) => String(value || "");

const opt = (value: unknown) =>
  value === undefined || value === null || value === ""
    ? undefined
    : String(value);

const num = (value: unknown) =>
  value === undefined ? undefined : Number(value);

export const bool = (value: unknown) => Boolean(value);

/** RAC `acceptedFileTypes` from the panel's comma-separated text (`image/png, .pdf`). */
const fileTypes = (value: unknown) => {
  const types = String(value ?? "")
    .split(",")
    .map((type) => type.trim())
    .filter(Boolean);
  return types.length ? types : undefined;
};

/** Nearest ancestor Form's field layout props (Preview `resolveInheritedFormFieldProps`). */
function inheritedForm(input: DelegatedDomInput) {
  for (
    let parent = input.root.domInputs.get(input.node.parentId);
    parent;
    parent = input.root.domInputs.get(parent.parentId)
  )
    if (catalogTypeName(input.root, parent) === "Form")
      return {
        labelPosition: parent.props.labelPosition,
        labelAlign: parent.props.labelAlign,
        necessityIndicator: parent.props.necessityIndicator,
      };
  return {} as Record<string, unknown>;
}

/** Common catalog chrome of composition-owned wrappers (`react-aria-{Type}` + data axes). */
/** S2 `CloseButton staticColor="white"` of a placed Toast (its name in the locale — en · ko). */
function ToastNodeClose({ onClose }: { onClose?: () => void }): ReactElement {
  const { locale } = useLocale();
  // (In the app's toast region — the shape of a queued toast — closing closes that toast.)
  const shape = useContext(CatalogToastShapeContext);
  const press = shape ? shape.close : onClose;
  return createElement(
    AriaButton,
    {
      className: "toast-close-button",
      "aria-label": catalogLocalized(CATALOG_TOAST_CLOSE_LABELS, locale),
      ...(press ? { onPress: press } : {}),
    },
    catalogLucideGlyph(CATALOG_TOAST_CLOSE_ICON),
  );
}
/**
 * A ButtonGroup's size · disabled for its Buttons and Links, merged into the context they already
 * read — a Dialog's `ButtonContext` names its `close` slot (S2 Dialog > ButtonGroup > Button
 * slot=close), and a plain provider would drop it: the Close button stopped closing (2026-11-18).
 */
function mergeSlotted<T extends object>(
  outer: unknown,
  own: T,
): Record<PropertyKey, unknown> {
  if (outer && typeof outer === "object" && "slots" in outer) {
    const slots = (outer as { slots: Record<PropertyKey, object> }).slots;
    return {
      ...outer,
      slots: Object.fromEntries(
        Reflect.ownKeys(slots).map((key) => [
          key,
          mergeProps(slots[key as keyof typeof slots], own),
        ]),
      ),
    };
  }
  return mergeProps((outer ?? {}) as object, own) as Record<
    PropertyKey,
    unknown
  >;
}
function ButtonGroupMemberContexts({
  memberProps,
  children,
}: {
  memberProps: { size: unknown; isDisabled: boolean };
  children?: ReactNode;
}): ReactElement {
  const button = useContext(ButtonContext);
  const link = useContext(LinkContext);
  return createElement(
    ButtonContext.Provider,
    { value: mergeSlotted(button, memberProps) as never },
    createElement(
      LinkContext.Provider,
      { value: mergeSlotted(link, memberProps) as never },
      children,
    ),
  );
}
/** The Toast's box: `alert` on a page; inside RAC's Toast (the region — already an alertdialog) none. */
function ToastNodeBox(
  props: Record<string, unknown> & { children?: ReactNode },
): ReactElement {
  const shape = useContext(CatalogToastShapeContext);
  const { children, ...rest } = props;
  return createElement(
    "div",
    { ...rest, ...(shape ? {} : { role: "alert" }) },
    children,
  );
}

function chrome(input: DelegatedDomInput, type: string) {
  const rule = input.root.runtime.graph.library.rules.get(type);
  return {
    className: `react-aria-${type}`,
    "data-size": str(input.node.props.size ?? rule?.defaultSize ?? "M"),
    "data-variant": str(
      input.node.props.variant ?? rule?.defaultVariant ?? "default",
    ),
  };
}

/**
 * S2 Card's `TextContext` (`@react-spectrum/s2/src/Card.tsx`): the default slot and the `title` ·
 * `description` slots its Content's Text nodes take (ADR-256 Phase 10 — `racSlot.ts`
 * `S2_SLOT_PROVIDERS.Card` predicts the same table).
 */
const CARD_TEXT_SLOTS = {
  slots: { [DEFAULT_SLOT]: {}, title: {}, description: {} },
};

/** A Card's title text — its `Text[slot=title]` node's, at any depth (the S2 Card's name in a CardView). */
function cardTitleText(input: DelegatedDomInput): string {
  const stack = [...children(input)];
  while (stack.length) {
    const node = stack.shift()!;
    if (
      catalogTypeName(input.root, node) === "Text" &&
      node.props.slot === "title"
    )
      return String(node.props.children ?? "");
    stack.unshift(
      ...node.children
        .map((id) => input.root.domInputs.get(id))
        .filter((child): child is CatalogConsumerNode => !!child),
    );
  }
  return "";
}

// (An item's RAC id is its key — `resolveStaticItemKey`: a new id remounts the item, RAC refuses an
// item whose id changes in place — G5 example 8.)
export const marker = (input: DelegatedDomInput) => {
  const itemKey = resolveStaticItemKey(
    input.node.props as Record<string, unknown>,
    input.node.id,
  );
  return {
    key:
      itemKey === input.node.id ? input.node.id : `${input.node.id}#${itemKey}`,
    "data-catalog-id": input.node.id,
    slot: catalogDomSlot(input.node),
  };
};

/**
 * ADR-320 — a filter bar · its chip: the element's props and its children with their authored part,
 * drawn by the chip line's chunk (it runs them in a running Preview — `filterBar.components.tsx`).
 */
function filterBarDom(input: DelegatedDomInput, type: string): ReactElement {
  const { key, ...base } = marker(input);
  return createElement(
    Suspense,
    { key, fallback: null },
    createElement(
      type === "FilterBar" ? CatalogFilterBarDom : CatalogFilterChipDom,
      {
        base: { ...base, ...chrome(input, type), style: input.style },
        props: input.node.props,
        // (None set: the environment's — what RAC and the Canvas read too.)
        locale: input.root.environmentLocale ?? "en",
        root: input.root,
        renderPart: input.renderChild,
        access: input.filterBar && (() => input.filterBar!(input.node.id)),
        parts: children(input).map((child) => ({
          id: child.id,
          source: child.sourceId,
          element: input.renderChild(child.id),
        })),
      },
    ),
  );
}
const EventCalendarRoot = lazy(() =>
  import("./eventCalendar.components").then((m) => ({
    default: m.EventCalendarRoot,
  })),
);
const EventCalendarView = lazy(() =>
  import("./eventCalendar.components").then((m) => ({
    default: m.EventCalendarView,
  })),
);

const CatalogTimelineStatusDom = lazy(() =>
  import("./timeline.components").then((module) => ({
    default: module.CatalogTimelineStatus,
  })),
);
const CatalogTimelineStatus = (props: { status: string }) =>
  createElement(
    Suspense,
    { fallback: null },
    createElement(CatalogTimelineStatusDom, props),
  );
/** ADR-321 Phase 5 — a running Rating's RAC Slider · Meter (a lazy chunk). */
const CatalogRatingDom = lazy(() => import("./rating.components"));
/** (The element `withRuntime` gives the rules' · named states' handlers — they reach the Slider.) */
const CatalogRatingHost = ({
  fallback,
  ...props
}: { fallback: ReactNode } & Record<string, unknown>) =>
  createElement(
    Suspense,
    { fallback },
    createElement(CatalogRatingDom, props as never),
  );
/** ADR-320 — the filter bar's · its chip's DOM (a lazy chunk — one import for both). */
const loadFilterBarDom = () => import("./filterBar.components");
const CatalogFilterBarDom = lazy(() =>
  loadFilterBarDom().then((module) => ({
    default: module.CatalogFilterBarDom,
  })),
);
const CatalogFilterChipDom = lazy(() =>
  loadFilterBarDom().then((module) => ({
    default: module.CatalogFilterChipDom,
  })),
);

export const renderAll = (input: DelegatedDomInput, list = children(input)) =>
  list.map((child) => input.renderChild(child.id));

/**
 * RAC TreeItems of resolved TreeItem records (shared `TreeItem`: title/childItems); their other
 * children render as the item's content.
 */
/**
 * A Tree's expansion keys: the declared list, or one key (an interaction's `expand` capability
 * carries the item key it names).
 */
function treeKeys(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return typeof value === "string" && value ? [value] : [];
}

/** Every TreeItem record a Tree draws (nested items included). */
function treeItemIds(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string[] {
  return childrenOf(root, node).flatMap((child) =>
    catalogTypeName(root, child) === "TreeItem"
      ? [child.id, ...treeItemIds(root, child)]
      : [],
  );
}

/**
 * ADR-295 후속 — a Tree row's S2 minimum (`manualBoxRules` TreeItem `scaledLengthRef(40)`, rem × `--s2-scale`):
 * the `Tree.css` row states the desktop 40, the row inline its device formula (the touch set × 1.25 — a manual
 * sheet reads no `--catalog-token-*`).
 */
function treeRowDeviceStyle(
  item: CatalogConsumerNode,
): { style: CSSProperties } | Record<string, never> {
  const minHeight = catalogDeviceValueCss(item.visual, "minHeight");
  return minHeight ? { style: { minHeight } } : {};
}

/**
 * A Tree's row (RAC TreeItem — the `div[role=row]`): its S2 row minimum, then what the author wrote
 * on the item inline (2026-11-14 감사 — the written padding reached neither consumer; the Canvas
 * gives it to the item's `TreeItemContent`, the row box it draws).
 */
function treeRowStyle(
  input: DelegatedDomInput,
  item: CatalogConsumerNode,
): { style: CSSProperties } | Record<string, never> {
  if (item.id === input.node.id) return { style: input.style };
  const style = {
    ...treeRowDeviceStyle(item).style,
    ...input.writtenStyleOf?.(item.id),
  };
  return Object.keys(style).length ? { style } : {};
}

/** Every SideNavItem · SideNavSection record a SideNav draws (nested ones included). */
function sideNavPartIds(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string[] {
  return childrenOf(root, node).flatMap((child) => {
    const type = catalogTypeName(root, child);
    return type === "SideNavItem" || type === "SideNavSection"
      ? [child.id, ...sideNavPartIds(root, child)]
      : [];
  });
}

/** ADR-300 — the RAC tree of a SideNav's item · section records (`sideNav.components.tsx` draws it). */
function sideNavEntries(
  input: DelegatedDomInput,
  list: readonly CatalogConsumerNode[],
): CatalogSideNavEntry[] {
  return list.flatMap((record): CatalogSideNavEntry[] => {
    const type = catalogTypeName(input.root, record);
    if (type === "SideNavItem") return [sideNavItemEntry(input, record)];
    if (type !== "SideNavSection") return [];
    const kids = childrenOf(input.root, record);
    return [
      {
        kind: "section",
        id: record.id,
        attributes: { "data-catalog-id": record.id },
        style: input.styleOf?.(record.id),
        label: opt(record.props["aria-label"]),
        header: kids
          .filter((kid) => catalogTypeName(input.root, kid) === "SideNavHeader")
          .map((kid) => input.renderChild(kid.id)),
        items: kids
          .filter((kid) => catalogTypeName(input.root, kid) === "SideNavItem")
          .map((kid) => sideNavItemEntry(input, kid)),
      },
    ];
  });
}

function sideNavItemEntry(
  input: DelegatedDomInput,
  item: CatalogConsumerNode,
): CatalogSideNavItemEntry {
  const kids = childrenOf(input.root, item);
  const childItems = kids.filter(
    (kid) => catalogTypeName(input.root, kid) === "SideNavItem",
  );
  const rule = input.root.runtime.graph.library.rules.get("SideNavItem");
  return {
    kind: "item",
    id: item.id,
    itemKey: resolveStaticItemKey(
      item.props as Record<string, unknown>,
      item.id,
    ),
    attributes: {
      "data-catalog-id": item.id,
      "data-size": str(item.props.size ?? rule?.defaultSize ?? "M"),
      "data-variant": str(
        item.props.variant ?? rule?.defaultVariant ?? "default",
      ),
    },
    style: input.styleOf?.(item.id),
    textValue: str(item.props.textValue),
    isDisabled: item.props.isDisabled === true,
    hasChildItems: childItems.length > 0 || item.props.hasChildItems === true,
    link: catalogItemLinkProps(item.props),
    handlers: input.handlersOf?.(item.id),
    content: kids
      .filter((kid) => catalogTypeName(input.root, kid) !== "SideNavItem")
      .map((kid) => input.renderChild(kid.id)),
    childItems: childItems.map((kid) => sideNavItemEntry(input, kid)),
  };
}

function treeItemElements(
  input: DelegatedDomInput,
  list: readonly CatalogConsumerNode[],
): ReactElement[] {
  // (ADR-310 Decision 11 · S2 `TreeViewLoadMoreItem` — a run over an item's own data ends in its own
  //  load-more item, at the run's level: the root's or inside the parent item's children, as S2
  //  places it. 2026-11-24 S2 대조 — the Tree drew its rows without `catalogRenderRuns`, so a run
  //  stopped at its first 100 rows.)
  return list.flatMap((item, index) => {
    const element = treeItemElement(input, item);
    const end =
      item.rowIndex !== undefined &&
      list[index + 1]?.sourceId !== item.sourceId;
    const sentinel = end && runLoadMoreItem(input, item, TreeLoadMoreItem);
    return sentinel ? [element, sentinel] : [element];
  });
}

function treeItemElement(
  input: DelegatedDomInput,
  item: CatalogConsumerNode,
): ReactElement {
  {
    const kids = childrenOf(input.root, item);
    const childItems = kids.filter(
      (kid) => catalogTypeName(input.root, kid) === "TreeItem",
    );
    const others = kids.filter(
      (kid) => catalogTypeName(input.root, kid) !== "TreeItem",
    );
    const id = resolveStaticItemKey(
      item.props as Record<string, unknown>,
      item.id,
    );
    // ADR-256 Phase 5h — an item whose row is its `TreeItemContent` is the reference's RAC
    // `TreeItem`: the content node (RAC `TreeItemContent` — its chevron `Button`, text …) then the
    // child items.
    const content = others.find(
      (kid) => catalogTypeName(input.root, kid) === "TreeItemContent",
    );
    if (content) {
      const text = childrenOf(input.root, content).find(
        (kid) => catalogTypeName(input.root, kid) === "Text",
      );
      return createElement(
        AriaTreeItem as ElementType,
        {
          key: id === item.id ? item.id : `${item.id}#${id}`,
          "data-catalog-id": item.id,
          ...treeRowStyle(input, item),
          id,
          textValue: text
            ? resolveTextSourceText(
                "Text",
                text.props as Record<string, unknown>,
              )
            : "",
          isDisabled: item.props.isDisabled === true,
          // ADR-259 Phase 1: RAC's item link (`data-href` · `data-target` · `data-rel`).
          ...catalogItemLinkProps(item.props),
          ...catalogS2RacProps(
            getPrimitiveBinding("TreeItem")?.props.accepts,
            item.props,
          ),
          // (The item's own rules — its `onAction` · press · hover.)
          ...input.handlersOf?.(item.id),
        },
        ...others.map((kid) => input.renderChild(kid.id)),
        ...treeItemElements(input, childItems),
      );
    }
    const title = others.length
      ? ""
      : resolveTextSourceText(
          "TreeItem",
          item.props as Record<string, unknown>,
        );
    const label = others.find(
      (kid) => catalogTypeName(input.root, kid) === "Text",
    );
    return createElement(TreeItem as ElementType, {
      key: id === item.id ? item.id : `${item.id}#${id}`,
      "data-catalog-id": item.id,
      // (A standalone item is the node itself: its authored inline style.)
      ...treeRowStyle(input, item),
      id,
      title,
      textValue: label
        ? resolveTextSourceText("Text", label.props as Record<string, unknown>)
        : title,
      hasChildren: childItems.length > 0,
      showInfoButton: false,
      isDisabled: item.props.isDisabled === true,
      ...catalogItemLinkProps(item.props),
      ...input.handlersOf?.(item.id),
      children: others.map((kid) => input.renderChild(kid.id)),
      childItems: childItems.length
        ? treeItemElements(input, childItems)
        : undefined,
    });
  }
}

const ownsAll = () => true;

/** A Menu's RAC collection children (ADR-256 Phase 5g: + SubmenuTrigger). */
/** The triggers whose Popover holds a Menu (RAC `MenuTrigger` · `SubmenuTrigger`). */
const MENU_TRIGGER_TYPES: ReadonlySet<string> = new Set([
  "MenuTrigger",
  "SubmenuTrigger",
]);

/** A ListBox's · Menu's RAC collection children (the traits table's `children` column). */
const LISTBOX_CHILD_TYPES: ReadonlySet<string> = new Set(
  RAC_COLLECTION_CHILD_TYPES.ListBox,
);
const MENU_CHILD_TYPES: ReadonlySet<string> = new Set(
  RAC_COLLECTION_CHILD_TYPES.Menu,
);

/** ADR-318 Phase 2 — the Handle's interaction loads with the first Handle a running Preview draws. */
const CatalogResizableHandle = lazy(() => import("./resizable.components"));

/**
 * ADR-318 — a Group's Panels as a running Preview draws them: each one's expanded share (its runtime
 * `size`, else its derived share), its collapse (its runtime `isCollapsed`, else the start —
 * `catalogRuntimeStateOf`, the dispatcher's same reading; only a collapsible Panel), and the drawn
 * flex values (`catalogResizableDisplay` — the Canvas's formula over the authored values).
 */
function resizableRuntimePanels(
  input: DelegatedDomInput,
  group: CatalogConsumerNode,
): {
  readonly record: CatalogConsumerNode;
  readonly share: number;
  readonly collapsed: boolean;
  readonly collapsedSize: string | undefined;
  readonly display: { grow: number; basis?: string };
}[] {
  const records = group.children.flatMap((id) => {
    const child = input.root.domInputs.get(id);
    return child && catalogTypeName(input.root, child) === RESIZABLE_PANEL_TYPE
      ? [child]
      : [];
  });
  const shares = records.map((panel) => {
    const size = input.runtimeProps?.(panel.id)?.size;
    return typeof size === "number"
      ? size
      : Number(
          panel.derivedProps?._panelShare ??
            panel.derivedProps?._panelGrow ??
            0,
        );
  });
  const collapsedSizes = records.map((panel) =>
    typeof panel.derivedProps?._panelCollapsedSize === "string"
      ? panel.derivedProps._panelCollapsedSize
      : undefined,
  );
  const collapsed = records.map(
    (panel, i) =>
      collapsedSizes[i] !== undefined &&
      catalogRuntimeStateOf(
        input.root,
        panel,
        input.runtimeProps?.(panel.id),
        "isCollapsed",
        input.runtimeProps,
      ) === true,
  );
  const display = catalogResizableDisplay(shares, collapsed, collapsedSizes);
  return records.map((record, i) => ({
    record,
    share: shares[i]!,
    collapsed: collapsed[i]!,
    collapsedSize: collapsedSizes[i],
    display: display[i]!,
  }));
}

/**
 * ADR-318 — a Resizable Panel. In a running Preview its drawn flex values come from its Group's
 * runtime state (a drag's · a key's `size`, a collapse) — a collapsed Panel's min gives way; a static
 * render keeps the derived values (`authoredStyle`). Its DOM id is its Handles' `aria-controls`.
 */
function resizablePanel(input: DelegatedDomInput): ReactElement {
  const group = input.root.domInputs.get(input.node.parentId);
  const state =
    input.setRuntimeProps && group
      ? resizableRuntimePanels(input, group).find(
          (panel) => panel.record.id === input.node.id,
        )
      : undefined;
  const row = input.node.derivedProps?._panelAxis !== "column";
  return createElement(
    CatalogResizablePanelBox,
    {
      ...marker(input),
      ...chrome(input, "ResizablePanel"),
      id: catalogResizablePanelDomId(input.node),
      ...(state?.collapsed ? { "data-collapsed": "" } : {}),
      style: state
        ? {
            ...input.style,
            flexGrow: state.display.grow,
            flexBasis: state.display.basis ?? "0px",
            ...(state.collapsed
              ? { [row ? "minWidth" : "minHeight"]: "0px" }
              : {}),
          }
        : input.style,
    },
    ...renderAll(input),
  );
}

/**
 * ADR-318 Phase 5 — a Panel's element: it takes its rules' 「Resize」 · 「Collapse change」 handlers
 * (`withRuntime` puts them on its props) and registers them for the Handles that change it
 * (`catalogRegisterResizablePanelEvents`); the rest goes on its `div`.
 */
function CatalogResizablePanelBox(
  props: Record<string, unknown> & { children?: ReactNode },
): ReactElement {
  const { onSizeChange, onCollapsedChange, children, ...rest } = props;
  return createElement(
    "div",
    {
      ...rest,
      ref: (element: Element | null) => {
        if (element)
          catalogRegisterResizablePanelEvents(element, {
            ...(typeof onSizeChange === "function"
              ? { onSizeChange: onSizeChange as (size: number) => void }
              : {}),
            ...(typeof onCollapsedChange === "function"
              ? {
                  onCollapsedChange: onCollapsedChange as (
                    isCollapsed: boolean,
                  ) => void,
                }
              : {}),
          });
      },
    },
    children,
  );
}

/**
 * ADR-318 — a Resizable Handle: a static line (its look and box — the Canvas's and a static
 * render's), and in a running Preview the separator that drags, takes the keys and collapses (lazy —
 * the line stands before it loads). Its front Panel is the Group's Panel before it.
 */
function resizableHandle(input: DelegatedDomInput): ReactElement {
  const node = input.node;
  const axis =
    node.derivedProps?._resizableHandleAxis === "column" ? "column" : "row";
  // (Its look — `catalogResizableHandleLookOf`, the Canvas's derived value's rule — with the running
  //  values: its own (a rule's Do — a choice, even `line`) and its Group's (`watchesChildren` names
  //  the Group); 2026-12-06.)
  const look = catalogResizableHandleStateProps(
    node,
    (id) => input.root.domInputs.get(id),
    (id) => input.runtimeProps?.(id),
  );
  const attrs = {
    ...marker(input),
    ...chrome(input, "ResizableHandle"),
    "data-variant": look.variant,
    "data-orientation": axis === "row" ? "horizontal" : "vertical",
    "data-resizable-handle": "",
    ...(node.derivedProps?._resizableNested === true
      ? { "data-nested": "" }
      : {}),
    style: input.style,
  };
  // (Phase 4 — `withHandle`: the grip bar on the line's middle — reui's, no glyph; 2026-12-06.)
  const grip = look.withHandle
    ? createElement("span", { className: "resizable-grip" })
    : null;
  const group = input.root.domInputs.get(node.parentId);
  if (!input.setRuntimeProps || !group)
    return createElement("div", attrs, grip);
  const runtimePanels = resizableRuntimePanels(input, group);
  const siblings = group.children;
  const index =
    siblings
      .slice(0, siblings.indexOf(node.id))
      .filter((id) => runtimePanels.some((panel) => panel.record.id === id))
      .length - 1;
  const panels = runtimePanels.map((panel) => ({
    recordId: panel.record.id,
    domId: catalogResizablePanelDomId(panel.record),
    derived: panel.record.derivedProps,
    share: panel.share,
    collapsed: panel.collapsed,
    collapsedSize: panel.collapsedSize,
    display: panel.display,
  }));
  const disabled =
    node.props.isDisabled === true ||
    group.props.isDisabled === true ||
    index < 0 ||
    [runtimePanels[index], runtimePanels[index + 1]].some(
      (panel) => !panel || panel.record.props.isDisabled === true,
    );
  return createElement(
    Suspense,
    { key: node.id, fallback: createElement("div", attrs, grip) },
    createElement(CatalogResizableHandle, {
      // (The marker's `key` is the Suspense's; the separator takes the rest.)
      attrs: Object.fromEntries(
        Object.entries(attrs).filter(([name]) => name !== "key"),
      ),
      axis,
      index: Math.max(0, index),
      panels,
      disabled,
      ...(typeof node.props["aria-label"] === "string"
        ? { label: node.props["aria-label"] }
        : {}),
      setRuntimeProps: input.setRuntimeProps,
      children: grip,
    }),
  );
}

const container =
  (
    tag: string,
    extra?: (input: DelegatedDomInput) => Record<string, unknown>,
  ) =>
  (input: DelegatedDomInput) =>
    createElement(
      tag,
      { ...marker(input), ...extra?.(input), style: input.style },
      ...renderAll(input),
    );

export { CATALOG_LABEL_NODE_FIELDS };

/**
 * Fields whose control is their Input node (ADR-253): an instance of the Input origin, drawn by
 * its own binding inside the field's RAC context (a RAC `Input`; the `<textarea>` of a TextArea).
 */
export const CATALOG_INPUT_NODE_FIELDS: ReadonlySet<string> = new Set([
  "textfield",
  "textarea",
  "colorfield",
  "numberfield",
  "combobox",
  "searchfield",
]);

/**
 * Fields whose control is a wrapper node (a RAC `Group` — ADR-256 Phase 6b, `FIELD_CONTROL_GROUP_HOSTS`)
 * around part nodes (ADR-253): each part is drawn by its own binding inside the field's RAC
 * context, in the wrapper's order.
 */
export const CATALOG_WRAPPED_CONTROL_FIELDS: ReadonlySet<string> = new Set([
  "numberfield",
  "combobox",
  // (S2 `FieldGroup` around the Input · DateInput — 2026-11-14; ADR-259 Phase 2 wrapped them only for a
  //  prefix before.)
  "textfield",
  "textarea",
  "colorfield",
  "datefield",
  "timefield",
  // (searchfield: S2's `FieldGroup` — 2026-11-13; ADR-256 G5 example 5's flat parts before.)
  "searchfield",
  "datepicker",
  "daterangepicker",
]);

/**
 * The control part nodes of a field: those inside its control wrapper (`[]` = the field composes
 * them).
 */
export function catalogFieldControlNodes(
  root: CatalogCompositionRoot,
  field: CatalogConsumerNode,
): CatalogConsumerNode[] {
  if (!CATALOG_WRAPPED_CONTROL_FIELDS.has(field.bindingId ?? "")) return [];
  const wrapper = childrenOf(root, field).find(
    (child) => catalogTypeName(root, child) === "Group",
  );
  return wrapper ? childrenOf(root, wrapper) : [];
}

/** Pickers whose ListBox takes their RAC `ListBoxContext` (ADR-253 Phase 4 · ADR-256 Phase 6c · 6d). */
const LIST_PICKER_BINDINGS: ReadonlySet<string> = new Set([
  "select",
  "combobox",
]);

/**
 * The picker whose RAC `ListBoxContext` a ListBox node takes (its name, selection and focus — D1):
 * a ListBox in a Select · ComboBox — in its Popover, the reference's `Popover > ListBox` (ADR-256
 * Phase 6c · 6d), or its direct child (RAC's context reaches it there too).
 */
export function catalogListPicker(
  root: CatalogCompositionRoot,
  list: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  return pickerHost(root, list, LIST_PICKER_BINDINGS);
}

/** Pickers whose Calendar · RangeCalendar takes their RAC calendar context (ADR-256 Phase 6e). */
const CALENDAR_PICKER_BINDINGS: ReadonlySet<string> = new Set([
  "datepicker",
  "daterangepicker",
]);

/**
 * The picker whose RAC calendar context a Calendar · RangeCalendar node takes (its value, focus and
 * paging — D1): one in a DatePicker · DateRangePicker — in its Popover's Dialog (S2 1.8.2
 * `CalendarPopover`, 2026-11-18), in its Popover (ADR-256 Phase 6e's reference), or its direct child
 * (RAC's context reaches it there too).
 */
export function catalogCalendarPicker(
  root: CatalogCompositionRoot,
  calendar: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  const parent = catalogDomPartParent(root, calendar);
  const inDialog = parent && catalogTypeName(root, parent) === "Dialog";
  return pickerHost(
    root,
    inDialog ? parent : calendar,
    CALENDAR_PICKER_BINDINGS,
  );
}

/**
 * A node's picker of `hosts`: its parent, or the parent of the Popover it is in — layout frames
 * between skipped (`catalogDomPartParent`: a frame keeps a part in its picker's RAC context).
 */
function pickerHost(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  hosts: ReadonlySet<string>,
): CatalogConsumerNode | undefined {
  const parent = catalogDomPartParent(root, node);
  if (!parent) return undefined;
  const host =
    catalogTypeName(root, parent) === "Popover"
      ? catalogDomPartParent(root, parent)
      : parent;
  return hosts.has(host?.bindingId ?? "") ? host : undefined;
}

/**
 * A part node's parent with the layout frames it sits in skipped (`catalogPartParent` — ADR-256
 * G2: a frame around a field's parts keeps them in the field's RAC context).
 */
export function catalogDomPartParent(
  root: CatalogCompositionRoot,
  part: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  return catalogPartParent(
    part,
    (id) => root.domInputs.get(id),
    (record) => catalogTypeName(root, record),
  );
}

/**
 * The field a part node belongs to: its parent, or the parent of the control wrapper it is in
 * (layout frames skipped — `catalogDomPartParent`).
 */
export function catalogPartField(
  root: CatalogCompositionRoot,
  part: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  const parent = catalogDomPartParent(root, part);
  if (!parent || parent.bindingId !== "group") return parent;
  const field = catalogDomPartParent(root, parent);
  return field && CATALOG_WRAPPED_CONTROL_FIELDS.has(field.bindingId ?? "")
    ? field
    : parent;
}

/**
 * Date fields whose control is their DateInput node (ADR-253): an instance of the DateInput
 * origin, drawn by its own binding inside the field's RAC context (a RAC `DateInput` and its
 * segments).
 */
export const CATALOG_DATE_INPUT_NODE_FIELDS: ReadonlySet<string> = new Set([
  "datefield",
  "timefield",
  "datepicker",
  "daterangepicker",
]);

/**
 * A field's `isInvalid` for RAC: `true` while the document says so, else left unset. An explicit
 * `false` would fix the field as valid — RAC's own validation (required · type · pattern, shown
 * after the value is committed) could never show its error (ADR-253 Decision 5).
 */
export const authoredInvalid = (
  props: CatalogConsumerNode["props"],
): true | undefined => (props.isInvalid === true ? true : undefined);

/**
 * S2 `validate` from the field's condition rules (S2 체크리스트 부록 D.3 2단계): a function RAC runs on
 * the committed value — the rules judged with the same Form's named fields' current values (their
 * runtime values in a running Preview). None without rules.
 */
function catalogDomFieldValidate(
  input: DelegatedDomInput,
): ((value: unknown) => string[] | null) | undefined {
  const props = input.node.props;
  const rules = catalogValidationRulesOf(props);
  if (!rules) return undefined;
  const lookup = domLookup(input);
  const type = lookup.typeOf(input.node);
  const reads = catalogValidationReads(rules);
  const form = reads.size ? catalogFormOf(input.node, lookup) : undefined;
  const formFields = form
    ? catalogFormFieldsOf(form, lookup)
        .filter(
          (field) => reads.has(field.name) && field.record.id !== input.node.id,
        )
        .map((field) => ({
          name: field.name,
          type: field.type,
          props: field.record.props,
          value: catalogRuntimeStateOf(
            input.root,
            field.record,
            input.runtimeProps?.(field.record.id),
            catalogValidationStateProp(field.type),
            input.runtimeProps,
          ),
        }))
    : [];
  return (value) => {
    const messages = catalogValidationErrors(rules, value, {
      type,
      props,
      formFields,
    });
    return messages.length ? messages : null;
  };
}

/** The same Form's fields a field's rules read (it renders again when one changes). */
function catalogDomValidationWatched(
  node: CatalogConsumerNode,
  root: CatalogCompositionRoot,
): readonly string[] {
  const rules = catalogValidationRulesOf(node.props);
  if (!rules) return [];
  const reads = catalogValidationReads(rules);
  if (!reads.size) return [];
  const lookup = {
    get: (id: string) => root.domInputs.get(id),
    typeOf: (entry: CatalogConsumerNode) => catalogTypeName(root, entry),
  };
  const form = catalogFormOf(node, lookup);
  return form
    ? catalogFormFieldsOf(form, lookup)
        .filter((field) => reads.has(field.name) && field.record.id !== node.id)
        .map((field) => field.record.id)
    : [];
}

/** A record's authored S2 §9 hidden props (binding `editorHidden` — `s2RacProps.ts`), for RAC. */
function hiddenRacProps(input: DelegatedDomInput): Record<string, unknown> {
  return catalogS2RacProps(
    getPrimitiveBinding(catalogTypeName(input.root, input.node))?.props.accepts,
    input.node.props,
  );
}

function fieldBase(input: DelegatedDomInput) {
  const props = input.node.props;
  const form = inheritedForm(input);
  return {
    ...marker(input),
    style: input.style,
    isDisabled: bool(props.isDisabled),
    isRequired: bool(props.isRequired),
    isReadOnly: bool(props.isReadOnly),
    isInvalid: authoredInvalid(props),
    validate: catalogDomFieldValidate(input),
    isQuiet: bool(props.isQuiet),
    necessityIndicator: props.necessityIndicator ?? form.necessityIndicator,
    labelPosition: props.labelPosition ?? form.labelPosition ?? "top",
    labelAlign: props.labelAlign ?? form.labelAlign,
    name: opt(props.name),
    // (Unset, not `false` — a context's `autoFocus` (a Cascader's search field — ADR-326 Phase 2)
    //  survives RAC's merge, which keeps a defined prop.)
    autoFocus: props.autoFocus === true ? true : undefined,
  };
}

const inputHints = (props: CatalogConsumerNode["props"]) => ({
  autoComplete: opt(props.autoComplete),
  autoCorrect: opt(props.autoCorrect),
  inputMode: opt(props.inputMode),
  enterKeyHint: opt(props.enterKeyHint),
  spellCheck: opt(props.spellCheck),
});

function withI18n(
  element: ReactElement,
  locale: unknown,
  calendar?: unknown,
): ReactElement {
  if (!locale && !calendar) return element;
  // (A calendar system alone extends the environment's locale — RAC's default.)
  const base = String(locale || globalThis.navigator?.language || "en-US");
  const tag = calendar ? `${base}-u-ca-${String(calendar)}` : base;
  // (ADR-280 Decision 5 — the provider forwards the rules' handlers to the field.)
  return createElement(ForwardingI18nProvider, {
    key: element.key,
    locale: tag,
    element,
  });
}

/**
 * ADR-256 Decision 2 (Phase 2) — a field draws its node tree: the RAC field component and its
 * children in order, each by its own binding inside the field's RAC context (Label with the
 * necessity indicator · Input / DateInput · Description · FieldError, and any free child the
 * author put in). The field gives RAC only its own values: state, validation, value; the label
 * layout and quiet are data attributes its sheet reads. (The shared field components composed
 * the same root from props — they are no longer on the Preview path.)
 */
/**
 * A toggle's RAC button (ADR-256 Phase 3 — `CheckboxButton` · `SwitchButton`): its children in
 * order; the indicator node's place is the element RAC's state draws (a part its owner draws — the
 * node has no element of its own).
 */
type ToggleRenderProps = { isSelected: boolean; isIndeterminate?: boolean };

type ToggleIndicators = Readonly<
  Record<string, (key: string, state: ToggleRenderProps) => ReactElement>
>;

/**
 * The button's render state and indicator drawing, for an indicator node the author put in a layout
 * frame inside the button (RAC's render props reach only the button's direct children; the frame
 * passes this context through as RAC passes its own).
 */
export const ToggleIndicatorContext = createContext<{
  readonly state: ToggleRenderProps;
  readonly indicators: ToggleIndicators;
} | null>(null);

/**
 * The element a toggle indicator node stands for when it is not its button's direct child (inside a
 * layout frame in the button — ADR-256 Phase 3 review m1): the button's indicator, by its state.
 * Other parts their owner draws have no element here.
 */
export function catalogToggleIndicatorElement(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): ReactElement | null {
  const type = catalogTypeName(root, node);
  return OWNER_DRAWN_PART_HOSTS[
    catalogTypeName(root, catalogDomPartParent(root, node) ?? node)
  ] && OWNER_DRAWN_PART_OWNERS[type]
    ? createElement(ToggleIndicatorPart, {
        key: node.id,
        type,
        nodeKey: node.id,
      })
    : null;
}

/**
 * RAC 1.22 splits a toggle into `CheckboxField` · `SwitchField` (the toggle's props) and its
 * `*Button` (the `label`) — hover is the button's (`CheckboxButtonProps extends HoverEvents`;
 * `CheckboxFieldProps` has none — installed `Checkbox.mjs` `useHover({...props})` in the button).
 * A rule on the Checkbox · Switch node (the Field) reaches the button here.
 */
function toggleHoverHandlers(
  input: DelegatedDomInput,
): Record<string, (...args: unknown[]) => void> {
  const owner = input.root.domInputs.get(input.node.parentId);
  if (!owner || !TOGGLE_FIELD_TYPES.has(catalogTypeName(input.root, owner)))
    return {};
  return Object.fromEntries(
    Object.entries(input.handlersOf?.(owner.id) ?? {}).filter(([name]) =>
      name.startsWith("onHover"),
    ),
  );
}
const TOGGLE_FIELD_TYPES: ReadonlySet<string> = new Set(["Checkbox", "Switch"]);

function toggleButton(
  component: ElementType,
  className: string,
  indicators: ToggleIndicators,
): DelegatedDomBinding {
  return {
    // (The toggle's hover rules are drawn here — a rule added on the toggle renders it again.)
    watchesChildren: (node) => [node.parentId],
    render: (input) => {
      const content = (state: ToggleRenderProps) =>
        catalogStateFrame(
          input.node.id,
          input.node.id,
          state,
          createElement(
            ToggleIndicatorContext.Provider,
            { value: { state, indicators } },
            ...input.node.children.map((id) => {
              const child = input.root.domInputs.get(id);
              const indicator = child
                ? indicators[catalogTypeName(input.root, child)]
                : undefined;
              return indicator ? indicator(id, state) : input.renderChild(id);
            }),
          ),
        );
      const parent = input.root.domInputs.get(input.node.parentId);
      if (
        parent &&
        catalogPickerSelectionItem(
          parent,
          domGet(input.root),
          input.root.typeOf,
        )
      )
        return catalogValueGate(
          input.node.id,
          { isSelected: parent.id, isDisabled: parent.id },
          (read) => {
            const state = {
              isSelected: read("isSelected").value === true,
              isIndeterminate: false,
            };
            return createElement(
              "span",
              {
                ...marker(input),
                style: input.style,
                className,
                "data-selected": state.isSelected || undefined,
                "data-disabled": read("isDisabled").value === true || undefined,
              },
              content(state),
            );
          },
        );
      const owner = catalogDomPartParent(input.root, input.node);
      return createElement(component, {
        ...marker(input),
        "data-emphasized": owner?.props.isEmphasized === true || undefined,
        ...toggleHoverHandlers(input),
        style: input.style,
        className,
        children: content,
      });
    },
  };
}

/** A group's items and the containers between — a change to either can move its value. */
const groupWatched = (
  group: CatalogConsumerNode,
  root: CatalogCompositionRoot,
  itemType: string,
) => {
  const { items, containers } = catalogToggleGroupItems(
    group,
    itemType,
    domGet(root),
    (record) => catalogTypeName(root, record),
  );
  return [...containers, ...items].map((record) => record.id);
};

/** A grouped Checkbox's RAC value: its own `value`, else its record id (RAC needs a key). */
const groupItemValue = (box: CatalogConsumerNode): string =>
  str(box.props.value) || box.id;

/** The group a toggle's DOM input belongs to (`catalogToggleGroupOf` over the DOM inputs). */
const domToggleGroupOf = (
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
) =>
  catalogToggleGroupOf(node, domGet(root), (record) =>
    catalogTypeName(root, record),
  );

const domGet = (root: CatalogCompositionRoot) => (id: string) =>
  root.domInputs.get(id);

/** ADR-256 Phase 9 — whether a Select record is a calendar month · year picker's child. */
function isCalendarPicker(
  input: DelegatedDomInput,
  select: CatalogConsumerNode,
): boolean {
  const parent = input.root.domInputs.get(select.parentId);
  const type = parent && catalogTypeName(input.root, parent);
  return type === "CalendarMonthPicker" || type === "CalendarYearPicker";
}

/**
 * ADR-256 Phase 9 — a calendar picker's Select takes RAC's render props (the reference's
 * `<Select {...props}>`): its name, the focused month · year key and the move.
 */
function calendarPickerSelect(
  binding: DelegatedDomBinding,
): DelegatedDomBinding {
  return {
    ...binding,
    render: (input) => {
      const element = binding.render(input);
      return isCalendarPicker(input, input.node)
        ? createElement(CalendarPickerSelect, { key: input.node.id, element })
        : element;
    },
  };
}

function nodeTreeField(
  component: ElementType,
  type: string,
  own: (
    props: CatalogConsumerNode["props"],
    input?: DelegatedDomInput,
  ) => Record<string, unknown>,
  i18n?: (props: CatalogConsumerNode["props"]) => [unknown, unknown?],
  defaultLabelAlign?: string,
  /** ADR-280 — RAC's changed value as the record's runtime `value` (the document's form). */
  toOverride: (next: unknown) => unknown = (next) => next,
  /** ADR-280 — the field's other RAC states (a picker's selection · open state · input text). */
  states?: (input: DelegatedDomInput) => Record<string, unknown>,
): DelegatedDomBinding {
  return {
    // (S2 체크리스트 부록 D.3 — a rule reading another field of its Form judges again when it changes.)
    watchesChildren: (node, root) => catalogDomValidationWatched(node, root),
    render: (input) => {
      const props = input.node.props;
      const {
        necessityIndicator: _necessity,
        labelPosition,
        labelAlign,
        isQuiet,
        ...base
      } = fieldBase(input);
      const ownProps = own(props, input);
      const field = input.fieldOf?.(input.node);
      const element = createElement(
        component,
        {
          ...base,
          className: `react-aria-${type}`,
          "data-size": str(props.size) || "M",
          "data-label-position": labelPosition,
          "data-label-align": labelAlign ?? defaultLabelAlign,
          "data-quiet": isQuiet ? "true" : undefined,
          ...ownProps,
          ...catalogS2RacProps(getPrimitiveBinding(type)?.props.accepts, props),
          // A static render: RAC's value is the run state — `defaultValue`; a document edit of the
          // value starts it again, as the Slider's does. A running Preview: controlled from the
          // first render (always a defined value — `null` for none) and the change goes to the
          // record's runtime `value` (ADR-280 Decision 4).
          ...("defaultValue" in ownProps
            ? input.setRuntimeProps && !inAutocomplete(input)
              ? {
                  defaultValue: undefined,
                  ...controlled(
                    input,
                    VALUE,
                    ownProps.defaultValue ?? null,
                    toOverride,
                  ),
                }
              : { key: `${input.node.id}:${String(ownProps.defaultValue)}` }
            : {}),
          ...states?.(input),
          ...(field && {
            key: input.node.id,
            defaultValue: undefined,
            ...(field.inputType && { type: field.inputType }),
            ...(field.granularity && { granularity: field.granularity }),
            ...(field.autoFocus !== undefined && {
              autoFocus: field.autoFocus,
            }),
            value: field.value,
            onChange: field.onChange,
            isReadOnly: !!(base.isReadOnly || field.isReadOnly),
            isDisabled: !!(base.isDisabled || field.isDisabled),
          }),
        },
        ...renderAll(input),
      );
      if (!i18n) return element;
      const [locale, calendar] = i18n(props);
      return withI18n(element, locale, calendar);
    },
  };
}

/** A TimeField node's picker and place in a DatePicker's · DateRangePicker's Popover Dialog. */
function pickerTimeFieldOf(input: DelegatedDomInput) {
  return catalogPickerTimeFieldOf(
    input.node,
    (id) => input.root.domInputs.get(id),
    (record) => catalogTypeName(input.root, record),
  );
}

/**
 * S2 `DatePicker` · `DateRangePicker` (2026-11-18): their Popover's TimeField shows and sets the
 * picker's time — `state.timeValue` · `setTimeValue` (a range: `timeRange.start|end` ·
 * `setTime('start'|'end')`), through RAC's `TimeFieldContext` (the element carries no value of its
 * own there).
 */
function PickerTimeFieldValue({
  end,
  children,
}: {
  end: boolean;
  children: ReactElement;
}): ReactElement {
  const single = useContext(DatePickerStateContext);
  const range = useContext(DateRangePickerStateContext);
  const value = single
    ? single.timeValue
    : ((end ? range?.timeRange?.end : range?.timeRange?.start) ?? null);
  return createElement(
    TimeFieldContext.Provider,
    {
      value: {
        value: value ?? null,
        onChange: (next: unknown) => {
          if (single) single.setTimeValue(next as never);
          else range?.setTime(end ? "end" : "start", next as never);
        },
      },
    },
    children,
  );
}

/** The TimeField binding, a picker's time field bound to the picker's time (`PickerTimeFieldValue`). */
function pickerTimeField(binding: DelegatedDomBinding): DelegatedDomBinding {
  return {
    ...binding,
    render: (input) => {
      const element = binding.render(input);
      const at = pickerTimeFieldOf(input);
      return at && element
        ? createElement(PickerTimeFieldValue, {
            key: input.node.id,
            end: at.index === 1,
            children: element as ReactElement,
          })
        : element;
    },
  };
}

/** A whole count ≥ 1 (RAC `weeksInMonth`), else unset. */
const wholeCount = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 1
    ? value
    : undefined;

/** S2 `firstDayOfWeek` — one of RAC's day names, else unset (the locale's own first day). */
const DAYS_OF_WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const firstDayOfWeek = (value: unknown) =>
  typeof value === "string" && DAYS_OF_WEEK.includes(value)
    ? (value as "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat")
    : undefined;

/**
 * A placeholder date the document wrote as text (`2030-03-15`), at the field's granularity: RAC
 * throws on a date-only value at a time granularity, so a time field's placeholder is that day at
 * midnight (ADR-309 — `catalogDateValue`, the same fit as the value's).
 */
const placeholderDate = (value: unknown, granularity: unknown) =>
  catalogDateValue(value, granularity);

/** A date prop the document wrote as text (`2026-10-08`), parsed for RAC (ADR-309 — one reader). */
const dateValue = (value: unknown, granularity?: unknown) =>
  catalogDateValue(value, granularity);

/** ADR-280 — a RAC date · time value as the record's runtime `value` (its ISO text). */
const dateToOverride = (next: unknown) => (next == null ? null : String(next));

/** A date range as RAC takes it (`{ start, end }` of dates), else none (`null`). */
const dateRangeValue = (value: unknown, granularity?: unknown) =>
  catalogDateRange(value, granularity);

const dateRangeToOverride = (next: unknown) => {
  if (!next || typeof next !== "object") return null;
  const { start, end } = next as { start?: unknown; end?: unknown };
  return start && end ? { start: String(start), end: String(end) } : null;
};

/** A DatePicker's · DateRangePicker's own RAC props (the parts take theirs from its context). */
const datePickerProps = (props: CatalogConsumerNode["props"]) => ({
  granularity: ["day", "hour", "minute", "second"].includes(
    String(props.granularity),
  )
    ? props.granularity
    : "day",
  minValue: dateValue(props.minValue),
  maxValue: dateValue(props.maxValue),
  hideTimeZone: props.hideTimeZone === true,
  shouldForceLeadingZeros: props.shouldForceLeadingZeros !== false,
  shouldCloseOnSelect: props.shouldCloseOnSelect !== false,
  pageBehavior: props.pageBehavior === "single" ? "single" : undefined,
  // (RAC hands it to the picker's calendar — `calendarProps`.)
  firstDayOfWeek: firstDayOfWeek(props.firstDayOfWeek),
  // S2 `isDateUnavailable` from data (S2 체크리스트 부록 D.3 2단계): its calendar's too.
  isDateUnavailable: catalogUnavailableDateTest(props),
  // No value of its own: the date its calendar opens on (as DateField's).
  placeholderValue: placeholderDate(props.placeholderValue, props.granularity),
  validationBehavior: props.validationBehavior || undefined,
});

/**
 * A time prop the document wrote as text, parsed for RAC (ADR-309 — one reader): a time
 * (`10:30`), or the time of a date and time (RAC's `TimeValue` takes it as it is — the old
 * `HH:MM` split read `2026-11-12T10:30` as hour 2026).
 */
const timeValue = (value: unknown): unknown => catalogTimeValue(value);

/**
 * Marker for components that render no DOM of their own or drop DOM props (FileTrigger renders
 * a hidden input + press responder; DataField takes no rest props): the Preview's delegating
 * wrapper form, `display: contents`, so it adds no box.
 */
const markerWrap = (input: DelegatedDomInput, element: ReactElement) => {
  const { key, ...markerProps } = marker(input);
  // (ADR-280 Decision 5 — the rules' handlers reach the component, not the marker `div`.)
  return createElement(ForwardingMarker, {
    key,
    markerProps: { ...markerProps, style: { display: "contents" } },
    element,
  });
};

/** What a TagGroup gives its TagList: its `maxRows` · size · label position and its removed tags. */
export const TagGroupRunContext = createContext<{
  readonly maxRows: number | undefined;
  readonly size: string;
  readonly labelPosition: string;
  readonly removed: ReadonlySet<Key>;
  /** (Held here: RAC also renders the TagList in its hidden collection copy — `useTagMaxRows`.) */
  readonly rows: TagRowsState;
  /** S2 `groupActionLabel` — the action button after the tags (empty = none). */
  readonly groupActionLabel: string;
  /** An interaction rule's S2 `onGroupAction` (`withRuntime` puts it on the TagGroup). */
  readonly onGroupAction?: () => void;
} | null>(null);

/** A Tag node's RAC key (as its binding gives it). */
export const tagKey = (tag: CatalogConsumerNode) =>
  resolveStaticItemKey(tag.props as Record<string, unknown>, tag.id);

/**
 * Whether a Label node the TagGroup's RAC label slot takes is there: a Label in its tree with text
 * (`catalogAbsentByValue` renders none), reached through layout containers (Group · frame — RAC's
 * Group leaves the `LabelContext` as it is). RAC then names the grid by it (`aria-labelledby`).
 */
const LABEL_PASS_THROUGH_TYPES = new Set(["Group", "frame", "FieldLabel"]);

export function tagGroupLabelled(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  return childrenOf(root, node).some((child) => {
    const type = catalogTypeName(root, child);
    if (type === "Label") return !catalogAbsentByValue(child);
    return LABEL_PASS_THROUGH_TYPES.has(type) && tagGroupLabelled(root, child);
  });
}

/** A Tag's chip text (its label Texts) — what the maxRows mirror measures. */
export const tagChipText = (
  root: CatalogCompositionRoot,
  tag: CatalogConsumerNode,
) =>
  // (A Tag's texts sit in its content `div` — S2 `TagWrapper`, a frame — 2026-11-18.)
  childrenOf(root, tag)
    .flatMap((kid) =>
      catalogTypeName(root, kid) === "frame" ? childrenOf(root, kid) : [kid],
    )
    .filter((kid) => catalogTypeName(root, kid) === "Text")
    .map((kid) => str(kid.props.children))
    .join(" ");

/** A TagGroup's Tag records (in its TagList — RAC's collection). */
export const tagGroupTags = (
  root: CatalogCompositionRoot,
  group: CatalogConsumerNode,
): CatalogConsumerNode[] =>
  [...root.domInputs.values()].filter(
    (record) =>
      catalogTypeName(root, record) === "Tag" &&
      catalogDomPartParent(root, record)?.parentId === group.id,
  );

/** The author's DOM attributes `withHtmlId` puts on a renderer's element (id · class · aria-label). */
export type AuthoredDomAttributes = Readonly<Record<string, unknown>>;

// ── bindings ───────────────────────────────────────────────────────────
/** A ToggleButtonGroup's ToggleButtons (any depth — RAC context) and the containers between. */
function groupToggleButtons(
  group: CatalogConsumerNode,
  root: CatalogCompositionRoot,
): { buttons: CatalogConsumerNode[]; frames: CatalogConsumerNode[] } {
  const { items, containers } = catalogToggleGroupItems(
    group,
    "ToggleButton",
    domGet(root),
    (record) => catalogTypeName(root, record),
  );
  return { buttons: items, frames: containers };
}

/** An Accordion's Disclosures (any depth — RAC context) over the DOM inputs. */
const groupDisclosures = (
  group: CatalogConsumerNode,
  root: CatalogCompositionRoot,
) =>
  catalogGroupDisclosures(
    group,
    (id) => root.domInputs.get(id),
    (record) => catalogTypeName(root, record),
  );

const DELEGATED: Record<string, DelegatedDomBinding> = {
  tokenfield: {
    render: (input) =>
      createElement(CatalogTokenField, {
        ...marker(input),
        ...chrome(input, "TokenField"),
        // (Phase 2: the side label column — the rule's `[data-label-position]` · `[data-label-align]`
        //  blocks; a Form's values when the field set none, as the other fields' `fieldBase`.)
        ...((form) => ({
          "data-label-position":
            str(input.node.props.labelPosition ?? form.labelPosition) || "top",
          "data-label-align":
            str(input.node.props.labelAlign ?? form.labelAlign) || "start",
        }))(inheritedForm(input)),
        style: input.style,
        value: str(input.node.props.value),
        isDisabled: bool(input.node.props.isDisabled),
        isReadOnly: bool(input.node.props.isReadOnly),
        // (Phase 4 — the D1 exception's inputs: `CatalogTokenField`)
        isRequired: bool(input.node.props.isRequired),
        isInvalid: bool(input.node.props.isInvalid),
        hasErrorMessage:
          bool(input.node.props.isInvalid) &&
          !!str(input.node.props.errorMessage),
        autoFocus: bool(input.node.props.autoFocus),
        allowsNewlines: bool(input.node.props.allowsNewlines),
        "aria-label": opt(input.node.props["aria-label"]),
        onChange: (value: string) =>
          input.setRuntimeProps?.(input.node.id, { value }),
        children: renderAll(input),
      }),
  },
  tokeninput: {
    ownsChild: () => true,
    render: (input) =>
      createElement(CatalogTokenInput, {
        ...marker(input),
        ...chrome(input, "TokenInput"),
        // (S2 체크리스트 §4.1: the box Group draws the box — the TokenInput lays its own down; what the
        //  author wrote on it wins.)
        style: {
          ...catalogFieldBoxInputDomStyle(
            input.node,
            (id) => input.root.domInputs.get(id),
            (entry) => catalogTypeName(input.root, entry),
          ),
          ...input.style,
        },
        "data-placeholder": str(input.node.props.placeholder),
        renderToken: (text: string) =>
          catalogStateFrame(
            text,
            input.node.id,
            { tokenText: text },
            createElement(
              Fragment,
              null,
              ...input.node.children.map((id) => input.renderChild(id)),
            ),
          ),
      }),
  },
  // S2 체크리스트 §4.1 TokenField Phase 3: the Token chip's paint tree is the rule's `[data-variant]`
  // blocks (the selected · disabled branches) — RAC's Token with the rule's `data-variant` · `data-size`.
  token: {
    render: (input) =>
      createElement(CatalogToken, {
        ...marker(input),
        ...chrome(input, "Token"),
        style: input.style,
        children: str(input.node.props.children),
      }),
  },
  // ADR-256 Phase 5e-2: Tabs draws its node tree — the reference `Tabs > (… TabList …) + TabPanels >
  // TabPanel`, with free content anywhere (a frame around the TabList, buttons beside it). Each part
  // renders itself in RAC's Tabs context (`tablist` · `tabpanels` · `tabpanel`).
  tabs: {
    // RAC renders only the selected TabPanel.
    ownsDescendant: (node, ancestor, root) => {
      if (catalogTypeName(root, node) !== "TabPanel") return false;
      const { pairs, selectedKey } = tabsModel(root, ancestor);
      return pairs.some(
        (pair) => pair.panel?.id === node.id && pair.key !== selectedKey,
      );
    },
    render: (input) => {
      const props = input.node.props;
      // The Tabs' key, else its first Selected · enabled Tab, else the first enabled one — RAC's
      // own default (`catalogTabsSelection`, the Canvas reads the same).
      const selectedKey = runtimeState(input, "selectedKey");
      return createElement(
        Tabs as ElementType,
        {
          ...marker(input),
          key: stateKey(input, `${input.node.id}:${str(selectedKey)}`),
          style: input.style,
          ...controlled(input, SELECTED_KEY, selectedKey),
          labelBehavior: props.labelBehavior || "show",
          keyboardActivation: props.keyboardActivation || "automatic",
          ...disabledKeysProp(props),
          "aria-label": input.node.ariaLabel || "Tabs",
          density: props.density || "regular",
          orientation: props.orientation || "horizontal",
          size: props.size || "M",
          isDisabled: bool(props.isDisabled),
        },
        createElement(Collection<CatalogConsumerNode>, {
          items: children(input),
          children: (child) => input.renderChild(child.id) as ReactElement,
        }),
      );
    },
  },
  tablist: {
    render: (input) => {
      // (Its size · density are the Tabs' — the resolver carries them, `CATALOG_SIZE_PROPAGATION`
      // · `CATALOG_DENSITY_PROPAGATION_OWNER`, the value the Canvas draws.)
      const props = input.node.props;
      return createElement(TabList as ElementType, {
        ...marker(input),
        style: input.style,
        // (The list's accessible name — RAC requires one; the author's `aria-label`.)
        "aria-label":
          input.node.ariaLabel ||
          tabsAncestor(input.root, input.node)?.ariaLabel ||
          "Tabs",
        labelBehavior: props.labelBehavior || "show",
        density: props.density || "regular",
        size: props.size || "M",
        // (The selected Tab's bar is its SelectionIndicator node — the sheet's `::before` bar stays
        // off. The old `showIndicator` prop is gone, 2026-10-09.)
        showIndicator: true,
        items: children(input),
        children: (child: CatalogConsumerNode) => input.renderChild(child.id),
      });
    },
  },
  tabpanels: {
    render: (input) =>
      createElement(
        AriaTabPanels as ElementType,
        { ...marker(input), style: input.style },
        ...renderAll(input),
      ),
  },
  tabpanel: {
    render: (input) => {
      // (Its Tab's key — the pairing `catalogTabsSelection` makes.)
      const tabs = tabsAncestor(input.root, input.node);
      const key = tabs
        ? tabsModel(input.root, tabs).pairs.find(
            (pair) => pair.panel?.id === input.node.id,
          )?.key
        : undefined;
      return createElement(
        TabPanel as ElementType,
        { ...marker(input), style: input.style, id: key ?? input.node.id },
        ...renderAll(input),
      );
    },
  },
  // Codex Round 20 H1: the reference's tree — `TagGroup > Label + TagList > Tag… +
  // Text[description] + Text[errorMessage]` and free content, each child its own node in the
  // author's order (a deleted Label is not drawn again from the `label` prop). Its selection is
  // RAC's (Preview run state — M1); removed tags leave the list (`TagGroupRun`).
  taggroup: {
    // (Its Tags — a Tag's change reaches the group's rows; its selection is its own, ADR-308.)
    watchesChildren: (node, root) =>
      tagGroupTags(root, node).flatMap((tag) => [tag.id, tag.parentId]),
    render: (input) => createElement(TagGroupRun, { input }),
  },
  // The TagList node is the chip box (`div.tag-list-wrapper` — RAC's TagList is `display: contents`)
  // with the TagGroup's `maxRows` (a measuring mirror · Show all).
  taglist: {
    render: (input) => createElement(TagListRun, { input }),
  },
  actionbar: {
    // (A collection's action bar shows its selection — it renders again when that changes.)
    watchesChildren: (node, root) => {
      const parent = root.domInputs.get(node.parentId);
      return parent &&
        catalogActionBarCollectionOf(
          node,
          (id) => root.domInputs.get(id),
          (entry) => catalogTypeName(root, entry),
        )
        ? [parent.id]
        : [];
    },
    render: (input) => {
      const { get, typeOf } = domLookup(input);
      const collection = catalogActionBarCollectionOf(input.node, get, typeOf);
      if (collection) {
        // S2 `renderActionBar`: its count is the collection's selection, its clear button empties it
        //   (the collection's `onSelectionChange` — its rules run).
        const count = catalogDomSelectionCount(input, collection);
        const clear = () => {
          input.setRuntimeProps?.(collection.id, { selectedKeys: [] });
          input.handlersOf?.(collection.id)?.onSelectionChange?.(new Set());
        };
        return catalogStateFrame(
          input.node.id,
          input.node.id,
          {
            selectedCountText: catalogSelectionCountText(
              count,
              input.root.environmentLocale,
            ),
          },
          createElement(
            CatalogLinkedActionBar,
            {
              ...marker(input),
              style: input.style,
              count,
              isEmphasized: input.node.props.isEmphasized === true,
              onClearSelection: clear,
            },
            ...renderAll(input),
          ),
        );
      }
      const rawCount =
        input.runtimeProps?.(input.node.id)?.selectedItemCount ??
        input.node.props.selectedItemCount ??
        0;
      const count = catalogSelectionCountFits(rawCount) ? rawCount : 0;
      if (count === 0) return createElement(Fragment, { key: input.node.id });
      const clear = () => {
        input.handlersOf?.(input.node.id)?.onClearSelection?.();
      };
      return catalogStateFrame(
        input.node.id,
        input.node.id,
        {
          selectedCountText: catalogSelectionCountText(
            count,
            input.root.environmentLocale,
          ),
        },
        createElement(RacSlotScope, {
          context: "ActionBar",
          authored: input.node.props.slot,
          render: (resolution) =>
            createElement(
              ActionBar,
              {
                ...marker(input),
                ...racSlotProps(resolution),
                style: input.style,
                selectedItemCount: count,
                isEmphasized: input.node.props.isEmphasized === true,
                onClearSelection: clear,
              },
              ...renderAll(input),
            ),
        }),
      );
    },
  },
  selectboxgroup: {
    render: (input) => {
      const props = input.node.props;
      const items = children(input).filter(
        (child) => catalogTypeName(input.root, child) === "SelectBox",
      );
      const selected = runtimeState(input, "selectedKeys") as string[] | "all";
      return createElement(RacSlotScope, {
        context: "ListBox",
        authored: props.slot,
        render: (resolution) =>
          createElement(
            AriaListBox as ElementType,
            {
              ...marker(input),
              ...racSlotProps(resolution),
              key: stateKey(input, selectionKey(input.node.id, selected)),
              className: "react-aria-SelectBoxGroup",
              "data-size": "M",
              "data-selection-mode": props.selectionMode || "single",
              style: input.style,
              "aria-label":
                props["aria-label"] ||
                (props["aria-labelledby"] ? undefined : "Options"),
              "aria-labelledby": props["aria-labelledby"],
              "aria-describedby": props["aria-describedby"],
              "aria-details": props["aria-details"],
              autoFocus: props.autoFocus,
              escapeKeyBehavior: props.escapeKeyBehavior,
              layout: "grid",
              // (S2 passes the group's orientation to the ListBox — grid keyboard navigation and the
              //  `data-orientation` its column blocks key on.)
              orientation: props.orientation || "vertical",
              selectionMode: props.selectionMode || "single",
              disallowEmptySelection: bool(props.disallowEmptySelection),
              disabledKeys: selectBoxDisabledKeys(
                props,
                items.map((child) => ({
                  key: resolveStaticItemKey(
                    child.props as Record<string, unknown>,
                    child.id,
                  ),
                  isDisabled: child.props.isDisabled === true,
                })),
              ),
              ...controlled(
                input,
                SELECTED_KEYS,
                selected,
                catalogSelectionValue,
              ),
            },
            ...renderAll(input, items),
          ),
      });
    },
  },
  selectbox: {
    render: (input) =>
      createElement(AriaSelectBoxItem as ElementType, {
        ...marker(input),
        id: resolveStaticItemKey(
          input.node.props as Record<string, unknown>,
          input.node.id,
        ),
        className: "react-aria-SelectBox",
        "data-variant": "default",
        "data-size": "M",
        "data-orientation": input.node.derivedProps?.orientation || "vertical",
        style: input.style,
        textValue: catalogSelectBoxText(input.node, (id) =>
          input.root.domInputs.get(id),
        ),
        "aria-label": input.node.props["aria-label"],
        isDisabled: input.node.props.isDisabled,
        children: catalogStateChildren(input.node.id, () => renderAll(input)),
      }),
  },
  listbox: {
    ownsChild: (child, _parent, root) =>
      !LISTBOX_CHILD_TYPES.has(catalogTypeName(root, child)) &&
      !isEmptyStateChild(child, root),
    render: (input) => {
      const props = input.node.props;
      // A picker's list (ADR-253 Phase 4): RAC's Select · ComboBox own its name, selection and
      // focus (their context), and its sheet reads the picker's size.
      const picker = catalogListPicker(input.root, input.node);
      const inPicker = !!picker;
      // ADR-256 Phase 9: a calendar month · year picker's list — RAC makes the items (the
      // picker's render props); the ListBoxItem node is the template drawn once per item.
      if (picker && isCalendarPicker(input, picker)) {
        const item = children(input).find(
          (child) => catalogTypeName(input.root, child) === "ListBoxItem",
        );
        return createElement(CalendarPickerList, {
          key: input.node.id,
          listProps: {
            "data-catalog-id": input.node.id,
            style: input.style,
            className: "react-aria-ListBox",
            "data-size": str(picker.props.size || "M"),
          },
          itemId: item?.id,
          // (The item's own text — the reference's `{item.formatted}` — or its child nodes.)
          itemText: item
            ? String(
                catalogValueTemplateOf(item)?.props?.children ??
                  item.props.children ??
                  "",
              )
            : "{formatted}",
          renderItemChildren: () =>
            (item?.children ?? []).map((id) => input.renderChild(id)),
        });
      }
      // (RAC's ListBox itself, as the reference's pickers compose it: the shared ListBox's
      // variant marks are the standalone list's.)
      const selected = inPicker
        ? []
        : (runtimeState(input, "selectedKeys") as string[] | "all");
      return createElement(
        (inPicker ? AriaListBox : ListBox) as ElementType,
        inPicker
          ? {
              ...marker(input),
              style: input.style,
              className: "react-aria-ListBox",
              "data-size": str(picker!.props.size || "M"),
              ...catalogEmptyState(input),
            }
          : {
              ...marker(input),
              key: stateKey(input, selectionKey(marker(input).key, selected)),
              style: input.style,
              "aria-label": str(props.label || "List"),
              // (No variant axis — S2 · RAC · v3 have none, 2026-10-12. The shared ListBox's own
              // default "primary" would turn on its old `[data-variant=primary]` sheet.)
              variant: "default",
              orientation: props.orientation || "vertical",
              selectionMode: props.selectionMode ?? "none",
              disallowEmptySelection: bool(props.disallowEmptySelection),
              ...disabledKeysProp(props),
              autoFocus: bool(props.autoFocus),
              // (Its items set Selected — the item's edit surface, 2026-10-13; in a running
              // Preview the selection is controlled — ADR-280.)
              ...controlled(
                input,
                SELECTED_KEYS,
                selected,
                catalogSelectionValue,
              ),
              ...catalogEmptyState(input),
            },
        ...catalogRenderRuns(
          input,
          children(input).filter((child) =>
            LISTBOX_CHILD_TYPES.has(catalogTypeName(input.root, child)),
          ),
          ListBoxLoadMoreItem,
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          ListBoxLoadMoreItem,
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
  gridlist: {
    ownsChild: (child, _parent, root) =>
      !["GridListItem", "GridListSection"].includes(
        catalogTypeName(root, child),
      ) && !isEmptyStateChild(child, root),
    render: (input) => {
      const props = input.node.props;
      const selected = runtimeState(input, "selectedKeys") as string[] | "all";
      const waterfall = catalogWaterfallLayout(input.node);
      return createElement(
        (waterfall ? CatalogWaterfallGrid : GridList) as ElementType,
        {
          ...(waterfall ? { as: GridList } : {}),
          ...marker(input),
          ...hiddenRacProps(input),
          key: stateKey(input, selectionKey(marker(input).key, selected)),
          style: input.style,
          "aria-label": str(props.label || "Grid List"),
          variant: props.variant || "default",
          isQuiet: bool(props.isQuiet),
          // (RAC GridList lays out `stack` · `grid`; a waterfall is a grid whose rows are placed —
          // `CatalogWaterfallGrid`, RAC's `WaterfallLayout` keeps the grid's keyboard model.)
          layout: waterfall ? "grid" : props.layout || "grid",
          selectionMode: props.selectionMode ?? "none",
          selectionStyle: props.selectionStyle || undefined,
          disallowEmptySelection: bool(props.disallowEmptySelection),
          ...disabledKeysProp(props),
          ...controlled(input, SELECTED_KEYS, selected, catalogSelectionValue),
          ...catalogEmptyState(input),
        },
        ...catalogRenderRuns(
          input,
          children(input).filter((child) =>
            ["GridListItem", "GridListSection"].includes(
              catalogTypeName(input.root, child),
            ),
          ),
          GridListLoadMoreItem,
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          GridListLoadMoreItem,
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
  breadcrumbs: {
    ownsChild: (child, _parent, root) =>
      catalogTypeName(root, child) !== "Breadcrumb",
    // S2 `CollapsingCollection` — the crumbs that do not fit go to a folder menu (`BreadcrumbsRun`).
    render: (input) => createElement(BreadcrumbsRun, { input }),
  },
  // A Breadcrumb is S2's (`Breadcrumbs.tsx` `Breadcrumb`, 2026-11-13 — before, ADR-256 Phase 5a's RAC
  // reference `Breadcrumb > Link + ChevronRight` node tree): RAC `Breadcrumb` around its content (the
  // label Text) in a RAC `Link` with the crumb's `href` while not current, in a `div` when current
  // (S2 `currentStyles` — no link), then the separator Icon (the node where S2 draws its chevron —
  // composition keeps it editable; `showWhen` !isCurrent). Its render props (`isCurrent` ·
  // `isDisabled`) are the state frame of the nodes inside. A crumb whose content holds an authored
  // Link draws its children as they are (that Link takes RAC's `LinkContext` — no link in a link).
  // Outside a Breadcrumbs (a Components page sample) RAC needs its collection: a host with no box,
  // and a hidden next crumb that keeps a non-current sample a link.
  breadcrumb: {
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      const separators = list.filter(
        (child) => child.props.slot === "separator",
      );
      const content = list.filter((child) => child.props.slot !== "separator");
      const authoredLink = content.some(
        (child) => catalogTypeName(input.root, child) === "Link",
      );
      const href =
        typeof props.href === "string" && props.href ? props.href : undefined;
      const element = createElement(AriaBreadcrumb as ElementType, {
        ...marker(input),
        id: resolveStaticItemKey(
          props as Record<string, unknown>,
          input.node.id,
        ),
        style: input.style,
        className: "react-aria-Breadcrumb",
        children: authoredLink
          ? catalogStateChildren(input.node.id, () => renderAll(input))
          : (values: Readonly<Record<string, unknown>>) =>
              catalogStateChildren(input.node.id, () => [
                values.isCurrent
                  ? createElement(
                      "div",
                      { key: "current", className: "breadcrumb-current" },
                      ...renderAll(input, content),
                    )
                  : createElement(
                      AriaLink as ElementType,
                      { key: "link", className: "breadcrumb-link", href },
                      ...renderAll(input, content),
                    ),
                ...renderAll(input, separators),
              ])(values),
      });
      const parent = input.root.domInputs.get(input.node.parentId);
      if (parent && catalogTypeName(input.root, parent) === "Breadcrumbs")
        return element;
      return createElement(
        AriaBreadcrumbs as ElementType,
        {
          key: `host:${input.node.id}`,
          "aria-label": "Breadcrumb sample",
          style: { display: "contents" },
        },
        element,
        ...(input.node.displayState !== "current"
          ? [
              createElement(AriaBreadcrumb as ElementType, {
                key: "__orphan-next",
                id: "__orphan-next",
                style: { display: "none" },
              }),
            ]
          : []),
      );
    },
  },
  menu: {
    // ADR-256 후속 4: a Menu node is RAC's `Menu` — the list — wherever it stands: in a
    // MenuTrigger's or a SubmenuTrigger's Popover (the trigger names it and opens it — RAC's
    // `MenuContext` · `PopoverContext`, Phase 5g), or open in an Autocomplete (its filter — RAC's
    // `SelectableCollectionContext`, G0 example 4).
    ownsChild: (child, _parent, root) => !isEmptyStateChild(child, root),
    render: (input) => {
      const props = input.node.props;
      const popover = input.root.domInputs.get(input.node.parentId);
      const trigger = popover && input.root.domInputs.get(popover.parentId);
      const triggered =
        !!popover &&
        !!trigger &&
        catalogTypeName(input.root, popover) === "Popover" &&
        MENU_TRIGGER_TYPES.has(catalogTypeName(input.root, trigger));
      // (In an Autocomplete RAC names the list — its collection props, "Suggestions" localized —
      // and a given name wins over them: no fallback there, G5 example 4.)
      const owner = catalogDomPartParent(input.root, input.node);
      const autocompleted =
        !!owner && catalogTypeName(input.root, owner) === "Autocomplete";
      const selected = runtimeState(input, "selectedKeys") as string[];
      return createElement(
        AriaMenu as ElementType,
        {
          ...hiddenRacProps(input),
          key: input.setRuntimeProps
            ? input.node.id
            : selectionKey(input.node.id, selected),
          "data-catalog-id": input.node.id,
          className: "react-aria-Menu",
          "data-size": props.size || "M",
          style: input.style,
          // (RAC needs a name: in a trigger the trigger's, in an Autocomplete RAC's; open, the
          // author's or "Menu".)
          ...(typeof props["aria-label"] === "string"
            ? { "aria-label": props["aria-label"] }
            : triggered || autocompleted
              ? {}
              : { "aria-label": "Menu" }),
          ...catalogEmptyState(input),
          // (S2 `disabledKeys` · `disallowEmptySelection`, 2026-11-18.)
          ...disabledKeysProp(props),
          ...(props.disallowEmptySelection === true
            ? { disallowEmptySelection: true }
            : {}),
          ...(props.selectionMode && props.selectionMode !== "none"
            ? {
                selectionMode: props.selectionMode,
                // (Its MenuItems set Selected — 2026-10-13; a running Preview controls it.)
                ...controlled(
                  input,
                  SELECTED_KEYS,
                  selected,
                  catalogSelectionValue,
                ),
              }
            : {}),
        },
        ...catalogRenderRuns(
          input,
          children(input).filter((child) =>
            MENU_CHILD_TYPES.has(catalogTypeName(input.root, child)),
          ),
          MenuLoadMoreItem,
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          MenuLoadMoreItem,
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
  tree: {
    // TreeItem children become RAC TreeItems (title/childItems); their other children render.
    // Nested items of a collapsed parent are not rendered (ADR-239 `expandedKeys`).
    // (The Tree draws its items: a rule added on one renders the Tree again — its handlers.)
    watchesChildren: (node, root) => treeItemIds(root, node),
    ownsDescendant: (node, _ancestor, root) => {
      const parent = root.domInputs.get(node.parentId);
      const get = (id: string) => root.domInputs.get(id);
      const typeOf = (entry: CatalogConsumerNode) =>
        catalogTypeName(root, entry);
      return (
        !!parent &&
        typeOf(node) === "TreeItem" &&
        typeOf(parent) === "TreeItem" &&
        !catalogTreeItemExpanded(parent, get, typeOf)
      );
    },
    render: (input) => {
      const props = input.node.props;
      const items = (list: CatalogConsumerNode[]) =>
        treeItemElements(input, list);
      const treeSelected = runtimeState(input, "selectedKeys") as
        string[] | "all";
      // (S2 TreeView `renderActionBar` — its ActionBar child, in S2's wrapper.)
      return catalogWithActionBar(
        input,
        Tree as ElementType,
        {
          ...marker(input),
          ...hiddenRacProps(input),
          key: stateKey(input, selectionKey(marker(input).key, treeSelected)),
          style: input.style,
          "aria-label": str(props["aria-label"] || props.label || "Tree"),
          selectionMode: props.selectionMode ?? "single",
          disallowEmptySelection: bool(props.disallowEmptySelection),
          ...disabledKeysProp(props),
          // RSP `selectionStyle` (checkbox → RAC `toggle`, highlight → `replace`): the shared Tree
          // converts it (`resolveSelectionBehavior`, S2's checkbox when unset).
          selectionStyle: props.selectionStyle,
          // In the Preview the user's expansion is a runtime prop of the record (ADR-250); the
          // declared keys stay in the document. Controlled from the first render (ADR-280).
          ...(input.setRuntimeProps
            ? controlled(
                input,
                EXPANDED_KEYS,
                treeKeys(runtimeState(input, "expandedKeys")) ?? [],
                catalogSelectionValue,
              )
            : {
                expandedKeys: treeKeys(props.expandedKeys),
                defaultExpandedKeys: Array.isArray(props.defaultExpandedKeys)
                  ? props.defaultExpandedKeys
                  : [],
              }),
          // The selection starts from the items set Selected (2026-10-13); a pressed row ·
          // selection checkbox selects it (ADR-256 Phase 5h-2) — the record's runtime value in a
          // running Preview (ADR-280).
          ...controlled(
            input,
            SELECTED_KEYS,
            treeSelected,
            catalogSelectionValue,
          ),
          ...catalogEmptyState(input),
        },
        ...items(
          children(input).filter(
            (child) => catalogTypeName(input.root, child) === "TreeItem",
          ),
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          TreeLoadMoreItem,
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
  treeitem: {
    // A TreeItem outside a Tree (Preview orphan host): one row of a contents-only shared Tree, so
    // the `Tree.css` row (`[data-composition-tree]`) and its chevron apply (4e-11).
    ownsChild: ownsAll,
    render: (input) =>
      createElement(
        Tree as ElementType,
        {
          key: `host:${input.node.id}`,
          "aria-label": "TreeItem sample",
          style: { display: "contents" },
          selectionMode: "none",
        },
        ...treeItemElements(input, [input.node]),
      ),
  },
  // ADR-300 Phase 2 — S2 `SideNavPanel`: its collapse is the record's runtime value in a running
  // Preview (RAC/S2 `onCollapsedChange`); the panel draws its children (the SideNav · the collapse
  // Button) in its context.
  sidenavpanel: {
    render: (input) => {
      const { key, ...marked } = marker(input);
      const attributes = { ...marked, ...chrome(input, "SideNavPanel") };
      // (Lazy — Decision 7: its own box, empty, until the chunk is there.)
      return catalogSideNavLazy(
        key,
        createElement("div", { ...attributes, style: input.style }),
        ({ CatalogSideNavPanel }) =>
          createElement(CatalogSideNavPanel, {
            attributes,
            style: input.style,
            label: opt(input.node.props["aria-label"]),
            isCollapsed: runtimeState(input, "isCollapsed") === true,
            ...(input.setRuntimeProps
              ? {
                  setCollapsed: (next: boolean) =>
                    input.setRuntimeProps!(input.node.id, {
                      isCollapsed: next,
                    }),
                }
              : {}),
            children: renderAll(input),
          }),
      );
    },
  },
  // ADR-300 Phase 2 — S2 `SideNav` = RAC `NavigationTree`: its items · sections are drawn here (RAC
  // collection elements), their own nodes (the row content · the header) by the DOM pass. A closed
  // item's child items are not rendered (RAC), nor in a collapsed panel (Decision 4).
  sidenav: {
    watchesChildren: (node, root) => sideNavPartIds(root, node),
    ownsDescendant: (node, _ancestor, root) => {
      const parent = root.domInputs.get(node.parentId);
      const get = (id: string) => root.domInputs.get(id);
      const typeOf = (entry: CatalogConsumerNode) =>
        catalogTypeName(root, entry);
      return (
        !!parent &&
        typeOf(node) === "SideNavItem" &&
        typeOf(parent) === "SideNavItem" &&
        !catalogSideNavItemExpanded(parent, get, typeOf)
      );
    },
    render: (input) => {
      const props = input.node.props;
      const { key, ...marked } = marker(input);
      const attributes = { ...marked, ...chrome(input, "SideNav") };
      const get = (id: string) => input.root.domInputs.get(id);
      const typeOf = (entry: CatalogConsumerNode) =>
        catalogTypeName(input.root, entry);
      return catalogSideNavLazy(
        key,
        createElement("div", { ...attributes, style: input.style }),
        ({ CatalogSideNav }) =>
          createElement(CatalogSideNav, {
            attributes,
            style: input.style,
            label: str(props["aria-label"] || "Navigation"),
            selectedRoute: opt(props.selectedRoute),
            // (S2 `disabledKeys` — RAC NavigationTree's, 2026-11-18.)
            ...disabledKeysProp(props),
            expandedKeys: treeKeys(runtimeState(input, "expandedKeys")),
            ...(input.setRuntimeProps
              ? {
                  setExpandedKeys: (keys: string[]) =>
                    input.setRuntimeProps!(input.node.id, {
                      expandedKeys: keys,
                    }),
                }
              : {}),
            collapsedByDocument: catalogSideNavCollapsed(
              input.node,
              get,
              typeOf,
            ),
            entries: sideNavEntries(input, children(input)),
          }),
      );
    },
  },
  // S2 체크리스트 §4.1 (2026-11-22): RAC FileTrigger around its own children — the origin's S2
  //   Button (`FileTrigger > Button`); it draws nothing of its own.
  filetrigger: {
    render: (input) => {
      const props = input.node.props;
      return markerWrap(
        input,
        createElement(
          FileTriggerIntake as ElementType,
          {
            allowsMultiple: bool(props.allowsMultiple),
            acceptDirectory: bool(props.acceptDirectory),
            defaultCamera: props.defaultCamera,
            acceptedFileTypes: fileTypes(props.acceptedFileTypes),
          },
          ...renderAll(input),
        ),
      );
    },
  },
  fileupload: {
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      const isInput = (child: CatalogConsumerNode) =>
        FILE_UPLOAD_INPUT_CHILD_TYPES.has(catalogTypeName(input.root, child));
      return createElement(FileUpload as ElementType, {
        ...marker(input),
        style: input.style,
        endpoint: props.endpoint,
        chunkSize: props.chunkSize,
        parallelUploads: props.parallelUploads,
        maxFileSize: props.maxFileSize,
        autoProceed: props.autoProceed,
        retryDelays: Array.isArray(props.retryDelays)
          ? props.retryDelays
          : undefined,
        showPreview: props.showPreview,
        isDisabled: bool(props.isDisabled),
        variant: props.variant,
        size: props.size,
        inputSurface: renderAll(input, list.filter(isInput)),
        sampleRows: renderAll(
          input,
          list.filter((child) => !isInput(child)),
        ),
      });
    },
  },
  textfield: nodeTreeField(AriaTextField, "TextField", (props) => ({
    ...inputHints(props),
    defaultValue: str(props.value),
    maxLength: num(props.maxLength),
    minLength: num(props.minLength),
    pattern: opt(props.pattern),
  })),
  textarea: nodeTreeField(AriaTextField, "TextField", (props) => ({
    ...inputHints(props),
    defaultValue: str(props.value),
    maxLength: num(props.maxLength),
    minLength: num(props.minLength),
  })),
  // S2: no value is an empty input (RAC `NaN`) that shows the placeholder — not 0.
  numberfield: nodeTreeField(AriaNumberField, "NumberField", (props) => ({
    defaultValue: catalogNumberFieldValue(props.value),
    minValue: num(props.minValue),
    maxValue: num(props.maxValue),
    step: num(props.step),
    formatOptions: catalogNumberFormatOptions(props.formatOptions),
    locale: opt(props.locale),
    isWheelDisabled: bool(props.isWheelDisabled),
  })),
  // ADR-256 Phase 6c: the reference's tree — `Select > Label + Button(SelectValue + Icon) +
  // Text[description] + FieldError + Popover > ListBox`, each part in RAC's Select context (its
  // Popover takes the Select's trigger and place — `PopoverContext`). Without a visible label the
  // Select is named by its placeholder (RAC needs a label or an `aria-label`).
  select: calendarPickerSelect(
    nodeTreeField(
      AriaSelect,
      "Select",
      (props) => ({
        placeholder: opt(props.placeholder),
        // Single (RAC's default) or Multiple — its ListBox and SelectValue follow RAC's state.
        selectionMode:
          props.selectionMode === "multiple" ? "multiple" : undefined,
        ...disabledKeysProp(props),
        "aria-label": str(props.label).trim()
          ? undefined
          : (opt(props.placeholder) ?? "Select an option"),
      }),
      undefined,
      undefined,
      undefined,
      // (A calendar month · year picker's Select takes its value from the calendar — RAC's.)
      (input) =>
        isCalendarPicker(input, input.node)
          ? {}
          : input.node.props.catalogGanttScale === true && input.setRuntimeProps
            ? // (ADR-334 — a Gantt's scale Select: its value is the Gantt's `SelectContext`; its own
              //  controlled value would win over it.)
              openState(input)
            : {
                // (RAC 1.22 Select's selection is `value` · `onChange` — S2 Picker's; the deprecated
                // `selectedKey` is single only, RAC ignores it with `selectionMode: "multiple"`.)
                ...controlled(
                  input,
                  VALUE,
                  catalogSelectValue(
                    runtimeState(input, "value"),
                    input.node.props.selectionMode === "multiple",
                  ),
                ),
                ...openState(input),
              },
    ),
  ),
  // ADR-256 Phase 6d: the reference's tree — `ComboBox > Label + Group(Input + Button) +
  // Text[description] + FieldError + Popover > ListBox`, each part in RAC's ComboBox context (its
  // Popover takes the Group as trigger and its place — `PopoverContext`). Without a visible label
  // the ComboBox is named by its placeholder (RAC needs a label or an `aria-label`).
  combobox: nodeTreeField(
    CatalogComboBox,
    "ComboBox",
    (props) => ({
      isOpen: props.isOpen,
      defaultOpen: props.defaultOpen,
      allowsCustomValue: bool(props.allowsCustomValue),
      menuTrigger: opt(props.menuTrigger),
      // RAC `defaultFilter` as data (S2 체크리스트 부록 D.3 2단계) — `CatalogComboBox` makes the
      // function (`useFilter`); a server-filtered list's keeps every item (`serverFiltered`).
      filterMode:
        props.defaultFilter === "startsWith" ? "startsWith" : undefined,
      ...disabledKeysProp(props),
      "aria-label": str(props.label).trim()
        ? undefined
        : (opt(props.placeholder) ?? "Select an option"),
    }),
    undefined,
    undefined,
    undefined,
    // (A running Preview: its selection and input text controlled — ADR-280. A server-filtered
    // ComboBox — its endpoint reads `{{ filterText }}` — loads with the text, the reference's
    // `inputValue={list.filterText} onInputChange={list.setFilterText}`: the list does not filter
    // again. With both controlled, RAC leaves the input text to the selection's writer —
    // `CatalogComboBox`.)
    (input) =>
      input.setRuntimeProps
        ? {
            ...openState(input),
            onSelectionText: (patch: Record<string, unknown>) =>
              input.setRuntimeProps!(input.node.id, patch),
            ...controlled(
              input,
              SELECTED_KEY,
              runtimeState(input, "selectedKey") ?? null,
            ),
            ...serverFiltered(
              input,
              controlled(
                input,
                INPUT_VALUE,
                str(runtimeState(input, "inputValue")),
              ),
            ),
          }
        : controlled(
            input,
            SELECTED_KEY,
            runtimeState(input, "selectedKey") ?? null,
          ),
  ),
  // ADR-256 Phase 6e: the reference's tree — `DatePicker > Label + Group(DateInput + Button) +
  // Text[description] + FieldError + Popover > Calendar` (a DateRangePicker's pair of DateInputs and
  // RangeCalendar), each part in RAC's picker context (its Popover takes the Group as trigger and its
  // place — `PopoverContext`; its calendar the value · `pageBehavior` — `CalendarContext`).
  datepicker: nodeTreeField(
    AriaDatePicker,
    "DatePicker",
    (props) => ({
      ...datePickerProps(props),
      // (ADR-309 Decision 1 — the start value: `value`, else `defaultValue`, at the granularity.)
      defaultValue:
        dateValue(catalogDateStartValue(props), props.granularity) ?? null,
      hourCycle: num(props.hourCycle),
      "aria-label": str(props.label).trim() ? undefined : "Date Picker",
    }),
    (props) => [props.locale, props.calendarSystem],
    undefined,
    dateToOverride,
    openState,
  ),
  daterangepicker: nodeTreeField(
    AriaDateRangePicker,
    "DateRangePicker",
    (props) => ({
      ...datePickerProps(props),
      defaultValue: dateRangeValue(
        catalogDateStartValue(props),
        props.granularity,
      ),
      hourCycle: num(props.hourCycle),
      allowsNonContiguousRanges: bool(props.allowsNonContiguousRanges),
      startName: opt(props.startName),
      endName: opt(props.endName),
      "aria-label": str(props.label).trim() ? undefined : "Date Range",
    }),
    (props) => [props.locale, props.calendarSystem],
    undefined,
    dateRangeToOverride,
    openState,
  ),
  searchfield: nodeTreeField(AriaSearchField, "SearchField", (props) => ({
    ...inputHints(props),
    // S2 `type` — RAC's SearchField gives it to its input (unset = `search`).
    type: opt(props.type),
    defaultValue: str(props.value),
    maxLength: num(props.maxLength),
    minLength: num(props.minLength),
    pattern: opt(props.pattern),
    // (Its name with no visible label — an Autocomplete's search, S2 `aria-label`; RAC gives it to
    //  its input.)
    "aria-label": opt(props["aria-label"]),
  })),
  datefield: nodeTreeField(
    AriaDateField,
    "DateField",
    (props) => ({
      defaultValue:
        dateValue(catalogDateStartValue(props), props.granularity) ?? null,
      hideTimeZone: props.hideTimeZone === true,
      shouldForceLeadingZeros: props.shouldForceLeadingZeros !== false,
      minValue: dateValue(props.minValue),
      maxValue: dateValue(props.maxValue),
      // S2 `isDateUnavailable` from data — an unavailable date typed in is invalid (RAC).
      isDateUnavailable: catalogUnavailableDateTest(props),
      // No value of its own: the empty segments (RAC · RSP — the Canvas draws the same).
      placeholderValue: placeholderDate(
        props.placeholderValue,
        props.granularity,
      ),
      granularity: ["day", "hour", "minute", "second"].includes(
        String(props.granularity),
      )
        ? props.granularity
        : "day",
      hourCycle: num(props.hourCycle),
    }),
    (props) => [props.locale, props.calendarSystem],
    undefined,
    dateToOverride,
  ),
  timefield: pickerTimeField(
    nodeTreeField(
      AriaTimeField,
      "TimeField",
      (props, input) => {
        // (A picker's time field — S2 `CalendarPopover`'s TimeField, 2026-11-18: the picker's time
        //  granularity, hour cycle, time zone and time bounds; its value the picker's state's —
        //  `PickerTimeFieldValue`.)
        const picker = input && pickerTimeFieldOf(input)?.picker;
        if (picker) {
          const own = picker.props;
          const timeBound = (value: unknown) =>
            typeof value === "string" && value.includes("T")
              ? timeValue(value)
              : undefined;
          return {
            hourCycle: num(own.hourCycle),
            placeholderValue: timeBound(own.placeholderValue),
            minValue: timeBound(own.minValue),
            maxValue: timeBound(own.maxValue),
            hideTimeZone: own.hideTimeZone === true,
            shouldForceLeadingZeros: own.shouldForceLeadingZeros !== false,
            granularity: catalogPickerTimeGranularity(picker) ?? "minute",
          };
        }
        return {
          defaultValue: timeValue(catalogDateStartValue(props)) ?? null,
          hourCycle: num(props.hourCycle) ?? 24,
          placeholderValue: timeValue(props.placeholderValue),
          minValue: timeValue(props.minValue),
          maxValue: timeValue(props.maxValue),
          hideTimeZone: props.hideTimeZone === true,
          shouldForceLeadingZeros: props.shouldForceLeadingZeros !== false,
          granularity: ["hour", "minute", "second"].includes(
            String(props.granularity),
          )
            ? props.granularity
            : "minute",
        };
      },
      (props) => [props.locale],
      undefined,
      dateToOverride,
    ),
  ),
  colorfield: nodeTreeField(
    AriaColorField,
    "ColorField",
    (props) => ({
      // (A running Preview's `value` — a rule's write, the user's edit — over the authored one.)
      defaultValue: opt(props.value ?? props.defaultValue),
      channel: props.channel,
      colorSpace: props.colorSpace,
      isWheelDisabled: bool(props.isWheelDisabled),
    }),
    undefined,
    "start",
    (next) =>
      next && typeof (next as { toString?: unknown }).toString === "function"
        ? (next as { toString(format: string): string }).toString("hex")
        : "",
  ),
  // ADR-256 Phase 7c: the Slider is RAC's, its children in order — the reference `Label` +
  // `SliderOutput` + `SliderTrack > SliderFill + SliderThumb`, and anything the author put in.
  slider: {
    render: (input) => {
      const props = input.node.props;
      const { min, max } = catalogSliderRange(input.node);
      const value = runtimeState(input, "value");
      return withI18n(
        createElement(RacSlotScope, {
          context: "Slider",
          authored: props.slot,
          render: (resolution) =>
            createElement(AriaSlider as ElementType, {
              ...marker(input),
              ...racSlotProps(resolution),
              // (A static render's value is RAC's run state — `defaultValue`; a document edit of the
              // value starts it again. A running Preview's is controlled — ADR-280.)
              key: stateKey(input, `${input.node.id}:${value}`),
              style: input.style,
              className: "react-aria-Slider",
              "data-size": str(props.size) || "M",
              "data-label-position": str(props.labelPosition) || "top",
              // (S2 start · end — start is the sheet's default, so only end is an attribute.)
              "data-label-align":
                props.labelAlign === "end" ? "end" : undefined,
              "data-emphasized": bool(props.isEmphasized) || undefined,
              ...controlled(input, VALUE, value),
              minValue: min,
              maxValue: max,
              step: num(props.step) ?? 1,
              formatOptions: catalogNumberFormatOptions(props.formatOptions),
              isDisabled: props.isDisabled === true ? true : undefined,
              "aria-labelledby": props["aria-labelledby"],
              "aria-describedby": props["aria-describedby"],
              "aria-details": props["aria-details"],
              // (No visible label: RAC needs a name — the type's own.)
              "aria-label":
                props["aria-label"] ??
                (props["aria-labelledby"] || str(props.label).trim()
                  ? undefined
                  : "Slider"),
              children: catalogStateChildren(input.node.id, () =>
                renderAll(input),
              ),
            }),
        }),
        props.locale,
      );
    },
  },
  rangeslider: {
    render: (input) => {
      const props = input.node.props;
      const { min, max } = catalogSliderRange(input.node);
      const range = catalogRangeValue(
        runtimeState(input, "value"),
        min,
        max,
        Number(props.step ?? 1),
      );
      const value = range;
      return withI18n(
        createElement(RacSlotScope, {
          context: "Slider",
          authored: props.slot,
          render: (resolution) =>
            createElement(CatalogRangeSlider as ElementType, {
              ...marker(input),
              ...racSlotProps(resolution),
              // (A static render's value is RAC's run state — `defaultValue`; a document edit of the
              // value starts it again. A running Preview's is controlled — ADR-280.)
              key: stateKey(input, `${input.node.id}:${value}`),
              style: input.style,
              className: "react-aria-Slider react-aria-RangeSlider",
              startName: props.startName,
              endName: props.endName,
              form: props.form,
              size: props.size,
              labelPosition: props.labelPosition,
              labelAlign: props.labelAlign,
              trackStyle: props.trackStyle,
              thumbStyle: props.thumbStyle,
              isEmphasized: props.isEmphasized,
              "data-size": str(props.size) || "M",
              "data-label-position": str(props.labelPosition) || "top",
              // (S2 start · end — start is the sheet's default, so only end is an attribute.)
              "data-label-align":
                props.labelAlign === "end" ? "end" : undefined,
              "data-emphasized": bool(props.isEmphasized) || undefined,
              ...controlled(input, VALUE, value),
              minValue: min,
              maxValue: max,
              step: num(props.step) ?? 1,
              formatOptions: catalogNumberFormatOptions(props.formatOptions),
              isDisabled: props.isDisabled === true ? true : undefined,
              "aria-labelledby": props["aria-labelledby"],
              "aria-describedby": props["aria-describedby"],
              "aria-details": props["aria-details"],
              // (No visible label: RAC needs a name — the type's own.)
              "aria-label": props["aria-label"],
              label: str(props.label),
              children: catalogStateChildren(input.node.id, () =>
                renderAll(input),
              ),
            }),
        }),
        props.locale,
      );
    },
  },
  // ADR-256 Phase 7a: the ProgressBar is RAC's, its children in order — the reference `Label` +
  // value text (`{valueText}`) + track > fill (`width: {percentage}%`), and anything the author put
  // in. Its render props are the state frame the bound parts read (Decision 12 — `stateFrames.tsx`).
  progressbar: {
    render: (input) => {
      const props = input.node.props;
      const staticColor = catalogEffectiveStaticColor(input.node);
      return withI18n(
        createElement(AriaProgressBar as ElementType, {
          ...marker(input),
          style: input.style,
          className: "react-aria-ProgressBar",
          "data-variant": str(props.variant) || "default",
          "data-size": str(props.size) || "M",
          "data-label-position": str(props.labelPosition) || "top",
          "data-indeterminate": bool(props.isIndeterminate)
            ? "true"
            : undefined,
          "data-static-color":
            staticColor === "white" || staticColor === "black"
              ? staticColor
              : undefined,
          value: num(props.value) ?? 0,
          minValue: num(props.minValue) ?? 0,
          maxValue: num(props.maxValue) ?? 100,
          isIndeterminate: bool(props.isIndeterminate),
          valueLabel: opt(props.valueLabel),
          formatOptions: catalogNumberFormatOptions(props.formatOptions),
          // (No visible label: RAC needs a name — the type's own.)
          "aria-label": str(props.label).trim() ? undefined : "Progress",
          children: catalogStateChildren(input.node.id, () => renderAll(input)),
        }),
        props.locale,
      );
    },
  },
  // ADR-256 Phase 7b: the Meter is RAC's, its children in order — `Label` + value text
  // (`{valueText}`) + track > fill (`width: {percentage}%`) and anything the author put in; its
  // render props are the frame the bound parts read (Decision 12).
  meter: {
    render: (input) => {
      const props = input.node.props;
      const staticColor = catalogEffectiveStaticColor(input.node);
      return withI18n(
        createElement(AriaMeter as ElementType, {
          ...marker(input),
          style: input.style,
          className: "react-aria-Meter",
          "data-variant": str(props.variant) || "informative",
          "data-size": str(props.size) || "M",
          "data-label-position": str(props.labelPosition) || "top",
          "data-static-color":
            staticColor === "white" || staticColor === "black"
              ? staticColor
              : undefined,
          value: num(props.value) ?? 0,
          minValue: num(props.minValue) ?? 0,
          maxValue: num(props.maxValue) ?? 100,
          valueLabel: opt(props.valueLabel),
          formatOptions: catalogNumberFormatOptions(props.formatOptions),
          // (No visible label: RAC needs a name — the type's own.)
          "aria-label": str(props.label).trim() ? undefined : "Meter",
          children: catalogStateChildren(input.node.id, () => renderAll(input)),
        }),
        props.locale,
      );
    },
  },
  // ADR-256 Phase 3: the Switch is RAC `SwitchField` — its children in order (the SwitchButton, a
  // Description, a FieldError, anything the author put in).
  switch: {
    watchesChildren: (node, root) => catalogDomValidationWatched(node, root),
    render: (input) => {
      const props = input.node.props;
      return createElement(AriaSwitchField as ElementType, {
        ...marker(input),
        key: stateKey(input, `${input.node.id}:${bool(props.isSelected)}`),
        style: input.style,
        className: "react-aria-Switch",
        "data-size": str(props.size) || "M",
        // (S2 `isEmphasized` — the rule's emphasized variant, which the Canvas paints.)
        "data-emphasized": bool(props.isEmphasized) || undefined,
        ...controlled(
          input,
          IS_SELECTED,
          bool(runtimeState(input, "isSelected")),
        ),
        isDisabled: bool(props.isDisabled),
        isReadOnly: bool(props.isReadOnly),
        isRequired: bool(props.isRequired),
        isInvalid: authoredInvalid(props),
        validate: catalogDomFieldValidate(input),
        name: opt(props.name),
        value: opt(props.value),
        autoFocus: bool(props.autoFocus),
        // (Its render props are the state frame of the `showWhen` nodes inside — Decision 7.)
        children: catalogStateChildren(input.node.id, () => renderAll(input)),
      });
    },
  },
  // ADR-256 Phase 3: the Radio is RAC `RadioField` — its children in order (the RadioButton, a
  // Description, anything the author put in). Outside a RadioGroup it needs RAC's group state: a
  // host group with no box of its own (`display: contents` — the old `hostOrphanRadio`).
  radio: {
    render: (input) => {
      const props = input.node.props;
      const element = createElement(AriaRadioField as ElementType, {
        ...marker(input),
        style: input.style,
        className: "react-aria-Radio",
        "data-size": str(props.size) || "M",
        "data-variant": str(props.variant) || "default",
        // (S2 context — the group's `isEmphasized`, which the resolver put on this record.)
        "data-emphasized": bool(props.isEmphasized) || undefined,
        value: str(props.value),
        isDisabled: bool(props.isDisabled),
        autoFocus: bool(props.autoFocus),
        // (Its render props are the state frame of the `showWhen` nodes inside — Decision 7.)
        children: catalogStateChildren(input.node.id, () => renderAll(input)),
      });
      for (
        let parent = input.root.domInputs.get(input.node.parentId);
        parent;
        parent = input.root.domInputs.get(parent.parentId)
      )
        if (catalogTypeName(input.root, parent) === "RadioGroup")
          return element;
      return createElement(
        AriaRadioGroup,
        {
          key: `host:${input.node.id}`,
          "aria-label": "Radio sample",
          value: props.isSelected === true ? str(props.value) : null,
          style: { display: "contents" },
        },
        element,
      );
    },
  },
  // ADR-256 Phase 3: the Radio's RAC `RadioButton` (the `label`) — its children in order; the
  // RadioIndicator node's place is the ring (`div.indicator` — `Radio.css`, the reference's).
  radiobutton: toggleButton(AriaRadioButton, "react-aria-RadioButton", {
    RadioIndicator: (key) =>
      createElement("div", { key, className: "indicator" }),
  }),
  // ADR-256 Phase 3: the Switch's RAC `SwitchButton` (the `label`) — its children in order; the
  // SwitchIndicator node's place is the track (`div.indicator` — `Switch.css`).
  switchbutton: toggleButton(AriaSwitchButton, "react-aria-SwitchButton", {
    SwitchIndicator: (key) =>
      createElement("div", { key, className: "indicator" }),
  }),
  // ADR-256 Phase 3: the Checkbox is RAC `CheckboxField` — its children in order (the CheckboxButton,
  // a Description, a FieldError, anything the author put in). In a CheckboxGroup it is one of the
  // group's values (its `value`, else its record id — the group's `defaultValue`). Phase 5f: its authored slot
  // connects it to the RAC context it renders in — a collection item's `selection` gives it the
  // item's selection (state · name · handler), so its own state props stay out (RAC merges the
  // element's props over the context's).
  checkbox: {
    render: (input) => {
      if (
        catalogSelectionCheckboxHidden(
          input.node,
          (id) => input.root.domInputs.get(id),
          input.root.typeOf,
        )
      )
        return createElement(Fragment, { key: input.node.id });
      const props = input.node.props;
      const pickerItem = catalogPickerSelectionItem(
        input.node,
        domGet(input.root),
        input.root.typeOf,
      );
      // ListBox 옵션은 선택을 소유한다. 실제 Checkbox 노드의 시각 자식만
      // 배치하고 중첩 input이나 독립적인 포커스 대상을 만들지 않는다.
      if (pickerItem)
        return createElement(CatalogPickerSelectionSlot, {
          children: catalogValueGate(
            input.node.id,
            { isSelected: pickerItem.id, isDisabled: pickerItem.id },
            (read) => {
              const state = {
                isSelected: read("isSelected").value === true,
                isDisabled: read("isDisabled").value === true,
                isIndeterminate: false,
              };
              return catalogStateFrame(
                input.node.id,
                input.node.id,
                state,
                createElement(
                  "span",
                  {
                    ...marker(input),
                    slot: "selection",
                    "aria-hidden": true,
                    className: "react-aria-Checkbox",
                    "data-size": str(props.size) || "M",
                    "data-selected": state.isSelected || undefined,
                    "data-disabled": state.isDisabled || undefined,
                    style: { ...input.style, pointerEvents: "none" },
                  },
                  ...renderAll(input),
                ),
              );
            },
          ),
        });
      const inGroup = !!domToggleGroupOf(input.root, input.node);
      const field = !inGroup && input.fieldOf?.(input.node);
      return createElement(RacSlotScope, {
        // A static render: RAC holds the selection and an authored change of the default starts the
        // element over (2026-10-09). A running Preview: controlled — ADR-280.
        key: stateKey(input, `${input.node.id}:${bool(props.isSelected)}`),
        context: "Checkbox",
        authored: props.slot,
        render: (resolution) =>
          createElement(AriaCheckboxField as ElementType, {
            "data-catalog-id": input.node.id,
            ...racSlotProps(resolution),
            style: input.style,
            className: "react-aria-Checkbox",
            "data-size": str(props.size) || "M",
            // (S2 `isEmphasized` — the rule's emphasized variant, which the Canvas paints.)
            "data-emphasized": bool(props.isEmphasized) || undefined,
            ...(resolution.kind === "named"
              ? {}
              : {
                  ...(inGroup
                    ? // (RAC's grouped item: its value is its key and form value, `props.name ||
                      // group's` — S2 passes both.)
                      {
                        value: groupItemValue(input.node),
                        name: opt(props.name),
                      }
                    : {
                        ...controlled(
                          input,
                          IS_SELECTED,
                          bool(runtimeState(input, "isSelected")),
                        ),
                        name: opt(props.name),
                        value: opt(props.value),
                        // (A grouped item has none — the group validates, as RAC's does.)
                        validate: catalogDomFieldValidate(input),
                      }),
                  isIndeterminate: bool(props.isIndeterminate),
                  isDisabled: bool(props.isDisabled),
                }),
            isInvalid: bool(props.isInvalid),
            isReadOnly: bool(props.isReadOnly),
            // (In a group RAC reads the item's `isRequired ?? group's` — an unset item's is the
            // group's, so a `false` here would cut the group's Required off.)
            isRequired: inGroup
              ? bool(props.isRequired) || undefined
              : bool(props.isRequired),
            autoFocus: bool(props.autoFocus),
            ...(field && {
              defaultSelected: undefined,
              isSelected: !!field.value,
              onChange: field.onChange,
              isReadOnly: !!(props.isReadOnly || field.isReadOnly),
              isDisabled: !!(props.isDisabled || field.isDisabled),
            }),
            // (Its render props are the state frame of the `showWhen` nodes inside — Decision 7.)
            children: catalogStateChildren(input.node.id, () =>
              renderAll(input),
            ),
          }),
      });
    },
  },
  // ADR-256 Phase 3: the Checkbox's RAC `CheckboxButton` (the `label`) — its children in order; the
  // CheckboxIndicator node's place is the indicator box, drawn by RAC's state (a part its owner
  // draws: the node has no element of its own).
  checkboxbutton: toggleButton(
    AriaCheckboxButton,
    "react-aria-CheckboxButton",
    {
      CheckboxIndicator: (key, { isSelected, isIndeterminate }) =>
        createElement(CheckboxIndicatorBox, {
          key,
          isSelected,
          isIndeterminate: isIndeterminate === true,
        }),
    },
  ),

  // ADR-256 Phase 3: a CheckboxGroup is RAC `CheckboxGroup` — its children in order (the Label, the
  // items wrapper, a Description, a FieldError, anything the author put in). Its value is the
  // selected items' values (each item is a `CheckboxField` with its `value`, else its record id —
  // `checkbox`).
  checkboxgroup: {
    // (Its items — through any element between: Codex Round 20 H2 — give its RAC children; its value
    //  is its own, ADR-308.)
    watchesChildren: (node, root) => [
      ...groupWatched(node, root, "Checkbox"),
      ...catalogDomValidationWatched(node, root),
    ],
    render: (input) => {
      const props = input.node.props;
      // (A `value` that reads a variable (「검색 추가」 — ADR-284 Phase 6) is that variable's value:
      //  `null` until something writes it, RAC's empty group.)
      const value = runtimeState(input, "value");
      const selected = Array.isArray(value) ? value.map(String) : [];
      const size = str(props.size) || "M";
      return createElement(
        AriaCheckboxGroup as ElementType,
        {
          ...marker(input),
          key: stateKey(input, `${input.node.id}:${selected.join(",")}`),
          style: input.style,
          className: "react-aria-CheckboxGroup",
          "data-orientation": str(props.orientation) || "vertical",
          "data-checkbox-size": size,
          "data-size": size,
          "data-label-position": str(props.labelPosition) || "top",
          // (S2 start · end — start is the sheet's default, so only end is an attribute.)
          "data-label-align": props.labelAlign === "end" ? "end" : undefined,
          ...controlled(input, VALUE, selected),
          isDisabled: bool(props.isDisabled),
          isInvalid: authoredInvalid(props),
          validate: catalogDomFieldValidate(input),
          isReadOnly: bool(props.isReadOnly),
          isRequired: bool(props.isRequired),
          name: opt(props.name),
        },
        ...renderAll(input),
      );
    },
  },
  // ADR-251 · ADR-256 Phase 3: a group's items wrapper is the reference's `div.checkbox-items` /
  // `div.radio-items` (outside RAC's structure, no role) — its children in order, with its node's
  // marker. Its box is the group rule's (`orientation` block); what the author writes on it (the
  // Styles panel edits it — padding · gap) goes inline over that, as the Canvas lays it (2026-11-13
  // 전수 감사: the DOM dropped it while the Canvas drew it).
  checkboxitems: {
    render: (input) =>
      createElement(
        "div",
        { ...marker(input), className: "checkbox-items", style: input.style },
        ...renderAll(input),
      ),
  },
  radioitems: {
    render: (input) =>
      createElement(
        "div",
        { ...marker(input), className: "radio-items", style: input.style },
        ...renderAll(input),
      ),
  },
  // ADR-256 Phase 3: a RadioGroup is RAC `RadioGroup` — its children in order. Its value is the
  // first selected item's (each item is a `RadioField` with its `value` — `radio`), else its own.
  radiogroup: {
    watchesChildren: (node, root) => [
      ...groupWatched(node, root, "Radio"),
      ...catalogDomValidationWatched(node, root),
    ],
    render: (input) => {
      const props = input.node.props;
      const value = str(runtimeState(input, "value"));
      const size = str(props.size) || "M";
      return createElement(
        AriaRadioGroup as ElementType,
        {
          ...marker(input),
          key: stateKey(input, `${input.node.id}:${value}`),
          style: input.style,
          className: "react-aria-RadioGroup",
          "data-radio-size": size,
          "data-size": size,
          "data-label-position": str(props.labelPosition) || "top",
          // (S2 start · end — start is the sheet's default, so only end is an attribute.)
          "data-label-align": props.labelAlign === "end" ? "end" : undefined,
          // (No value is `null` — RAC reads `""` as a chosen value and takes every Radio out of
          // the Tab order; ADR-256 후속 7.)
          ...controlled(input, VALUE, value || null),
          orientation: str(props.orientation) || "vertical",
          isDisabled: bool(props.isDisabled),
          isInvalid: authoredInvalid(props),
          validate: catalogDomFieldValidate(input),
          isReadOnly: bool(props.isReadOnly),
          isRequired: bool(props.isRequired),
          name: opt(props.name),
        },
        ...renderAll(input),
      );
    },
  },
  togglebutton: {
    render: (input) => {
      const props = input.node.props;
      // (An element between keeps it in the group's RAC context.)
      const inGroup = !!domToggleGroupOf(input.root, input.node);
      // Outside a group its selection is its own (RAC state): tracked so the `showWhen` nodes inside
      // read it (ADR-256 Decision 7 — the shared ToggleButton draws children, not RAC's function).
      if (!inGroup)
        return createElement(SelfToggleButton, {
          key: stateKey(input, `${input.node.id}:${bool(props.isSelected)}`),
          ownerId: input.node.id,
          defaultSelected: bool(props.isSelected),
          // (A running Preview: controlled by the record's runtime value — ADR-280.)
          ...(input.setRuntimeProps
            ? {
                selected: bool(runtimeState(input, "isSelected")),
                onSelectedChange: (next: boolean) =>
                  input.setRuntimeProps!(input.node.id, { isSelected: next }),
              }
            : {}),
          isDisabled: bool(props.isDisabled),
          render: (selection: Record<string, unknown>) =>
            createElement(
              ToggleButton as ElementType,
              {
                ...marker(input),
                id: input.node.id,
                style: input.style,
                ...selection,
                isDisabled: bool(props.isDisabled),
                autoFocus: bool(props.autoFocus),
                isEmphasized: bool(props.isEmphasized),
                isQuiet: bool(props.isQuiet),
                staticColor: catalogEffectiveStaticColor(input.node),
                size: props.size || "M",
              },
              typeof props.children === "string" ? props.children : null,
              ...renderAll(input),
            ),
        });
      // (ADR-308 R9 — its RAC key is its `id` (`catalogItemKey`), the key the group's selection
      // names; the state frame keeps the record as its identifier.)
      const itemKey = catalogItemKey(input.node, groupTypeOf(input.root));
      return createElement(GroupToggleFrame, {
        ownerId: input.node.id,
        itemKey,
        isDisabled: bool(props.isDisabled),
        children: createElement(
          ToggleButton as ElementType,
          {
            ...marker(input),
            id: itemKey,
            style: input.style,
            isDisabled: bool(props.isDisabled),
            autoFocus: bool(props.autoFocus),
            isEmphasized: bool(props.isEmphasized),
            isQuiet: bool(props.isQuiet),
            staticColor: catalogEffectiveStaticColor(input.node),
            size: props.size || "M",
          },
          typeof props.children === "string" ? props.children : null,
          ...renderAll(input),
        ),
      });
    },
  },
  // ADR-256 Phase 3: a ToggleButtonGroup draws its children in order (its ToggleButtons and anything
  // the author put in) — the shared group gives its buttons the S2 contexts (indicator · emphasized ·
  // quiet · static color).
  segmentedcontrol: {
    watchesChildren: (node, root) =>
      catalogSegmentItems(node, domGet(root)).map((item) => item.id),
    render: (input) => {
      const props = input.node.props;
      const selected = runtimeState(input, "selectedKey");
      return createElement(RacSlotScope, {
        context: "ToggleButtonGroup",
        authored: props.slot,
        render: (resolution) =>
          createElement(AriaSegmentGroup as ElementType, {
            ...marker(input),
            style: input.style,
            className: "react-aria-SegmentedControl",
            key: stateKey(input, `${input.node.id}:${selected}`),
            orientation:
              props.orientation === "vertical" ? "vertical" : "horizontal",
            "data-orientation": props.orientation || "horizontal",
            ...racSlotProps(resolution),
            "aria-labelledby": props["aria-labelledby"],
            "aria-describedby": props["aria-describedby"],
            "aria-details": props["aria-details"],
            selectionMode: "single",
            disallowEmptySelection: true,
            "aria-label": props["aria-label"],
            isDisabled:
              typeof props.isDisabled === "boolean"
                ? props.isDisabled
                : undefined,
            isJustified: bool(props.isJustified),
            ...controlled(input, SELECTED_KEY, selected),
            children: renderAll(input),
          }),
      });
    },
  },
  segmentedcontrolitem: {
    render: (input) =>
      createElement(RacSlotScope, {
        context: "ToggleButton",
        authored: input.node.props.slot,
        render: (resolution) =>
          createElement(AriaSegmentButton as ElementType, {
            ...marker(input),
            id: catalogItemKey(input.node, groupTypeOf(input.root)),
            style: input.style,
            className: "react-aria-SegmentedControlItem",
            ...racSlotProps(resolution),
            autoFocus: input.node.props.autoFocus,
            "aria-label": input.node.props["aria-label"],
            "aria-labelledby": input.node.props["aria-labelledby"],
            "aria-describedby": input.node.props["aria-describedby"],
            "aria-details": input.node.props["aria-details"],
            isDisabled:
              typeof input.node.props.isDisabled === "boolean"
                ? input.node.props.isDisabled
                : undefined,
            children: catalogStateChildren(input.node.id, () =>
              renderAll(input),
            ),
          }),
      }),
  },
  togglebuttongroup: {
    // Its ToggleButtons — through the frames the author put between (they stay in the group's RAC
    // context — ADR-256 후속 18); its selection is its own `selectedKeys` (ADR-308).
    watchesChildren: (node, root) => {
      const { buttons, frames } = groupToggleButtons(node, root);
      return [...frames, ...buttons].map((record) => record.id);
    },
    render: (input) => {
      const props = input.node.props;
      const selected = runtimeState(input, "selectedKeys") as string[] | "all";
      return createElement(
        ToggleButtonGroup as ElementType,
        {
          ...marker(input),
          key: stateKey(
            input,
            `${input.node.id}:${[...selected].sort().join(",")}`,
          ),
          style: input.style,
          orientation: props.orientation,
          selectionMode: props.selectionMode,
          disallowEmptySelection: bool(props.disallowEmptySelection),
          indicator: bool(props.indicator),
          isEmphasized: props.isEmphasized,
          isQuiet: props.isQuiet,
          // S2 isJustified (2026-10-10): the sheet's `[data-justified]` grows each button.
          isJustified: bool(props.isJustified),
          staticColor: catalogEffectiveStaticColor(input.node),
          size: props.size || "M",
          density: props.density || "regular",
          ...controlled(input, SELECTED_KEYS, selected, catalogSelectionValue),
          isDisabled: props.isDisabled,
        },
        ...renderAll(input),
      );
    },
  },
  // (2026-11-14: a Toolbar is the same S2 action group under its own class — its ActionButtons read the
  //  group context, as in an ActionButtonGroup.)
  toolbar: {
    render: (input) =>
      createElement(
        ActionButtonGroup,
        {
          ...marker(input),
          // (RAC Toolbar's name — a Gantt's toolbar is 「Gantt navigation」, resolver.)
          "aria-label":
            input.node.ariaLabel ??
            (typeof input.node.props["aria-label"] === "string"
              ? input.node.props["aria-label"]
              : undefined),
          rootClassName: "react-aria-Toolbar",
          size: input.node.props.size,
          orientation: input.node.props.orientation,
          density: input.node.props.density,
          isQuiet: input.node.props.isQuiet,
          isJustified: input.node.props.isJustified,
          staticColor: catalogEffectiveStaticColor(input.node),
          isDisabled: input.node.props.isDisabled,
          style: input.style,
        } as Parameters<typeof ActionButtonGroup>[0],
        ...renderAll(input),
      ),
  },
  // ADR-320 Phase 2 — a filter bar: RAC `Toolbar` named in the site's language (arrows move between
  //  its buttons, Tab leaves it — breakdown §4), a chip RAC `Group` named 「field comparison value」
  //  (its row's — resolver). Their look is the generated sheet (`FilterBar` · `FilterChip` rules).
  // (ADR-320 — a filter bar · its chip: RAC `Toolbar` · `Group`, drawn by the chip line's chunk
  //  — `filterBar.components.tsx` (it runs them in a running Preview).)
  filterbar: { render: (input) => filterBarDom(input, "FilterBar") },
  filterchip: { render: (input) => filterBarDom(input, "FilterChip") },
  actionbuttongroup: {
    render: (input) =>
      createElement(
        ActionButtonGroup,
        {
          ...marker(input),
          "aria-label": input.node.props["aria-label"],
          size: input.node.props.size,
          orientation: input.node.props.orientation,
          density: input.node.props.density,
          isQuiet: input.node.props.isQuiet,
          isJustified: input.node.props.isJustified,
          staticColor: catalogEffectiveStaticColor(input.node),
          isDisabled: input.node.props.isDisabled,
          style: input.style,
        } as Parameters<typeof ActionButtonGroup>[0],
        ...renderAll(input),
      ),
  },
  buttongroup: {
    render: (input) => {
      const props = input.node.props;
      const memberProps = {
        size: props.size,
        isDisabled: props.isDisabled === true,
      };
      const justify: Record<string, string> = {
        start: "flex-start",
        center: "center",
        end: "flex-end",
      };
      // S2 ButtonGroup gap — the Canvas's table (`manualBoxRules.ts`); an authored gap is in
      //   `input.style` below and wins.
      const gap = CATALOG_BUTTON_GROUP_GAP[str(props.size || "M")] ?? 12;
      return createElement(
        "div",
        {
          ...marker(input),
          role: "group",
          style: {
            display: "flex",
            flexDirection: props.orientation === "vertical" ? "column" : "row",
            rowGap: gap,
            columnGap: gap,
            justifyContent: justify[str(props.align || "end")] ?? "flex-end",
            // This group has no generated class; consume the typed catalog root height.
            height:
              typeof input.node.visual.height === "string" ||
              typeof input.node.visual.height === "number"
                ? input.node.visual.height
                : undefined,
            ...input.style,
          },
        },
        createElement(
          ButtonGroupMemberContexts,
          { memberProps },
          ...renderAll(input),
        ),
      );
    },
  },
  // S2 AvatarGroup: a `role="group"` named by its label — the Text node after the avatars
  // (`useLabel`; the label text is the same name).
  avatargroup: {
    render: (input) =>
      createElement(
        "div",
        {
          ...marker(input),
          role: "group",
          "aria-label":
            str(
              children(input).find(
                (child) => catalogTypeName(input.root, child) === "Text",
              )?.props.children,
            ).trim() || undefined,
          style: {
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            ...input.style,
          },
        },
        createElement(
          CATALOG_COMPONENT_SLOT_CONTEXTS.Avatar.Provider,
          { value: { size: input.node.props.size, isOverBackground: true } },
          ...renderAll(input),
        ),
      ),
  },
  // S2 Card (ADR-256 Phase 10): the shared Card box around its child nodes in order — CardPreview ·
  // Content · Footer. Like S2's Card it gives its descendants the `TextContext` slots `title` ·
  // `description` (`@react-spectrum/s2/src/Card.tsx` — the Content's two Text nodes; the Card rule's
  // `[slot]` selectors style them). In a CardView it is the RAC `GridListItem` of the view's RAC
  // GridList (S2 `InternalCardViewContext` — its row; RAC's gridcell is `display: contents`), named
  // by its title text.
  card: {
    render: (input) => {
      const props = input.node.props;
      // (S2 `Card.tsx`: its content inside an `ImageCoordinator` — the preview's pictures show together;
      //  in a CardView the CardView's coordinates them all — S2's nested coordinator passes through.)
      const content = createElement(
        TextContext.Provider,
        { value: CARD_TEXT_SLOTS },
        createElement(CatalogImageCoordinator, null, ...renderAll(input)),
      );
      if (
        catalogCardViewOf(
          input.node,
          (id) => input.root.domInputs.get(id),
          (record) => catalogTypeName(input.root, record),
        )
      )
        return createElement(
          AriaGridListItem as ElementType,
          {
            ...marker(input),
            ...hiddenRacProps(input),
            id: resolveStaticItemKey(
              props as Record<string, unknown>,
              input.node.id,
            ),
            textValue:
              str(props.textValue) || cardTitleText(input) || undefined,
            className: "react-aria-Card",
            style: input.style,
            "data-variant": str(props.variant || "primary"),
            "data-size": str(props.size || "M"),
            "data-density": str(props.density || "regular"),
            href: opt(props.href),
            target: opt(props.target),
          },
          content,
        );
      return createElement(
        Card as ElementType,
        {
          ...marker(input),
          style: input.style,
          variant: props.variant || undefined,
          size: props.size || "M",
          density: props.density || undefined,
          isSelected: bool(props.isSelected),
          isDisabled: bool(props.isDisabled),
          // S2: a standalone Card with an `href` is a RAC Link (`Card.tsx`).
          href: opt(props.href),
          target: opt(props.target),
        },
        content,
      );
    },
  },
  // S2 CardPreview (`@react-spectrum/s2` 1.8.0 mounted — G5 example 13): `div[slot=preview]` around
  // an inner `div` holding the media. The inner box does not lay out (`display: contents`) — the
  // Canvas has one box, the CardPreview node's.
  cardpreview: {
    render: (input) =>
      createElement(
        "div",
        {
          ...marker(input),
          ...chrome(input, "CardPreview"),
          slot: "preview",
          style: input.style,
        },
        createElement(
          "div",
          { style: { display: "contents" } },
          ...renderAll(input),
        ),
      ),
  },
  // ADR-256 Phase 10: S2 Content · Footer — plain sections; their owner arranges them. (Keyed by the
  // type's binding id; their renderer ids are `s2content` · `s2footer`.)
  content: {
    render: container("div", (input) => chrome(input, "Content")),
  },
  // (S2 Footer is a `footer` element — the S2 mount, G5 example 13.)
  footer: {
    render: container("footer", (input) => chrome(input, "Footer")),
  },
  // ADR-318: Resizable 분할창 — Group · Panel · Handle are plain `div`s (D1: no role on the Group ·
  //   Panel; the Handle's separator semantics are Phase 2's closed exception). Their flex share and
  //   size limits are the inline style (`catalogDomStyle` — `resizablePanels.ts`).
  resizablepanelgroup: {
    render: container("div", (input) => ({
      ...chrome(input, "ResizablePanelGroup"),
      "data-orientation":
        input.node.props.orientation === "vertical" ? "vertical" : "horizontal",
    })),
  },
  // (Phase 2: a running Preview's Panel takes its runtime `size` — the drag's and the keys' writes —
  //  over its derived share; its DOM id is its Handles' `aria-controls` target.)
  resizablepanel: {
    render: resizablePanel,
    // (It re-draws with its sibling Panels — a collapse or a size of one moves the others' shares.)
    watchesChildren: (node, root) =>
      (root.domInputs.get(node.parentId)?.children ?? []).filter(
        (id) => id !== node.id,
      ),
  },
  // (It re-renders with its Group's Panels — their runtime `size`, written by any Handle, is its
  //  `aria-valuenow` · range and the start of its next move.)
  resizablehandle: {
    render: resizableHandle,
    // (Its sibling Panels' sizes, and its Group — a rule's Do on the Group's `handleVariant` ·
    //  `withHandle` redraws it.)
    watchesChildren: (node, root) => [
      node.parentId,
      ...(root.domInputs.get(node.parentId)?.children ?? []).filter(
        (id) => id !== node.id,
      ),
    ],
  },
  // ADR-321 — a StepList: RAC `Group` (the list's name) `> ol > li > RAC Link`, each step's visual and
  //  track its own `span`s, placed and painted inline in the step's padding (`catalogStepChromeDom` —
  //  the anchors · TokenRefs the Canvas draws its shapes from). The list's two state keys are its
  //  record's runtime values in a running Preview (`catalogRuntimeStateOf` — a press · a rule's Do
  //  write them), else what it starts with; the state rule gives each step its state
  //  (`stepList.components.tsx`).
  steplist: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const props = {
        ...input.node.props,
        ...input.runtimeProps?.(input.node.id),
      } as Record<string, unknown>;
      const { setRuntimeProps } = input;
      return createElement(
        CatalogStepListGroup,
        {
          key,
          rootProps: {
            ...markerProps,
            ...chrome(input, "StepList"),
            "data-orientation":
              props.orientation === "vertical" ? "vertical" : "horizontal",
          },
          style: input.style,
          label: input.node.ariaLabel,
          list: {
            ...catalogStepListInput(
              input.node,
              domGet(input.root),
              groupTypeOf(input.root),
              props,
            ),
            selectedKey: opt(runtimeState(input, "selectedKey")) ?? null,
            lastCompletedStep:
              opt(runtimeState(input, "lastCompletedStep")) ?? null,
          },
          isEmphasized: bool(props.isEmphasized),
          ...(setRuntimeProps
            ? {
                write: (patch: StepListPatch) =>
                  setRuntimeProps(input.node.id, { ...patch }),
              }
            : {}),
        },
        ...renderAll(input),
      );
    },
  },
  eventcalendar: {
    watchesChildren: (node, root) => [
      ...[
        ...eventCalendarParts(
          node,
          (id) => root.domInputs.get(id),
          groupTypeOf(root),
        ),
      ]
        .filter(
          (part) =>
            part.ruleId === "EventCalendarView" ||
            part.ruleId === "ToggleButtonGroup",
        )
        .map((part) => part.id),
      // 저장한 Open은 첫 투영 때 대상을 기다린다. 숨겨진 Modal도 대상 도착을 구독한다.
      ...node.children.filter(
        (id) => root.domInputs.get(id)?.ruleId === "Modal",
      ),
    ],
    render: (input) => {
      const { key, ...base } = marker(input);
      const parts = children(input);
      const editorSurface = parts.find((child) => {
        if (child.ruleId !== "Modal") return false;
        const body = input.root.domInputs.get(child.children[0]!);
        return (
          !!body &&
          catalogPartSource(input.root.runtime.graph.library, body.sourceId) ===
            `${EVENT_EDITOR_TEMPLATE}__body`
        );
      });
      const daySurface = parts.find((child) => {
        if (child.ruleId !== "Popover") return false;
        const body = input.root.domInputs.get(child.children[0]!);
        return (
          !!body &&
          catalogPartSource(
            input.root.runtime.graph.library,
            body.sourceId,
          ).endsWith("__day-list-dialog")
        );
      });
      return createElement(
        Suspense,
        { key, fallback: null },
        createElement(
          EventCalendarRoot,
          {
            ...base,
            ...chrome(input, "EventCalendar"),
            style: input.style,
            input,
            daySurface,
            editorSurface,
          },
          // 일정 레코드는 View의 날짜·목록 모델이 소비한다. 빈 DOM 구독을 행마다 만들지 않는다.
          ...renderAll(
            input,
            parts.filter(
              (child) =>
                child.ruleId !== "EventCalendarEvent" &&
                child !== daySurface &&
                child !== editorSurface,
            ),
          ),
        ),
      );
    },
  },
  eventcalendarview: {
    render: (input) => {
      const { key, ...base } = marker(input);
      return createElement(
        Suspense,
        { key, fallback: null },
        createElement(EventCalendarView, {
          ...base,
          ...chrome(input, "EventCalendarView"),
          style: input.style,
        }),
      );
    },
  },
  eventcalendarevent: { render: () => createElement(Fragment) },
  // ADR-323 Phase 2 — a Timeline: an ordered list (`ol > li`, no RAC part — no interaction, no D1
  //  exception). Each item's marker and connector are its own `span`s, placed and painted inline in
  //  the item's padding (`catalogTimelineChromeDom` — the anchors · TokenRefs the Canvas draws its
  //  shapes from). They carry no text and take no press (`pointer-events: none`).
  timeline: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const derived = input.node.derivedProps;
      return createElement(
        "ol",
        {
          key,
          ...markerProps,
          ...chrome(input, "Timeline"),
          "data-orientation": str(derived?._timelineOrientation ?? "vertical"),
          style: input.style,
        },
        ...renderAll(input),
      );
    },
  },
  timelineitem: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const derived = input.node.derivedProps;
      const drawn = catalogTimelineChromeDom(derived);
      return createElement(
        "li",
        {
          key,
          ...markerProps,
          ...chrome(input, "TimelineItem"),
          ...(drawn
            ? { "data-status": str(derived?._timelineItemStatus) }
            : {}),
          style: input.style,
        },
        ...renderAll(input),
        // (The status a screen reader reads after the texts — the marker says it with color.)
        drawn
          ? createElement(CatalogTimelineStatus, {
              key: "timeline-status",
              status: str(derived?._timelineItemStatus),
            })
          : null,
        drawn
          ? createElement("span", {
              key: "timeline-marker",
              className: "timeline-marker",
              style: drawn.marker,
            })
          : null,
        drawn?.connector
          ? createElement("span", {
              key: "timeline-connector",
              className: "timeline-connector",
              style: drawn.connector,
            })
          : null,
      );
    },
  },
  step: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const derived = input.node.derivedProps;
      const glyphSize = STEP_GLYPH_SIZE[catalogStepSize(derived?._stepSize)];
      return createElement(
        CatalogStep,
        {
          key,
          itemKey: resolveStaticItemKey(
            input.node.props as Record<string, unknown>,
            input.node.id,
          ),
          rootProps: { ...markerProps, ...chrome(input, "Step") },
          style: input.style,
          derived,
          check: glyphSize
            ? catalogLucideGlyph(STEP_CHECK_ICON, {
                strokeWidth: STEP_CHECK_STROKE,
                width: glyphSize,
                height: glyphSize,
              })
            : null,
        },
        ...renderAll(input),
      );
    },
  },
  // ADR-321 Phase 4 · 5: a Rating's five stars (S2 Star · StarFilled — `rule/rating.ts`), filled to its
  //  effective value (`catalogRatingValue` — the running value, else the start). The RAC Slider ·
  //  Meter around them is a lazy chunk; until it loads the stars stand in a plain box.
  rating: {
    render: (input) => {
      const props = {
        ...input.node.props,
        ...input.node.derivedProps,
      } as Record<string, unknown>;
      const readOnly = props.isReadOnly === true;
      const size = catalogRatingSize(props.size);
      const { star } = catalogRatingBox(size);
      const paths = catalogRatingStarPaths();
      const value = catalogRatingValue(runtimeState(input, "value"), readOnly);
      const color = tokenToCSSVar(
        catalogRatingStarColor({
          emphasized: props.isEmphasized === true,
          disabled: props.isDisabled === true,
        }),
      );
      const svg = (d: string, className: string) =>
        createElement(
          "svg",
          {
            viewBox: "0 0 20 20",
            width: star,
            height: star,
            fill: "currentColor",
            fillRule: "evenodd",
            className,
          },
          createElement("path", { d }),
        );
      const stars = catalogRatingStarFills(value).map((fill, index) =>
        createElement(
          "span",
          {
            key: index,
            className: "rating-star",
            "data-fill": fill,
            style: { width: star, height: star, color },
          },
          svg(paths.outline, "rating-star-outline"),
          svg(paths.filled, "rating-star-filled"),
        ),
      );
      const { key, ...root } = {
        ...marker(input),
        ...chrome(input, "Rating"),
        style: input.style,
      };
      return createElement(CatalogRatingHost, {
        key: stateKey(input, `${key}:${value}`),
        fallback: createElement("div", root, ...stars),
        root,
        readOnly,
        state: controlled(input, VALUE, value, (next) =>
          catalogRatingValue(next, false),
        ),
        value,
        count: RATING_STAR_COUNT,
        label: str(props.label).trim(),
        name: opt(props.name),
        isDisabled: props.isDisabled === true ? true : undefined,
        track: catalogRatingTrack(size),
        stars,
      });
    },
  },
  // ADR-322 Phase 1: a Cascader's closed field — its part nodes (Select's origins) inside the
  //  contexts the field gives (`CatalogCascaderField`); its items are the hierarchy, drawn by none.
  cascader: {
    // (Its items are its hierarchy: an item's key · name edit re-renders the field — ADR-326 §4.2,
    //  read through `catalogCascaderItems` in the Popover's list box.)
    watchesChildren: (node, root) => {
      const ids: string[] = [];
      const get = (id: string) => root.domInputs.get(id);
      const typeOf = (record: CatalogConsumerNode) =>
        catalogTypeName(root, record);
      const visit = (child: CatalogConsumerNode | undefined) => {
        if (!child || typeOf(child) !== CASCADER_ITEM_TYPE) return;
        ids.push(child.id);
        child.children.forEach((id) => visit(get(id)));
      };
      // (Its Popovers even without a list box — a list box removed and put back by Undo comes in
      //  as a change of the Popover's children: watching only a list box present dropped it.)
      for (const id of node.children) {
        const popover = get(id);
        if (popover && typeOf(popover) === "Popover") ids.push(popover.id);
      }
      const list = catalogCascaderList(node, get, typeOf);
      if (list) ids.push(list.id);
      catalogCascaderItems(node, get, typeOf).forEach(visit);
      return ids;
    },
    render: (input) => {
      const props = input.node.props;
      const { get, typeOf } = domLookup(input);
      // (The run's value: its runtime value once written — `null` · `[]` = cleared — else the start
      //  value; a key, or a key list while `multiple` — 사용자 결정 3.)
      const own = input.runtimeProps?.(input.node.id);
      const keys =
        own && "value" in own
          ? cascaderValueKeys(own.value)
          : cascaderStartKeys(props);
      const multiple = cascaderMultiple(props);
      const mode = cascaderMode(props);
      // (ADR-322 Phase 6 — levels loaded one by one: the branches not opened yet are branches.)
      const levels = input.cascaderLevels?.(input.node.id);
      const open = input.setRuntimeProps
        ? (openState(input) as {
            isOpen?: boolean;
            onOpenChange?: (open: boolean) => void;
          })
        : {};
      const {
        necessityIndicator: _necessity,
        labelPosition,
        labelAlign,
        isQuiet,
        validate: _validate,
        isReadOnly: _readOnly,
        autoFocus: _autoFocus,
        name: _name,
        isDisabled,
        isRequired,
        isInvalid,
        style,
        key,
        ...base
      } = { ...fieldBase(input), key: marker(input).key };
      return createElement(
        CatalogCascaderField,
        {
          key,
          label: str(props.label).trim(),
          placeholder: str(props.placeholder),
          // (ADR-322 Phase 4 — with its repeated-key notice: the record's derived description.)
          description: str(
            input.node.derivedProps?.description ?? props.description,
          ),
          errorMessage: str(props.errorMessage),
          isDisabled,
          isRequired,
          isInvalid,
          // (Phase 6 — the form value: `name`, and the start keys a form reset goes back to.)
          name: str(props.name) || undefined,
          startKeys: cascaderStartKeys(props),
          levels,
          table: cascaderTableMemo(input.node, get, typeOf, levels),
          mode,
          searchScope:
            props.searchScope === "deep" || props.searchScope === "global"
              ? props.searchScope
              : "level",
          display: {
            displayMode: props.displayMode,
            separator: props.separator,
          },
          keys,
          multiple,
          countText: (count: number) =>
            catalogSelectionCountText(count, input.root.environmentLocale),
          onChange: input.setRuntimeProps
            ? (value: string | null | string[]) =>
                input.setRuntimeProps!(input.node.id, { value })
            : undefined,
          isOpen: open.isOpen,
          onOpenChange: open.onOpenChange,
          root: {
            ...base,
            style,
            className: "react-aria-Cascader",
            "data-size": str(props.size) || "M",
            "data-label-position": labelPosition,
            "data-label-align": labelAlign,
            "data-quiet": isQuiet ? "true" : undefined,
          },
        },
        // (ADR-326 — the open content is its Popover node: RAC draws it while open.)
        ...renderAll(input),
      );
    },
  },
  // ADR-326 (§4.3 개정 시제품): an item's row — drawn only where the open list asks for it (the rows
  //  of the levels shown). This element carries what every node's does (its catalog id, what the
  //  document wrote, and what the DOM pass adds — the state marks); the list's chunk makes it the RAC
  //  item of its mode (`CatalogCascaderRow`).
  cascaderitem: {
    render: (input) => {
      const { key, slot: _slot, ...base } = marker(input);
      const { get, typeOf } = domLookup(input);
      // (Its parts in the document's order, but its next level's items; the chevron is named — a
      //  leaf draws none.)
      const parts: ReactElement[] = [];
      const chevron: ReactElement[] = [];
      const branchOnly: ReactElement[] = [];
      let marked = false;
      for (const id of input.node.children) {
        const child = get(id);
        if (!child || typeOf(child) === "CascaderItem") continue;
        const part = input.renderChild(id);
        parts.push(part);
        if (typeOf(child) === "Icon" && child.props.slot === "descriptor") {
          chevron.push(part);
          branchOnly.push(part);
        }
        // (A branch's item count — 사용자 결정 2026-11-29.)
        if (
          typeOf(child) === "Text" &&
          child.props.slot === CASCADER_COUNT_SLOT
        )
          branchOnly.push(part);
        if (child.props.slot === "selection") marked = true;
      }
      return createElement(CatalogCascaderRow, {
        key,
        ...base,
        className: "react-aria-CascaderItem",
        "data-size": input.node.props.size,
        // (Only what the document wrote — the record also carries rule values the sheet draws —
        //  under a running rule's style: a Hide action's `display: none`.)
        style: {
          ...input.writtenStyleOf?.(input.node.id),
          ...(input.runtimeProps?.(input.node.id)?.style as
            CSSProperties | undefined),
        },
        // (ADR-326 Phase 4 — its check mark stands in for the sheet's glyph (`Menu.css`) and reads
        //  the RAC item's `isSelected`: the row passes its render props as the parts' state frame.)
        ...(marked ? { "data-selection-mark": "" } : {}),
        parts,
        chevron,
        branchOnly,
        frame: (children: readonly ReactNode[]) =>
          catalogStateChildren(input.node.id, () => [...children]) as (
            values: object,
          ) => ReactElement,
      });
    },
  },
  // ADR-326 Phase 2 (§4.3): the level list box — while its `columns` Cascader is open, RAC `Menu`
  //  (the node's element) of the field's table (`CascaderOpenContext`). A row takes its item record's
  //  DOM input (`row`) and draws the record's own parts (`parts` — the label Text, a branch's chevron
  //  Icon) with the catalog renderer.
  cascaderlist: {
    render: (input) => {
      const { key, slot: _slot, ...base } = marker(input);
      const popover = input.root.domInputs.get(input.node.parentId);
      const statusRows: Partial<
        Record<"loading" | "retry", { id: string; label: string }>
      > = {};
      for (const id of popover?.children ?? []) {
        const row = input.root.domInputs.get(id);
        if (row?.ruleId !== "CascaderItem") continue;
        const source = catalogOwnedPartSource(
          input.root.runtime.graph,
          row.sourceId,
        );
        const kind = source.endsWith("__retry")
          ? "retry"
          : source.endsWith("__loading")
            ? "loading"
            : undefined;
        if (kind)
          statusRows[kind] = {
            id,
            label: String(
              input.root.domInputs.get(row.children[0]!)?.props.children ?? "",
            ),
          };
      }
      return createElement(CatalogCascaderListHost, {
        key,
        statusRows,
        base: {
          ...base,
          className: "react-aria-CascaderList",
          "data-size": input.node.props.size,
          style: input.style,
        },
        // (A shown row = its item record drawn by the catalog renderer — `cascaderitem`.)
        renderRow: input.renderChild,
      });
    },
  },
  // ADR-321 Phase 3 (사용자 결정 2): a Stepper is a role-less box around its StepList and the steps'
  //  panels — the panels sit outside the list's named group.
  stepper: {
    render: (input) =>
      createElement(
        "div",
        { ...marker(input), ...chrome(input, "Stepper"), style: input.style },
        ...renderAll(input),
      ),
  },
  // A StepPanel is drawn while its step is its Stepper's current one — the list's key as it stands
  //  (a press · a rule's Do in a running Preview write the list's runtime value: the panel renders
  //  again with the list, `watchesChildren`), the pairing the Canvas reads (`catalogStepperModel`).
  steppanel: {
    watchesChildren: (node, root) => {
      const stepper = catalogStepperOf(node, domGet(root), groupTypeOf(root));
      const list =
        stepper &&
        catalogStepperModel(stepper, domGet(root), groupTypeOf(root)).list;
      return list ? [list.id] : [];
    },
    render: (input) => {
      const get = domGet(input.root);
      const typeOf = groupTypeOf(input.root);
      const stepper = catalogStepperOf(input.node, get, typeOf);
      const list = stepper && catalogStepperModel(stepper, get, typeOf).list;
      const listProps = list && {
        ...list.props,
        ...input.runtimeProps?.(list.id),
        selectedKey:
          catalogRuntimeStateOf(
            input.root,
            list,
            input.runtimeProps?.(list.id),
            "selectedKey",
            input.runtimeProps,
          ) ?? null,
        lastCompletedStep:
          catalogRuntimeStateOf(
            input.root,
            list,
            input.runtimeProps?.(list.id),
            "lastCompletedStep",
            input.runtimeProps,
          ) ?? null,
      };
      if (
        catalogStepPanelWaiting(input.node, get, typeOf, listProps || undefined)
      )
        return createElement(Fragment, { key: input.node.id });
      return createElement(
        "div",
        { ...marker(input), ...chrome(input, "StepPanel"), style: input.style },
        ...renderAll(input),
      );
    },
  },
  // S2 CardView (ADR-256 Phase 10): a RAC GridList of its Cards (`@react-spectrum/s2/src/CardView.tsx`
  // — its cards are GridListItems). Its selection is RAC's: the Cards' `isSelected` start it while it
  // selects (`selectionMode` — as a TagGroup's Tags), their `isDisabled` disable the item.
  cardview: {
    ownsChild: (child, _parent, root) =>
      catalogTypeName(root, child) !== "Card",
    render: (input) => {
      const props = input.node.props;
      const cards = children(input).filter(
        (child) => catalogTypeName(input.root, child) === "Card",
      );
      const key = (card: CatalogConsumerNode) =>
        resolveStaticItemKey(card.props as Record<string, unknown>, card.id);
      const selectionMode = str(props.selectionMode || "none");
      const selected = runtimeState(input, "selectedKeys") as string[];
      const waterfall = catalogWaterfallLayout(input.node);
      // ADR-314 Phase 4 — S2 `SkeletonCollection`: while the CardView's collection loads (its
      //   `loadingState` — the owner's query or its runs', `resolver.ts` `LOADING_STATE_TYPES`), its
      //   Card template is drawn as `skeleton` items after the cards (S2 order: cards · skeletons ·
      //   sentinel). `loading` and `loadingMore` alike; none otherwise.
      const template = children(input)
        .filter(
          (child) =>
            catalogTypeName(input.root, child) === "SkeletonCollection",
        )
        .flatMap((collection) =>
          collection.children
            .map((id) => input.root.domInputs.get(id))
            .filter(
              (card): card is CatalogConsumerNode =>
                !!card && catalogTypeName(input.root, card) === "Card",
            ),
        )[0];
      const loading =
        props.loadingState === "loading" ||
        props.loadingState === "loadingMore";
      const skeletons = loading && template !== undefined;
      const source = input.root.runtime.graph.getEntry(
        input.node.sourceId as never,
      );
      // (A virtualized grid: RAC's `GridLayout` repeats the one node — a waterfall is not virtualized.)
      const virtual =
        source?.kind === "node" &&
        source.rowDisplay?.mode === "virtual" &&
        !waterfall;
      // (One element for every skeleton item — the template's content is the same in each.)
      const skeletonContent = skeletons
        ? input.renderChild(template!.id)
        : null;
      const grid = (count: number) =>
        // (S2 CardView `renderActionBar` — its ActionBar child, in S2's wrapper.)
        catalogWithActionBar(
          input,
          (waterfall ? CatalogWaterfallGrid : AriaGridList) as ElementType,
          {
            ...(waterfall ? { as: AriaGridList } : {}),
            ...marker(input),
            ...hiddenRacProps(input),
            // (A static render: a changed authored selection remounts RAC's uncontrolled state — as
            // a TagGroup's. A running Preview: controlled — ADR-280.)
            key: stateKey(
              input,
              `${input.node.id}:${selectionMode}:${[...selected].join(",")}`,
            ),
            className: "react-aria-CardView",
            "aria-label": str(props["aria-label"] || "Card view"),
            layout: "grid",
            "data-size": str(props.size || "M"),
            // (S2 `density` — the sheet's gap between the cards, §9.1.)
            "data-density": str(props.density || "regular"),
            "data-variant": str(props.variant || "primary"),
            selectionMode,
            // S2 CardView `selectionStyle` (2026-11-18): highlight = RAC `replace`, checkbox = `toggle`
            //   (each Card's selection Checkbox — `catalogSelectionCheckboxHidden`).
            selectionBehavior:
              props.selectionStyle === "highlight" ? "replace" : "toggle",
            ...controlled(
              input,
              SELECTED_KEYS,
              selected,
              catalogSelectionValue,
            ),
            // (Its Cards' own `isDisabled` and the keys it names — S2 `disabledKeys`.)
            disabledKeys: [
              ...new Set([
                ...cards
                  .filter((card) => card.props.isDisabled === true)
                  .map(key),
                ...catalogGroupDisabledKeys(props),
              ]),
            ],
            // S2 CardView `renderEmptyState` (부록 D.3 2단계, 2026-11-23): its IllustratedMessage
            //   child while it has no cards — not while its skeleton items stand in (S2 wraps it so).
            ...(skeletons ? {} : catalogEmptyState(input)),
            style: {
              display: "flex",
              flexWrap: "wrap",
              ...input.style,
            },
          },
          ...catalogRenderRuns(input, cards, GridListLoadMoreItem),
          ...Array.from({ length: count }, (_, index) =>
            createElement(CatalogSkeletonItem, {
              key: `__skeleton-${index}`,
              id: `__skeleton-${index}`,
              measure: index === 0 && !virtual,
              children: skeletonContent,
            }),
          ),
          // (ADR-310 「더 보기」: S2 CardView `onLoadMore` — RAC's GridList end sentinel. With skeleton
          //  items its spinner is not shown — S2's layouts give the loader no height then.)
          ...catalogLoadMoreItem(
            input.root,
            input.node,
            input.loadMore,
            GridListLoadMoreItem,
            (id) => input.pages?.(id) ?? false,
            (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
            skeletons,
          ),
        );
      // (S2 `CardView.tsx` puts the GridList inside an `ImageCoordinator` — `domBinding.components.tsx`
      //  `draw` wraps the finished element, after the rules' handlers and the HTML id reach it.)
      if (!skeletons) return grid(0);
      if (virtual) return grid(1);
      return createElement(CatalogSkeletonFill, {
        key: `${input.node.id}:skeletons`,
        render: grid,
        existing: cards.length,
        waterfall,
        fixedHeight:
          input.style.height !== undefined && input.style.height !== "auto",
      });
    },
  },
  pagination: {
    // ADR-310 Phase 7 (사용자 결정 6) — a Pagination that pages a list steps it (the Preview's
    // `paginationClick`). Capture: RAC's press handling stops the click at the button (`usePress`).
    render: container("nav", (input) => ({
      ...chrome(input, "Pagination"),
      "aria-label": "Pagination",
      ...(input.paginationClick
        ? {
            onClickCapture: (event: {
              target: unknown;
              currentTarget: unknown;
            }) =>
              input.paginationClick!(
                input.node.id,
                event.target as Element,
                event.currentTarget as Element,
              ),
          }
        : {}),
    })),
  },
  nav: {
    render: (input) =>
      createElement(
        "nav",
        {
          ...marker(input),
          ...chrome(input, "Nav"),
          // The `<nav>` name is the `aria-label` it accepts (no `label` — HTML · RSP have none);
          // the Attributes axis (metadata `ariaLabel`) still overrides it (`domBinding.tsx` `withHtmlId`).
          "aria-label": str(input.node.props["aria-label"] || "Navigation"),
          // (The row layout is the Nav rule's `containerStyles` — the generated sheet, as the Canvas reads it.)
          style: input.style,
        },
        // (2026-11-14: the Nav's route for its Links — `null` = the shown route, as a SideNav. Inside the
        //  element: the root stays the `<nav>` the id · name attributes are written on.)
        createElement(
          CatalogNavRouteContext.Provider,
          {
            value:
              typeof input.node.props.selectedRoute === "string" &&
              input.node.props.selectedRoute
                ? input.node.props.selectedRoute
                : null,
          },
          ...renderAll(input),
        ),
      ),
  },
  toast: {
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      // 295 후속 C9 — S2 Toast draws its variant icon and its CloseButton itself (in the rule's
      // padding — `toastChrome.ts`); closing a placed Toast hides it in a running Preview (the
      // common `hide`'s `style.display`).
      const icon = catalogToastIcon(props);
      const hide = input.setRuntimeProps
        ? () =>
            input.setRuntimeProps!(input.node.id, {
              style: {
                ...((props.style as Record<string, unknown>) ?? {}),
                display: "none",
              },
            })
        : undefined;
      return createElement(
        ToastNodeBox,
        {
          ...marker(input),
          // The rule's class · variant: the generated `.react-aria-Toast` sheet sizes and paints it
          // as the Canvas does (without the class an empty Toast was its text's height).
          ...chrome(input, "Toast"),
          style: input.style,
        },
        ...(icon
          ? [
              createElement(
                "span",
                {
                  key: "toast-variant-icon",
                  className: "toast-variant-icon",
                  "aria-hidden": true,
                },
                catalogLucideGlyph(icon),
              ),
            ]
          : []),
        ...(list.length
          ? renderAll(input, list)
          : [(props.children as ReactNode) || "Toast"]),
        createElement(ToastNodeClose, {
          key: "toast-close-button",
          onClose: hide,
        }),
      );
    },
  },
  // ADR-256 Phase 8c: RAC Disclosure draws its node tree in order — the reference
  // `Heading > Button[slot=trigger] > (chevron + title)` + `DisclosurePanel` (the starter's; RAC's
  // contexts link the trigger and the panel). Its expansion: the declared state, the Preview's runtime
  // value (ADR-250), or its Accordion's.
  disclosure: {
    render: (input) => {
      const props = input.node.props;
      // (RAC's group context reaches it through any element — Phase 8 판독 H1.)
      const inGroup = !!catalogAccordionOf(
        input.node,
        (id) => input.root.domInputs.get(id),
        (record) => catalogTypeName(input.root, record),
      );
      const expanded = Boolean(props.isExpanded ?? true);
      // In the Preview the user's expansion is a runtime prop of the record (ADR-250); a static
      // render shows the declared state.
      const runtime = !inGroup ? input.setRuntimeProps : undefined;
      // (Its state for the `showWhen` nodes inside — ADR-256 Decision 7: the expansion is its prop,
      // the Preview's runtime value, else the group's.)
      const frame = (element: ReactElement) =>
        catalogStateFrame(
          input.node.id,
          input.node.id,
          {
            isExpanded: inGroup
              ? catalogDisclosureExpanded(
                  input.node,
                  (id) => input.root.domInputs.get(id),
                  (record) => catalogTypeName(input.root, record),
                )
              : expanded,
            isDisabled: bool(props.isDisabled),
          },
          element,
        );
      return frame(
        createElement(
          RacDisclosure as ElementType,
          {
            ...marker(input),
            key:
              inGroup || runtime
                ? input.node.id
                : `${input.node.id}:${expanded}`,
            // (ADR-308 R9 — in an Accordion its RAC key is the group's expansion key.)
            id: inGroup
              ? catalogItemKey(input.node, groupTypeOf(input.root))
              : input.node.id,
            style: input.style,
            "data-size": str(props.size || "M"),
            // S2 density · quiet · `isInGroup` (the sheet's trigger height, borders — 2026-10-10).
            "data-density": opt(props.density),
            "data-quiet": bool(props.isQuiet) || undefined,
            "data-in-group": inGroup || undefined,
            isDisabled: bool(props.isDisabled),
            ...(inGroup
              ? {}
              : runtime
                ? {
                    isExpanded: expanded,
                    onExpandedChange: (next: boolean) =>
                      runtime(input.node.id, { isExpanded: next }),
                  }
                : { defaultExpanded: expanded }),
          },
          ...renderAll(input, children(input)),
        ),
      );
    },
  },
  accordion: {
    // Its Disclosures — every one its RAC context reaches, at any depth (Phase 8 판독 H1); its
    // expansion is its own `expandedKeys` (ADR-308).
    watchesChildren: (node, root) => {
      const { disclosures, containers } = groupDisclosures(node, root);
      return [node, ...containers, ...disclosures].map((record) => record.id);
    },
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      // ADR-308 — the expansion is the Accordion's (`expandedKeys` · `defaultExpandedKeys`, or the
      // Preview's runtime `expandedKeys` — a rule's `expand` · `collapse` and the user's clicks
      // write it). No Disclosure's `isExpanded` is read or written for it.
      const keys = (runtimeState(input, "expandedKeys") as string[]).map(
        String,
      );
      const setRuntime = input.setRuntimeProps;
      const multiple = allowsMultipleExpanded(props as Record<string, unknown>);
      // S2 Accordion과 동일하게 RAC DisclosureGroup이 자식의 펼침 상태를 관리한다.
      return createElement(
        RacDisclosureGroup as ElementType,
        {
          ...marker(input),
          key: setRuntime
            ? `${input.node.id}:${multiple}`
            : `${input.node.id}:${multiple}:${keys.join(",")}`,
          className: "react-aria-Accordion",
          style: input.style,
          "data-variant": str(props.variant || "default"),
          "data-size": str(props.size || "M"),
          allowsMultipleExpanded: multiple,
          isDisabled: bool(props.isDisabled),
          ...(setRuntime
            ? {
                expandedKeys: keys,
                onExpandedChange: (next: Set<unknown>) =>
                  setRuntime(input.node.id, {
                    expandedKeys: [...next].map(String),
                  }),
              }
            : { defaultExpandedKeys: keys }),
        },
        ...renderAll(input, list),
      );
    },
  },
  colorpicker: {
    render: (input) =>
      createElement(
        "div",
        {
          ...marker(input),
          className: "react-aria-ColorPicker ",
          "data-size": str(input.node.props.size ?? "M"),
          "data-variant": opt(input.node.props.variant),
          style: input.style,
        },
        ...renderAll(input),
      ),
  },
  // ADR-256 Phase 5b: a ColorSwatchPicker is RAC `ColorSwatchPicker` — its items in order (each
  // a RAC `ColorSwatchPickerItem` node holding its ColorSwatch).
  colorswatchpicker: {
    render: (input) => {
      const props = input.node.props;
      return createElement(
        ColorSwatchPicker as ElementType,
        {
          ...marker(input),
          // (S2 `density` — the sheet's `[data-density]` gap; §9.1, 2026-11-24.)
          "data-density": str(props.density) || undefined,
          style: input.style,
          // (ADR-280 — a running Preview controls it from the record's runtime `value`.)
          ...(input.setRuntimeProps
            ? controlled(
                input,
                VALUE,
                opt(props.value ?? props.defaultValue) ?? null,
                (next) =>
                  next &&
                  typeof (next as { toString?: unknown }).toString ===
                    "function"
                    ? (next as { toString(format: string): string }).toString(
                        "hex",
                      )
                    : null,
              )
            : typeof props.defaultValue === "string" && props.defaultValue
              ? { defaultValue: props.defaultValue }
              : {}),
          ...(props.layout === "grid" || props.layout === "stack"
            ? { layout: props.layout }
            : {}),
        },
        ...renderAll(
          input,
          children(input).filter(
            (child) =>
              catalogTypeName(input.root, child) === "ColorSwatchPickerItem",
          ),
        ),
      );
    },
  },
  // ADR-256 Phase 5b: the picker's item — RAC `ColorSwatchPickerItem` (its `color` is the picker's
  // value for it and the ColorSwatch inside shows it through RAC's context), its children in order.
  colorswatchpickeritem: {
    render: (input) => {
      const props = input.node.props;
      const picker = input.root.domInputs.get(input.node.parentId);
      let color;
      try {
        color = parseColor(String(props.color || "#3b82f6"));
      } catch {
        color = parseColor("#3b82f6");
      }
      const element = createElement(AriaColorSwatchPickerItem as ElementType, {
        ...marker(input),
        style: input.style,
        className: "react-aria-ColorSwatchPickerItem",
        color,
        isDisabled: bool(props.isDisabled) || picker?.props.isDisabled === true,
        // S2 `ColorSwatchPicker`: the selected item's selection `div` after its swatch
        // (`colorHandle.ts` — the Canvas `color_swatch` reads the same values).
        children: ({ isSelected }: { isSelected: boolean }) => [
          ...renderAll(input),
          isSelected ? swatchSelectionRing() : null,
        ],
      });
      // (Outside a picker RAC needs its collection: a host with no box.)
      return picker &&
        catalogTypeName(input.root, picker) === "ColorSwatchPicker"
        ? element
        : createElement(
            ColorSwatchPicker as ElementType,
            {
              key: `host:${input.node.id}`,
              "aria-label": "Color swatch sample",
              style: { display: "contents" },
            },
            element,
          );
    },
  },
  field: {
    render: (input) => {
      const props = input.node.props;
      return markerWrap(
        input,
        createElement(
          DataField as ElementType,
          {
            key: input.node.id,
            style: input.style,
            fieldKey: props.key,
            label: props.label,
            type: props.type,
            value: props.value,
            showLabel: props.showLabel !== false,
            visible: props.visible !== false,
          },
          ...renderAll(input),
        ),
      );
    },
  },
  form: {
    render: (input) => {
      const props = input.node.props;
      return createElement(
        Form as ElementType,
        {
          ...marker(input),
          ...hiddenRacProps(input),
          style: input.style,
          action: opt(props.action),
          method: props.method || undefined,
          // ADR-280 Decision 9 — a Form without an authored destination (no `action`, not
          // `method="dialog"`) does not leave the page on submit (it would reload the Preview ·
          // the published page); an authored `action` · `dialog` keeps HTML's own submission.
          onSubmit: (event: { preventDefault(): void }) => {
            if (!str(props.action).trim() && props.method !== "dialog")
              event.preventDefault();
          },
          encType: props.encType || undefined,
          target: props.target || undefined,
          validationBehavior: props.validationBehavior || undefined,
          // S2 `validationErrors` (S2 체크리스트 부록 D.3 2단계): a submit's field errors (the runtime
          // value `callEndpoint` writes from the endpoint's `errorsPath`) — RAC shows each on the field
          // of that `name` until the user changes it.
          validationErrors:
            props.validationErrors && typeof props.validationErrors === "object"
              ? props.validationErrors
              : undefined,
          labelPosition: props.labelPosition || undefined,
          labelAlign: props.labelAlign || undefined,
          necessityIndicator: props.necessityIndicator || undefined,
          size: str(props.size) || "M",
        },
        ...renderAll(input),
      );
    },
  },
  // ADR-256 Phase 9: RAC Calendar · RangeCalendar drawing their node tree — the reference
  // starter's `div.months > div.month (repeated) > header (Button[previous] + CalendarHeading +
  // Button[next]) + CalendarGrid > CalendarCell` (each part its own binding in RAC's calendar
  // context), then the error text RAC names (`Text slot="errorMessage"`).
  calendar: {
    render: (input) => {
      const props = input.node.props;
      return calendarElement(input, RacCalendar, "Calendar", {
        selectionMode: catalogCalendarPicker(input.root, input.node)
          ? undefined
          : props.selectionMode === "multiple"
            ? "multiple"
            : "single",
        // (A running Preview: controlled from the record's runtime `value` — ADR-280; a picker's
        // calendar takes the picker's value from RAC's context.)
        ...(catalogCalendarPicker(input.root, input.node)
          ? {}
          : {
              // (ADR-309 Decision 1 — the start value in the selection mode: a date, or the dates
              //  of `multiple`, read and written as lists; RAC focuses the first.)
              ...controlled(
                input,
                VALUE,
                catalogCalendarValue(
                  catalogDateStartValue(props),
                  props.selectionMode,
                ),
                (next) => catalogCalendarOverride(next, props.selectionMode),
              ),
              ...focusedDateProps(
                input,
                catalogCalendarFirstDate(catalogDateStartValue(props)),
              ),
            }),
      });
    },
  },
  rangecalendar: {
    render: (input) =>
      calendarElement(input, RacRangeCalendar, "Range Calendar", {
        // (In a DateRangePicker RAC's context gives the picker's — a `false` here would override
        // it: RAC merges a defined own value over the context's.)
        allowsNonContiguousRanges: catalogCalendarPicker(input.root, input.node)
          ? undefined
          : bool(input.node.props.allowsNonContiguousRanges),
        ...(catalogCalendarPicker(input.root, input.node)
          ? {}
          : {
              ...controlled(
                input,
                VALUE,
                dateRangeValue(catalogDateStartValue(input.node.props)),
                dateRangeToOverride,
              ),
              ...focusedDateProps(
                input,
                dateRangeValue(catalogDateStartValue(input.node.props))?.start,
              ),
            }),
      }),
  },
};

/**
 * A picker calendar's props RAC's calendar context gives (`calendarProps` leaves the node's own
 * unset — `own`): the picker's state, bounds, paging and first day (ADR-256 Phase 9 — Properties
 * edits them on the picker), and `selectionMode` — a picker selects one date.
 */
export const CATALOG_PICKER_CALENDAR_PROPS: ReadonlySet<string> = new Set([
  "isDisabled",
  "isReadOnly",
  "isInvalid",
  "autoFocus",
  "pageBehavior",
  "firstDayOfWeek",
  "minValue",
  "maxValue",
  "errorMessage",
  "selectionMode",
  // (S2 체크리스트 부록 D.3 — the picker's unavailable dates and the data that names them.)
  "isDateUnavailable",
  "dataBinding",
]);

/** A DateRangePicker's RangeCalendar: those, and the picker's non-contiguous ranges. */
export const CATALOG_PICKER_RANGE_CALENDAR_PROPS: ReadonlySet<string> = new Set(
  [...CATALOG_PICKER_CALENDAR_PROPS, "allowsNonContiguousRanges"],
);

/**
 * A Calendar's · RangeCalendar's RAC element. In a DatePicker · DateRangePicker
 * (`catalogCalendarPicker` — ADR-256 Phase 6e) RAC's calendar context gives its value, bounds,
 * state, focus, paging and first day: the node's own values stay unset so they do not override it
 * (a calendar has no size — the picker's size is its field's). Its `visibleDuration` ·
 * `weeksInMonth` stay the node's (ADR-256 Phase 9 — the context carries neither, `useDatePicker` `calendarProps`).
 */
/**
 * RAC Calendar.md "Focused value" — in a running Preview the calendar's focused date (the month it
 * shows) is the record's runtime `focusedValue`: a rule's `focusDate` writes it, the user's
 * navigation (`onFocusChange`) too. Controlled from the first render (ADR-280 Decision 4) — it
 * starts where RAC would: the authored focused date, the value, else today.
 */
function focusedDateProps(
  input: DelegatedDomInput,
  value: unknown,
): Record<string, unknown> {
  if (!input.setRuntimeProps) return {};
  const props = input.node.props;
  return controlled(
    input,
    FOCUSED_VALUE,
    dateValue(props.focusedValue) ??
      dateValue(props.defaultFocusedValue) ??
      dateValue(value) ??
      today(getLocalTimeZone()),
    dateToOverride,
  );
}

function calendarElement(
  input: DelegatedDomInput,
  Component: ElementType,
  name: string,
  extra: Record<string, unknown>,
): ReactElement {
  const props = input.node.props;
  const picker = catalogCalendarPicker(input.root, input.node);
  const own = (value: unknown) => (picker ? undefined : value);
  const errorMessage = picker ? "" : str(props.errorMessage);
  const element = createElement(
    Component,
    {
      ...marker(input),
      ...hiddenRacProps(input),
      style: input.style,
      "data-variant": str(props.variant || "default"),
      // (No `data-size` — the calendar has no size, 2026-10-13: its month follows its width.)
      "aria-label":
        typeof props["aria-label"] === "string"
          ? props["aria-label"]
          : own(name),
      isDisabled: own(bool(props.isDisabled)),
      isReadOnly: own(bool(props.isReadOnly)),
      isInvalid: own(bool(props.isInvalid)),
      pageBehavior: own(props.pageBehavior === "single" ? "single" : "visible"),
      firstDayOfWeek: own(firstDayOfWeek(props.firstDayOfWeek)),
      minValue: own(dateValue(props.minValue)),
      maxValue: own(dateValue(props.maxValue)),
      // S2 `isDateUnavailable` from data (S2 체크리스트 부록 D.3 2단계) — a picker's comes from it.
      isDateUnavailable: own(catalogUnavailableDateTest(props)),
      defaultFocusedValue: own(dateValue(props.defaultFocusedValue)),
      autoFocus: own(bool(props.autoFocus)),
      // (S2 · RAC `selectionAlignment` — the Canvas model aligns the same.)
      selectionAlignment: str(props.selectionAlignment) || undefined,
      visibleDuration: catalogCalendarDurationFits(props.visibleDuration)
        ? props.visibleDuration
        : undefined,
      weeksInMonth: wholeCount(props.weeksInMonth),
      ...extra,
    },
    ...renderAll(input),
    ...(errorMessage
      ? [
          createElement(
            AriaText as ElementType,
            { key: `${input.node.id}:error`, slot: "errorMessage" },
            errorMessage,
          ),
        ]
      : []),
  );
  return withI18n(element, props.locale, props.calendarSystem);
}

/** The Tabs a part sits in (through the frames and free content around it). */
function tabsAncestor(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  for (
    let cursor = root.domInputs.get(node.parentId);
    cursor;
    cursor = root.domInputs.get(cursor.parentId)
  )
    if (catalogTypeName(root, cursor) === "Tabs") return cursor;
  return undefined;
}

function tabsModel(
  root: CatalogCompositionRoot,
  tabsNode: CatalogConsumerNode,
) {
  return catalogTabsSelection(
    tabsNode,
    (id) => root.domInputs.get(id),
    (node) => catalogTypeName(root, node),
  );
}

/**
 * A named RAC state's value as the component starts — the same model the uncontrolled RAC
 * component is given here (Tabs' key, a collection's Selected items, the Slider's snapped value,
 * a RadioGroup's Selected Radio …): the variable's default when the state is named.
 */
export function catalogStateSourceValue(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  prop: string,
  runtimeOf?: (
    recordId: string,
  ) => Readonly<Record<string, unknown>> | undefined,
): unknown {
  const props = node.props;
  const type = catalogTypeName(root, node);
  if (type === "EventCalendar" && prop === "calendarView")
    return eventCalendarSelectedView(
      node,
      (id) => root.domInputs.get(id),
      (n) => root.typeOf(n),
      runtimeOf,
    ).view;
  // (ADR-334 Phase 4 — a Gantt's scale · period start at its root's start values; running, they
  //  are read from its Table's state — `CatalogTableController.ganttView`.)
  if (type === "Gantt" && prop === "scale") return props.defaultScale ?? "week";
  // (A Resizable Handle's look starts as drawn — its Group's 「Handle: Line | Pill」, no grip; a rule's
  //  toggle flips that, not a value the Handle's document still holds — 2026-12-06.)
  if (
    type === RESIZABLE_HANDLE_TYPE &&
    (prop === "variant" || prop === "withHandle")
  )
    return catalogResizableHandleStateProps(
      { id: "", parentId: node.parentId },
      (id) => root.domInputs.get(id),
      (id) => (id === node.parentId ? runtimeOf?.(id) : undefined),
    )[prop];
  if (
    (type === "EventCalendar" || type === "Gantt") &&
    prop === "referenceDate"
  )
    return props.defaultDate || scheduleToday(props.timeZone);
  // (ADR-284 Phase 6 — a state prop that reads a variable (「검색 추가」 · 「변수로 정하기」) is the
  //  variable's value: it beats the items' start selection — a RadioGroup's 「전체」 after a pick.)
  if (
    isPropVar(
      (node as { templateProps?: Record<string, unknown> }).templateProps?.[
        prop
      ],
    )
  )
    return props[prop];
  switch (prop) {
    case "isOpen":
      return props.isOpen ?? props.defaultOpen ?? node.displayState === "open";
    // ADR-308 Decision 3 — a group's selection · expansion is its own props (`groupSelection.ts`,
    // the Canvas reads the same): no item's `isSelected` · `isExpanded` is read for it.
    case "selectedKey": {
      // (ADR-321 — a StepList's current step: its key, else the step its rule chooses.)
      if (type === STEP_LIST_TYPE)
        return catalogStepListStart(root, node).selectedKey;
      if (!CATALOG_SELECTION_GROUP_TYPES.has(type))
        return props.selectedKey ?? null;
      const keys = catalogGroupSelection(node, domGet(root), groupTypeOf(root));
      return keys === "all" ? null : (keys[0] ?? null);
    }
    case "selectedKeys":
      if (!CATALOG_SELECTION_GROUP_TYPES.has(type)) return props.selectedKeys;
      return catalogGroupSelection(node, domGet(root), groupTypeOf(root));
    case "expandedKeys":
      return catalogGroupExpansion(node, groupTypeOf(root));
    // ADR-321 — how far a StepList's steps are done (the steps the current one passed included).
    case "lastCompletedStep":
      return type === STEP_LIST_TYPE
        ? catalogStepListStart(root, node).lastCompletedStep
        : props.lastCompletedStep;
    case "isExpanded":
      return Boolean(props.isExpanded ?? true);
    // ADR-300 — S2 `SideNavPanel` starts from `isCollapsed`, `defaultCollapsed` while unset.
    case "isCollapsed":
      return type === "SideNavPanel"
        ? catalogSideNavPanelCollapsed(node)
        : type === RESIZABLE_PANEL_TYPE
          ? // (ADR-318 — a collapsible Panel's `isCollapsed ?? defaultCollapsed`, the Canvas's start.)
            catalogResizableStartCollapsed(props)
          : props.isCollapsed;
    // ADR-318 Phase 5 — a Resizable Panel starts at its expanded share (its `defaultSize`, else an
    //  equal part — the derived share the Canvas draws).
    case "size":
      return type === RESIZABLE_PANEL_TYPE
        ? (node.derivedProps?._panelShare ?? props.size)
        : props.size;
    case "isSelected":
      return Boolean(props.isSelected);
    case "value": {
      if (
        type === "Select" ||
        type === "CheckboxGroup" ||
        type === "RadioGroup"
      ) {
        const keys = catalogGroupSelection(
          node,
          domGet(root),
          groupTypeOf(root),
        );
        const list = keys === "all" ? [] : [...keys];
        return type === "RadioGroup"
          ? (list[0] ?? "")
          : type === "CheckboxGroup" ||
              (type === "Select" && props.selectionMode === "multiple")
            ? list
            : (list[0] ?? null);
      }
      // ADR-309 Decision 1 — a date component starts from `value`, else `defaultValue` (the render
      // reads the same — `catalogDateStartValue`); a Calendar's in its selection mode.
      if (type === "Calendar")
        return catalogCalendarOverride(
          catalogCalendarValue(
            catalogDateStartValue(props),
            props.selectionMode,
          ),
          props.selectionMode,
        );
      if (CATALOG_DATE_VALUE_TYPES.has(type))
        return catalogDateStartValue(props) ?? null;
      if (type === "Slider") return catalogSliderRange(node).value;
      if (type === "Rating") return catalogRatingStart(props);
      // (ADR-322 Phase 5 — a Cascader starts from `value`, else `defaultValue`: a key, a key list
      //  while `multiple` — the render reads the same.)
      if (type === CASCADER_TYPE) {
        const keys = cascaderStartKeys(props);
        return cascaderMultiple(props) ? keys : (keys[0] ?? null);
      }
      if (type === "RangeSlider") {
        const { min, max } = catalogSliderRange(node);
        return catalogRangeValue(
          props.value,
          min,
          max,
          Number(props.step ?? 1),
        );
      }
      return props.value;
    }
    default:
      return props[prop];
  }
}

/** ADR-309 — the date family whose `value` · `defaultValue` the document stores (`dateValueRead.ts`). */
export const CATALOG_DATE_VALUE_TYPES: ReadonlySet<string> = new Set([
  "DateField",
  "TimeField",
  "DatePicker",
  "DateRangePicker",
  "Calendar",
  "RangeCalendar",
]);

export const CATALOG_DELEGATED_DOM: Readonly<
  Record<string, DelegatedDomBinding>
> = DELEGATED;
