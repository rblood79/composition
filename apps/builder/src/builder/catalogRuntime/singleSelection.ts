import { catalogSideNavStoredKeys } from "../../../../../packages/shared/src/catalog/runtime/sideNav";
import {
  setFields,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands";
import {
  catalogPickerOfOption,
  catalogPickerSelectionItem,
} from "../../../../../packages/shared/src/catalog/runtime/pickerSelection";
import type { AuthoredValue } from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogConsumerNode } from "../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import {
  CATALOG_EXPANSION_GROUP_TYPES,
  CATALOG_SELECTION_GROUP_TYPES,
  catalogGroupExpansion,
  catalogGroupItems,
  catalogGroupSelection,
  catalogGroupSelectionProps,
  catalogGroupSelectionStoreProp,
  catalogGroupSelectsMany,
  catalogItemKey,
  catalogSelectionGroupOf,
} from "../../../../../packages/shared/src/catalog/runtime/groupSelection";
import { getPrimitiveBinding } from "../../../../../packages/shared/src/catalog/bindings";
import { fail } from "../../../../../packages/shared/src/catalog/commands/context";
import {
  catalogAccordionOf,
  catalogStepListInput,
  catalogStepListSteps,
  catalogStepperOf,
  catalogStepperModel,
} from "../../../../../packages/shared/src/catalog/runtime/presence";
import {
  CASCADER_TYPE,
  cascaderEntryText,
  cascaderMultiple,
  cascaderStartKeys,
  cascaderTableOf,
} from "../../../../../packages/shared/src/catalog/runtime/cascader";
import { catalogStepListStates } from "../../../../../packages/shared/src/catalog/runtime/stepListState";
import {
  catalogRowItemText,
  type CatalogBoundRow,
} from "../../../../../packages/shared/src/catalog/resolution/resolver";
import { catalogCollectionSelectionMode } from "../../../../../packages/shared/src/catalog/document/collectionItems";
import type { CatalogWorkspace } from "./workspace";

/**
 * ADR-308 — a selection (and expansion) is its group's: the group stores its items' keys (S2 ·
 * RAC `selectedKey(s)` · `value` · `expandedKeys`), the Design panel's group field writes them and
 * no item's `isSelected` · `isExpanded` is written for it. One value stays one by its shape (a
 * single-selection group holds one key — 2026-10-13 「radioGroup, Tabs 등은 하나의 값만」).
 */

type Root = CatalogWorkspace["root"];

const STEP_LIST_TYPE = "StepList";

const lookup = (root: Root) => (id: string) => root.canvasInputs.get(id);
const typeOf = (root: Root) => (record: CatalogConsumerNode) =>
  root.typeOf(record);

/** A picker selection Checkbox edits the option that owns selection. */
export function catalogPickerSelectionOwner(
  workspace: CatalogWorkspace,
  recordId: string,
) {
  const root = workspace.root;
  const node = root.canvasInputs.get(recordId);
  if (!node || root.typeOf(node) !== "Checkbox") return undefined;
  const get = lookup(root);
  const item = catalogPickerSelectionItem(node, get, root.typeOf);
  return item && catalogPickerOfOption(item, get, root.typeOf)
    ? item
    : undefined;
}

/** A whole template binding (`{label}`) — a ListBoxItem's own `children`, not its text. */
const TEMPLATE_BINDING = /^\{[\w.-]+\}$/;

/** Where an item's text is: its own text prop, else its first descendant's (a Tab's label Text). */
function itemTextSource(
  root: Root,
  node: CatalogConsumerNode,
): { recordId: string; prop: string; text: string } | undefined {
  for (const prop of ["label", "title", "textValue", "children"]) {
    const text = node.props[prop];
    if (typeof text === "string" && text && !TEMPLATE_BINDING.test(text))
      return { recordId: node.id, prop, text };
  }
  for (const id of node.children) {
    const child = root.canvasInputs.get(id);
    const source = child && itemTextSource(root, child);
    if (source) return source;
  }
  return undefined;
}

const itemText = (root: Root, node: CatalogConsumerNode): string =>
  itemTextSource(root, node)?.text ?? "";

/** A record's prop as authored (a row template's `{field}` text) — the workspace's read model. */
export type CatalogAuthoredRead = (recordId: string, prop: string) => unknown;

