/** ADR-355 — short forms for the sample definitions' fields. */
import type {
  SampleField,
  SampleName,
  SampleOption,
  SampleReference,
  SampleRollup,
  SampleText,
} from "./types";

type Extra = Partial<SampleField>;
const of =
  (type: SampleField["type"], base: Extra = {}) =>
  (label: SampleText, extra: Extra = {}): SampleField => ({
    type,
    label,
    ...base,
    ...extra,
  });

export const text = of("string");
export const number = of("number");
export const flag = of("boolean");
export const date = of("date");
/** A row's own number (`WO-0012`) — an identifier, required. */
export const code = of("string", { role: "identifier", required: true });
/** A server-written time. */
export const audit = of("date", { role: "audit", visibility: "detail" });
export const email = of("string", { format: "email", visibility: "detail" });
export const money = of("number", { numberFormat: "currency" });
export const percent = of("number", {
  // A share is never added up: a period's share is its parts' sums (breakdown §7).
  aggregate: "none",
  numberFormat: { maximumFractionDigits: 1 },
  unit: { text: ["%", "%"] },
});

export const choice = (
  label: SampleText,
  options: SampleField["options"],
  extra: Extra = {},
): SampleField => ({ type: "string", label, options, ...extra });
export const option = (
  value: string,
  label: SampleText,
  look: Omit<SampleOption, "value" | "label"> = {},
): SampleOption => ({ value, label, ...look });

export const HOURS = { text: ["h", "h"] } as const;
export const TIMES = { text: ["cycles", "회"] } as const;
export const PEOPLE = { text: ["people", "명"] } as const;

/** A reference with its rules always written (`{}` = only 「the row is there」). */
export const link = (
  label: SampleText,
  target: SampleName,
  keyField: string,
  constraints: SampleReference["constraints"] = {},
  extra: Extra & { inverse?: SampleText } = {},
): SampleField => {
  const { inverse, ...rest } = extra;
  return {
    type: "reference",
    label,
    reference: {
      collectionId: target,
      keyField: `${target}.${keyField}`,
      constraints,
      ...(inverse ? { inverseLabel: inverse } : {}),
    },
    ...rest,
  };
};
/** A reference to its own table: the row's parent. */
export const parent = (
  label: SampleText,
  target: SampleName,
  keyField: string,
  hierarchy: NonNullable<SampleReference["hierarchy"]>,
): SampleField => ({
  type: "reference",
  label,
  reference: {
    collectionId: target,
    keyField: `${target}.${keyField}`,
    constraints: {},
    hierarchy,
  },
});

/** Rows of `child` that point here through `field`, folded. */
export const rollup = (
  label: SampleText,
  field: SampleName,
  fold: Omit<SampleRollup, "from" | "fn"> & { fn?: SampleRollup["fn"] } = {},
  extra: Extra = {},
): SampleField => {
  const { fn = "count", ...rest } = fold;
  return {
    type: "number",
    label,
    rollup: {
      from: {
        collectionId: field.slice(0, field.indexOf(".")) as SampleName,
        field,
      },
      fn,
      ...rest,
    },
    ...extra,
  };
};
export const formula = (
  label: SampleText,
  expression: string,
  extra: Extra = {},
): SampleField => ({ type: "number", label, formula: expression, ...extra });

export const level = (label: SampleText, of: SampleName): SampleField => ({
  type: "string",
  label,
  limitPart: { of, part: "level" },
  options: "limitLevels",
});
export const remaining = (
  label: SampleText,
  of: SampleName,
  extra: Extra = {},
): SampleField => ({
  type: "number",
  label,
  limitPart: { of, part: "remaining" },
  ...extra,
});
export const ratio = (label: SampleText, of: SampleName): SampleField => ({
  type: "number",
  label,
  limitPart: { of, part: "ratio" },
  numberFormat: { style: "percent", maximumFractionDigits: 0 },
});
