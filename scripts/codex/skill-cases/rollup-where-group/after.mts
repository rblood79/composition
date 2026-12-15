type Scalar = string | number | boolean | null;

export interface ViewCondition {
  id: string;
  fields: readonly string[];
  op: "equals" | "notEquals" | "gte" | "lte" | "validAt";
  value?: Scalar;
  period?: string;
}
export interface ViewConditionGroup {
  id: string;
  op: "and" | "or";
  items: readonly (ViewCondition | ViewConditionGroup)[];
}
export interface ViewQuery {
  where: ViewConditionGroup;
}
export interface CollectionPeriod {
  id: string;
  start: string;
  end: string;
}
export interface CatalogFieldRollup {
  from: { collectionId: string; field: string };
  fn: "count" | "sum" | "min" | "max";
  field?: string;
  where?: ViewConditionGroup;
  period?: string;
}
export interface ViewRunField {
  id: string;
  key: string;
  reference?: { keyField: string };
  rollup?: CatalogFieldRollup;
}
export interface ViewRunCollection {
  rows: readonly unknown[];
  schema: readonly ViewRunField[];
  periods?: readonly CollectionPeriod[];
  loaded?: boolean;
  partial?: boolean;
}
export type RollupTargets = (
  collectionId: string,
) => ViewRunCollection | undefined;

const fieldId = (id: string) =>
  id.replace(/^data:field:/, "").replace(/^data:collection:/, "");

export function viewCellOf(row: unknown, field: ViewRunField): unknown {
  return row !== null && typeof row === "object"
    ? (row as Record<string, unknown>)[field.key]
    : undefined;
}

interface ViewRunInput {
  queries: readonly ViewQuery[];
  schema: readonly ViewRunField[];
  periods?: readonly CollectionPeriod[];
  now: number;
}

function conditionPasses(
  condition: ViewCondition,
  row: unknown,
  input: ViewRunInput,
): boolean | undefined {
  if (condition.period !== undefined) {
    const period = input.periods?.find((item) => item.id === condition.period);
    const start = input.schema.find((item) => item.id === period?.start);
    const end = input.schema.find((item) => item.id === period?.end);
    if (!period || !start || !end) return undefined;
    const from = viewCellOf(row, start);
    const to = viewCellOf(row, end);
    const at = condition.value === undefined ? input.now : condition.value;
    return (
      (from === undefined || from === null || Number(from) <= Number(at)) &&
      (to === undefined || to === null || to === "" || Number(at) < Number(to))
    );
  }
  if (
    condition.value === undefined ||
    condition.value === null ||
    condition.value === ""
  )
    return undefined;
  const fields = condition.fields
    .map((path) => input.schema.find((item) => item.id === fieldId(path)))
    .filter((field): field is ViewRunField => !!field);
  if (!fields.length) return undefined;
  return fields.some((field) => {
    const cell = viewCellOf(row, field);
    switch (condition.op) {
      case "equals":
        return String(cell ?? "") === String(condition.value);
      case "notEquals":
        return String(cell ?? "") !== String(condition.value);
      case "gte":
        return Number(cell) >= Number(condition.value);
      case "lte":
        return Number(cell) <= Number(condition.value);
      default:
        return false;
    }
  });
}

function groupPasses(
  group: ViewConditionGroup,
  row: unknown,
  input: ViewRunInput,
): boolean | undefined {
  const read = group.items
    .map((item) =>
      "items" in item
        ? groupPasses(item, row, input)
        : conditionPasses(item, row, input),
    )
    .filter((value): value is boolean => value !== undefined);
  if (!read.length) return undefined;
  return group.op === "or" ? read.some(Boolean) : read.every(Boolean);
}

export function runViewQueries(
  rows: readonly unknown[],
  input: ViewRunInput,
): { rows: readonly unknown[] } {
  return {
    rows: rows.filter((row) =>
      input.queries.every(
        (query) => groupPasses(query.where, row, input) !== false,
      ),
    ),
  };
}

export function viewAggregateOf(
  fn: CatalogFieldRollup["fn"],
  cells: () => unknown[],
  count: number,
): unknown {
  if (fn === "count") return count;
  const numbers = cells()
    .filter((cell) => cell !== undefined && cell !== null && cell !== "")
    .map(Number)
    .filter(Number.isFinite);
  if (!numbers.length) return undefined;
  if (fn === "sum") return numbers.reduce((sum, value) => sum + value, 0);
  return fn === "min" ? Math.min(...numbers) : Math.max(...numbers);
}

