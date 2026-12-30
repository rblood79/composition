/**
 * ADR-284 Phase 3 — 「검색 추가」 · 「이 컨트롤로 거르기」: one user action that makes the four parts
 * of a filter a bound list reads (Decision 7 — 기능 이름 하나 = 동작 하나):
 *
 * 1. a control (SearchField · Select · RadioGroup · TagGroup · Checkbox · DatePicker ·
 *    DateRangePicker) — placed before the list, or the one the author picked,
 * 2. a page variable it writes (`stateVariable`, owned by the list's page),
 * 3. its rule — When the control's value changes → Do `setState` the variable to the event value,
 * 4. a condition in the list's view (the built-in `binding.view`, or the shared view it reads)
 *    comparing the field with the variable — the comparison and the value that skips it from the
 *    defaults table (Decision B-7: a picker = 같음 / 그 중 하나, typed text = 포함).
 *
 * Both entry points run the same planner (`catalogFilterCommand`); only the control part differs
 * (insert vs. the existing node), so the variable · rule · condition are the same document. A
 * picker's items come from the field's values, and a single picker gets 「전체」 (`all`) — the
 * value that skips the condition. Everything is one transaction (one Undo).
 *
 * Connections are read back from the document (`catalogFilterConnections`): a condition whose value
 * or `enabled` reads a variable, and the controls whose rules set that variable. Re-entering edits
 * that condition; it never makes a second variable or rule.
 */
