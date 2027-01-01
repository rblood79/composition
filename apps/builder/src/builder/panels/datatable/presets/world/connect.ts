/**
 * ADR-355 — a declared use (`uses.ts`) as one component's connection to a table that is being made
 * or is there: names to the document's ids, the field keys as they are now.
 */
import {
  CHART_ROLE_KEYS,
  CHART_TIME_SCALE_TYPES,
  chartActiveForm,
  chartForms,
  type ChartType,
} from "@composition/rendering";
import type { ViewQuery } from "../../../../../../../../packages/shared/src/catalog/document/types";
import { collectionHierarchies } from "../../../../../../../../packages/shared/src/collections/hierarchy";
import type { DataField } from "../../../../../types/builder/data.types";
import type { QuickConnectMade } from "../../utils/quickConnectPlan";
import {
  type BuiltSampleChange,
  SampleAppendError,
  type SampleDocumentTable,
} from "./build";
import {
  findSampleWorlds,
  type FoundSampleWorld,
  sampleFieldId,
  sampleTableId,
} from "./mark";
import type { SamplePath, SampleRow, SampleText, SampleUse } from "./types";
import { sampleFieldLabel, sampleUseNames, sampleUseTable } from "./uses";

/**
 * The table of a use made by itself (`chartTables.ts`) that is in the document — one that still has
 * every field the use reads: another is made beside one a person took a field from.
 */
export function findChartTable(
  use: SampleUse,
  tables: readonly SampleDocumentTable[],
): FoundSampleWorld | undefined {
  const { name } = sampleUseTable(use);
  return findSampleWorlds(tables, [name]).find(({ world, tables: found }) => {
    const table = tables.find(({ id }) => id === found[name]);
    return sampleUseNames(use).every((at) => {
      const key = at.split(".")[1];
      return (
        !key ||
        table?.schema.some(
          (field) => field.id === sampleFieldId(world, name, key),
        )
      );
    });
  });
}