export type RollupBlank = "child-missing" | "child-partial" | "definition";

interface RollupPlan {
  readonly field: ViewRunField;
  readonly rollup: CatalogFieldRollup;
  readonly child: ViewRunCollection | undefined;
  readonly ref?: ViewRunField;
  readonly parentKey?: ViewRunField;
  readonly input?: ViewRunField;
  readonly blank?: RollupBlank;
  readonly query?: ViewQuery;
}

const WHOLE: ViewConditionGroup = { id: "rollup", op: "and", items: [] };

function planOf(
  schema: readonly ViewRunField[],
  field: ViewRunField,
  targets: RollupTargets,
): RollupPlan {
  const rollup = field.rollup!;
  const child = targets(fieldId(rollup.from.collectionId));
  const blank = (reason: RollupBlank): RollupPlan => ({
    field,
    rollup,
    child,
    blank: reason,
  });
  if (!child) return blank("child-missing");
  if (child.loaded === false) return blank("child-missing");
  if (child.partial) return blank("child-partial");
  const ref = child.schema.find(
    (item) => item.id === fieldId(rollup.from.field),
  );
  const keyId = ref?.reference?.keyField;
  const parentKey = keyId
    ? schema.find((item) => item.id === fieldId(keyId))
    : undefined;
  const input = rollup.field
    ? child.schema.find((item) => item.id === fieldId(rollup.field!))
    : undefined;
  if (!ref || !parentKey || (rollup.fn !== "count" && !input))
    return blank("definition");
  const items: ViewConditionGroup["items"] = [
    ...(rollup.where?.items.length ? [rollup.where] : []),
    ...(rollup.period
      ? [
          {
            id: "rollup-period",
            fields: [],
            period: rollup.period,
            op: "validAt" as const,
          },
        ]
      : []),
  ];
  const query: ViewQuery | undefined = items.length
    ? { where: { ...WHOLE, items } }
    : undefined;
  return { field, rollup, child, ref, parentKey, input, query };
}

const childIndexes = new WeakMap<
  readonly unknown[],
  Map<string, Map<string, unknown[]>>
>();
function childIndex(
  rows: readonly unknown[],
  ref: ViewRunField,
): Map<string, unknown[]> {
  let byField = childIndexes.get(rows);
  if (!byField) childIndexes.set(rows, (byField = new Map()));
  let index = byField.get(ref.id);
  if (!index) {
    index = new Map();
    for (const row of rows) {
      const value = viewCellOf(row, ref);
      if (value === undefined || value === null || value === "") continue;
      const key = String(value);
      const held = index.get(key);
      if (held) held.push(row);
      else index.set(key, [row]);
    }
    byField.set(ref.id, index);
  }
  return index;
}

export function withRollupCells(
  rows: readonly unknown[],
  schema: readonly ViewRunField[],
  targets: RollupTargets,
  clock: { now: number },
): readonly unknown[] {
  const fields = schema.filter((field) => field.rollup);
  if (!fields.length) return rows;
  const plans = fields.map((field) => planOf(schema, field, targets));
  const cellOf = (plan: RollupPlan, row: unknown): unknown => {
    if (plan.blank || !plan.child || !plan.ref || !plan.parentKey)
      return undefined;
    const parent = viewCellOf(row, plan.parentKey);
    let bucket: readonly unknown[] =
      parent === undefined || parent === null || parent === ""
        ? []
        : (childIndex(plan.child.rows, plan.ref).get(String(parent)) ?? []);
    if (plan.query && bucket.length)
      bucket = runViewQueries(bucket, {
        queries: [plan.query],
        schema: plan.child.schema,
        ...(plan.child.periods ? { periods: plan.child.periods } : {}),
        now: clock.now,
      }).rows;
    const input = plan.input;
    return viewAggregateOf(
      plan.rollup.fn,
      () => (input ? bucket.map((child) => viewCellOf(child, input)) : []),
      bucket.length,
    );
  };
  return rows.map((row) => {
    if (row === null || typeof row !== "object") return row;
    const next: Record<string, unknown> = {
      ...(row as Record<string, unknown>),
    };
    for (const plan of plans) next[plan.field.key] = cellOf(plan, row) ?? null;
    return next;
  });
}
