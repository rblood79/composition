import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import { catalogStateSourceValue } from "./delegatedDom.base";
import { CATALOG_SUBMENU_TRIGGER_TYPES } from "./overlayState";

/**
 * ADR-280 Decision 4 · 8 (user decision 1, 2026-10-22) — one function for a record's RAC state in
 * a running Preview: the runtime override (a rule's write, the user's own change — ADR-250) when it
 * has the prop, else the state the component starts with (`catalogStateSourceValue` — the declared
 * value, or what its items declare: a collection's Selected items, a RadioGroup's Selected Radio,
 * the Tabs' key). The Preview render and the dispatcher both read it, so a rule's set operation
 * starts from what RAC shows.
 */
export function catalogRuntimeStateOf(
  root: CatalogCompositionRoot,
  record: CatalogConsumerNode,
  override: Readonly<Record<string, unknown>> | undefined,
  prop: string,
  /** Other records' runtime props (a group reads its items' — an Accordion's). */
  runtimeOf?: (
    recordId: string,
  ) => Readonly<Record<string, unknown>> | undefined,
): unknown {
  if (override && Object.prototype.hasOwnProperty.call(override, prop))
    return override[prop];
  return catalogStateSourceValue(root, record, prop, runtimeOf);
}

/** A RAC `Selection` (`"all"` or a Set) as the override keeps it — an array, or `"all"`. */
export function catalogSelectionValue(next: unknown): unknown {
  if (next === "all") return "all";
  if (next instanceof Set) return [...next].map(String);
  return next;
}

/**
 * A Select's selection as RAC's `value` takes it — one key (or `null`) in single mode, the keys with
 * `selectionMode: "multiple"` (a rule's key set operation writes an array either way).
 */
export function catalogSelectValue(value: unknown, multiple: boolean): unknown {
  const keys =
    value === null || value === undefined || value === ""
      ? []
      : Array.isArray(value) || value instanceof Set
        ? [...value].map(String)
        : [String(value)];
  return multiple ? keys : (keys[0] ?? null);
}

/** How a state prop is passed to RAC (its controlled · default · change callback names). */
export interface CatalogStateProp {
  /** RAC's controlled prop — also the override key the capability writes. */
  prop: string;
  defaultProp: string;
  callback: string;
}

/**
 * What a state prop hands RAC — only its three names: the value under the controlled or default one,
 * and the change callback (ADR-359 Phase 3: a spread of it is seen by the adapter's `satisfies`).
 */
export type CatalogControlled<N extends CatalogStateProp, V> = {
  [K in N["prop"] | N["defaultProp"]]?: V;
} & { [K in N["callback"]]?: (next: unknown) => void };

/**
 * ADR-280 Decision 4 — a state prop for RAC. In a running Preview (`setRuntimeProps`) it is
 * controlled from the first render: the value is always defined (the caller passes the concept's
 * empty value, never `undefined` — react-stately reads `value !== undefined`), RAC's change goes
 * to the record's runtime props (`toOverride` turns RAC's value into the override's), and the
 * element keeps one `key` (no remount). A static render (no running Preview) gives RAC the default.
 * Never both — with `selectedKeys` RAC ignores `defaultSelectedKeys` even as the start value.
 */
export function catalogControlledProps<N extends CatalogStateProp, V>(
  recordId: string,
  setRuntimeProps:
    | ((id: string, patch: Readonly<Record<string, unknown>>) => void)
    | undefined,
  names: N,
  value: V,
  toOverride: (next: unknown) => unknown = (next) => next,
): CatalogControlled<N, V> {
  // (A computed key has no type of its own — the names are `N`'s.)
  if (!setRuntimeProps)
    return { [names.defaultProp]: value } as CatalogControlled<N, V>;
  return {
    [names.prop]: value,
    [names.callback]: (next: unknown) =>
      setRuntimeProps(recordId, { [names.prop]: toOverride(next) }),
  } as CatalogControlled<N, V>;
}