/** One group field of the Design panel's Value section (ADR-308 Decision 5). */
export interface CatalogGroupKeysField {
  /** The prop the field writes (`catalogGroupSelectionStoreProp`, or `expandedKeys`). */
  readonly key: string;
  /** Several keys (a check list) — else one (a dropdown) — 사용자 결정 3. */
  readonly many: boolean;
  /**
   * The group's items: their key and text. A bound list's are all its rows (2026-12-28 — ADR-308
   * 사용자 결정 4 offered the Canvas's sample rows: a row below them could not be picked).
   */
  readonly options: readonly { value: string; label: string }[];
  /** The keys it holds now (the group's RAC default when it stores none). */
  readonly value: string | readonly string[];
  /**
   * The field takes its items as choices only — its value is the authored one (`disabledKeys`:
   * a bound collection's record also holds the rows its disabled field marks).
   */
  readonly choicesOnly?: true;
  /** The field can hold no item (a StepList's last completed step) — the choices start with 「None」. */
  readonly clearable?: true;
}

/** Items as choices: their key and text, one per key. */
const itemOptions = (root: Root, items: readonly CatalogConsumerNode[]) => {
  const seen = new Set<string>();
  return items.flatMap((item, index) => {
    const value = catalogItemKey(item, typeOf(root));
    if (seen.has(value)) return [];
    seen.add(value);
    return [{ value, label: itemText(root, item) || `Item ${index + 1}` }];
  });
};

type ItemOption = { value: string; label: string };

/** A bound list's rows as choices, per rows and text template (the rows are one array per read). */
const rowChoices = new WeakMap<
  readonly CatalogBoundRow[],
  Map<string, { keys: ReadonlySet<string>; options: readonly ItemOption[] }>
>();
function rowChoicesOf(rows: readonly CatalogBoundRow[], template: unknown) {
  let held = rowChoices.get(rows);
  if (!held) rowChoices.set(rows, (held = new Map()));
  const id = typeof template === "string" ? template : "";
  let choices = held.get(id);
  if (!choices) {
    const keys = new Set<string>();
    const options: ItemOption[] = [];
    const visit = (list: readonly CatalogBoundRow[]) => {
      for (const row of list) {
        // (A Table's group row is no item — its data rows are.)
        if (!row.group && !keys.has(row.key)) {
          keys.add(row.key);
          options.push({
            value: row.key,
            label:
              catalogRowItemText(template, row) || `Item ${options.length + 1}`,
          });
        }
        if (row.children) visit(row.children);
      }
    };
    visit(rows);
    held.set(id, (choices = { keys, options }));
  }
  return choices;
}

/**
 * A group's items as choices. A bound group's rows are all offered — its records are the rows the
 * Canvas's page shows — in the place the built ones stand; its static items stay where they are.
 */
const optionsOf = (
  root: Root,
  group: CatalogConsumerNode,
  authored?: CatalogAuthoredRead,
): ItemOption[] => {
  const items = catalogGroupItems(group, lookup(root), typeOf(root));
  const built = itemOptions(root, items);
  const rows = root.boundRowsOf(group.id);
  const sample = items.find((item) => item.rowIndex !== undefined);
  if (!rows?.length || !sample) return built;
  const source = itemTextSource(root, sample);
  const { keys, options } = rowChoicesOf(
    rows,
    source && authored?.(source.recordId, source.prop),
  );
  if (!keys.has(catalogItemKey(sample, typeOf(root)))) return built;
  const labels = new Map(built.map((option) => [option.value, option]));
  const at = built.findIndex((option) => keys.has(option.value));
  return [
    ...built.slice(0, at),
    ...options.map((option) => labels.get(option.value) ?? option),
    ...built.slice(at).filter((option) => !keys.has(option.value)),
  ];
};

/** The items a group's `disabledKeys` can name. */
const disabledKeyOptions = (
  root: Root,
  group: CatalogConsumerNode,
  authored?: CatalogAuthoredRead,
) => {
  const type = root.typeOf(group);
  if (type === "SideNav") return sideNavOptions(root, group);
  // (A StepList is no RAC selection group: its Steps are the state rule's.)
  if (type === STEP_LIST_TYPE)
    return itemOptions(
      root,
      catalogStepListSteps(group, lookup(root), root.typeOf),
    );
  return optionsOf(root, group, authored);
};

/** A StepList's start keys: the prop the panel stores and its controlled twin. */
const STEP_LIST_KEY_TWINS: Readonly<Record<string, string>> = {
  defaultSelectedKey: "selectedKey",
  defaultLastCompletedStep: "lastCompletedStep",
};

