import { CATALOG_EMPHASIS_FROM_GROUP } from "../document/s2PropAlignment";
import {
  CATALOG_GANTT_DECIDED_PROP,
  CATALOG_SIZE_PASS_THROUGH,
  CATALOG_SIZE_PROPAGATION,
  CATALOG_SIZE_CONTEXT_OF,
  catalogSizedChildTypes,
} from "../document/sizePropagation";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import {
  CATALOG_OPEN_BODY_TYPES,
  catalogOpenHostOf,
} from "./runtimeStateProps";
import {
  CATALOG_PICKER_CALENDAR_PROPS,
  CATALOG_PICKER_RANGE_CALENDAR_PROPS,
  catalogCalendarPicker,
  catalogListPicker,
  catalogTypeName,
} from "./delegatedDom.runtime";
import { catalogSelectionGroupOf } from "./groupSelection";
import { catalogActionBarCollectionOf } from "./actionBarContainer";
import { catalogPickerTimeFieldOf } from "./presence";

const parentLookup =
  (root: CatalogCompositionRoot) =>
  (id: string): CatalogConsumerNode | undefined =>
    root.domInputs.get(id);

/**
 * 2026-10-14 (사용자 「모든컴퍼넌트와 컴퍼넌트 자식들 전수조사후 불필요하게 등록된 프러퍼티 제거」): a
 * node's props its owner decides where it sits — the value written on the node has no effect there,
 * so the Design panel does not offer it (the owner's notice says where it is edited). Elsewhere the
 * node's own value is its.
 *
 * - size: an owner whose `size` reaches the node (`CATALOG_SIZE_PROPAGATION` — a group's items, a
 *   field's parts, a ButtonGroup's buttons — the resolver's `applyOwnerSize` sets it over the node's).
 * - a toggle in its group (`CATALOG_SIZE_CONTEXT_OF`): its size and emphasis are the group's
 *   (`CATALOG_EMPHASIS_FROM_GROUP` — S2 `CheckboxContext`), and a Checkbox's error message is too —
 *   S2 forces a grouped Checkbox's own invalid off (the group's help text). Its name and value stay
 *   its own: RAC's grouped item is `name: props.name || group's` and its value is its key in the
 *   group and its form value (S2 passes both — 2026-10-15).
 * - a Select's · ComboBox's ListBox: RAC's picker owns the selection (its `ListStateContext`), so
 *   the list's selection mode and its items' Selected are the picker's.
 * - a DatePicker's · DateRangePicker's calendar (`CATALOG_PICKER_CALENDAR_PROPS` — ADR-256 Phase 9),
 *   and its time field (S2 `CalendarPopover`, 2026-11-18 — `PICKER_TIME_FIELD_PROPS`).
 * - an overlay body in its trigger (2026-11-11 사용자 결정 「뜨는 창 쪽을 숨김」): a Modal · Popover ·
 *   Tooltip · SheetOverlay inside a trigger · picker · submenu — open is the trigger's (RAC: the
 *   body's own `isOpen` beats the trigger's context and the press stops opening it). A body
 *   standing alone keeps its own.
 */
export interface CatalogOwnerDecidedProps {
  /** The nearest owner's type — the notice names it. */
  readonly owner: string;
  readonly keys: ReadonlySet<string>;
}

/** A grouped toggle's props besides size and emphasis (see above). */
const GROUP_ITEM_PROPS: Readonly<Record<string, readonly string[]>> = {
  Checkbox: ["errorMessage"],
};

const PICKER_LIST_PROPS = ["selectionMode", "disallowEmptySelection"];
const PICKER_ITEM_PROPS = ["isSelected"];
const OVERLAY_BODY_OPEN_PROPS = ["isOpen", "defaultOpen"];
/** A picker's time field: its value, granularity, hour cycle, time zone and bounds are the picker's. */
const PICKER_TIME_FIELD_PROPS = [
  "value",
  "defaultValue",
  "granularity",
  "hourCycle",
  "hideTimeZone",
  "shouldForceLeadingZeros",
  "minValue",
  "maxValue",
  "placeholderValue",
];

/**
 * The types an owner can decide props of — the rest have none, so a caller skips the ancestor walk
 * (the Design panel reads this on every document step).
 */
export const CATALOG_OWNER_DECIDED_TYPES: ReadonlySet<string> = new Set([
  ...Object.keys(CATALOG_SIZE_CONTEXT_OF),
  ...Object.values(CATALOG_SIZE_PROPAGATION).flat(),
  "ListBox",
  "ListBoxItem",
  // (ADR-334: a Gantt's Toolbar · Table — the Size · Density written on the Gantt root.)
  "Toolbar",
  "Table",
  // (ADR-308: a standalone-capable item in a selection group — its Selected is the group's.)
  "Card",
  "ToggleButton",
  "Checkbox",
  "Calendar",
  "RangeCalendar",
  "TimeField",
  // (S2 `renderActionBar`: a CardView's · Table's · Tree's ActionBar counts its selection.)
  "ActionBar",
  ...CATALOG_OPEN_BODY_TYPES,
]);

