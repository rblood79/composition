/**
 * ADR-359 §5 — which parts a component disables by its owner's values: one row per owner · part, so
 * a new combination is a row here and the Canvas reads it without a branch of its own. A derived
 * value only — no part's authored props change.
 */
import { NumberFormatter, NumberParser } from "@internationalized/number";
import type { CatalogConsumerNode } from "./compositionRoot";
import { catalogInheritedFlag } from "./inheritedProps";
import type { CatalogRecordLookup, CatalogTypeOf } from "./partTree";
import { catalogNumberFormatOptions } from "../document/numberFormatValue";
import { snapValueToStep } from "./fieldValueRead";
import { FIELD_BUTTON_OWNERS } from "../document/derivedVariantProps";

export interface PartStateContext {
  node: CatalogConsumerNode;
  /** The part's owner, as the caller finds it (the group, the field, the upload). */
  owner: CatalogConsumerNode;
  get: CatalogRecordLookup;
  typeOf: CatalogTypeOf;
  /** A NumberField's shown text and the locale it was formatted in. */
  number?: () => { text: string; locale: string };
}

export type PartStateRole = "button" | "trigger" | "increment" | "decrement";

export interface PartStateRow {
  /** The owner's types. */
  owners: readonly string[];
  /** The part's role in its owner. */
  parts: readonly PartStateRole[];
  state: "disabled";
  /**
   * RAC sets this state on the part's element from the owner by itself, and keeps it while the
   * visitor changes the owner's value: the DOM consumer passes no prop of its own.
   */
  rac?: true;
  when(context: PartStateContext): boolean;
}

const flag = (context: PartStateContext, key: "isDisabled" | "isReadOnly") =>
  catalogInheritedFlag(context.owner, key, context.get, context.typeOf);
const ownDisabled = ({ owner }: PartStateContext) =>
  owner.props.isDisabled === true;

const ACTION_GROUPS = ["ActionButtonGroup", "Toolbar"];
const FIELDS = [...FIELD_BUTTON_OWNERS];
const READ_ONLY_TRIGGERS = ["ComboBox", "DatePicker", "DateRangePicker"];
const STEPPERS: readonly PartStateRole[] = ["increment", "decrement"];

export const PART_STATE_ROWS: readonly PartStateRow[] = [
  // S2 ButtonGroup `isDisabled`: all its Buttons, whatever they state.
  {
    owners: ["ButtonGroup"],
    parts: ["button"],
    state: "disabled",
    when: ownDisabled,
  },
  // An ActionButton's own `isDisabled={false}` beats its group's context.
  {
    owners: ACTION_GROUPS,
    parts: ["button"],
    state: "disabled",
    when: (context) =>
      context.node.props.isDisabled !== false && ownDisabled(context),
  },
  // ADR-201 D2 — a FileUpload's input surfaces.
  {
    owners: ["FileUpload"],
    parts: ["button"],
    state: "disabled",
    when: ownDisabled,
  },
  // A field's own buttons: RAC's field context.
  {
    owners: FIELDS,
    parts: ["trigger", ...STEPPERS],
    state: "disabled",
    when: (context) => flag(context, "isDisabled"),
  },
  {
    owners: READ_ONLY_TRIGGERS,
    parts: ["trigger"],
    state: "disabled",
    rac: true,
    when: (context) => flag(context, "isReadOnly"),
  },
  {
    owners: ["NumberField"],
    parts: STEPPERS,
    state: "disabled",
    rac: true,
    when: (context) => {
      if (flag(context, "isReadOnly")) return true;
      const { number, node, owner } = context;
      if (!number) return false;
      const { text, locale } = number();
      return catalogNumberFieldAtEnd(
        owner,
        text,
        locale,
        node.props.slot as "increment" | "decrement",
      );
    },
  },
];

/**
 * Whether a row disables the part, and whether only RAC's own rows do (`rac`).
 */
export function catalogPartDisabled(
  part: PartStateRole,
  context: PartStateContext,
): { disabled: boolean; rac: boolean } {
  const type = context.typeOf(context.owner);
  let disabled = false;
  for (const row of PART_STATE_ROWS) {
    if (!row.owners.includes(type) || !row.parts.includes(part)) continue;
    if (!row.when(context)) continue;
    if (!row.rac) return { disabled: true, rac: false };
    disabled = true;
  }
  return { disabled, rac: disabled };
}

/**
 * RAC `useNumberFieldState` `canIncrement` · `canDecrement`: what the input shows, read back, one
 * step from the end of the range. `value` is the shown text (`catalogNumberFieldText`).
 */
export function catalogNumberFieldAtEnd(
  field: CatalogConsumerNode,
  text: string,
  locale: string,
  end: "increment" | "decrement",
): boolean {
  const options = catalogNumberFormatOptions(field.props.formatOptions);
  const value =
    text === "" ? NaN : new NumberParser(locale, options).parse(text);
  const bound = (key: string) => {
    const raw = field.props[key];
    return typeof raw === "number" && Number.isFinite(raw) ? raw : NaN;
  };
  const limit = bound(end === "increment" ? "maxValue" : "minValue");
  if (Number.isNaN(value) || Number.isNaN(limit)) return false;
  const written = bound("step");
  const step = !Number.isNaN(written)
    ? written
    : new NumberFormatter(locale, options).resolvedOptions().style === "percent"
      ? 0.01
      : 1;
  const snapped = snapValueToStep(
    value,
    bound("minValue"),
    bound("maxValue"),
    step,
  );
  // (Decimal-safe: 0.1 + 0.2 is 0.3 here, as RAC's `handleDecimalOperation`.)
  const places = Math.max(decimals(value), decimals(step));
  const next = Number(
    (end === "increment" ? value + step : value - step).toFixed(places),
  );
  return end === "increment"
    ? !(snapped > value || next <= limit)
    : !(snapped < value || next >= limit);
}

const decimals = (value: number) => {
  const text = String(value);
  const exponent = /e-(\d+)$/.exec(text);
  if (exponent) return Math.min(100, Number(exponent[1]) + 8);
  return text.split(".")[1]?.length ?? 0;
};
