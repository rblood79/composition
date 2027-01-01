/**
 * ADR-355 — what several business models' tables share: a table with its own number as the key, the
 * references to the shared concepts, and the fields of a line, a schedule and a status.
 */
import {
  audit,
  choice,
  code,
  date,
  flag,
  formula,
  link,
  money,
  number,
  option,
  percent,
  rollup,
  text,
} from "./fields";
import type { FieldOptionColor } from "../../../../../../../../packages/shared/src/catalog/document/types";
import type { SampleField, SampleName, SampleTable, SampleText } from "./types";

export const t = (en: string, ko: string): SampleText => [en, ko];
/** 「Shipments no.」 — a table's number is called after the table, as an industry calls it. */
export const keyLabel = (table: SampleText): SampleText => [
  `${table[0]} no.`,
  `${table[1]} 번호`,
];
export const same = (value: string): SampleText => [value, value];

/**
 * A table with its own number as the key (`code`), titled by `title` when it has a name and by that
 * number when it has none — a reference to it would show its first text column (a unit) otherwise.
 */
export const table = (
  name: string,
  label: SampleText,
  fields: Record<string, SampleField>,
  extra: Partial<SampleTable> & { title?: string; key?: string } = {},
): SampleTable => {
  const { title, key = "id", ...rest } = extra;
  return {
    name: label,
    description: label,
    keyField: `§${name}.${key}`,
    titleField: `§${name}.${title ?? key}`,
    fields: {
      [key]: code(keyLabel(label)),
      ...fields,
    },
    ...rest,
  };
};
export const period = (name: string, label: SampleText, dateOnly = false) => ({
  span: {
    start: `§${name}.start` as SampleName,
    end: `§${name}.end` as SampleName,
    label,
    ...(dateOnly ? { dateOnly: true as const } : {}),
  },
});

// ── fields several tables share ─────────────────────────────────────────────
export const toPerson = (
  label: SampleText,
  constraints = {},
  inverse?: SampleText,
) => link(label, "§people", "id", constraints, inverse ? { inverse } : {});
export const toOrg = (label: SampleText = t("Unit", "조직")) =>
  link(label, "§orgs", "code");
export const toItem = (
  label: SampleText = t("Item", "품목"),
  inverse?: SampleText,
) => link(label, "§items", "code", {}, inverse ? { inverse } : {});
export const toPlace = (label: SampleText, inverse?: SampleText) =>
  link(label, "§locations", "code", {}, inverse ? { inverse } : {});
export const toPartner = (label: SampleText = t("Partner", "거래처")) =>
  link(label, "§partners", "code");
export const unit: SampleField = {
  type: "string",
  label: t("Unit", "단위"),
  sharedDefinition: "§items.unit",
};
export const quantity = (
  name: string,
  label: SampleText,
  extra = {},
): SampleField =>
  number(label, { unit: { fieldId: `§${name}.unit` as SampleName }, ...extra });
export const amount = (name: string, qty = "quantity") =>
  formula(t("Amount", "금액"), `'§${name}.${qty}' * '§${name}.price'`, {
    numberFormat: "currency",
    aggregate: "sum",
    semantic: t("Amount", "금액"),
  });
/** A line under its document: every document has at least one. */
export const parentLine = (doc: SampleName, label: SampleText) =>
  link(
    label,
    doc,
    "id",
    { required: true, min: 1 },
    {
      inverse: t("Lines", "품목 줄"),
    },
  );
export const itemLine = (name: string) => ({
  item: toItem(),
  quantity: quantity(name, t("Quantity", "수량"), {
    semantic: t("Quantity", "수량"),
  }),
  unit,
  price,
  amount: amount(name),
});
export const month = text(t("Month", "월"));
export const states = (...values: [string, string, string, string?][]) =>
  values.map(([value, en, ko, tone]) =>
    option(value, t(en, ko), tone ? { tone: tone as never } : {}),
  );
/** Kinds told apart by color, not graded (an EventCalendar colors its events by them). */
export const kinds = (
  ...values: [string, string, string, FieldOptionColor][]
) =>
  values.map(([value, en, ko, color]) => option(value, t(en, ko), { color }));
export const status = (...values: [string, string, string, string?][]) =>
  choice(t("Status", "상태"), states(...values));
export const price = money(t("Unit price", "단가"), { aggregate: "none" });
export const progress = percent(t("Progress", "진행률"));
export const priority = choice(
  t("Priority", "우선순위"),
  states(
    ["low", "Low", "낮음"],
    ["mid", "Normal", "보통"],
    ["high", "High", "높음"],
  ),
);
export const schedule = {
  start: date(t("Start", "시작")),
  end: date(t("End", "종료")),
};
export const allDay = flag(t("All day", "하루 종일"));
export const baseline = {
  baselineStart: date(t("Planned start", "기준 시작"), {
    visibility: "detail",
  }),
  baselineEnd: date(t("Planned end", "기준 종료"), { visibility: "detail" }),
};
export const predecessors: SampleField = {
  type: "array",
  label: t("Predecessors", "선행 작업"),
};
export const registeredAt = audit(t("Registered at", "등록 일시"));
export const count = (label: SampleText, field: SampleName) =>
  rollup(label, field);
export const countWhere = (
  label: SampleText,
  field: SampleName,
  by: SampleName,
  values: string[],
) =>
  rollup(label, field, { where: [{ field: by, op: "oneOf", value: values }] });
export const sum = (
  label: SampleText,
  from: SampleName,
  field: SampleName,
  extra = {},
) => rollup(label, from, { fn: "sum", field }, extra);
export const CURRENCY = { numberFormat: "currency" } as const;
/** A work order's state — maintenance, production and corrective work read alike. */
export const WORK_STATUS = status(
  ["waiting", "Waiting", "대기", "neutral"],
  ["active", "In progress", "진행", "informative"],
  ["parts", "Waiting for parts", "부품 대기", "negative"],
  ["done", "Done", "완료", "positive"],
);
/** A document's state — issues, orders, invoices read alike. */
export const DOC_STATUS = status(
  ["draft", "Draft", "작성", "neutral"],
  ["approved", "Approved", "승인", "informative"],
  ["active", "In progress", "진행", "notice"],
  ["done", "Done", "완료", "positive"],
  ["cancelled", "Cancelled", "취소", "negative"],
);
