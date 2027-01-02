import { getPrimitiveBinding } from "../bindings";
import { catalogS2RacProps } from "../bindings/s2RacProps";
import { LISTBOX_PICKER_TYPES } from "./pickerSelection";
import { STEP_LIST_TYPE } from "../rule/stepList";
import { CASCADER_TYPE } from "./cascader";

import {
  OWNER_DRAWN_PART_HOSTS,
  OWNER_DRAWN_PART_OWNERS,
} from "../resolvers/resolveDelegatedChildFontSize";

import { createElement, type ElementType, type ReactElement } from "react";
import { ChunkBoundary } from "../../chunk/ChunkBoundary";
import { chunkFailure } from "../../chunk/ChunkFailure";
import { catalogSelectionCountOf } from "./actionBarContainer";
import { catalogSharedColorOf } from "./sharedPicker";
import {
  catalogFormFieldsOf,
  catalogFormOf,
  catalogValidationErrors,
  catalogValidationReads,
  catalogValidationRulesOf,
  catalogValidationStateProp,
} from "./fieldValidation";

import {
  CatalogLoadMoreSpinner,
  type CatalogLoadMoreLook,
} from "./loadMoreSpinner.components";

import {
  CATALOG_SECTION_TYPES,
  isCollectionItemOf,
  isCollectionWrapperOf,
} from "../document/collectionItems";
import {
  catalogGroupDisabledKeys,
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
  IS_OPEN,
  type CatalogControlled,
  type CatalogStateProp,
} from "./runtimeStateProps";

import { CATALOG_LABEL_NODE_FIELDS, catalogStepListInput } from "./presence";
import { catalogEmptyStateType } from "../nesting/nestingRules";
import {
  type DelegatedDomInput,
  catalogTypeName,
  childrenOf,
  str,
  bool,
  marker,
  renderAll,
  catalogDomPartParent,
} from "./delegatedDom.base";
import { groupTypeOf, domGet } from "./delegatedDom.base";
import { catalogDomPart } from "./domParts";
export {
  catalogStateSourceValue,
  CATALOG_DATE_VALUE_TYPES,
} from "./delegatedDom.base";
export {
  type CatalogFieldControl,
  type DelegatedDomInput,
  catalogLoadStateRenderer,
  catalogEmptyState,
  catalogTypeName,
  catalogOwnerDrawnPart,
  childrenOf,
  children,
  str,
  bool,
  marker,
  renderAll,
  catalogDomPartParent,
  ToggleIndicatorContext,
  TagGroupRunContext,
  tagKey,
  tagGroupLabelled,
  tagChipText,
  tagGroupTags,
  type AuthoredDomAttributes,
} from "./delegatedDom.base";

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