/** A SideNav's items (its links, in document order — any depth). */
const sideNavOptions = (
  root: Root,
  nav: CatalogConsumerNode,
  /** Only the items holding items — the ones that expand. */
  expandable = false,
) => {
  const out: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  const visit = (node: CatalogConsumerNode) => {
    for (const id of node.children) {
      const child = root.canvasInputs.get(id);
      if (!child) continue;
      if (
        root.typeOf(child) === "SideNavItem" &&
        (!expandable ||
          child.children.some(
            (id) => root.typeOf(root.canvasInputs.get(id)!) === "SideNavItem",
          ))
      ) {
        const value = catalogItemKey(child, typeOf(root));
        if (!seen.has(value)) {
          seen.add(value);
          out.push({
            value,
            label: itemText(root, child) || `Item ${out.length + 1}`,
          });
        }
      }
      visit(child);
    }
  };
  visit(nav);
  return out;
};

/** A group record's selection · expansion fields (none for another record). */
export function catalogGroupKeysFields(
  root: Root,
  groupId: string,
  /** The items' authored texts — a bound row not built reads its text template from it. */
  authored?: CatalogAuthoredRead,
): CatalogGroupKeysField[] {
  const group = root.canvasInputs.get(groupId);
  if (!group) return [];
  const type = root.typeOf(group);
  const fields: CatalogGroupKeysField[] = [];
  const store = catalogGroupSelectionStoreProp(type);
  if (CATALOG_SELECTION_GROUP_TYPES.has(type) && store) {
    const many = catalogGroupSelectsMany(type, group.props);
    // (A collection that selects nothing reads empty, but keeps the key it stores: the field shows
    //  it — a pick there would else look refused, and the next selecting mode starts from it.)
    const stored =
      catalogCollectionSelectionMode(type, group.props) === "none"
        ? { ...group, props: { ...group.props, selectionMode: "single" } }
        : group;
    const keys = catalogGroupSelection(stored, lookup(root), typeOf(root));
    const options = optionsOf(root, group, authored);
    const list = keys === "all" ? options.map((option) => option.value) : keys;
    fields.push({
      key: store,
      many,
      options,
      value: many ? list : (list[0] ?? ""),
    });
  }
  // S2 `disabledKeys` (부록 D.3 2단계, 2026-11-23): the items the group names — a check list of its
  // items (a SideNav's links), the authored keys shown.
  if (
    group.props.disabledKeys !== undefined ||
    getPrimitiveBinding(type)?.props.accepts.disabledKeys
  )
    fields.push({
      key: "disabledKeys",
      many: true,
      options: disabledKeyOptions(root, group, authored),
      value: [],
      choicesOnly: true,
    });
  // A StepList's start keys name its Steps, as a Tabs' does its Tab.
  if (type === STEP_LIST_TYPE) {
    const input = catalogStepListInput(group, lookup(root), root.typeOf);
    const options = disabledKeyOptions(root, group);
    fields.push(
      {
        key: "defaultSelectedKey",
        many: false,
        options,
        value: catalogStepListStates(input).selectedKey ?? "",
      },
      {
        key: "defaultLastCompletedStep",
        many: false,
        options,
        value: input.lastCompletedStep ?? "",
        clearable: true,
      },
    );
  }
  if (CATALOG_EXPANSION_GROUP_TYPES.has(type)) {
    // (An Accordion that expands one holds one key — a dropdown; a Tree · a multiple Accordion
    //  a check list.)
    const many =
      type !== "Accordion" || group.props.allowsMultipleExpanded === true;
    const keys = catalogGroupExpansion(group, typeOf(root));
    fields.push({
      key: "expandedKeys",
      many,
      options: optionsOf(root, group, authored),
      value: many ? keys : (keys[0] ?? ""),
    });
  }
  // 2026-11-28 사용자 요청: a Cascader's start value is picked as Select's is — its pickable items
  // (a leaf, any item while 「Select any level」 — not a repeated key · a disabled item), named by
  // their path; a check list while it selects several.
  if (type === CASCADER_TYPE) {
    const many = cascaderMultiple(group.props);
    const keys = cascaderStartKeys(group.props);
    const seen = new Set<string>();
    const options = cascaderTableOf(group, lookup(root), typeOf(root))
      .entries.filter(
        (entry) => entry.pickable && !entry.duplicate && !entry.isDisabled,
      )
      .flatMap((entry) => {
        if (seen.has(entry.key)) return [];
        seen.add(entry.key);
        return [
          {
            value: entry.key,
            label: cascaderEntryText(entry, "path", group.props.separator),
          },
        ];
      });
    fields.push({
      key: "defaultValue",
      many,
      options,
      value: many ? keys : (keys[0] ?? ""),
    });
  }
  // S2 체크리스트 §9.1 (2026-11-24): S2 SideNav `expandedKeys` — the items that hold items, a check
  // list (the Canvas · DOM already read the stored keys — `catalogSideNavStoredKeys`).
  if (type === "SideNav")
    fields.push({
      key: "expandedKeys",
      many: true,
      options: sideNavOptions(root, group, true),
      value: catalogSideNavStoredKeys(group),
    });
  return fields;
}

