import type { CatalogConsumerNode } from "./compositionRoot";
import { CATALOG_SUBMENU_TRIGGER_TYPES } from "./overlayState";
import { selectBoxDisabledKeys } from "./selectBoxSelection";
import { resolveStaticItemKey } from "../slotRoles";
import { pickerSelectedCount } from "../../i18n/pickerSelectedCount";

type Lookup = (id: string) => CatalogConsumerNode | undefined;
type TypeOf = (node: CatalogConsumerNode) => string;

/** The pickers whose Popover holds their ListBox and follows the trigger's width. */
export const LISTBOX_PICKER_TYPES: ReadonlySet<string> = new Set([
  "Select",
  "ComboBox",
]);

/**
 * ADR-326 §5 — the pickers whose Popover follows the trigger's width and shares the collision budget
 * (the ListBox pickers, and a Cascader — its list box is its own).
 */
export const PICKER_POPOVER_TYPES: ReadonlySet<string> = new Set([
  ...LISTBOX_PICKER_TYPES,
  "Cascader",
]);

/** 선택 부품의 소유자: Select/ComboBox의 Popover 또는 가장 가까운 Menu. */
export function catalogPickerOfOption(
  node: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
) {
  if (typeOf(node) === "SelectBox") {
    const group = get(node.parentId);
    return group && typeOf(group) === "SelectBoxGroup" ? group : undefined;
  }
  if (typeOf(node) === "MenuItem") {
    for (
      let parent = get(node.parentId);
      parent;
      parent = get(parent.parentId)
    ) {
      if (typeOf(parent) === "Menu") return parent;
      if (
        typeOf(parent) !== "MenuSection" &&
        !CATALOG_SUBMENU_TRIGGER_TYPES.has(typeOf(parent))
      )
        return undefined;
    }
    return undefined;
  }
  if (typeOf(node) !== "ListBoxItem") return undefined;
  let listSeen = false;
  for (let parent = get(node.parentId); parent; parent = get(parent.parentId)) {
    const type = typeOf(parent);
    if (type === "ListBox") {
      if (listSeen) return undefined;
      listSeen = true;
    }
    if (LISTBOX_PICKER_TYPES.has(type)) return listSeen ? parent : undefined;
    if (["Menu", "Dialog"].includes(type)) return undefined;
  }
  return undefined;
}

export function catalogPickerOptions(
  owner: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
): CatalogConsumerNode[] {
  const items: CatalogConsumerNode[] = [];
  const visit = (node: CatalogConsumerNode) => {
    for (const id of node.children) {
      const child = get(id);
      if (!child) continue;
      if (typeOf(child) === "ListBoxItem") {
        if (catalogPickerOfOption(child, get, typeOf)?.id === owner.id)
          items.push(child);
      } else if (typeOf(child) !== "Select") visit(child);
    }
  };
  visit(owner);
  return items;
}

/**
 * The initial ComboBox selection is shared by RAC and its Canvas input text: the option its
 * `selectedKey` (else `defaultSelectedKey`) names (ADR-308 — the group's key, not an option's).
 */
export function catalogComboBoxSelectedOption(
  owner: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
) {
  const raw = owner.props.selectedKey ?? owner.props.defaultSelectedKey;
  if (raw === undefined || raw === null || raw === "") return undefined;
  return catalogPickerOptions(owner, get, typeOf).find(
    (item) =>
      resolveStaticItemKey(item.props as Record<string, unknown>, item.id) ===
      String(raw),
  );
}

/**
 * The text a picker shows for a chosen option: its label part's (through layout wrappers), else its
 * free Texts', else its `textValue`. The Canvas's reading of what RAC's SelectValue · ComboBox
 * input write from the option — both pickers read this one.
 */
export function catalogPickerOptionText(
  option: CatalogConsumerNode,
  get: Lookup,
): string {
  const labels: string[] = [];
  const free: string[] = [];
  const visit = (node: CatalogConsumerNode) => {
    for (const id of node.children) {
      const child = get(id);
      if (!child) continue;
      const text = child.derivedProps?.children ?? child.props.children;
      if (child.props.slot === "label") labels.push(String(text ?? ""));
      // (Its description · selection mark are not in the trigger — S2 Picker.)
      else if (child.props.slot) continue;
      else if (child.children.length > 0) visit(child);
      else if (child.bindingId === "text" && typeof text === "string")
        free.push(text);
    }
  };
  visit(option);
  return (
    labels.join("") || free.join("") || String(option.props.textValue ?? "")
  );
}