import {
  chartBrushMode,
  chartRangeToolsOn,
  chartSyncRangeRole,
  FIELD_ID_PATH_JOIN,
} from "@composition/rendering";
import {
  chartRange,
  chartSelectedValues,
} from "../../../../../packages/shared/src/interactions/concepts/chart";
import { readPropSource } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { fieldReferenceOf } from "../../../../../packages/shared/src/collections/fieldReference";
import { catalogGroupSelectionStoreProp } from "../../../../../packages/shared/src/catalog/runtime/groupSelection";
import { catalogReferenceTargets } from "../../../../../packages/shared/src/catalog/runtime/referenceTargets";
import { catalogActionsDeep } from "../../../../../packages/shared/src/catalog/document/interactionActions";
import { registerCodeViewActions } from "./codeViewActions";
import {
  COLLECTION_FAMILIES,
  GROUP_ITEM_TYPES,
  insertCollectionItem,
  insertGroupItem,
} from "../../../../../packages/shared/src/catalog/commands/collections";
import {
  stageOver,
  type CatalogCommand,
  type CatalogCommandPlan,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import { addRecord } from "../../../../../packages/shared/src/catalog/commands/project";
import {
  insertNodes,
  removeTargets,
} from "../../../../../packages/shared/src/catalog/commands/structure";
import {
  addView,
  catalogViewUsers,
  promoteBindingView,
  updateView,
} from "../../../../../packages/shared/src/catalog/commands/views";
import { nodePosition } from "../../../../../packages/shared/src/catalog/resolution/positions";
import { setFields } from "../../../../../packages/shared/src/catalog/commands/fields";
import { conceptStateOf } from "../../../../../packages/shared/src/interactions/conceptState";
import { COMPONENT_INTERACTION_SPECS } from "../../../../../packages/shared/src/interactions/componentInteractionSpecs";
import type {
  ComponentInteractionSpec,
  ValueTypeId,
} from "../../../../../packages/shared/src/interactions/concepts/types";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import type {
  DataBindingRef,
  EntryId,
  InteractionEntry,
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
  NodeParent,
  StateVariableEntry,
  ViewComparison,
  ViewCondition,
  ViewConditionGroup,
  ViewEntry,
  ViewQuery,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogReader } from "../../../../../packages/shared/src/catalog/transactions/transaction";
import {
  VIEW_COMPARISONS_BY_KIND,
  viewFieldKind,
} from "../../../../../packages/shared/src/collections/view/comparison";
import {
  VIEW_PATH_JOIN,
  viewFieldOf,
  viewRunReferences,
  viewRunSchema,
  type ViewRunField,
} from "../../../../../packages/shared/src/collections/view/evaluate";
import { parseRuleValueRef } from "../../../../../packages/shared/src/interactions/valueRef";
import {
  catalogDefinitionAccepts,
  catalogPalettePlacesType,
  catalogTypeAccepts,
} from "./creationContract";
import { catalogBindingCommand } from "./dataBindingCommand";
import { catalogParentOfNode } from "./insertParent";
import {
  catalogInteractionsCommand,
  catalogInteractionsOf,
  catalogNewInteraction,
} from "./interactions";
import { catalogItemRowFill } from "./itemInsert";
import {
  catalogCreationProps,
  catalogCreationStyle,
  catalogPaletteDefinitionId,
} from "./paletteInsert";
import {
  catalogCardFieldCommand,
  catalogCardFields,
  catalogRowTemplateId,
} from "./rowTemplate";
import {
  catalogNodePage,
  catalogVariableCommands,
  catalogVariableNameConflict,
  catalogVariableOwner,
} from "./stateVariables";

/**
 * The value a filter control writes — what its condition compares with (연구 §4.1): typed text ·
 * one key · several keys · on/off · a number · a date · a date range.
 */
export type CatalogFilterShape =
  "text" | "key" | "keys" | "check" | "number" | "date" | "range";

/**
 * A control 「검색 추가」 · 「이 컨트롤로 거르기」 wire to a list — one RAC value state of a palette
 * type (2026-10-27 사용자 보고 「Slider · ComboBox · Switch 누락」: the 7-row hand table became this
 * derivation from the interaction registry, as breakdown §1 asked — 「손 표 금지」).
 */
export interface CatalogFilterControl {
  /** `<type>`, or `<type>:input` for a ComboBox's typed text (its other value is the chosen key) and `Chart:range`. */
  readonly id: string;
  /** The palette type placed (or picked). */
  readonly type: string;
  /** The When its rule listens to, and the event argument it writes (`!event.<arg>`). */
  readonly trigger: string;
  readonly arg: string;
  readonly shape: CatalogFilterShape;
  /** The variable's type. */
  readonly valueType: StateVariableEntry["valueType"];
  /**
   * Its items come from the field's values — the item type, whether it joins as a group's item
   * (Radio · Checkbox · ToggleButton) or a collection's, whether 「전체」 leads (one key).
   */
  readonly items?: {
    readonly type: string;
    readonly group: boolean;
    readonly all: boolean;
  };
  /**
   * 「검색 추가」 can place a new one: no items, or items made from the field's values. Tabs (a
   * TabPanel per Tab) · Tree (nested) · Table · CardView (rows) filter only as the control the
   * author already made.
   */
  readonly insertable: boolean;
  /**
   * ADR-352 G7 — a state the page only observes (a Chart's `visibleRange`): the variable follows it
   * (`StateVariableEntry.source`), so no rule writes it and no prop reads it back.
   */
  readonly follows?: string;
}

/** The picker's 「전체」 item key — the value that skips the condition. */
export const CATALOG_FILTER_ALL = "all";
/** At most this many field values become items (the rest are reachable by typing a filter). */
const ITEM_LIMIT = 20;

/** A filter control's id (`CatalogFilterControl.id`). */
export type CatalogFilterControlKind = string;

/** The RAC sections whose state is a control's value (not open · expansion · focus · sort). */
const VALUE_CONCEPTS: ReadonlySet<string> = new Set([
  "value",
  "valueCommit",
  "toggle",
  "singleSelection",
  "multiSelection",
  "inputValue",
]);
const SHAPE_OF: Partial<Record<ValueTypeId, CatalogFilterShape>> = {
  string: "text",
  key: "key",
  keys: "keys",
  strings: "keys",
  boolean: "check",
  number: "number",
  numberRange: "range",
  date: "date",
  dateRange: "range",
};
const VARIABLE_TYPE: Readonly<
  Record<CatalogFilterShape, StateVariableEntry["valueType"]>
> = {
  text: "string",
  key: "string",
  keys: "array",
  check: "boolean",
  number: "number",
  date: "object",
  range: "object",
};
const SHAPE_ORDER: readonly CatalogFilterShape[] = [
  "text",
  "key",
  "keys",
  "check",
  "number",
  "date",
  "range",
];
/** Select · ComboBox hold their items in their ListBox (`collections.ts` — the ListBox family). */
const LISTBOX_PICKERS: ReadonlySet<string> = new Set(["Select", "ComboBox"]);

/** A selection control's items as 「검색 추가」 makes them; `null` = it cannot make them. */
function filterItemsOf(
  type: string,
  shape: CatalogFilterShape,
): CatalogFilterControl["items"] | null | undefined {
  if (shape !== "key" && shape !== "keys") return undefined;
  const all = shape === "key";
  const group = GROUP_ITEM_TYPES[type]?.[0];
  // (A group item carries the field's value as its RAC `value` — Radio · Checkbox. A ToggleButton's
  // key is its node id, so a ToggleButtonGroup of field values cannot be made.)
  if (group)
    return "value" in catalogTypeAccepts(group)
      ? { type: group, group: true, all }
      : null;
  const family = COLLECTION_FAMILIES.find((item) => item.owner === type);
  if (family && !family.panels && !family.recursive)
    return { type: family.item, group: false, all };
  if (LISTBOX_PICKERS.has(type))
    return { type: "ListBoxItem", group: false, all };
  return null;
}

export const CATALOG_FILTER_CONTROLS: readonly CatalogFilterControl[] = (() => {
  const out: CatalogFilterControl[] = [];
  for (const [type, spec] of Object.entries(
    COMPONENT_INTERACTION_SPECS as Readonly<
      Record<string, ComponentInteractionSpec>
    >,
  )) {
    // (An Autocomplete's typed text filters the collection it holds — RAC `filter` — not a value
    // the page reads.)
    if (type === "Autocomplete") continue;
    for (const use of spec.concepts) {
      const concept = use.concept;
      const state = concept.state;
      if (!state || use.owner === "item" || use.owner === "trigger") continue;
      if (!VALUE_CONCEPTS.has(concept.id)) continue;
      const shape = SHAPE_OF[state.valueType];
      if (!shape) continue;
      const id = concept.id === "inputValue" ? `${type}:input` : type;
      if (out.some((control) => control.id === id)) continue;
      // (A Chart's selection keys name marks, not field values — the variable follows the chosen
      //  marks' values instead.)
      if (type === "Chart" && concept.id === "multiSelection") {
        out.push({
          id,
          type,
          trigger: chartSelectedValues.state.callback,
          arg: "values",
          shape: "keys",
          valueType: VARIABLE_TYPE.keys,
          insertable: false,
          follows: chartSelectedValues.state.prop,
        });
        continue;
      }
      const items = filterItemsOf(type, shape);
      out.push({
        id,
        type,
        trigger: state.callback,
        arg: concept.args?.[state.callback]?.[0] ?? "value",
        shape,
        valueType: VARIABLE_TYPE[shape],
        ...(items ? { items } : {}),
        // (The palette's Menu entry places a MenuTrigger: its Menu filters only as the author's.)
        insertable: items !== null && catalogPalettePlacesType(type),
      });
    }
  }
  // (A Chart's zoomed range — `{ start, end }` of its axis values and their list. Its other value is
  //  the chosen marks' values — `Chart`, above.)
  out.push({
    id: "Chart:range",
    type: "Chart",
    trigger: chartRange.state.callback,
    arg: "value",
    shape: "range",
    valueType: "object",
    insertable: false,
    follows: chartRange.state.prop,
  });
  return out.sort(
    (a, b) => SHAPE_ORDER.indexOf(a.shape) - SHAPE_ORDER.indexOf(b.shape),
  );
})();

/** Whether a node reads the shared view a list's conditions go in (its range would filter itself). */
function readsListView(
  reader: CatalogReader,
  nodeId: NodeId,
  listId: NodeId,
): boolean {
  const viewIdOf = (id: NodeId) => {
    const node = reader.getEntry(id);
    return node?.kind === "node" ? node.binding?.viewId : undefined;
  };
  const shared = viewIdOf(listId);
  if (!shared) return false;
  for (let id = viewIdOf(nodeId); id;) {
    if (id === shared) return true;
    const view = reader.getEntry(id);
    id =
      view?.kind === "view" && "viewId" in view.source
        ? view.source.viewId
        : undefined;
  }
  return false;
}

/** Whether a Chart draws its marks by value, not along its axis. */
const chartSorted = (sort: unknown): boolean =>
  sort !== undefined && sort !== "none";

/** Whether a Chart's viewer can narrow its range (the drag zoom · the range buttons · a linked one). */
function chartNarrows(reader: CatalogReader, nodeId: NodeId): boolean {
  const props = Object.fromEntries(
    [
      "chartType",
      "brush",
      "zoomControls",
      "rangePresets",
      "syncId",
      "syncRange",
    ].map((key) => [
      key,
      readPropSource(reader, { kind: "node", id: nodeId }, key).value,
    ]),
  ) as unknown as Parameters<typeof chartRangeToolsOn>[0] &
    Parameters<typeof chartBrushMode>[0] &
    Parameters<typeof chartSyncRangeRole>[0];
  return (
    chartRangeToolsOn(props) ||
    chartBrushMode(props) === "zoom" ||
    chartSyncRangeRole(props) !== null
  );
}

/** A filter control by id. */
export function catalogFilterControl(
  id: CatalogFilterControlKind,
): CatalogFilterControl | undefined {
  return CATALOG_FILTER_CONTROLS.find((control) => control.id === id);
}

/** The filter controls a palette type is (a ComboBox is two: the chosen key · the typed text). */
export function catalogFilterControlsOfType(
  type: string,
): CatalogFilterControl[] {
  return CATALOG_FILTER_CONTROLS.filter((control) => control.type === type);
}

/**
 * A field type's default control in 「검색 추가」 (probe 4 — the value shape picks it): a boolean is
 * a Checkbox, a date a DatePicker, a number a NumberField, anything else a search.
 */
export function catalogDefaultFilterKind(
  type: string | undefined,
): CatalogFilterControlKind {
  if (type === "boolean") return "Checkbox";
  if (type === "date" || type === "datetime") return "DatePicker";
  if (type === "number") return "NumberField";
  return "SearchField";
}

/** A control type's first filter control (the control entry point); undefined = not a filter control. */
export function catalogFilterKindOfType(
  type: string,
): CatalogFilterControlKind | undefined {
  return catalogFilterControlsOfType(type)[0]?.id;
}

/** A schema field as the planner reads it. */
export interface CatalogFilterField extends Pick<
  ViewRunField,
  "formula" | "rollup" | "limitPart" | "encoding"
> {
  readonly id: string;
  readonly key: string;
  readonly type?: string;
  /** A path through a reference field (`[teamId, name]` — 「team.name」); absent = `[id]`. */
  readonly path?: readonly string[];
  /** A path's value of a row (the target row's field — `viewFieldOf`'s reader). */
  readonly read?: (row: unknown) => unknown;
}

/** A grouped view's field of a group by `field` (a path's result field id joins its steps). */
const groupField = (field: CatalogFilterField) =>
  `data:field:${(field.path ?? [field.id]).join(VIEW_PATH_JOIN)}` as const;

/** A field's stored path (`data:field:` ids — a reference path's steps). */
export const catalogFieldPath = (
  field: CatalogFilterField,
): readonly `data:field:${string}`[] =>
  (field.path ?? [field.id]).map((id) => `data:field:${id}` as const);

/**
 * The fields a list's view can read (ADR-284 Decision 4): its collection's own fields and, for
 * each reference field, the target's fields through it (「teamId.name」 — a condition · a sort ·
 * a grouping on the Teams row a Users row points at).
 */
export function catalogViewFields(
  table: { schema?: Parameters<typeof viewRunSchema>[0] } | undefined,
  collections: readonly {
    id: string;
    schema?: readonly { id?: string; key: string; type?: string }[];
    mockData?: readonly unknown[];
    runtimeData?: readonly unknown[];
    useMockData?: boolean;
  }[],
): CatalogFilterField[] {
  const schema = viewRunSchema(table?.schema);
  const references = viewRunReferences(collections as never);
  // The panel's request preview must see the same derived fields as the session.
  const out: CatalogFilterField[] = [...schema];
  for (const field of schema) {
    const reference = fieldReferenceOf(field);
    const target = reference && references(reference.collectionId);
    for (const step of target?.schema ?? []) {
      // (Not the key it matches — the row holds that value already — nor a further reference.)
      if (fieldReferenceOf(step) || step.id === reference!.keyField) continue;
      const path = [field.id, step.id];
      const read = viewFieldOf(
        path.map((id) => `data:field:${id}` as const),
        schema,
        references,
      )?.read;
      out.push({
        id: path.join("."),
        key: `${field.key}.${step.key}`,
        ...(step.type ? { type: step.type } : {}),
        path,
        ...(read ? { read } : {}),
      });
    }
  }
  return out;
}

/**
 * Decision B-7 — the condition a control makes on a field: the comparison (narrowed to what the
 * field's kind takes), the value, the value that skips it, the switch that turns it on.
 */
export function catalogFilterCondition(
  kind: CatalogFilterControlKind | CatalogFilterShape,
  field: CatalogFilterField,
  variableRef: string,
  checkValue?: string,
  /** A Chart's state — its range also lists its values (`sorted`: drawn by value, not along the axis). */
  chart?: { readonly sorted: boolean },
): Omit<ViewCondition, "id" | "fields"> {
  const shape =
    catalogFilterControl(kind)?.shape ?? (kind as CatalogFilterShape);
  const fieldKind = viewFieldKind(field.type);
  const allowed = VIEW_COMPARISONS_BY_KIND[fieldKind];
  const pick = (op: ViewComparison): ViewComparison =>
    allowed.includes(op) ? op : "equals";
  switch (shape) {
    case "text":
      // (Typed text: 「포함」 on a text field — on a number or date the typed value is matched whole.)
      return {
        op: pick(fieldKind === "text" ? "contains" : "equals"),
        value: variableRef,
      };
    case "key":
      return { op: "equals", value: variableRef, skip: CATALOG_FILTER_ALL };
    case "keys":
      // (A Chart's chosen values are the field's own — dates too, as its range's values below.)
      if (chart)
        return {
          op: fieldKind === "list" ? "containsAny" : "oneOf",
          value: variableRef,
        };
      return { op: pick("oneOf"), value: variableRef };
    case "check":
      // (A switch turns a condition on: a yes/no field is 「예」; another field 「= 고른 값」.)
      return {
        op: "equals",
        value: fieldKind === "boolean" ? true : (checkValue ?? ""),
        enabled: variableRef,
      };
    case "number":
      // (A number is a floor — 「이상」 — starting at the field's smallest value: every row shows.)
      return { op: pick("gte"), value: variableRef };
    case "date":
      return { op: "equals", value: variableRef };
    case "range":
      // (A text field has no order to be between, and what is picked in a Chart sorted by value is
      //  no span of its axis: the range's values, one by one.)
      if (chart && (chart.sorted || !allowed.includes("between")))
        return {
          op: fieldKind === "list" ? "containsAny" : "oneOf",
          value: `${variableRef}.values`,
        };
      return {
        op: pick("between"),
        value: [`${variableRef}.start`, `${variableRef}.end`],
      };
  }
}

/** The numbers among a field's values (a number control's range · start). */
function numericValues(values: readonly string[]): number[] {
  return values.map(Number).filter((value) => Number.isFinite(value));
}

/** The variable's start: a picker on 「전체」, a number at the field's smallest value. */
function filterDefault(
  control: CatalogFilterControl,
  values: readonly string[],
): StateVariableEntry["defaultValue"] {
  switch (control.shape) {
    case "key":
      return CATALOG_FILTER_ALL;
    case "check":
      return false;
    case "number": {
      const numbers = numericValues(values);
      return numbers.length ? Math.min(...numbers) : 0;
    }
    default:
      // (Text starts empty; a structured variable's default is `""` — nothing chosen, read as `null`.)
      return "";
  }
}

/** A field's distinct values in row order (the picker's items), at most `ITEM_LIMIT`. */
export function catalogFieldValues(
  rows: readonly unknown[],
  field: CatalogFilterField,
): string[] {
  const out: string[] = [];
  for (const row of rows) {
    const cell = field.read
      ? field.read(row)
      : row !== null && typeof row === "object"
        ? (row as Record<string, unknown>)[field.key]
        : undefined;
    const values = Array.isArray(cell) ? cell : [cell];
    for (const value of values) {
      if (value === undefined || value === null || value === "") continue;
      const text = String(value);
      if (!out.includes(text)) out.push(text);
      if (out.length >= ITEM_LIMIT) return out;
    }
  }
  return out;
}

export interface CatalogFilterPlan {
  /** The bound list the condition goes in. */
  readonly listId: NodeId;
  readonly field: CatalogFilterField;
  readonly kind: CatalogFilterControlKind;
  /** The control: a new one of `kind` before the list, or an existing node (the control entry). */
  readonly control: { readonly insert: true } | { readonly nodeId: NodeId };
  /** The field's values (a picker's items · a checkbox's value). */
  readonly values: readonly string[];
  /** The 「전체」 item's label (the host's language). */
  readonly allLabel: string;
  /**
   * §9.3-9 — the variable an existing control's rule already sets (the 「변수 + 규칙만」 habit): the
   * condition reads it; no new variable or rule.
   */
  readonly reuseVariableId?:
    EntryId<"stateVariable"> | `data:variable:${string}`;
  readonly label?: string;
  /**
   * ADR-315 Phase 3 (Decision 4) — a new picker's items are the field's candidate values, read
   * from the data as it is (a view of the list's — `facet`): every value, each among the rows the
   * list's other conditions keep. `viewName` names the list's view when it is promoted to be that
   * view's source. Absent = the items are made now from `values` (at most 20 — a sample).
   */
  readonly liveItems?: { readonly viewName: string };
}

/** What one 「검색 추가」 made (the confirmation screen reads them). */
export interface CatalogFilterCreated {
  readonly controlId: NodeId;
  readonly variableId: EntryId<"stateVariable">;
  /** Absent = the variable follows the control's own state (no rule writes it). */
  readonly ruleId?: EntryId<"interaction">;
  readonly conditionId: string;
}

/** Several commands as one, each planning against the earlier ones' records. */
export function sequence(
  label: string,
  steps: readonly ((stage: CatalogReader) => CatalogCommand | undefined)[],
  selectAfter?: readonly NodeId[],
): CatalogCommand {
  return (reader) => {
    const stage = stageOver(reader);
    const ops: CatalogCommandPlan["ops"][number][] = [];
    for (const step of steps) {
      const command = step(stage);
      if (!command) continue;
      const plan = command(stage);
      stage.apply(plan.ops);
      ops.push(...plan.ops);
    }
    return { label, ops, ...(selectAfter ? { selectAfter } : {}) };
  };
}

const typeOf = (reader: CatalogReader, definitionId: string): string => {
  try {
    return definitionTypeName(reader, definitionId as never);
  } catch {
    return "";
  }
};

/** A node parent's child list (to place the control before the list). */
export function childIdsOf(
  reader: CatalogReader,
  parent: NodeParent,
): readonly NodeId[] {
  if (parent.kind === "page") {
    const page = reader.getEntry(parent.id);
    return page?.kind === "page" ? page.children : [];
  }
  const owner = reader.getEntry(
    parent.kind === "node" ? parent.id : parent.ownerId,
  );
  if (owner?.kind !== "node") return [];
  if (parent.kind === "node") return owner.children;
  const key = JSON.stringify(parent.address);
  for (const override of owner.descendantOverrides)
    if (
      override.kind === "fillSlot" &&
      JSON.stringify(override.address) === key
    )
      return override.childIds;
  return [];
}

/** The props a definition's instance takes (a library origin's and its template root's). */
function itemAccepts(
  reader: Pick<CatalogGraph, "library">,
  definitionId: string,
): Readonly<Record<string, unknown>> {
  if (definitionId.startsWith("lib:"))
    return catalogDefinitionAccepts(definitionId);
  return (
    (
      reader.library.definitions.get(definitionId as LibraryDefinitionId) as
        { accepts?: Record<string, unknown> } | undefined
    )?.accepts ?? {}
  );
}

/**
 * A picker's items replaced by the field's values (+ 「전체」 first for a single picker): the item
 * list the placed instance owns (`ownSlotContents`) gets new items of its items' own definition,
 * then its template items go.
 */
function replaceItems(
  controlId: NodeId,
  spec: CatalogFilterControl,
  values: readonly string[],
  allLabel: string,
  newId: NewId,
): CatalogCommand | undefined {
  const items = spec.items;
  if (!items) return undefined;
  return (reader) => {
    const stage = stageOver(reader);
    const ops: CatalogCommandPlan["ops"][number][] = [];
    const run = (command: CatalogCommand) => {
      const plan = command(stage);
      stage.apply(plan.ops);
      ops.push(...plan.ops);
    };
    const control = stage.getEntry(controlId);
    if (control?.kind !== "node") return { label: "Items", ops };
    for (const override of control.descendantOverrides) {
      if (override.kind !== "fillSlot") continue;
      const old = override.childIds.filter((id) => {
        const node = stage.getEntry(id);
        return (
          node?.kind === "node" &&
          typeOf(stage, node.definitionId) === items.type
        );
      });
      if (!old.length) continue;
      const shape = (stage.getEntry(old[0]!) as NodeEntry).definitionId;
      // (「전체」 is the chosen one — the variable's default; ADR-308: the picker's own selection
      // names it, as the Design panel's Value writes it — below.)
      const entries: { key: string; label: string; selected?: true }[] = [
        ...(items.all
          ? [
              {
                key: CATALOG_FILTER_ALL,
                label: allLabel,
                selected: true as const,
              },
            ]
          : []),
        ...values.map((value) => ({ key: value, label: value })),
      ];
      for (const { key, label } of entries) {
        const id = newId("node") as NodeId;
        const lib = shape.startsWith("lib:");
        const props = (initial: Record<string, unknown>) =>
          lib
            ? catalogCreationProps(
                stage,
                shape as LibraryDefinitionId,
                items.type,
                initial,
              )
            : Object.fromEntries(
                Object.entries(initial).map(([name, value]) => [
                  name,
                  { kind: "set" as const, value: value as never },
                ]),
              );
        if (items.group) {
          // (A group's item: its key is its RAC `value` (Radio · Checkbox), its text `label` or
          // `children` — what the item's definition takes.)
          const accepts = itemAccepts(stage, shape);
          const entry: NodeEntry = {
            kind: "node",
            id,
            definitionId: shape,
            children: [],
            props: props({
              value: key,
              ["label" in accepts ? "label" : "children"]: label,
            }),
            visual: {},
            sizing: {},
            descendantOverrides: [],
          };
          run(
            insertGroupItem({
              hostId: controlId,
              entries: [entry],
              rootId: id,
              newId,
            }),
          );
          continue;
        }
        const fill = catalogItemRowFill(stage.library, shape, label);
        const entry: NodeEntry = {
          kind: "node",
          id,
          definitionId: shape,
          children: [],
          props: props({
            id: key,
            ...fill.props,
          }),
          visual: {},
          sizing: {},
          descendantOverrides: fill.patches(id),
        };
        run(
          insertCollectionItem({
            host: {
              kind: "descendant",
              ownerId: controlId,
              address: override.address,
            },
            entries: [entry],
            rootId: id,
            key,
            newId,
          }),
        );
      }
      run(
        removeTargets({
          targets: old.map((id) => ({ kind: "node" as const, id })),
        }),
      );
      // ADR-308 — the chosen item (「전체」) is the picker's stored selection.
      const chosen = entries.find((entry) => entry.selected);
      const type = typeOf(stage, control.definitionId);
      const store = catalogGroupSelectionStoreProp(type);
      if (chosen && store)
        run(
          setFields({
            targets: [{ kind: "node", id: controlId }],
            props: {
              [store]: {
                kind: "set",
                value: store.endsWith("Keys") ? [chosen.key] : chosen.key,
              },
            },
          }),
        );
    }
    return { label: "Items", ops };
  };
}

/** The view a list's binding reads: its built-in one, or the shared one it points at. */
function viewOf(
  reader: CatalogReader,
  binding: DataBindingRef,
): { shared?: ViewEntry; query: ViewQuery } {
  if (binding.viewId) {
    const shared = reader.getEntry(binding.viewId);
    if (shared?.kind === "view") return { shared, query: shared };
  }
  return {
    query: binding.view ?? { where: { id: "where", op: "and", items: [] } },
  };
}

/** A view query with its root group's items changed (`and` root kept). */
const withItems = (
  query: ViewQuery,
  items: ViewConditionGroup["items"],
): ViewQuery => ({ ...query, where: { ...query.where, items } });

/** Write a list's view — its built-in one in the binding, or the shared view entry. */
function writeView(
  reader: CatalogReader,
  listId: NodeId,
  change: (query: ViewQuery) => ViewQuery,
): CatalogCommand {
  const list = reader.getEntry(listId);
  const binding = list?.kind === "node" ? list.binding : undefined;
  if (!binding) throw new Error(`NOT_BOUND: ${listId}`);
  const { shared, query } = viewOf(reader, binding);
  if (shared) {
    const next = change(query);
    return updateView({
      entry: {
        ...shared,
        where: next.where,
        ...(next.sort ? { sort: next.sort } : {}),
      },
    });
  }
  return catalogBindingCommand([{ kind: "node", id: listId }], {
    ...binding,
    view: change(query),
  });
}

/** A unique variable name on the owner's chain (`<field>Filter`, `<field>Filter2`, …). */
function variableName(
  reader: CatalogReader,
  ownerId: Parameters<typeof catalogVariableNameConflict>[1],
  field: CatalogFilterField,
): string {
  const base = `${field.key.replace(/[^A-Za-z0-9_]/g, "") || "field"}Filter`;
  for (let n = 1; ; n++) {
    const name = n === 1 ? base : `${base}${n}`;
    if (!catalogVariableNameConflict(reader as never, ownerId, name))
      return name;
  }
}

/** The page's variable that follows a node's state (`StateVariableEntry.source`), if one is named. */
function catalogFollowedVariable(
  reader: CatalogReader,
  nodeId: NodeId,
  prop: string,
): EntryId<"stateVariable"> | undefined {
  for (const id of reader.referrersOf(nodeId)) {
    const entry = reader.getEntry(id);
    if (
      entry?.kind === "stateVariable" &&
      entry.source?.nodeId === nodeId &&
      entry.source.prop === prop
    )
      return entry.id;
  }
  return undefined;
}

/**
 * 「검색 추가」 (a new control) · 「이 컨트롤로 거르기」 (an existing one) as one command. `created`
 * holds the ids it makes (the confirmation screen opens on them).
 */
export function catalogFilterCommand(
  graph: Pick<CatalogGraph, "library"> & CatalogReader,
  plan: CatalogFilterPlan,
  newId: NewId,
): { command: CatalogCommand; created: CatalogFilterCreated } {
  const spec = catalogFilterControl(plan.kind);
  if (!spec) throw new Error(`NOT_A_FILTER_CONTROL: ${plan.kind}`);
  const controlId =
    "nodeId" in plan.control ? plan.control.nodeId : (newId("node") as NodeId);
  const follows = spec.follows;
  // (A state already named on the page is that variable — a second list reads the same range.)
  const reuse =
    plan.reuseVariableId ??
    (follows ? catalogFollowedVariable(graph, controlId, follows) : undefined);
  const variableId = (reuse ??
    newId("stateVariable")) as EntryId<"stateVariable">;
  const conditionId = `filter-${(reuse ? newId("stateVariable") : variableId).slice(-8)}`;
  const variableRef = `!var.${variableId}`;
  const steps: ((stage: CatalogReader) => CatalogCommand | undefined)[] = [];
  if ("insert" in plan.control) {
    steps.push((stage) => {
      const parent = catalogParentOfNode(stage, plan.listId);
      if (!parent) throw new Error(`NO_PARENT: ${plan.listId}`);
      const definitionId = catalogPaletteDefinitionId(stage.library, spec.type);
      const accepts = itemAccepts(stage, definitionId);
      const initial: Record<string, unknown> = {};
      // (The field's name labels it; a switch says what it turns on; a slider spans the values.)
      if ("label" in accepts) initial.label = plan.field.key;
      if (spec.shape === "check")
        initial["label" in accepts ? "label" : "children"] =
          viewFieldKind(plan.field.type) === "boolean"
            ? plan.field.key
            : `${plan.field.key} = ${plan.values[0] ?? ""}`;
      if (spec.shape === "number") {
        const numbers = numericValues(plan.values);
        if (numbers.length && "minValue" in accepts)
          initial.minValue = Math.min(...numbers);
        if (numbers.length && "maxValue" in accepts)
          initial.maxValue = Math.max(...numbers);
      }
      const entry: NodeEntry = {
        kind: "node",
        id: controlId,
        definitionId,
        children: [],
        props: definitionId.startsWith("lib:")
          ? catalogCreationProps(
              stage,
              definitionId as LibraryDefinitionId,
              spec.type,
              initial,
            )
          : {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      };
      return insertNodes({
        parent,
        index: childIdsOf(stage, parent).indexOf(plan.listId),
        entries: [entry],
        rootIds: [controlId],
        newId,
      });
    });
    // (Live items: the picker keeps 「전체」 — a single picker's — or one sample value, the item
    //  its rows repeat; the values themselves come from the data.)
    const live = !!plan.liveItems && !!spec.items;
    steps.push(() =>
      replaceItems(
        controlId,
        spec,
        live ? (spec.items!.all ? [] : plan.values.slice(0, 1)) : plan.values,
        plan.allLabel,
        newId,
      ),
    );
    if (live) {
      const source = derivedSource(
        graph,
        { listId: plan.listId, viewName: plan.liveItems!.viewName },
        newId,
      );
      const viewId = newId("view") as EntryId<"view">;
      const field = groupField(plan.field);
      if (source.step) steps.push(source.step);
      steps.push(() =>
        addView({
          entry: derivedView(
            viewId,
            `${plan.liveItems!.viewName} · ${plan.field.key}`,
            source.sourceId,
            {
              where: EMPTY_WHERE,
              groupBy: [catalogFieldPath(plan.field)],
              aggregates: COUNT,
              facet: true,
              sort: [{ field: [field], direction: "ascending" }],
            },
          ),
        }),
      );
      // (A single picker: 「전체」 stays a fixed item and a copy of it repeats after it — its text
      //  is a sample, the rows read the field. Else the one sample item is the template.)
      steps.push(() =>
        catalogBindingCommand(
          [{ kind: "node", id: controlId }],
          {
            collectionId: source.binding.collectionId,
            fieldMap: { value: field, label: field },
            viewId,
          },
          newId,
          spec.items!.all ? "keep" : "template",
        ),
      );
    }
  }
  steps.push((stage) => {
    if (reuse) return undefined;
    const ownerId =
      catalogNodePage(stage as never, plan.listId) ??
      catalogVariableOwner(stage as never, plan.listId);
    if (follows)
      return catalogVariableCommands.nameSource(
        ownerId as EntryId<"page">,
        controlId,
        { prop: follows, type: spec.valueType as "array" | "object" },
        undefined,
        variableName(stage, ownerId, plan.field),
        (() => variableId) as NewId,
      );
    return addRecord({
      entry: {
        kind: "stateVariable",
        id: variableId,
        ownerId,
        name: variableName(stage, ownerId, plan.field),
        valueType: spec.valueType,
        defaultValue: filterDefault(spec, plan.values),
      } satisfies StateVariableEntry,
    });
  });
  // (The rule entry is made here: its id is the confirmation's, whatever the planning reads.)
  const owner = { ownerId: controlId };
  const rule = catalogNewInteraction(
    owner,
    spec.trigger,
    {
      opcode: "setState",
      variableId,
      op: "set",
      value: `!event.${spec.arg}`,
    },
    newId,
  );
  steps.push((stage) =>
    reuse || follows
      ? undefined
      : catalogInteractionsCommand(
          owner,
          [...catalogInteractionsOf(stage as never, owner), rule],
          "Rules",
        ),
  );
  steps.push((stage) =>
    writeView(stage, plan.listId, (query) =>
      withItems(query, [
        ...query.where.items,
        {
          id: conditionId,
          fields: [catalogFieldPath(plan.field)],
          ...catalogFilterCondition(
            spec.shape,
            plan.field,
            variableRef,
            plan.values[0],
            follows
              ? {
                  sorted: chartSorted(
                    readPropSource(
                      stage,
                      { kind: "node", id: controlId },
                      "sort",
                    ).value,
                  ),
                }
              : undefined,
          ),
        } as ViewCondition,
      ]),
    ),
  );
  // ADR-284 Phase 6 — the control shows the variable (its state prop reads it — RAC's controlled
  // pair `selectedKeys={cycles} onSelectionChange={setCycles}`): a rule that writes the variable
  // (a 「Clear filters」 button) moves the control too, as the plants reference.
  steps.push((stage) => {
    if (reuse || follows) return undefined;
    const control = stage.getEntry(controlId);
    if (control?.kind !== "node") return undefined;
    const state = conceptStateOf(
      definitionTypeName(stage, control.definitionId),
      spec.trigger,
    );
    if (!state) return undefined;
    return setFields({
      targets: [{ kind: "node", id: controlId }],
      props: {
        [state.prop]: {
          kind: "set",
          value: { kind: "var", ref: variableRef },
        },
      },
      label: "Add filter",
    });
  });
  // (No selection change: the list — or the control — stays selected, its confirmation in view.)
  const command = sequence(plan.label ?? "Add filter", steps);
  return {
    command,
    created: {
      controlId,
      variableId,
      // (A reused variable keeps the control's own rule.)
      ...(follows
        ? {}
        : {
            ruleId: reuse
              ? ((catalogFilterRuleOf(graph, controlId, reuse) ??
                  rule.id) as EntryId<"interaction">)
              : rule.id,
          }),
      conditionId,
    },
  };
}

/** ADR-315 Phase 3 — the Do a search control's rule runs on its Table (`Table.searchText`'s). */
export const CATALOG_TABLE_SEARCH_DO = "setSearchText";

/** The rules that write a Table's search: a control's rule whose Do is the Table's search text. */
export function catalogTableSearchRules(
  reader: CatalogReader,
  tableId: NodeId,
): InteractionEntry[] {
  const out: InteractionEntry[] = [];
  for (const id of reader.referrersOf(tableId)) {
    const rule = reader.getEntry(id);
    if (
      rule?.kind === "interaction" &&
      catalogActionsDeep(rule.actions).some(
        (action) =>
          action.opcode === "capability" &&
          action.capabilityId === CATALOG_TABLE_SEARCH_DO &&
          "nodeId" in action.target &&
          action.target.nodeId === tableId,
      )
    )
      out.push(rule);
  }
  return out;
}

/**
 * ADR-315 Phase 3 — the Table's 「Search」 switch on (breakdown §5.2 · §6): a SearchField placed
 * before the Table with one rule — its text change sets the Table's search text (the Table state
 * `search` in the Preview; no variable, no view condition: the Table searches its own searchable
 * Columns). `created` holds the ids it makes.
 */
export function catalogTableSearchCommand(
  graph: Pick<CatalogGraph, "library"> & CatalogReader,
  plan: { readonly tableId: NodeId; readonly label: string },
  newId: NewId,
): {
  command: CatalogCommand;
  created: { controlId: NodeId; ruleId: EntryId<"interaction"> };
} {
  const spec = catalogFilterControl("SearchField");
  if (!spec) throw new Error("NOT_A_FILTER_CONTROL: SearchField");
  const controlId = newId("node") as NodeId;
  const owner = { ownerId: controlId };
  const rule = catalogNewInteraction(
    owner,
    spec.trigger,
    {
      opcode: "capability",
      target: { nodeId: plan.tableId },
      capabilityId: CATALOG_TABLE_SEARCH_DO,
      value: `!event.${spec.arg}`,
    },
    newId,
  );
  const command = sequence("Add search", [
    (stage) => {
      const parent = catalogParentOfNode(stage, plan.tableId);
      if (!parent) throw new Error(`NO_PARENT: ${plan.tableId}`);
      const definitionId = catalogPaletteDefinitionId(stage.library, spec.type);
      const accepts = itemAccepts(stage, definitionId);
      const entry: NodeEntry = {
        kind: "node",
        id: controlId,
        definitionId,
        children: [],
        props: definitionId.startsWith("lib:")
          ? catalogCreationProps(
              stage,
              definitionId as LibraryDefinitionId,
              spec.type,
              "label" in accepts ? { label: plan.label } : {},
            )
          : {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      };
      return insertNodes({
        parent,
        index: childIdsOf(stage, parent).indexOf(plan.tableId),
        entries: [entry],
        rootIds: [controlId],
        newId,
      });
    },
    (stage) =>
      catalogInteractionsCommand(
        owner,
        [...catalogInteractionsOf(stage as never, owner), rule],
        "Rules",
      ),
  ]);
  void graph;
  return { command, created: { controlId, ruleId: rule.id } };
}

/**
 * The Table's 「Search」 switch off: the rules that write its search go, and with each the control
 * that held it when that is a SearchField with no other rule (the one the switch placed — a
 * control the author gave more to do stays, without the rule).
 */
export function catalogRemoveTableSearchCommand(
  reader: CatalogReader,
  tableId: NodeId,
): CatalogCommand {
  const rules = catalogTableSearchRules(reader, tableId);
  const steps: ((stage: CatalogReader) => CatalogCommand | undefined)[] = [];
  for (const rule of rules) {
    const owner = {
      ownerId: rule.ownerId,
      ...(rule.address ? { address: rule.address } : {}),
    };
    steps.push((stage) => {
      const left = catalogInteractionsOf(stage as never, owner as never).filter(
        (entry) => entry.id !== rule.id,
      );
      const control = stage.getEntry(rule.ownerId);
      const placed =
        !rule.address &&
        !left.length &&
        control?.kind === "node" &&
        typeOf(stage, control.definitionId) === "SearchField";
      return placed
        ? removeTargets({ targets: [{ kind: "node", id: control.id }] })
        : catalogInteractionsCommand(owner as never, left, "Rules");
    });
  }
  return sequence("Remove search", steps);
}

/**
 * ADR-284 Phase 6 — 「고정 값으로」: a condition with a literal value and no control · variable (the
 * emoji picker's `!label.startsWith('regional indicator')` — a data clean-up the page always
 * applies). The comparison starts at the field kind's first that takes a value (text = 「같음」);
 * the author edits the comparison · value next (one step each).
 */
export function catalogStaticConditionCommand(
  plan: {
    readonly listId: NodeId;
    readonly field: CatalogFilterField;
    readonly op?: ViewComparison;
    readonly value?: ViewCondition["value"];
    readonly label?: string;
  },
  newId: NewId,
): { command: CatalogCommand; created: { conditionId: string } } {
  const conditionId = `fixed-${String(newId("stateVariable")).slice(-8)}`;
  const condition: ViewCondition = {
    id: conditionId,
    fields: [catalogFieldPath(plan.field)],
    op: plan.op ?? "equals",
    ...(plan.op === "exists" || plan.op === "notExists"
      ? {}
      : { value: plan.value ?? "" }),
  };
  return {
    command: sequence(plan.label ?? "Add filter", [
      (stage) =>
        writeView(stage, plan.listId, (query) =>
          withItems(query, [...query.where.items, condition]),
        ),
    ]),
    created: { conditionId },
  };
}

/**
 * ADR-343 Decision 4 — 「현재 유효만」: a period condition on the list's view (`validAt`, no value =
 * now; the author sets a date · a variable · a route value · an outer row's field next). One step,
 * the condition joins the root group (`and`).
 */
export function catalogPeriodConditionCommand(
  plan: {
    readonly listId: NodeId;
    readonly period: string;
    readonly op?: "validAt" | "overlaps";
    readonly value?: ViewCondition["value"];
    readonly label?: string;
  },
  newId: NewId,
): { command: CatalogCommand; created: { conditionId: string } } {
  const conditionId = `period-${String(newId("stateVariable")).slice(-8)}`;
  const op = plan.op ?? "validAt";
  const condition: ViewCondition = {
    id: conditionId,
    fields: [],
    period: plan.period,
    op,
    ...(plan.value !== undefined
      ? { value: plan.value }
      : op === "overlaps"
        ? { value: ["", ""] }
        : {}),
  };
  return {
    command: sequence(plan.label ?? "Add filter", [
      (stage) =>
        writeView(stage, plan.listId, (query) =>
          withItems(query, [...query.where.items, condition]),
        ),
    ]),
    created: { conditionId },
  };
}

/** The list's period conditions (the 「현재 유효만」 rows) — the view's own or its shared view's. */
export function catalogPeriodConditions(
  reader: CatalogReader,
  listId: NodeId,
): ViewCondition[] {
  const list = reader.getEntry(listId);
  const binding = list?.kind === "node" ? list.binding : undefined;
  if (!binding) return [];
  const out: ViewCondition[] = [];
  const visit = (item: ViewCondition | ViewConditionGroup) => {
    if ("items" in item) item.items.forEach(visit);
    else if (item.period !== undefined) out.push(item);
  };
  visit(viewOf(reader, binding).query.where);
  return out;
}

/** One filter connection: a condition, the variable it reads, the controls that set the variable. */
export interface CatalogFilterConnection {
  readonly listId: NodeId;
  readonly condition: ViewCondition;
  /** The shared view the condition is in (absent = the list's built-in view). */
  readonly viewId?: EntryId<"view">;
  readonly variable?: StateVariableEntry;
  readonly controls: readonly {
    readonly nodeId: NodeId;
    /** Absent = the variable follows the control's own state (`StateVariableEntry.source`). */
    readonly ruleId?: EntryId<"interaction">;
  }[];
}

/** The `!var` ids a condition reads (its value(s) and `enabled`). */
function conditionVariables(condition: ViewCondition): string[] {
  const out: string[] = [];
  const add = (value: unknown) => {
    const ref = parseRuleValueRef(value);
    if (ref?.from === "var" && !out.includes(ref.variableId))
      out.push(ref.variableId);
  };
  if (Array.isArray(condition.value)) condition.value.forEach(add);
  else add(condition.value);
  add(condition.enabled);
  return out;
}

/** A list's filter connections, in condition order (nested `or` groups too). */
export function catalogFilterConnections(
  reader: CatalogReader,
  listId: NodeId,
): CatalogFilterConnection[] {
  const list = reader.getEntry(listId);
  const binding = list?.kind === "node" ? list.binding : undefined;
  if (!binding) return [];
  const { shared, query } = viewOf(reader, binding);
  const out: CatalogFilterConnection[] = [];
  let pageRules: string[] | undefined;
  const visit = (item: ViewCondition | ViewConditionGroup) => {
    if ("items" in item) {
      item.items.forEach(visit);
      return;
    }
    // (ADR-343 — a period condition has no field · control: `catalogPeriodConditions` lists it.)
    if (item.period !== undefined) return;
    let variable: StateVariableEntry | undefined;
    const controls: { nodeId: NodeId; ruleId?: EntryId<"interaction"> }[] = [];
    for (const variableId of conditionVariables(item)) {
      const entry = reader.getEntry(variableId);
      if (entry?.kind === "stateVariable") {
        variable ??= entry;
        if (entry.source) controls.push({ nodeId: entry.source.nodeId });
      }
      // (A project variable (`data:variable:`) is outside the reference index — Phase 0 probe 3:
      // its writers are found among the page's rules.)
      const writers = variableId.startsWith("data:variable:")
        ? (pageRules ??= rulesOnPage(reader, listId))
        : [...reader.referrersOf(variableId)];
      for (const id of writers) {
        const rule = reader.getEntry(id);
        if (
          rule?.kind === "interaction" &&
          catalogActionsDeep(rule.actions).some(
            (action) =>
              action.opcode === "setState" && action.variableId === variableId,
          ) &&
          !controls.some((control) => control.ruleId === rule.id)
        )
          controls.push({ nodeId: rule.ownerId, ruleId: rule.id });
      }
    }
    out.push({
      listId,
      condition: item,
      ...(shared ? { viewId: shared.id } : {}),
      ...(variable ? { variable } : {}),
      controls,
    });
  };
  visit(query.where);
  return out;
}

/** The nodes on a node's page, in document order (owned nodes and slot contents). */
function nodesOnPage(reader: CatalogReader, nodeId: NodeId): NodeId[] {
  const pageId = catalogNodePage(reader as never, nodeId);
  const page = pageId ? reader.getEntry(pageId) : undefined;
  if (page?.kind !== "page") return [];
  const out: NodeId[] = [];
  const visit = (id: NodeId) => {
    const node = reader.getEntry(id);
    if (node?.kind !== "node") return;
    out.push(id);
    node.children.forEach(visit);
    for (const override of node.descendantOverrides)
      if (override.kind === "fillSlot") override.childIds.forEach(visit);
  };
  page.children.forEach(visit);
  return out;
}

/** The rules owned by the nodes on a node's page. */
function rulesOnPage(reader: CatalogReader, nodeId: NodeId): string[] {
  return nodesOnPage(reader, nodeId).flatMap((id) =>
    [...reader.referrersOf(id)].filter((ref) => {
      const entry = reader.getEntry(ref);
      return entry?.kind === "interaction" && entry.ownerId === id;
    }),
  );
}

/**
 * The filter controls placed on a list's page, in document order — 「Search · filter」's 「Existing」
 * choices (사용자 결정 2026-11-12: the filter's one entry is the list's; a placed control feeds it
 * from there). A ComboBox is two (the chosen key · the typed text).
 */
export function catalogFilterControlsOnPage(
  reader: CatalogReader,
  listId: NodeId,
): { nodeId: NodeId; kind: CatalogFilterControlKind }[] {
  return nodesOnPage(reader, listId).flatMap((nodeId) => {
    const node = reader.getEntry(nodeId);
    if (node?.kind !== "node" || nodeId === listId) return [];
    let type: string;
    try {
      type = definitionTypeName(reader, node.definitionId);
    } catch {
      return [];
    }
    return catalogFilterControlsOfType(type)
      .filter(
        (control) =>
          !control.follows ||
          // (A range needs a viewer who can narrow it; a chart that reads the list's own view
          //  would filter itself.)
          ((control.follows !== chartRange.state.prop ||
            chartNarrows(reader, nodeId)) &&
            !readsListView(reader, nodeId, listId)),
      )
      .map((control) => ({ nodeId, kind: control.id }));
  });
}

/** The bound lists on a page, in document order. */
export function catalogFilterTargets(
  reader: CatalogReader,
  pageId: EntryId<"page">,
): NodeId[] {
  const page = reader.getEntry(pageId);
  if (page?.kind !== "page") return [];
  const out: NodeId[] = [];
  const visit = (id: NodeId) => {
    const node = reader.getEntry(id);
    if (node?.kind !== "node") return;
    if (node.binding) out.push(id);
    node.children.forEach(visit);
    for (const override of node.descendantOverrides)
      if (override.kind === "fillSlot") override.childIds.forEach(visit);
  };
  page.children.forEach(visit);
  return out;
}

/** A control's connections: the conditions (on the page's lists) its rules feed. */
export function catalogControlFilterConnections(
  reader: CatalogReader,
  controlId: NodeId,
): CatalogFilterConnection[] {
  const pageId = catalogNodePage(reader as never, controlId);
  if (!pageId) return [];
  return catalogFilterTargets(reader, pageId).flatMap((listId) =>
    catalogFilterConnections(reader, listId).filter((connection) =>
      connection.controls.some((control) => control.nodeId === controlId),
    ),
  );
}

/** A condition changed in place (its comparison · skip value) — the confirmation's 「고치기」. */
export function catalogEditFilterCondition(
  listId: NodeId,
  conditionId: string,
  patch: Partial<
    Pick<ViewCondition, "op" | "skip" | "value" | "sensitivity" | "fields">
  >,
): CatalogCommand {
  const edit = (item: ViewCondition | ViewConditionGroup): typeof item =>
    "items" in item
      ? { ...item, items: item.items.map(edit) }
      : item.id === conditionId
        ? (() => {
            const next: ViewCondition = { ...item, ...patch };
            // (No skip value: the condition skips on an empty value — the default.)
            if (patch.skip === undefined && "skip" in patch)
              delete (next as { skip?: unknown }).skip;
            // (「Has a value」 · 「Has no value」 compare with none: a fixed value goes with the change —
            //  kept, the write was refused — and an empty one is there again after it. A control's
            //  stays: without it the condition would no longer follow the control.)
            if (patch.op && !("value" in patch)) {
              const none = patch.op === "exists" || patch.op === "notExists";
              if (none && !String(item.value ?? "").startsWith("!"))
                delete (next as { value?: unknown }).value;
              else if (!none && item.value === undefined) next.value = "";
            }
            return next;
          })()
        : item;
  return sequence("Edit filter", [
    (stage) =>
      writeView(stage, listId, (query) => ({
        ...query,
        where: edit(query.where) as ViewConditionGroup,
      })),
  ]);
}

/** The kind of the field a condition compares, from its list's stored collection. */
function conditionFieldKind(
  reader: CatalogReader,
  listId: NodeId,
  condition: ViewCondition,
): ReturnType<typeof viewFieldKind> {
  const list = reader.getEntry(listId);
  const table =
    list?.kind === "node" && list.binding
      ? reader.getEntry(list.binding.collectionId)
      : undefined;
  return viewFieldKind(
    table?.kind === "collection"
      ? viewFieldOf(
          condition.fields[0] ?? [],
          viewRunSchema(table.schema as Parameters<typeof viewRunSchema>[0]),
          catalogReferenceTargets(reader),
        )?.type
      : undefined,
  );
}

/**
 * A Chart's Sort changed: the conditions its range feeds follow — what is picked in a Chart drawn by
 * value is no span of its axis (`catalogFilterCondition`). Only the two forms made for the range move;
 * a comparison the author changed stays. The panel runs these in the same step as the Sort.
 */
export function catalogChartSortCommands(
  reader: CatalogReader,
  chartId: NodeId,
  sort: unknown,
): CatalogCommand[] {
  const variableId = catalogFollowedVariable(
    reader,
    chartId,
    chartRange.state.prop,
  );
  const pageId = variableId && catalogNodePage(reader as never, chartId);
  if (!pageId) return [];
  const ref = `!var.${variableId}`;
  const span = [`${ref}.start`, `${ref}.end`];
  const picked = `${ref}.values`;
  const sorted = chartSorted(sort);
  // (Lists that share a view hold one condition.)
  const seen = new Set<string>();
  return catalogFilterTargets(reader, pageId).flatMap((listId) =>
    catalogFilterConnections(reader, listId).flatMap(({ condition }) => {
      const { op, value } = condition;
      const from = sorted
        ? op === "between" && JSON.stringify(value) === JSON.stringify(span)
        : // (A text field's stays the list of values — it has no order to be between.)
          op === "oneOf" &&
          value === picked &&
          VIEW_COMPARISONS_BY_KIND[
            conditionFieldKind(reader, listId, condition)
          ].includes("between");
      if (!from || seen.has(condition.id)) return [];
      seen.add(condition.id);
      return [
        catalogEditFilterCondition(
          listId,
          condition.id,
          sorted
            ? { op: "oneOf", value: picked }
            : { op: "between", value: span },
        ),
      ];
    }),
  );
}

/**
 * 「연결 해제」 — the condition leaves the list's view. The variable, the rule and the control stay
 * (they may feed another list; deleting them is their own action with its usage check).
 */
export function catalogRemoveFilterCondition(
  listId: NodeId,
  conditionId: string,
): CatalogCommand {
  const drop = (group: ViewConditionGroup): ViewConditionGroup => ({
    ...group,
    items: group.items
      .filter((item) => "items" in item || item.id !== conditionId)
      .map((item) => ("items" in item ? drop(item) : item))
      // (An `or` left empty goes too — the document refuses an empty `or`.)
      .filter((item) => !("items" in item) || item.items.length > 0),
  });
  return sequence("Remove filter", [
    (stage) =>
      writeView(stage, listId, (query) => ({
        ...query,
        where: drop(query.where),
      })),
  ]);
}

/**
 * 「또는 조건 추가」 (§9.4-4) — the condition is wrapped in an `or` group with a copy the author
 * edits next (another field · comparison); the root stays `and`.
 */
export function catalogOrFilterCondition(
  listId: NodeId,
  conditionId: string,
  newConditionId: string,
): CatalogCommand {
  const wrap = (item: ViewCondition | ViewConditionGroup): typeof item => {
    if ("items" in item) return { ...item, items: item.items.map(wrap) };
    if (item.id !== conditionId) return item;
    return {
      id: `or-${newConditionId}`,
      op: "or",
      items: [item, { ...item, id: newConditionId }],
    };
  };
  return sequence("Add or filter", [
    (stage) =>
      writeView(stage, listId, (query) => ({
        ...query,
        where: wrap(query.where) as ViewConditionGroup,
      })),
  ]);
}

/** The Columns a Table owns (its header's own nodes — Quick Connect's or the palette's). */
function ownedColumns(reader: CatalogReader, tableId: NodeId): NodeId[] {
  const out: NodeId[] = [];
  const visit = (id: NodeId, depth: number) => {
    const node = reader.getEntry(id);
    if (node?.kind !== "node" || depth > 3) return;
    if (typeOf(reader, node.definitionId) === "Column") {
      // (not S2's selection column — it holds the selection Checkbox and sorts nothing, 2026-11-18)
      const selection = node.children.some((child) => {
        const entry = reader.getEntry(child);
        return (
          entry?.kind === "node" &&
          entry.props.slot?.kind === "set" &&
          entry.props.slot.value === "selection"
        );
      });
      if (!selection) out.push(id);
      return;
    }
    node.children.forEach((child) => visit(child, depth + 1));
    for (const override of node.descendantOverrides)
      if (override.kind === "fillSlot")
        override.childIds.forEach((child) => visit(child, depth + 1));
  };
  visit(tableId, 0);
  return out;
}

/**
 * ADR-284 「정렬 따라가기」 (Decision 5 · §9.4-6) — one action: a page variable holds the sort, the
 * Table's header press writes it (its `onSortChange` rule — the RAC `SortDescriptor`), and the
 * Table's view and each follower's view sort by it. The Table's own Columns become sortable. A Table
 * sorted so is the variable's: its arrow is the variable's, no runtime sort of its own (사용자
 * 결정 2 — a Table without a sort variable keeps ADR-257's).
 */
export function catalogSortFollowCommand(
  plan: {
    readonly tableId: NodeId;
    readonly followerIds: readonly NodeId[];
    readonly label?: string;
  },
  newId: NewId,
): {
  command: CatalogCommand;
  created: {
    variableId: EntryId<"stateVariable">;
    ruleId: EntryId<"interaction">;
  };
} {
  const variableId = newId("stateVariable") as EntryId<"stateVariable">;
  const owner = { ownerId: plan.tableId };
  const rule = catalogNewInteraction(
    owner,
    "onSortChange",
    { opcode: "setState", variableId, op: "set", value: "!event.descriptor" },
    newId,
  );
  const sortBy = (query: ViewQuery): ViewQuery => ({
    ...query,
    sort: [{ variableId }],
  });
  const steps: ((stage: CatalogReader) => CatalogCommand | undefined)[] = [
    (stage) => {
      const ownerId =
        catalogNodePage(stage as never, plan.tableId) ??
        catalogVariableOwner(stage as never, plan.tableId);
      let name = "tableSort";
      for (
        let n = 2;
        catalogVariableNameConflict(stage as never, ownerId, name);
        n++
      )
        name = `tableSort${n}`;
      return addRecord({
        entry: {
          kind: "stateVariable",
          id: variableId,
          ownerId,
          name,
          valueType: "object",
          defaultValue: "",
        } satisfies StateVariableEntry,
      });
    },
    (stage) =>
      catalogInteractionsCommand(
        owner,
        [...catalogInteractionsOf(stage as never, owner), rule],
        "Rules",
      ),
    (stage) => {
      const columns = ownedColumns(stage, plan.tableId);
      return columns.length
        ? setFields({
            targets: columns.map((id) => ({ kind: "node" as const, id })),
            props: { allowsSorting: { kind: "set", value: true } },
          })
        : undefined;
    },
    ...[plan.tableId, ...plan.followerIds].map(
      (id) => (stage: CatalogReader) => writeView(stage, id, sortBy),
    ),
  ];
  return {
    command: sequence(plan.label ?? "Follow sort", steps),
    created: { variableId, ruleId: rule.id },
  };
}

/** The rule of a control that sets a variable (the connection's control side). */
function catalogFilterRuleOf(
  reader: CatalogReader,
  controlId: NodeId,
  variableId: string,
): string | undefined {
  for (const id of reader.referrersOf(controlId)) {
    const rule = reader.getEntry(id);
    if (
      rule?.kind === "interaction" &&
      rule.ownerId === controlId &&
      catalogActionsDeep(rule.actions).some(
        (action) =>
          action.opcode === "setState" && action.variableId === variableId,
      )
    )
      return rule.id;
  }
  return undefined;
}

/** Every variable a view reads (its conditions and its sort variable). */
function viewVariables(query: ViewQuery): string[] {
  const out: string[] = [];
  const visit = (item: ViewCondition | ViewConditionGroup) => {
    if ("items" in item) item.items.forEach(visit);
    else out.push(...conditionVariables(item));
  };
  visit(query.where);
  for (const sort of query.sort ?? [])
    if ("variableId" in sort) out.push(sort.variableId);
  return out;
}

/**
 * §9.3-9 (B 습관) — the controls on a list's page whose rule sets a variable no list on the page
 * reads: the author made the variable and the rule by hand and nothing narrows. The list's section
 * names them and offers 「이 목록의 조건으로 연결」 (`reuseVariableId`).
 */
export function catalogUnreadFilterVariables(
  reader: CatalogReader,
  listId: NodeId,
): { variableId: string; name: string; controlId: NodeId; ruleId: string }[] {
  const pageId = catalogNodePage(reader as never, listId);
  if (!pageId) return [];
  const read = new Set<string>();
  for (const id of catalogFilterTargets(reader, pageId)) {
    const node = reader.getEntry(id);
    const binding = node?.kind === "node" ? node.binding : undefined;
    if (binding)
      viewVariables(viewOf(reader, binding).query).forEach((v) => read.add(v));
  }
  const out: {
    variableId: string;
    name: string;
    controlId: NodeId;
    ruleId: string;
  }[] = [];
  for (const ruleId of rulesOnPage(reader, listId)) {
    const rule = reader.getEntry(ruleId);
    if (rule?.kind !== "interaction") continue;
    const owner = reader.getEntry(rule.ownerId);
    let filterControl = false;
    if (owner?.kind === "node")
      filterControl =
        catalogFilterControlsOfType(typeOf(reader, owner.definitionId)).length >
        0;
    if (!filterControl) continue;
    for (const action of catalogActionsDeep(rule.actions)) {
      if (action.opcode !== "setState" || read.has(action.variableId)) continue;
      if (out.some((item) => item.variableId === action.variableId)) continue;
      const variable = reader.getEntry(action.variableId);
      out.push({
        variableId: action.variableId,
        name:
          variable?.kind === "stateVariable"
            ? variable.name
            : action.variableId.replace(/^data:variable:/, ""),
        controlId: rule.ownerId,
        ruleId: rule.id,
      });
    }
  }
  return out;
}

/**
 * 「이 목록에서만」 (Decision 7) — the list leaves its shared view: its built-in view becomes a copy
 * of the shared view's conditions and sort; the shared view and its other users stay as they are.
 * A shared view derived from another view (or with grouping) cannot be copied into a built-in one
 * (Decision 1 · 3) — refused.
 */
export function catalogSplitSharedView(
  reader: CatalogReader,
  listId: NodeId,
): CatalogCommand {
  const list = reader.getEntry(listId);
  const binding = list?.kind === "node" ? list.binding : undefined;
  const shared = binding ? viewOf(reader, binding).shared : undefined;
  if (!binding || !shared) throw new Error(`NOT_SHARED: ${listId}`);
  if ("viewId" in shared.source || shared.groupBy || shared.aggregates?.length)
    throw new Error(`VIEW_NOT_SPLITTABLE: ${shared.id}`);
  const { viewId: _shared, ...rest } = binding;
  return catalogBindingCommand([{ kind: "node", id: listId }], {
    ...rest,
    view: {
      where: shared.where,
      ...(shared.sort ? { sort: shared.sort } : {}),
    },
  });
}

/** A condition as it filters: its ids aside (two lists narrowed by one control hold it twice). */
const conditionText = (item: ViewCondition | ViewConditionGroup): string =>
  JSON.stringify(item, (key, value: unknown) =>
    key === "id" ? undefined : value,
  );
/** Every id of a condition tree. */
const conditionIds = (item: ViewCondition | ViewConditionGroup): string[] => [
  item.id,
  ...("items" in item ? item.items.flatMap(conditionIds) : []),
];

/**
 * A list reads a shared view instead of its own: its own conditions go into the shared one — the two
 * lists show the rows both ask for. (Dropped, a list lost the control that filtered it with no word:
 * live, 2026-12-31.) One order: the shared view's, else the list's.
 */
function joinView(
  viewId: EntryId<"view">,
  listId: NodeId,
): ((stage: CatalogReader) => CatalogCommand)[] {
  return [
    (stage) => {
      const list = stage.getEntry(listId);
      const own = list?.kind === "node" ? list.binding?.view : undefined;
      const shared = stage.getEntry(viewId);
      if (shared?.kind !== "view") throw new Error(`NOT_A_VIEW: ${viewId}`);
      const { where } = shared;
      const held = new Set(where.items.map(conditionText));
      const taken = new Set(conditionIds(where));
      const fresh = <T extends ViewCondition | ViewConditionGroup>(
        item: T,
      ): T => {
        let { id } = item;
        for (let n = 2; taken.has(id); n++) id = `${item.id}-${n}`;
        taken.add(id);
        return "items" in item
          ? { ...item, id, items: item.items.map(fresh) }
          : { ...item, id };
      };
      const added = (
        own?.where.op === "or" ? [own.where] : (own?.where.items ?? [])
      )
        .filter((item) => !held.has(conditionText(item)))
        .map(fresh);
      const sort = shared.sort ?? own?.sort;
      return updateView({
        entry: {
          ...shared,
          where:
            where.op === "or" && added.length
              ? {
                  id: fresh({ ...where, items: [] }).id,
                  op: "and",
                  items: [where, ...added],
                }
              : { ...where, items: [...where.items, ...added] },
          ...(sort ? { sort } : {}),
        },
      });
    },
    (stage) => {
      const list = stage.getEntry(listId);
      const binding = list?.kind === "node" ? list.binding : undefined;
      if (!binding) throw new Error(`NOT_BOUND: ${listId}`);
      const { view: _own, ...rest } = binding;
      return catalogBindingCommand([{ kind: "node", id: listId }], {
        ...rest,
        viewId,
      });
    },
  ];
}

/**
 * The lists that can read one view with `listId`: not a Chart whose range or picked marks filter one
 * of them, nor a list such a Chart filters — the Chart would filter itself.
 */
export function catalogViewSharers(
  reader: CatalogReader,
  listId: NodeId,
  candidates: readonly NodeId[],
): NodeId[] {
  // (What a list's conditions follow with no rule between: a node's state.)
  const follows = (id: NodeId) =>
    catalogFilterConnections(reader, id).flatMap((connection) =>
      connection.controls.flatMap((control) =>
        control.ruleId ? [] : [control.nodeId],
      ),
    );
  const users = catalogSharedViewOf(reader, listId)?.users ?? [];
  const readers = new Set<string>([listId, ...users]);
  const followed = new Set<string>(follows(listId));
  return candidates.filter(
    (id) =>
      !followed.has(id) && !follows(id).some((nodeId) => readers.has(nodeId)),
  );
}

/**
 * 「이름 붙여 공유」 — the list's built-in view becomes a named shared view (`promoteBindingView`),
 * and the other lists (bound to the same collection) read it with what they asked for (`joinView`).
 */
export function catalogShareView(
  plan: {
    readonly listId: NodeId;
    readonly name: string;
    readonly otherIds: readonly NodeId[];
  },
  newId: NewId,
): CatalogCommand {
  const viewId = newId("view") as EntryId<"view">;
  return sequence("Share view", [
    () =>
      promoteBindingView({ nodeId: plan.listId, id: viewId, name: plan.name }),
    ...plan.otherIds.flatMap((otherId) => joinView(viewId, otherId)),
  ]);
}

/**
 * 「함께 볼 목록」 on a view already shared (a result count promoted it, or it was named before):
 * other lists on the same data read it, with what they asked for — one step.
 */
export function catalogJoinSharedView(
  viewId: EntryId<"view">,
  listIds: readonly NodeId[],
): CatalogCommand {
  return sequence(
    "Share view",
    listIds.flatMap((listId) => joinView(viewId, listId)),
  );
}

/** A list's shared view and the nodes · views that read it (「이 보기를 N 개가 봅니다」). */
export function catalogSharedViewOf(
  reader: CatalogReader,
  listId: NodeId,
): { view: ViewEntry; users: string[] } | undefined {
  const list = reader.getEntry(listId);
  const binding = list?.kind === "node" ? list.binding : undefined;
  const shared = binding ? viewOf(reader, binding).shared : undefined;
  return shared
    ? { view: shared, users: catalogViewUsers(reader as never, shared.id) }
    : undefined;
}

// ── Phase 4 — derived views: 「결과 수 표시」 · 「묶기로 목록 만들기」 · 「묶기로 열 만들기」 ──

/** The count aggregate's name in a derived view's rows (`{count}` in a text). */
export const CATALOG_COUNT_FIELD = "count";
const EMPTY_WHERE: ViewConditionGroup = { id: "where", op: "and", items: [] };
const COUNT = [{ fn: "count" as const, as: CATALOG_COUNT_FIELD }];
/** The one row of a count without grouping (`getItemKey` — a row without an id is `row-N`). */
const COUNT_ROW_KEY = "row-1";

export interface CatalogDerivedPlan {
  /** The bound list the derived view reads. */
  readonly listId: NodeId;
  /** The shared view's name when the list's built-in view is promoted (「<목록> 보기」). */
  readonly viewName: string;
  readonly label?: string;
}

/**
 * The view a derived view reads: the list's shared view, or its built-in view promoted to one
 * (review round 3 M2 — never a copy of its conditions: a condition added to the list later reaches
 * the count). The promotion is a step of the same command (one Undo).
 */
function derivedSource(
  reader: CatalogReader,
  plan: CatalogDerivedPlan,
  newId: NewId,
): {
  binding: DataBindingRef;
  sourceId: EntryId<"view">;
  step?: () => CatalogCommand;
} {
  const list = reader.getEntry(plan.listId);
  const binding = list?.kind === "node" ? list.binding : undefined;
  if (!binding) throw new Error(`NOT_BOUND: ${plan.listId}`);
  if (binding.viewId) return { binding, sourceId: binding.viewId };
  const sourceId = newId("view") as EntryId<"view">;
  return {
    binding,
    sourceId,
    step: () =>
      promoteBindingView({
        nodeId: plan.listId,
        id: sourceId,
        name: plan.viewName,
      }),
  };
}

/** A palette node (`type`) with creation props · style and an optional binding. */
function paletteNode(
  reader: CatalogReader,
  id: NodeId,
  type: string,
  initial: Record<string, unknown>,
  extra: Partial<NodeEntry> = {},
): NodeEntry {
  const definitionId = catalogPaletteDefinitionId(reader.library, type);
  const { style, ...props } = initial;
  return {
    kind: "node",
    id,
    definitionId,
    children: [],
    props: definitionId.startsWith("lib:")
      ? catalogCreationProps(
          reader,
          definitionId as LibraryDefinitionId,
          type,
          props,
        )
      : {},
    ...catalogCreationStyle(style ? { style } : undefined),
    descendantOverrides: [],
    ...extra,
  };
}

/** Insert entries next to the list (`after`: right after it, else right before it). */
function insertNextTo(
  listId: NodeId,
  entries: readonly NodeEntry[],
  rootId: NodeId,
  after: boolean,
  newId: NewId,
) {
  return (stage: CatalogReader) => {
    const parent = catalogParentOfNode(stage, listId);
    if (!parent) throw new Error(`NO_PARENT: ${listId}`);
    return insertNodes({
      parent,
      index: childIdsOf(stage, parent).indexOf(listId) + (after ? 1 : 0),
      entries: [...entries],
      rootIds: [rootId],
      newId,
    });
  };
}

/** A derived view entry over `sourceId`. */
const derivedView = (
  id: EntryId<"view">,
  name: string,
  sourceId: EntryId<"view">,
  query: ViewQuery,
): ViewEntry => ({
  kind: "view",
  id,
  name,
  source: { viewId: sourceId },
  ...query,
});

/**
 * 「결과 수 표시」 (Decision 7 · G4) — a Text before the list showing how many rows its view gives:
 * a derived view (`count` over the list's view) and the Text reading its one row (`binding.key`).
 * `text` holds `{count}` (the host's language — 「{count}개」). With `aggregate: "applied"` it is
 * 「적용 조건 수 표시」 (Decision 3) — how many of the view's conditions apply (`{applied}`, the
 * plants example's filter badge).
 */
export function catalogResultCountCommand(
  reader: CatalogReader,
  plan: CatalogDerivedPlan & {
    readonly text: string;
    readonly aggregate?: "count" | "applied";
  },
  newId: NewId,
): {
  command: CatalogCommand;
  created: { textId: NodeId; viewId: EntryId<"view"> };
} {
  const source = derivedSource(reader, plan, newId);
  const viewId = newId("view") as EntryId<"view">;
  const textId = newId("node") as NodeId;
  const steps: ((stage: CatalogReader) => CatalogCommand | undefined)[] = [];
  if (source.step) steps.push(source.step);
  steps.push(() =>
    addView({
      entry: derivedView(
        viewId,
        `${plan.viewName} · ${plan.aggregate ?? "count"}`,
        source.sourceId,
        {
          where: EMPTY_WHERE,
          aggregates:
            plan.aggregate === "applied"
              ? [{ fn: "applied", as: "applied" }]
              : COUNT,
        },
      ),
    }),
  );
  steps.push((stage) =>
    insertNextTo(
      plan.listId,
      [
        paletteNode(
          stage,
          textId,
          "Text",
          { children: plan.text },
          {
            binding: {
              collectionId: source.binding.collectionId,
              fieldMap: {},
              viewId,
              key: COUNT_ROW_KEY,
            },
          },
        ),
      ],
      textId,
      false,
      newId,
    )(stage),
  );
  return {
    command: sequence(
      plan.label ??
        (plan.aggregate === "applied"
          ? "Show applied condition count"
          : "Show result count"),
      steps,
    ),
    created: { textId, viewId },
  };
}

/**
 * 「묶기로 목록 만들기」 — a ListBox after the list with one item per value of `field` and its count:
 * a derived view grouping the list's view by the field (`count`), the ListBox reading it (its item
 * key = the group value) with the row's description = `{count}`.
 */
export function catalogGroupListCommand(
  reader: CatalogReader,
  plan: CatalogDerivedPlan & {
    readonly field: CatalogFilterField;
    /** 「모든 값」 — every value the field has in the data, a group with no rows says 0. */
    readonly emptyGroups?: boolean;
  },
  newId: NewId,
): {
  command: CatalogCommand;
  created: { listId: NodeId; viewId: EntryId<"view"> };
} {
  const source = derivedSource(reader, plan, newId);
  const viewId = newId("view") as EntryId<"view">;
  const groupListId = newId("node") as NodeId;
  const field = catalogFieldPath(plan.field);
  const steps: ((stage: CatalogReader) => CatalogCommand | undefined)[] = [];
  if (source.step) steps.push(source.step);
  steps.push(() =>
    addView({
      entry: derivedView(
        viewId,
        `${plan.viewName} · ${plan.field.key}`,
        source.sourceId,
        {
          where: EMPTY_WHERE,
          groupBy: [field],
          ...(plan.emptyGroups ? { emptyGroups: "all" as const } : {}),
          aggregates: COUNT,
        },
      ),
    }),
  );
  steps.push((stage) =>
    insertNextTo(
      plan.listId,
      [
        paletteNode(
          stage,
          groupListId,
          "ListBox",
          {},
          {
            binding: {
              collectionId: source.binding.collectionId,
              fieldMap: { value: groupField(plan.field) },
              viewId,
            },
          },
        ),
      ],
      groupListId,
      true,
      newId,
    )(stage),
  );
  steps.push((stage) => countDescription(stage, groupListId));
  return {
    command: sequence(plan.label ?? "Group into a list", steps),
    created: { listId: groupListId, viewId },
  };
}

/** A bound list's row description = `{count}` (the row template's `{description}` field). */
function countDescription(
  stage: CatalogReader,
  listId: NodeId,
): CatalogCommand | undefined {
  const cards = catalogCardFields(stage, nodePosition(stage, listId));
  const description = cards?.fields.find(
    (field) => field.value === "{description}",
  );
  return description
    ? catalogCardFieldCommand(description, `{${CATALOG_COUNT_FIELD}}`)
    : undefined;
}

/**
 * 「묶기로 열 만들기」 (kanban — 연구 §2.4) — a row of columns after the list, one per value of
 * `field`: each column is a heading (the value and its count) over a GridList reading a column
 * view (the list's view where field = value). The counts are one grouped view with every value
 * (`emptyGroups: "all"` — an empty column says 0), each heading its row by key. The columns'
 * drop rules are Phase 5's.
 */
export function catalogGroupColumnsCommand(
  reader: CatalogReader,
  plan: CatalogDerivedPlan & {
    readonly field: CatalogFilterField;
    readonly values: readonly string[];
  },
  newId: NewId,
): {
  command: CatalogCommand;
  created: {
    rowId: NodeId;
    countViewId: EntryId<"view">;
    columns: readonly {
      value: string;
      frameId: NodeId;
      headingId: NodeId;
      listId: NodeId;
      viewId: EntryId<"view">;
      /** The column's drop rules (`onInsert` · `onRootDrop` · `onReorder` — ADR-284 Phase 5). */
      ruleIds: readonly EntryId<"interaction">[];
    }[];
  };
} {
  if (!plan.values.length) throw new Error(`NO_VALUES: ${plan.field.key}`);
  const source = derivedSource(reader, plan, newId);
  const field = catalogFieldPath(plan.field);
  const countViewId = newId("view") as EntryId<"view">;
  const rowId = newId("node") as NodeId;
  const columns = plan.values.map((value) => ({
    value,
    frameId: newId("node") as NodeId,
    headingId: newId("node") as NodeId,
    listId: newId("node") as NodeId,
    viewId: newId("view") as EntryId<"view">,
  }));
  const steps: ((stage: CatalogReader) => CatalogCommand | undefined)[] = [];
  if (source.step) steps.push(source.step);
  steps.push(() =>
    addView({
      entry: derivedView(
        countViewId,
        `${plan.viewName} · ${plan.field.key} count`,
        source.sourceId,
        {
          where: EMPTY_WHERE,
          groupBy: [field],
          emptyGroups: "all",
          aggregates: COUNT,
        },
      ),
    }),
  );
  for (const column of columns)
    steps.push(() =>
      addView({
        entry: derivedView(
          column.viewId,
          `${plan.viewName} · ${column.value}`,
          source.sourceId,
          {
            where: {
              ...EMPTY_WHERE,
              items: [
                {
                  id: `column-${plan.field.id}`,
                  fields: [field],
                  op: "equals",
                  value: column.value,
                },
              ],
            },
          },
        ),
      }),
    );
  // (The row and its column frames with their headings first; each GridList goes in its column
  // after — a placed instance owns its slot contents as it lands.)
  steps.push((stage) => {
    const frame = (id: NodeId, children: NodeId[], style: object) =>
      paletteNode(
        stage,
        id,
        "frame",
        { style: { display: "flex", ...style } },
        {
          children,
        },
      );
    return insertNextTo(
      plan.listId,
      [
        frame(
          rowId,
          columns.map((column) => column.frameId),
          { flexDirection: "row", columnGap: "16px", width: "100%" },
        ),
        ...columns.flatMap((column) => [
          frame(column.frameId, [column.headingId], {
            flexDirection: "column",
            rowGap: "8px",
            flexGrow: 1,
            flexBasis: 0,
          }),
          paletteNode(
            stage,
            column.headingId,
            "Text",
            { children: `${column.value} · {${CATALOG_COUNT_FIELD}}` },
            {
              binding: {
                collectionId: source.binding.collectionId,
                fieldMap: { value: groupField(plan.field) },
                viewId: countViewId,
                key: column.value,
              },
            },
          ),
        ]),
      ],
      rowId,
      true,
      newId,
    )(stage);
  });
  for (const column of columns)
    steps.push((stage) =>
      insertNodes({
        parent: { kind: "node", id: column.frameId },
        index: 1,
        entries: [
          paletteNode(
            stage,
            column.listId,
            "GridList",
            {},
            {
              binding: {
                collectionId: source.binding.collectionId,
                fieldMap: source.binding.fieldMap,
                viewId: column.viewId,
              },
            },
          ),
        ],
        rootIds: [column.listId],
        newId,
      }),
    );
  // ADR-284 Phase 5 — the kanban's drops (the reference's `Column`): a card from another column
  // takes this column's value and lands next to its target (`onInsert`), on the empty column it
  // takes the value (`onRootDrop`), in its own column it moves (`onReorder`). The update writes the
  // collection the columns show (a reference path's field is another collection's — no drops).
  const rules = new Map<NodeId, readonly InteractionEntry[]>();
  if (!plan.field.path || plan.field.path.length === 1) {
    const collectionId = source.binding.collectionId;
    const fieldId =
      `data:field:${plan.field.path?.[0] ?? plan.field.id}` as const;
    const move = {
      opcode: "moveBefore",
      collectionId,
      key: "!event.target.key",
      keys: "!event.keys",
      dropPosition: "!event.target.dropPosition",
    } as const;
    for (const column of columns) {
      const owner = { ownerId: column.listId };
      const update = {
        opcode: "update",
        collectionId,
        key: "!event.keys",
        field: fieldId,
        value: column.value,
      } as const;
      rules.set(column.listId, [
        catalogNewInteraction(owner, "onInsert", [update, move], newId),
        catalogNewInteraction(owner, "onRootDrop", [update], newId),
        catalogNewInteraction(owner, "onReorder", [move], newId),
      ]);
    }
    for (const [listId, entries] of rules)
      steps.push(() =>
        catalogInteractionsCommand({ ownerId: listId }, entries, "Rules"),
      );
  }
  return {
    command: sequence(plan.label ?? "Group into columns", steps),
    created: {
      rowId,
      countViewId,
      columns: columns.map((column) => ({
        ...column,
        ruleIds: (rules.get(column.listId) ?? []).map((rule) => rule.id),
      })),
    },
  };
}

// ── Phase 4c — references in a row: the target's value · the rows pointing at it ──

/** Insert a Text at the end of a bound list's row template (every data row shows it). */
function rowTemplateText(
  stage: CatalogReader,
  listId: NodeId,
  textId: NodeId,
  children: string,
  binding: DataBindingRef | undefined,
  newId: NewId,
): CatalogCommand {
  const itemId = catalogRowTemplateId(stage, listId);
  if (!itemId || !itemId.startsWith("project:node:"))
    throw new Error(`NO_ROW_TEMPLATE: ${listId}`);
  const item = stage.getEntry(itemId as NodeId);
  if (item?.kind !== "node") throw new Error(`NO_ROW_TEMPLATE: ${listId}`);
  // (No index: the end of the item's content — its template root's fill, made by this insert when
  // it is the first — after the label and the description the row's grid places first.)
  return insertNodes({
    parent: { kind: "node", id: itemId as NodeId },
    entries: [
      paletteNode(
        stage,
        textId,
        "Text",
        { children },
        binding ? { binding } : {},
      ),
    ],
    rootIds: [textId],
    newId,
  });
}

/**
 * 「참조 값 표시」 (Decision 4 — `find`): a Text in each row of the list showing a field of the row
 * its reference field points at (a 「Page」 field's `name` · `route` too) — the row's own reference
 * cell (ADR-338: `{#<reference field id>.#<target field id>}`). A Text made before it, which reads the
 * target collection by key (`binding.key`), keeps reading so (사용자 결정 3).
 */
export function catalogReferenceValueCommand(
  plan: {
    readonly listId: NodeId;
    /** The field through the list's reference field (`catalogViewFields` — its `path`). */
    readonly field: CatalogFilterField;
    readonly label?: string;
  },
  newId: NewId,
): { command: CatalogCommand; created: { textId: NodeId } } {
  const textId = newId("node") as NodeId;
  return {
    command: sequence(plan.label ?? "Show referenced value", [
      (stage) =>
        rowTemplateText(
          stage,
          plan.listId,
          textId,
          `{#${(plan.field.path ?? [plan.field.id]).join(FIELD_ID_PATH_JOIN)}}`,
          undefined,
          newId,
        ),
    ]),
    created: { textId },
  };
}

/**
 * 「참조하는 행 수」 (Decision 4 — 역방향 집계): a Text in each row of the list counting the rows of
 * another collection whose reference field points at it (a user's orders). One shared view groups
 * that collection by the reference field (`count`); each row's Text reads its group by key = the
 * row's key field value. A row nothing points at shows nothing.
 */
export function catalogReferenceCountCommand(
  plan: {
    readonly listId: NodeId;
    /** The referencing collection and its reference field (whose target is the list's data). */
    readonly from: {
      readonly collectionId: string;
      readonly collectionName: string;
      readonly field: CatalogFilterField;
    };
    /** The list's field the reference matches (the reference's `keyField`). */
    readonly keyField: CatalogFilterField;
    readonly text: string;
    readonly label?: string;
  },
  newId: NewId,
): {
  command: CatalogCommand;
  created: { textId: NodeId; viewId: EntryId<"view"> };
} {
  const viewId = newId("view") as EntryId<"view">;
  const textId = newId("node") as NodeId;
  const field = catalogFieldPath(plan.from.field);
  const collectionId = `data:collection:${plan.from.collectionId}` as const;
  return {
    command: sequence(plan.label ?? "Count referencing rows", [
      () =>
        addView({
          entry: {
            kind: "view",
            id: viewId,
            name: `${plan.from.collectionName} · ${plan.from.field.key} count`,
            source: { collectionId },
            where: EMPTY_WHERE,
            groupBy: [field],
            aggregates: COUNT,
          },
        }),
      (stage) =>
        rowTemplateText(
          stage,
          plan.listId,
          textId,
          plan.text,
          {
            collectionId,
            fieldMap: { value: groupField(plan.from.field) },
            viewId,
            key: `{${plan.keyField.key}}`,
          },
          newId,
        ),
    ]),
    created: { textId, viewId },
  };
}

// ADR-285 — the code view's snippets run these actions (its lazy chunk reads them here).
registerCodeViewActions({
  catalogFieldValues,
  catalogFilterCommand,
  catalogResultCountCommand,
  catalogSortFollowCommand,
});