/**
 * The other names of the same value (its controlled · default twin). A field that is not the
 * selection (`disabledKeys`) has none — its write keeps what the group selects.
 */
function twinsOf(type: string, prop: string): readonly string[] {
  if (prop === "expandedKeys") return ["defaultExpandedKeys"];
  if (type === STEP_LIST_TYPE)
    return STEP_LIST_KEY_TWINS[prop] ? [STEP_LIST_KEY_TWINS[prop]] : [];
  const pair: readonly string[] =
    type === CASCADER_TYPE
      ? ["defaultValue", "value"]
      : (catalogGroupSelectionProps(type) ?? []);
  return pair.includes(prop) ? pair.filter((name) => name !== prop) : [];
}

/** A write of a group's stored keys (its controlled twin dropped — it is read first). */
function groupWrite(
  workspace: CatalogWorkspace,
  group: CatalogConsumerNode,
  prop: string,
  value: unknown,
): CatalogCommand | undefined {
  const target = workspace.positionOfRecord(group.id)?.target;
  if (!target) return undefined;
  const type = workspace.root.typeOf(group);
  const twins = twinsOf(type, prop);
  // (A key list prop — `*Keys` · a CheckboxGroup's value — holds a list even with one key; a
  //  single-selection group's field gives one key.)
  const listProp =
    prop.endsWith("Keys") || (type === "CheckboxGroup" && prop === "value");
  if (listProp && typeof value === "string")
    value = value === "" ? [] : [value];
  return setFields({
    targets: [target],
    props: {
      [prop]:
        // (「None」 on a StepList's instance is a stored empty key: removed, its origin's shows.)
        value === undefined ||
        (value === "" && prop !== "defaultLastCompletedStep")
          ? { kind: "remove" as const }
          : { kind: "set" as const, value: value as AuthoredValue },
      ...Object.fromEntries(
        twins
          .filter((name) => group.props[name] !== undefined)
          .map((name) => [name, { kind: "remove" as const }]),
      ),
    },
  });
}

/**
 * ADR-308 — an item's selection written as its group's: the item's key put in the group's stored
 * keys or taken out (a single-selection group holds one). No item `isSelected` is written.
 */
export function catalogItemSelectionCommands(
  workspace: CatalogWorkspace,
  itemId: string,
  value: unknown,
): CatalogCommand[] {
  const root = workspace.root;
  const item = root.canvasInputs.get(itemId);
  if (!item) return [];
  const group = catalogSelectionGroupOf(item, lookup(root), typeOf(root));
  const type = group ? root.typeOf(group) : "";
  const store = catalogGroupSelectionStoreProp(type);
  if (!group || !store) return [];
  const key = catalogItemKey(item, typeOf(root));
  const keys = catalogGroupSelection(group, lookup(root), typeOf(root));
  const list =
    keys === "all"
      ? optionsOf(root, group).map((option) => option.value)
      : keys;
  const others = list.filter((other) => other !== key);
  const many = catalogGroupSelectsMany(type, group.props);
  const next = value === true ? (many ? [...others, key] : [key]) : others;
  const command = groupWrite(
    workspace,
    group,
    store,
    many ? next : (next[0] ?? undefined),
  );
  return command ? [command] : [];
}

/**
 * A picker option's selection Checkbox (`Checkbox[slot=selection]` — its Selected field) puts its
 * option's key in the picker's selection or takes it out (ADR-308 — the picker's value, not the
 * option's `isSelected`).
 */
export function catalogPickerSelectionCommands(
  workspace: CatalogWorkspace,
  recordId: string,
  value: unknown,
): CatalogCommand[] {
  const owner = catalogPickerSelectionOwner(workspace, recordId);
  return owner ? catalogItemSelectionCommands(workspace, owner.id, value) : [];
}