export function connectSample(
  use: SampleUse,
  chartType: string | undefined,
  made: BuiltSampleChange,
  existing?: {
    readonly found: FoundSampleWorld;
    readonly tables: Iterable<SampleDocumentTable>;
  },
): QuickConnectMade {
  const all = new Map(
    [...(existing?.tables ?? [])].map((table) => [table.id, table]),
  );
  /** A table after the change: as the change makes it, or the document's with the fields added. */
  const tableOf = (name: string): SampleDocumentTable | undefined => {
    const id = existing?.found.tables[name] ?? sampleTableId(made.world, name);
    for (const op of made.ops)
      if (op.op === "create_collection" && op.id === id)
        return {
          id,
          name: op.name,
          keyField: op.keyField,
          schema: op.schema as DataField[],
          mockData: (op.rows ?? []) as SampleRow[],
        };
    const table = all.get(id);
    const added = made.ops.flatMap((op) =>
      op.op === "add_field" && op.collectionId === id
        ? [op.field as DataField]
        : [],
    );
    return table && { ...table, schema: [...table.schema, ...added] };
  };
  const { name, defined } = sampleUseTable(use);
  const say = (text: SampleText) => text[made.input.locale === "ko" ? 1 : 0];
  const table = tableOf(name);
  const refuse = (tableName: string, field?: string) =>
    new SampleAppendError([
      field === undefined
        ? { kind: "table", table: tableName }
        : { kind: "field", table: tableName, field },
    ]);
  if (!table) throw refuse(say(defined.name));
  /** The field as it is now; one a person took away cannot be read. */
  const fieldOf = (at: string): DataField => {
    const [owner, key] = at.slice(1).split(".") as [string, string];
    const of = owner === name ? table : tableOf(owner);
    const id = sampleFieldId(made.world, owner, key);
    const field = of?.schema.find((item) => item.id === id);
    if (!field)
      throw refuse(of?.name ?? owner, say(sampleFieldLabel(owner, key)));
    return field;
  };
  const idsOf = (path: SamplePath) =>
    (typeof path === "string" ? [path] : path).map((at) => fieldOf(at).id!);
  /** `#field` · `#reference.#field` — how a Chart and a text name a field. */
  const stored = (path: SamplePath) => `#${idsOf(path).join(".#")}`;

  const keyField = table.schema.find((field) => field.id === table.keyField);
  const keyOf = (row: SampleRow) => String(keyField ? row[keyField.key] : "");
  const [filter, value] = use.where ?? [];
  const wanted = filter
    ? table.mockData.filter((row) => row[fieldOf(filter).key] === value)
    : [];
  // (No row has the value now: every row is better than none.)
  const rows = wanted.length ? wanted : table.mockData;
  const view = (
    on?: readonly [field: DataField, op: "equals" | "oneOf", value: unknown],
  ) =>
    ({
      where: {
        id: "sample",
        op: "and",
        items: on
          ? [
              {
                id: "sample-1",
                fields: [[`data:field:${on[0].id}`]],
                op: on[1],
                value: on[2],
              },
            ]
          : [],
      },
      ...(use.latest
        ? {
            sort: [
              {
                field: [`data:field:${fieldOf(use.latest).id}`],
                direction: "descending",
                empty: "first",
              },
            ],
          }
        : {}),
    }) as ViewQuery;

  let shown: Pick<QuickConnectMade, "view" | "itemKey"> = {};
  const path = () => {
    const parent = collectionHierarchies(table.schema)[0]?.fieldId;
    const up = table.schema.find((field) => field.id === parent)?.key;
    return longestPath(rows, keyOf, (row) => up && row[up]);
  };
  if (use.take && keyField && rows.length)
    shown =
      use.take === "path"
        ? { view: view([keyField, "oneOf", path()]) }
        : // (A Chart draws every row of its view: one is a condition there, not an item's key.)
          use.charts
          ? { view: view([keyField, "equals", rows[0]![keyField.key]]) }
          : { itemKey: keyOf(rows[0]!) };
  else if (filter && wanted.length)
    shown = { view: view([fieldOf(filter), "equals", value]) };
  else if (use.latest) shown = { view: view() };

  const roles = Object.entries(use.roles ?? {});
  return {
    ops: made.ops,
    collectionId: table.id,
    name: table.name,
    schema: table.schema,
    ...shown,
    ...(use.charts
      ? { roles: {}, chart: chartProps(use, chartType as ChartType, stored) }
      : {
          roles: Object.fromEntries(
            roles.map(([role, path]) => [role, idsOf(path)[0]!]),
          ),
          texts: Object.fromEntries(
            Object.entries(use.template ?? {}).map(([part, path]) => [
              part,
              [path]
                .flat()
                .map((at) => `{${stored(at)}}`)
                .join(" · "),
            ]),
          ),
        }),
  };
}

/** Every role of a Chart, those the use does not give let go: what it read before is not this table's. */
function chartProps(
  use: SampleUse,
  chartType: ChartType,
  stored: (path: SamplePath) => string,
): NonNullable<QuickConnectMade["chart"]> {
  const dataMode =
    use.props?.dataMode ??
    (chartForms(chartType).length > 1
      ? chartForms(chartType)[0]!.id
      : undefined);
  const read = new Set<string>(
    chartActiveForm({ chartType, dataMode: dataMode as never }).roles.map(
      ({ role }) => role,
    ),
  );
  return {
    ...Object.fromEntries(
      CHART_ROLE_KEYS.map((role) => {
        if (!read.has(role)) return [role, undefined];
        const list = use.lists?.[role];
        const path = use.roles?.[role];
        return [role, list ? list.map(stored) : path && stored(path)];
      }),
    ),
    ...use.props,
    ...(dataMode ? { dataMode } : {}),
    ...(CHART_TIME_SCALE_TYPES.has(chartType)
      ? { dimensionScale: "category" }
      : {}),
  };
}

/** The keys from a root down to the row that is deepest. */
function longestPath(
  rows: readonly SampleRow[],
  keyOf: (row: SampleRow) => string,
  parentOf: (row: SampleRow) => unknown,
): string[] {
  const byKey = new Map(rows.map((row) => [keyOf(row), row]));
  let longest: string[] = [];
  for (const start of rows) {
    const path: string[] = [];
    for (
      let row: SampleRow | undefined = start;
      row && !path.includes(keyOf(row));
      row = byKey.get(String(parentOf(row)))
    )
      path.unshift(keyOf(row));
    if (path.length > longest.length) longest = path;
  }
  return longest;
}
