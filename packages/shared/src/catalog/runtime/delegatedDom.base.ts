// delegatedDom.runtime.ts 와 delegatedDom.components.tsx 가 같이 쓰는 선언 — 두 파일이 서로를 import 하는 순환을
// 끊으려고 runtime 에서 옮겼다. runtimeStateProps.ts 가 읽는 시작 상태 값 (catalogStateSourceValue) 도 여기 있다.
// 이 파일은 runtime · components 어느 쪽도 값으로 import 하지 않는다.
import type { CatalogListPage } from "./listPage";
import { eventCalendarSelectedView } from "./eventCalendarSource";
import { scheduleToday } from "../../collections/scheduleTimeZone";
import {
  catalogResizableStartCollapsed,
  catalogResizableHandleStateProps,
  RESIZABLE_HANDLE_TYPE,
  RESIZABLE_PANEL_TYPE,
} from "./resizablePanels";
import { catalogRangeValue } from "./rangeSliderValue";
import { STEP_LIST_TYPE } from "../rule/stepList";
import { CASCADER_TYPE, cascaderMultiple, cascaderStartKeys } from "./cascader";
import { catalogRatingStart } from "./rating";
import { catalogStepListStates } from "./stepListState";
import { isPropVar } from "../document/valueType";
import { catalogSideNavPanelCollapsed } from "./sideNav";
import {
  catalogCalendarOverride,
  catalogCalendarValue,
  catalogDateStartValue,
} from "./dateValueRead";
import {
  CATALOG_SELECTION_GROUP_TYPES,
  catalogGroupExpansion,
  catalogGroupSelection,
} from "./groupSelection";
import type { CatalogFilterBarAccess } from "./filterBarAccess";
import type { CatalogCascaderLevels } from "./cascaderLevels";
import { OWNER_DRAWN_PART_OWNERS } from "../resolvers/resolveDelegatedChildFontSize";
import {
  createContext,
  createElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { type Key } from "react-aria-components/Collection";
import { useComponentStrings } from "../../i18n/componentStrings";
import { ProgressCircle } from "../../components/ProgressCircle";
import { type TagRowsState } from "../../components/TagGroup";
import type { DefinitionId } from "../document/types";
import { resolveStaticItemKey } from "../slotRoles";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import {
  catalogAbsentByValue,
  catalogPartParent,
  catalogSliderRange,
  catalogStepListInput,
} from "./presence";
import { catalogEmptyStateType } from "../nesting/nestingRules";
import { catalogDomSlot } from "./racSlot";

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
  /** ADR-335 — a Pagination record's page in a running Preview (its list's). */
  readonly paginationPage?: (recordId: string) => CatalogListPage | undefined;
  /** ADR-335 — a Pagination's slot press in a running Preview: its list steps or shows a page. */
  readonly paginate?: (
    recordId: string,
    to: number | "previous" | "next",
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

/** S2's first-load spinner in an empty collection (`loadingState: "loading"` — S2 `centeredWrapper`). */
function catalogLoadingEmptyState(): ReactElement {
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

function CollectionLoadError(): ReactElement {
  const t = useComponentStrings();
  return createElement("span", { role: "alert" }, t("loadFailed"));
}

const catalogLoadErrorEmptyState = () => createElement(CollectionLoadError);

/** A failed request is not a successful search that returned no matches. */
export function catalogLoadStateRenderer(state: unknown, notice: unknown) {
  if (state === "loading") return catalogLoadingEmptyState;
  if (state === "error" && notice === "failed")
    return catalogLoadErrorEmptyState;
  return undefined;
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
  const renderEmptyState = catalogLoadStateRenderer(
    loadingState,
    input.node.props.dataNotice,
  );
  if (renderEmptyState) return { renderEmptyState };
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

export const str = (value: unknown) => String(value || "");

export const bool = (value: unknown) => Boolean(value);

// (An item's RAC id is its key — `resolveStaticItemKey`: a new id remounts the item, RAC refuses an
// item whose id changes in place — G5 example 8.)
// (ADR-359 Phase 3 exception — `slot` is the node's DOM slot, marked on the element whatever it is: a
// part that declares no `slot` (Breadcrumb · GridListItem · ColorSwatchPickerItem · DisclosureGroup ·
// ListBoxItem · TabPanels · Token) is handed it too.)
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

export const renderAll = (input: DelegatedDomInput, list = children(input)) =>
  list.map((child) => input.renderChild(child.id));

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
export type ToggleRenderProps = {
  isSelected: boolean;
  isIndeterminate?: boolean;
};

export type ToggleIndicators = Readonly<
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
export const LABEL_PASS_THROUGH_TYPES = new Set([
  "Group",
  "frame",
  "FieldLabel",
]);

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

/** A DOM record's type, as `groupSelection.ts` reads it. */
export const groupTypeOf =
  (root: CatalogCompositionRoot) => (record: CatalogConsumerNode) =>
    catalogTypeName(root, record);

/** What a StepList starts with: its two keys through the state rule (the Canvas draws the same). */
export function catalogStepListStart(
  root: CatalogCompositionRoot,
  list: CatalogConsumerNode,
) {
  return catalogStepListStates(
    catalogStepListInput(list, domGet(root), groupTypeOf(root)),
  );
}

export const domGet = (root: CatalogCompositionRoot) => (id: string) =>
  root.domInputs.get(id);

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