/**
 * A Select's value text on the Canvas (S2 Picker's default value — the DOM's `SelectValue` ·
 * `CatalogPickerValueContent`): the chosen option's text, from two options up their count. Undefined
 * = nothing chosen (a key no option has counts for nothing, as RAC's `selectedItems`): the
 * placeholder stays.
 *
 * Why (2026-12-28): the value's record held its `{placeholder}` text only, so a chosen Select kept
 * its placeholder on the Canvas while the Preview showed the option (ADR-308 「남은 비대칭」).
 */
export function catalogSelectValueText(
  select: CatalogConsumerNode,
  keys: readonly string[] | "all",
  get: Lookup,
  typeOf: TypeOf,
  locale?: string,
): string | undefined {
  if (keys.length === 0) return undefined;
  const chosen = new Map<string, CatalogConsumerNode>();
  for (const option of catalogPickerOptions(select, get, typeOf)) {
    const key = resolveStaticItemKey(
      option.props as Record<string, unknown>,
      option.id,
    );
    if ((keys === "all" || keys.includes(key)) && !chosen.has(key))
      chosen.set(key, option);
  }
  const [first] = chosen.values();
  if (!first) return undefined;
  return chosen.size > 1
    ? pickerSelectedCount(chosen.size, locale)
    : catalogPickerOptionText(first, get);
}

/** 목록 항목의 실제 selection 부품. 선택 동작은 RAC 항목이 소유한다. */
export function catalogPickerSelectionItem(
  node: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
) {
  // (the slot first — this runs for every record, and nearly all leave here)
  if (node.props.slot !== "selection") return undefined;
  const type = typeOf(node);
  if (type !== "Checkbox" && type !== "Icon") return undefined;
  for (let parent = get(node.parentId); parent; parent = get(parent.parentId)) {
    if (
      ["ListBoxItem", "MenuItem", "SelectBox", "CascaderItem"].includes(
        typeOf(parent),
      )
    )
      return parent;
    if (
      ["Checkbox", "ListBox", "GridListItem", "TreeItem", "Row"].includes(
        typeOf(parent),
      )
    )
      return undefined;
  }
  return undefined;
}

export function catalogPickerSelectionHidden(
  node: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
) {
  const item = catalogPickerSelectionItem(node, get, typeOf);
  if (!item) return false;
  // (ADR-326 Phase 4: a Cascader row's check mark — its Icon, in both modes: the field's Menu checks
  //  a picked row, the RAC item's `isSelected` shows it.)
  if (typeOf(item) === "CascaderItem") return typeOf(node) !== "Icon";
  const picker = catalogPickerOfOption(item, get, typeOf);
  if (!picker) return true;
  if (
    typeOf(item) === "SelectBox" &&
    selectBoxDisabledKeys(picker.props, [
      {
        key: resolveStaticItemKey(
          item.props as Record<string, unknown>,
          item.id,
        ),
        isDisabled: item.props.isDisabled === true,
      },
    ]).includes(
      resolveStaticItemKey(item.props as Record<string, unknown>, item.id),
    )
  )
    return true;
  const parent = get(item.parentId);
  if (parent && typeOf(parent) === "SubmenuTrigger") return true;
  // (S2 체크리스트 §9.3: an unavailable item opens its help, never its action — S2 drops `onAction`.)
  if (
    parent &&
    typeOf(parent) === "UnavailableMenuItemTrigger" &&
    parent.props.isUnavailable === true
  )
    return true;
  const mode =
    typeOf(picker) === "ComboBox"
      ? "single"
      : (picker.props.selectionMode ??
        (typeOf(picker) === "Menu" ? "none" : "single"));
  if (mode === "none") return true;
  if (
    typeOf(item) === "ListBoxItem" &&
    (item.props.href || (typeOf(picker) === "ComboBox" && item.props.onAction))
  )
    return true;
  return (typeOf(node) === "Checkbox") !== (mode === "multiple");
}