export function catalogOwnerDecidedProps(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogOwnerDecidedProps | undefined {
  const type = catalogTypeName(root, node);
  if (!CATALOG_OWNER_DECIDED_TYPES.has(type)) return undefined;
  const parentOf = (child: CatalogConsumerNode) =>
    child.parentId ? root.domInputs.get(child.parentId) : undefined;
  const ancestor = (of: string) => {
    for (let cursor = parentOf(node); cursor; cursor = parentOf(cursor))
      if (catalogTypeName(root, cursor) === of) return cursor;
    return undefined;
  };
  let owner: string | undefined;
  const keys = new Set<string>();
  const add = (from: CatalogConsumerNode, list: Iterable<string>) => {
    owner ??= catalogTypeName(root, from);
    for (const key of list) keys.add(key);
  };

  // ADR-334 — a Gantt's Toolbar · Table: the Size · Density written on the Gantt root are its.
  // (An EventCalendar's header Toolbar: its root's Size — 사용자 지적 2026-12-08.)
  const ganttDecided = node.props[CATALOG_GANTT_DECIDED_PROP];
  if (Array.isArray(ganttDecided)) {
    const gantt = ancestor("Gantt") ?? ancestor("EventCalendar");
    if (gantt) add(gantt, ganttDecided.map(String));
  }

  const groupType = CATALOG_SIZE_CONTEXT_OF[type];
  // (An ActionButton in a Toolbar — the same S2 action group context, 2026-11-14.)
  const group =
    (groupType ? ancestor(groupType) : undefined) ??
    (type === "ActionButton" ? ancestor("Toolbar") : undefined);
  if (group)
    add(group, [
      ...(typeof group.props.size === "string" ? ["size"] : []),
      ...(CATALOG_EMPHASIS_FROM_GROUP[type] === groupType
        ? ["isEmphasized"]
        : []),
      ...(GROUP_ITEM_PROPS[type] ?? []),
      ...(type === "ActionButton" ? ["isQuiet", "staticColor"] : []),
    ]);
  if (!keys.has("size")) {
    let sizeOwner = sizeOwnerOf(root, node);
    // (An owner that takes its size from its own owner — a TagGroup's TagList — is not where the
    // size is edited: the notice names the top one.)
    for (let next = sizeOwner && sizeOwnerOf(root, sizeOwner); next;)
      [sizeOwner, next] = [next, sizeOwnerOf(root, next)];
    if (sizeOwner) add(sizeOwner, ["size"]);
  }

  if (type === "ListBox") {
    const picker = catalogListPicker(root, node);
    if (picker) add(picker, PICKER_LIST_PROPS);
  } else if (type === "ListBoxItem") {
    const list = ancestor("ListBox");
    const picker = list ? catalogListPicker(root, list) : undefined;
    if (picker) add(picker, PICKER_ITEM_PROPS);
  } else if (type === "Calendar" || type === "RangeCalendar") {
    const picker = catalogCalendarPicker(root, node);
    if (picker)
      add(
        picker,
        type === "RangeCalendar"
          ? CATALOG_PICKER_RANGE_CALENDAR_PROPS
          : CATALOG_PICKER_CALENDAR_PROPS,
      );
  }
  if (type === "TimeField") {
    const at = catalogPickerTimeFieldOf(node, parentLookup(root), (record) =>
      catalogTypeName(root, record),
    );
    if (at) add(at.picker, PICKER_TIME_FIELD_PROPS);
  }
  // ADR-308 Decision 4 · 5 — a Card · ToggleButton · Checkbox in its selection group: its Selected
  // is the group's (the group's Value field) — alone it stays its own (RAC's own state).
  if (type === "Card" || type === "ToggleButton" || type === "Checkbox") {
    const selectionGroup = catalogSelectionGroupOf(
      node,
      (id) => root.domInputs.get(id),
      (record) => catalogTypeName(root, record),
    );
    if (selectionGroup) add(selectionGroup, ["isSelected"]);
  }
  // S2 `renderActionBar` (부록 D.3 2단계, 2026-11-23) — a collection's ActionBar: its count is the
  //   collection's selection (S2's `ActionBarContext`), not a value of its own.
  if (type === "ActionBar") {
    const collection = catalogActionBarCollectionOf(
      node,
      (id) => root.domInputs.get(id),
      (record) => catalogTypeName(root, record),
    );
    if (collection) add(collection, ["selectedItemCount"]);
  }
  if (CATALOG_OPEN_BODY_TYPES.has(type)) {
    const host = catalogOpenHostOf(root, node.id, (record) =>
      catalogTypeName(root, record),
    );
    if (host) add(host, OVERLAY_BODY_OPEN_PROPS);
  }
  return owner ? { owner, keys } : undefined;
}

/**
 * The owner whose `size` the resolver sets on `node` (`applyOwnerSize`): the nearest structural
 * parent — layout containers passed through — when it propagates its size to the node's type.
 */
function sizeOwnerOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  const parentOf = (child: CatalogConsumerNode) =>
    child.parentId ? root.domInputs.get(child.parentId) : undefined;
  let owner = parentOf(node);
  while (owner && CATALOG_SIZE_PASS_THROUGH.has(catalogTypeName(root, owner)))
    owner = parentOf(owner);
  return owner &&
    typeof owner.props.size === "string" &&
    catalogSizedChildTypes(catalogTypeName(root, owner), owner.props)?.includes(
      catalogTypeName(root, node),
    )
    ? owner
    : undefined;
}