/**
 * ADR-308 Decision 7 — an item's key edit (its Item ID) moves the keys that name it in the same
 * step: its group's selection (both twins) and expansion, and a Tab's paired TabPanel `itemId`.
 * ADR-310 Phase 1 — a key another item of the same group already has is refused (`ITEM_KEY_TAKEN`):
 * RAC keys a collection's items by it (two items under one key select · render as one).
 */
export function catalogItemKeyRenameCommands(
  workspace: CatalogWorkspace,
  recordId: string,
  nextKey: unknown,
): CatalogCommand[] {
  const root = workspace.root;
  const item = root.canvasInputs.get(recordId);
  if (!item) return [];
  const before = catalogItemKey(item, typeOf(root));
  const after = typeof nextKey === "string" && nextKey ? nextKey : item.id;
  if (before === after) return [];
  const group = catalogSelectionGroupOf(item, lookup(root), typeOf(root));
  if (
    group &&
    catalogGroupItems(group, lookup(root), typeOf(root)).some(
      (other) =>
        other.id !== item.id &&
        other.rowIndex === undefined &&
        catalogItemKey(other, typeOf(root)) === after,
    )
  )
    return [() => fail("ITEM_KEY_TAKEN", after)];
  const rename = (raw: unknown): unknown =>
    Array.isArray(raw)
      ? raw.map((key) => (String(key) === before ? after : key))
      : raw === before
        ? after
        : raw;
  const commands: CatalogCommand[] = [];
  const write = (
    record: CatalogConsumerNode,
    props: readonly string[],
  ): void => {
    const changed = props.filter(
      (prop) =>
        record.props[prop] !== undefined &&
        JSON.stringify(rename(record.props[prop])) !==
          JSON.stringify(record.props[prop]),
    );
    const target = workspace.positionOfRecord(record.id)?.target;
    if (!changed.length || !target) return;
    commands.push(
      setFields({
        targets: [target],
        props: Object.fromEntries(
          changed.map((prop) => [
            prop,
            { kind: "set", value: rename(record.props[prop]) as never },
          ]),
        ),
      }),
    );
  };
  if (group)
    write(group, [
      ...(catalogGroupSelectionProps(root.typeOf(group)) ?? []),
      ...(CATALOG_EXPANSION_GROUP_TYPES.has(root.typeOf(group))
        ? ["expandedKeys", "defaultExpandedKeys"]
        : []),
    ]);
  const accordion =
    root.typeOf(item) === "Disclosure"
      ? catalogAccordionOf(item, lookup(root), typeOf(root))
      : undefined;
  if (accordion) write(accordion, ["expandedKeys", "defaultExpandedKeys"]);
  // ADR-321: a StepList's keys name its Steps (not a RAC selection group — `catalogSelectionGroupOf`
  //  has none for it): its current · last completed step and disabled keys follow the rename.
  const stepList =
    root.typeOf(item) === "Step"
      ? root.canvasInputs.get(item.parentId)
      : undefined;
  if (stepList && root.typeOf(stepList) === STEP_LIST_TYPE)
    write(stepList, [
      "selectedKey",
      "defaultSelectedKey",
      "lastCompletedStep",
      "defaultLastCompletedStep",
      "disabledKeys",
    ]);
  if (stepList) {
    const get = lookup(root);
    const stepper = catalogStepperOf(stepList, get, root.typeOf);
    if (stepper) {
      const model = catalogStepperModel(stepper, get, root.typeOf);
      if (model.list?.id === stepList.id)
        for (const panel of model.panels)
          if (panel.props.itemId === before) write(panel, ["itemId"]);
    }
  }
  // A Tab's paired TabPanel can sit anywhere inside its Tabs.
  if (root.typeOf(item) === "Tab" && group) {
    const visit = (record: CatalogConsumerNode): void => {
      for (const id of record.children) {
        const child = root.canvasInputs.get(id);
        if (!child) continue;
        if (root.typeOf(child) === "TabPanel" && child.props.itemId === before)
          write(child, ["itemId"]);
        else if (root.typeOf(child) !== "Tabs") visit(child);
      }
    };
    visit(group);
  }
  return commands;
}

/** The Design panel's group field write (`catalogGroupKeysFields`): the prop, its twin dropped. */
export function catalogGroupKeysWriteCommand(
  workspace: CatalogWorkspace,
  groupId: string,
  prop: string,
  value: unknown,
): CatalogCommand | undefined {
  const group = workspace.root.canvasInputs.get(groupId);
  return group ? groupWrite(workspace, group, prop, value) : undefined;
}