/** Whether a collection child is its empty state (rendered by `catalogEmptyState`, not as an item). */
export const isEmptyStateChild = (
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
  /** The spinner of `Item`'s kind — the caller's, not found from `Item` (that would ask for every
   *  list family's part: ADR-353). */
  kind: CatalogLoadMoreLook,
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
  const look = loadMoreLook(kind, catalogTypeName(root, node));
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
 * The S2 spinner of a load-more item (`CatalogLoadMoreSpinner`): by RAC item kind (`tree` ·
 * `list` = GridList · `menu` = ListBox · Menu · `table`); a CardView draws none (S2 `CardView` — an
 * empty sentinel).
 */
function loadMoreLook(
  kind: CatalogLoadMoreLook,
  ownerType: string,
): CatalogLoadMoreLook | undefined {
  return kind === "list" && ownerType === "CardView" ? undefined : kind;
}

/**
 * ADR-310 Decision 11 — a run over an item's own data (①) loads its own next rows: its load-more
 * item (`__load-more:<item>`) asks its collection, grows its window (keyed by the item) and spins
 * while that collection loads more — beside the owner's (`catalogLoadMoreItem`).
 */
export function runLoadMoreItem(
  input: DelegatedDomInput,
  last: CatalogConsumerNode,
  Item: ElementType,
  kind: CatalogLoadMoreLook,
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
  const look = loadMoreLook(kind, catalogTypeName(input.root, input.node));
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
  kind: CatalogLoadMoreLook,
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
    const sentinel = end && runLoadMoreItem(input, record, Item, kind);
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
          const inner = childEnd && runLoadMoreItem(input, child, Item, kind);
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

/** RAC keeps its first `defaultSelectedKeys`: a changed authored set builds the collection again. */

/**
 * S2 · RAC `disabledKeys` of a collection (부록 D.3 2단계, 2026-11-23): the keys its group stores
 * (a bound one's with its disabled field's rows — the resolver's). None = RAC's own (none).
 */
export function disabledKeysProp(props: Readonly<Record<string, unknown>>): {
  disabledKeys?: string[];
} {
  const keys = catalogGroupDisabledKeys(props);
  return keys.length ? { disabledKeys: keys } : {};
}

export const selectionKey = (base: string, keys: readonly string[] | "all") =>
  keys.length ? `${base}|selected:${JSON.stringify(keys)}` : base;

/**
 * ADR-280 Decision 4 — a node's RAC state in this render: the running Preview's runtime value
 * (a rule's write, the user's change), else what it starts with (`catalogRuntimeStateOf` — the
 * dispatcher reads the same).
 */
export const runtimeState = (input: DelegatedDomInput, prop: string): unknown =>
  catalogRuntimeStateOf(
    input.root,
    input.root.domInputs.get(input.node.id) ?? input.node,
    input.runtimeProps?.(input.node.id),
    prop,
    input.runtimeProps,
  );

/** ADR-280 Decision 4 — the state prop to RAC: controlled in a running Preview, else its default. */
export const controlled = <N extends CatalogStateProp, V>(
  input: DelegatedDomInput,
  names: N,
  value: V,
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
export const domLookup = (input: DelegatedDomInput) => ({
  get: (id: string) => input.root.domInputs.get(id),
  typeOf: (entry: CatalogConsumerNode) => catalogTypeName(input.root, entry),
});

/**
 * S2 `useActionBarContainer` — a collection's selection count in the DOM: its running Preview's
 * selection (the record's runtime value), else the declared one.
 */
export function catalogDomSelectionCount(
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
 * A field an Autocomplete drives (its SearchField · TextField): RAC gives it the text through the
 * Autocomplete's context — a value of its own would beat it (the Autocomplete's `inputValue` is
 * the controlled state, ADR-280).
 */
export const inAutocomplete = (input: DelegatedDomInput) => {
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
export const openState = (
  input: DelegatedDomInput,
): CatalogControlled<typeof IS_OPEN, boolean> | { defaultOpen?: unknown } =>
  input.setRuntimeProps
    ? controlled(input, IS_OPEN, runtimeState(input, "isOpen") === true)
    : { defaultOpen: input.node.props.isOpen ?? input.node.props.defaultOpen };

/** The element's key: one key while controlled; else (a static render) the start state re-keys. */
export const stateKey = (input: DelegatedDomInput, uncontrolledKey: string) =>
  input.setRuntimeProps ? marker(input).key : uncontrolledKey;

export const opt = (value: unknown) =>
  value === undefined || value === null || value === ""
    ? undefined
    : String(value);

export const num = (value: unknown) =>
  value === undefined ? undefined : Number(value);

/** Nearest ancestor Form's field layout props (Preview `resolveInheritedFormFieldProps`). */
export function inheritedForm(input: DelegatedDomInput) {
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
/** The rule's size · variant marks a node's element carries. */
export function chromeData(input: DelegatedDomInput, type: string) {
  const rule = input.root.runtime.graph.library.rules.get(type);
  return {
    "data-size": str(input.node.props.size ?? rule?.defaultSize ?? "M"),
    "data-variant": str(
      input.node.props.variant ?? rule?.defaultVariant ?? "default",
    ),
  };
}
/**
 * A part's derived values, read by the record id its props carry — as the part renders, so it
 * re-renders alone when only its record changes (Timeline items · StepList steps).
 */
export function partDerived(input: DelegatedDomInput, props: object) {
  const id = (props as { readonly "data-catalog-id"?: unknown })[
    "data-catalog-id"
  ];
  return input.root.domInputs.get(String(id))?.derivedProps;
}
export function chrome(input: DelegatedDomInput, type: string) {
  return { className: `react-aria-${type}`, ...chromeData(input, type) };
}

/**
 * A lazy root under a host drawn at once: what reaches the delegated element after it is made (the
 * author's HTML id · class · name — `withHtmlId`) goes to the drawn root's props (`draw`), not to
 * `Suspense` (ADR-335 Phase 2 — before it FilterBar · FilterChip · EventCalendar · its view dropped
 * them).
 */
export function LazyRootHost({
  draw,
  ...given
}: {
  draw: (given: Record<string, unknown>) => ReactElement;
} & Record<string, unknown>): ReactElement {
  return createElement(
    ChunkBoundary,
    { fallback: null, failed: chunkFailure },
    draw(given),
  );
}

/**
 * RAC TreeItems of resolved TreeItem records (shared `TreeItem`: title/childItems); their other
 * children render as the item's content.
 */
/**
 * A Tree's expansion keys: the declared list, or one key (an interaction's `expand` capability
 * carries the item key it names).
 */
export function treeKeys(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return typeof value === "string" && value ? [value] : [];
}

export const container =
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
  "otpinput",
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
export function catalogDomFieldValidate(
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
export function catalogDomValidationWatched(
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

/**
 * A record's authored S2 §9 hidden props (binding `editorHidden` — `s2RacProps.ts`), for RAC.
 * (ADR-359 Phase 3 exception — open: which keys, and their document values, are the record's; the
 * compiler does not judge a spread of it. The binding contract judges them when written.)
 */
export function hiddenRacProps(
  input: DelegatedDomInput,
): Record<string, unknown> {
  return catalogS2RacProps(
    getPrimitiveBinding(catalogTypeName(input.root, input.node))?.props.accepts,
    input.node.props,
  );
}

export function fieldBase(input: DelegatedDomInput) {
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
    ? createElement(catalogDomPart("ToggleIndicatorPart"), {
        key: node.id,
        type,
        nodeKey: node.id,
      })
    : null;
}

/** ADR-256 Phase 9 — whether a Select record is a calendar month · year picker's child. */
export function isCalendarPicker(
  input: DelegatedDomInput,
  select: CatalogConsumerNode,
): boolean {
  const parent = input.root.domInputs.get(select.parentId);
  const type = parent && catalogTypeName(input.root, parent);
  return type === "CalendarMonthPicker" || type === "CalendarYearPicker";
}

export function sharedPickerColor(
  input: DelegatedDomInput,
): string | undefined {
  return catalogSharedColorOf(
    input.node,
    (id) => input.root.domInputs.get(id),
    (node) => catalogTypeName(input.root, node),
  );
}

/**
 * ADR-353 — the installed delegated DOM bindings. A family module (`dom/delegated.<family>.ts`) adds its
 * entries through `installCatalogDelegatedDom` (`domInstall.ts` calls it); nothing here imports a family.
 */
const DELEGATED: Record<string, DelegatedDomBinding> = {};

/** Adds a family's delegated bindings (idempotent — the same entries again change nothing). */
export function installCatalogDelegatedDom(
  entries: Readonly<Record<string, DelegatedDomBinding>>,
): void {
  Object.assign(DELEGATED, entries);
}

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

export const CATALOG_DELEGATED_DOM: Readonly<
  Record<string, DelegatedDomBinding>
> = DELEGATED;