export const SELECTED_KEYS = {
  prop: "selectedKeys",
  defaultProp: "defaultSelectedKeys",
  callback: "onSelectionChange",
} as const satisfies CatalogStateProp;
export const SELECTED_KEY = {
  prop: "selectedKey",
  defaultProp: "defaultSelectedKey",
  callback: "onSelectionChange",
} as const satisfies CatalogStateProp;
export const VALUE = {
  prop: "value",
  defaultProp: "defaultValue",
  callback: "onChange",
} as const satisfies CatalogStateProp;
export const IS_SELECTED = {
  prop: "isSelected",
  defaultProp: "defaultSelected",
  callback: "onChange",
} as const satisfies CatalogStateProp;
export const IS_OPEN = {
  prop: "isOpen",
  defaultProp: "defaultOpen",
  callback: "onOpenChange",
} as const satisfies CatalogStateProp;
export const EXPANDED_KEYS = {
  prop: "expandedKeys",
  defaultProp: "defaultExpandedKeys",
  callback: "onExpandedChange",
} as const satisfies CatalogStateProp;
export const FOCUSED_VALUE = {
  prop: "focusedValue",
  defaultProp: "defaultFocusedValue",
  callback: "onFocusChange",
} as const satisfies CatalogStateProp;
/**
 * ADR-327 Phase 4 — a Chart's hidden legend items (React Spectrum Charts `hiddenSeries`; the change callback is a
 * composition extension — `d2Provenance`).
 */
export const HIDDEN_SERIES = {
  prop: "hiddenSeries",
  defaultProp: "defaultHiddenSeries",
  callback: "onHiddenSeriesChange",
} as const satisfies CatalogStateProp;
export const INPUT_VALUE = {
  prop: "inputValue",
  defaultProp: "defaultInputValue",
  callback: "onInputChange",
} as const satisfies CatalogStateProp;

/**
 * ADR-280 Decision 3 (Phase 0 probe P1) — the nodes whose RAC component owns an overlay's open
 * state (`isOpen` · `onOpenChange`), and the overlay bodies that own it only standing alone.
 */
export const CATALOG_OPEN_TRIGGER_TYPES: ReadonlySet<string> = new Set([
  "MenuTrigger",
  "DialogTrigger",
  "PreviewTrigger",
  "SheetTrigger",
  "TooltipTrigger",
  "ContextualHelp",
]);
export const CATALOG_OPEN_BODY_TYPES: ReadonlySet<string> = new Set([
  "Modal",
  "SheetOverlay",
  "Popover",
  "Tooltip",
]);
/** The pickers whose RAC component owns their Popover's open state (`isOpen` on the picker). */
const CATALOG_OPEN_PICKER_TYPES: ReadonlySet<string> = new Set([
  "Select",
  "ComboBox",
  "DatePicker",
  "DateRangePicker",
  // ADR-326 §5 — a Cascader's open content is its Popover node (the field gives its open state).
  "Cascader",
]);

/**
 * The trigger · picker · submenu ancestor an overlay body sits in, whatever the body itself
 * declares — where its open state is edited (the Design panel does not offer the body's own
 * `isOpen` · `defaultOpen` there: 2026-11-11 사용자 결정).
 */
export function catalogOpenHostOf(
  root: CatalogCompositionRoot,
  bodyId: string,
  typeOf: (node: CatalogConsumerNode) => string,
): CatalogConsumerNode | undefined {
  for (
    let cursor = root.domInputs.get(root.domInputs.get(bodyId)?.parentId ?? "");
    cursor;
    cursor = root.domInputs.get(cursor.parentId)
  ) {
    const type = typeOf(cursor);
    if (
      CATALOG_OPEN_TRIGGER_TYPES.has(type) ||
      CATALOG_OPEN_PICKER_TYPES.has(type) ||
      CATALOG_SUBMENU_TRIGGER_TYPES.has(type)
    )
      return cursor;
  }
  return undefined;
}

/**
 * The record that owns an overlay body's open state: its nearest trigger · picker ancestor (a
 * Modal in a DialogTrigger, a Popover in a MenuTrigger · Select), `null` when RAC lets no one
 * control it (a submenu's), `undefined` when the body stands alone.
 */
export function catalogOpenOwnerOf(
  root: CatalogCompositionRoot,
  bodyId: string,
  typeOf: (node: CatalogConsumerNode) => string,
): string | null | undefined {
  const body = root.domInputs.get(bodyId);
  // 본문에 직접 작성한 Open은 RAC에서도 trigger context보다 우선한다.
  if (
    body &&
    (body.props.isOpen !== undefined || body.props.defaultOpen !== undefined)
  )
    return undefined;
  for (
    let cursor = root.domInputs.get(root.domInputs.get(bodyId)?.parentId ?? "");
    cursor;
    cursor = root.domInputs.get(cursor.parentId)
  ) {
    const type = typeOf(cursor);
    if (
      CATALOG_OPEN_TRIGGER_TYPES.has(type) ||
      CATALOG_OPEN_PICKER_TYPES.has(type)
    )
      return cursor.id;
    // (RAC's SubmenuTrigger has no `isOpen` prop — no one controls its open state.)
    if (CATALOG_SUBMENU_TRIGGER_TYPES.has(type)) return null;
  }
  return undefined;
}
