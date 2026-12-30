/**
 * ADR-355 — a sample definition to a `DataChange`'s ops (breakdown §9): names (`§table.field`) to
 * the ids of the tables this change makes, texts to the world's language, the industry's names over
 * the common ones. Pure — it reads the clock nowhere, and throws before anything is written when a
 * name is unknown or left behind.
 */
import type { DataOp } from "@composition/shared";
import type { DataField } from "../../../../../types/builder/data.types";
import type {
  CollectionPeriod,
  ViewConditionGroup,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import { limitLevelOptions } from "../../../../../../../../packages/shared/src/collections/limitLevel";
import { SAMPLE_CONCEPTS } from "./concepts";
import { sampleContent } from "./industries";
import {
  sampleFieldId,
  samplePeriodId,
  sampleSource,
  sampleTableId,
  SAMPLE_DEFINITION_VERSION,
} from "./mark";
import {
  SAMPLE_NAME_MARK,
  type SampleField,
  type SampleModel,
  type SampleName,
  type SampleRow,
  type SampleRows,
  type SampleTable,
  type SampleText,
  type SampleWorldInput,
} from "./types";
import { createSampleWorld } from "./world";

export class SampleDefinitionError extends Error {
  constructor(
    readonly code:
      | "NAME_UNKNOWN"
      | "NAME_LEFT"
      | "ROW_FIELD_UNKNOWN"
      | "ROW_FIELD_DERIVED"
      | "TABLE_DUPLICATE"
      | "FIELD_DUPLICATE"
      | "INDUSTRY_MISMATCH",
    readonly at: string,
  ) {
    super(`${code}: ${at}`);
    this.name = "SampleDefinitionError";
  }
}

/** The places a definition's name stands (breakdown §9's closed list) — the tests count them. */
export const SAMPLE_NAME_PLACES = [
  "reference.collectionId",
  "reference.keyField",
  "constraints.noOverlap",
  "hierarchy.hasChildren",
  "rollup.from.collectionId",
  "rollup.from.field",
  "rollup.field",
  "rollup.orderBy.field",
  "rollup.where",
  "rollup.period",
  "rollup.asOf.field",
  "limit.max",
  "limit.min",
  "limit.warn",
  "limit.action",
  "limitPart.of",
  "unit.fieldId",
  "sharedDefinition",
  "titleField",
  "formula",
  "table.keyField",
  "table.titleField",
  "periods.id",
  "periods.start",
  "periods.end",
  "use.table",
  "use.roles",
  "use.template",
  "use.groupBy",
] as const;
export type SampleNamePlace = (typeof SAMPLE_NAME_PLACES)[number];

export interface BuiltSampleTable {
  readonly collectionId: string;
  readonly name: string;
  readonly fieldIds: Readonly<Record<string, string>>;
}
export interface BuiltSampleUse {
  readonly component: string;
  readonly collectionId: string;
  readonly roles: Readonly<Record<string, string | readonly string[]>>;
  readonly template?: Readonly<Record<string, readonly string[]>>;
  readonly groupBy?: string;
}
export interface BuiltSampleChange {
  readonly ops: DataOp[];
  readonly world: string;
  readonly tables: Readonly<Record<string, BuiltSampleTable>>;
  readonly uses: readonly BuiltSampleUse[];
}

const LEVEL_LABELS = {
  normal: ["Normal", "정상"],
  warn: ["Caution", "주의"],
  action: ["Action needed", "조치"],
  unknown: ["Unknown", "확인 불가"],
  over: ["Over limit", "초과"],
} as const satisfies Record<string, SampleText>;

/** Ids by name; an unknown name throws before anything is made. */
class Names {
  constructor(
    private readonly world: string,
    private readonly tables: Readonly<Record<string, SampleTable>>,
    private readonly onPlace?: (place: SampleNamePlace) => void,
  ) {}
  private split(name: string, at: string): { table: string; rest: string } {
    const [, table = "", rest = ""] =
      /^§([A-Za-z]\w*)((?:[.#]\w+)?)$/.exec(name) ?? [];
    if (!Object.hasOwn(this.tables, table))
      throw new SampleDefinitionError("NAME_UNKNOWN", `${at}: ${name}`);
    return { table, rest };
  }
  table(place: SampleNamePlace, name: string, at: string): string {
    const { table, rest } = this.split(name, at);
    if (rest) throw new SampleDefinitionError("NAME_UNKNOWN", `${at}: ${name}`);
    this.onPlace?.(place);
    return sampleTableId(this.world, table);
  }
  /** `inTable` — the name must be one of that table's own fields. */
  field(
    place: SampleNamePlace,
    name: string,
    at: string,
    inTable?: string,
  ): string {
    const { table, rest } = this.split(name, at);
    const key = rest.slice(1);
    if (
      !rest.startsWith(".") ||
      (inTable !== undefined && inTable !== table) ||
      !Object.hasOwn(this.tables[table]!.fields, key)
    )
      throw new SampleDefinitionError("NAME_UNKNOWN", `${at}: ${name}`);
    this.onPlace?.(place);
    return sampleFieldId(this.world, table, key);
  }
  period(place: SampleNamePlace, name: string, at: string): string {
    const { table, rest } = this.split(name, at);
    const key = rest.slice(1);
    if (
      !rest.startsWith("#") ||
      !Object.hasOwn(this.tables[table]!.periods ?? {}, key)
    )
      throw new SampleDefinitionError("NAME_UNKNOWN", `${at}: ${name}`);
    this.onPlace?.(place);
    return samplePeriodId(this.world, table, key);
  }
}

export interface BuildSampleOptions {
  /** A new id (`crypto.randomUUID`) — names the world. */
  readonly newId: () => string;
  /** The document's table names: a world's names take one number together. */
  readonly takenNames?: ReadonlySet<string>;
  readonly onPlace?: (place: SampleNamePlace) => void;
}

/** A new world: the shared tables and the chosen models' tables, as one change. */
export function buildSampleChange(
  input: SampleWorldInput,
  models: readonly SampleModel[],
  options: BuildSampleOptions,
): BuiltSampleChange {
  const content = sampleContent(input.industry);
  const say = (value: SampleText) => value[input.locale === "ko" ? 1 : 0];
  const world = options.newId().replace(/-/g, "").slice(0, 12);

  const tables: Record<string, SampleTable> = { ...SAMPLE_CONCEPTS.tables };
  for (const model of models) {
    if (!model.industries.includes(input.industry))
      throw new SampleDefinitionError("INDUSTRY_MISMATCH", model.id);
    for (const [name, table] of Object.entries(model.tables)) {
      if (Object.hasOwn(tables, name))
        throw new SampleDefinitionError("TABLE_DUPLICATE", name);
      tables[name] = table;
    }
    for (const [name, fields] of Object.entries(model.sharedFields ?? {})) {
      const shared = tables[name];
      if (!shared) throw new SampleDefinitionError("NAME_UNKNOWN", name);
      for (const key of Object.keys(fields))
        if (Object.hasOwn(shared.fields, key))
          throw new SampleDefinitionError("FIELD_DUPLICATE", `${name}.${key}`);
      tables[name] = { ...shared, fields: { ...shared.fields, ...fields } };
    }
  }
  const names = new Names(world, tables, options.onPlace);
  const named = (name: string, common: SampleText) =>
    say(content.names[name as SampleName] ?? common);

  const fieldOf = (table: string, key: string, field: SampleField) => {
    const at = `${table}.${key}`;
    const id = sampleFieldId(world, table, key);
    const isKey = tables[table]!.keyField === `§${at}`;
    const label = named(`§${at}`, field.label);
    const semantic = field.semantic ? say(field.semantic) : label;
    const path = (
      place: SampleNamePlace,
      value: number | readonly SampleName[],
    ) =>
      typeof value === "number"
        ? value
        : value.map((name) => names.field(place, name, at));
    const out: DataField = { id, key, type: field.type, label };
    for (const prop of [
      "format",
      "required",
      "aggregate",
      "role",
      "visibility",
      "filterable",
    ] as const)
      if (field[prop] !== undefined)
        Object.assign(out, { [prop]: field[prop] });
    if (isKey)
      out.semantic = {
        name: semantic,
        version: SAMPLE_DEFINITION_VERSION,
        source: sampleSource(input, world, table),
      };
    else if (field.semantic) out.semantic = { name: semantic };
    if (field.sharedDefinition)
      out.sharedDefinition = {
        collectionId: names.table(
          "sharedDefinition",
          field.sharedDefinition.split(".")[0]!,
          at,
        ),
        fieldId: names.field("sharedDefinition", field.sharedDefinition, at),
      };
    if (field.options === "limitLevels")
      out.options = limitLevelOptions(
        Object.fromEntries(
          Object.entries(LEVEL_LABELS).map(([value, label]) => [
            value,
            say(label),
          ]),
        ),
      );
    else if (field.options)
      out.options = (
        "content" in field.options
          ? content.options[field.options.content]
          : field.options
      ).map(({ label: optionLabel, ...rest }) => ({
        ...rest,
        label: named(`§${at}=${rest.value}`, optionLabel),
      }));
    if (field.numberFormat)
      out.numberFormat =
        field.numberFormat === "currency"
          ? {
              style: "currency",
              currency: input.locale === "ko" ? "KRW" : "USD",
              maximumFractionDigits: 0,
            }
          : field.numberFormat;
    if (field.unit)
      out.unit =
        "text" in field.unit
          ? { text: say(field.unit.text) }
          : {
              fieldId: names.field(
                "unit.fieldId",
                field.unit.fieldId,
                at,
                table,
              ),
            };
    if (field.reference) {
      const { collectionId, keyField, inverseLabel, constraints, hierarchy } =
        field.reference;
      const { noOverlap, ...rules } = constraints;
      out.reference = {
        collectionId: names.table("reference.collectionId", collectionId, at),
        keyField: names.field(
          "reference.keyField",
          keyField,
          at,
          collectionId.slice(1),
        ),
        ...(inverseLabel ? { inverseLabel: say(inverseLabel) } : {}),
        constraints: {
          ...rules,
          ...(noOverlap
            ? {
                noOverlap: names.period("constraints.noOverlap", noOverlap, at),
              }
            : {}),
        },
        ...(hierarchy
          ? {
              hierarchy: {
                name: say(hierarchy.name),
                kind: hierarchy.kind,
                ...(hierarchy.hasChildren
                  ? {
                      hasChildren: names.field(
                        "hierarchy.hasChildren",
                        hierarchy.hasChildren,
                        at,
                        table,
                      ),
                    }
                  : {}),
              },
            }
          : {}),
      };
    }
    if (field.formula)
      out.formula = field.formula.replace(/§\w+(?:\.\w+)?/g, (name) =>
        names.field("formula", name, at, table),
      );
    if (field.rollup) {
      const { from, orderBy, where, period, asOf } = field.rollup;
      const child = from.collectionId.slice(1);
      out.rollup = {
        from: {
          collectionId: names.table(
            "rollup.from.collectionId",
            from.collectionId,
            at,
          ),
          field: names.field("rollup.from.field", from.field, at, child),
        },
        fn: field.rollup.fn,
        ...(field.rollup.field
          ? {
              field: names.field("rollup.field", field.rollup.field, at, child),
            }
          : {}),
        ...(orderBy
          ? {
              orderBy: {
                field: names.field(
                  "rollup.orderBy.field",
                  orderBy.field,
                  at,
                  child,
                ),
                direction: orderBy.direction,
              },
            }
          : {}),
        ...(where
          ? {
              where: {
                id: `${id}-where`,
                op: "and",
                items: where.map((condition, index) => ({
                  id: `${id}-where-${index}`,
                  fields: [
                    [
                      `data:field:${names.field("rollup.where", condition.field, at, child)}`,
                    ],
                  ],
                  op: condition.op,
                  ...(condition.value !== undefined
                    ? { value: condition.value }
                    : {}),
                })),
              } as unknown as ViewConditionGroup,
            }
          : {}),
        ...(period
          ? { period: names.period("rollup.period", period, at) }
          : {}),
        ...(asOf
          ? {
              asOf: {
                field: names.field("rollup.asOf.field", asOf.field, at, table),
              },
            }
          : {}),
      };
    }
    if (field.limit) {
      const { max, min, warn, action, direction } = field.limit;
      out.limit = {
        max: path("limit.max", max) as never,
        ...(min !== undefined ? { min: path("limit.min", min) as never } : {}),
        ...(warn
          ? { warn: { ...warn, at: path("limit.warn", warn.at) as never } }
          : {}),
        ...(action
          ? {
              action: {
                ...action,
                at: path("limit.action", action.at) as never,
              },
            }
          : {}),
        ...(direction ? { direction } : {}),
      };
    }
    if (field.limitPart)
      out.limitPart = {
        of: names.field("limitPart.of", field.limitPart.of, at, table),
        part: field.limitPart.part,
      };
    if (field.children) {
      const children = field.children;
      out.children = Object.entries(children).map(([childKey, child]) => ({
        id: `${id}-${childKey}`,
        key: childKey,
        type: child.type,
        label: say(child.label),
      }));
      if (field.titleField !== undefined) {
        if (!Object.hasOwn(children, field.titleField))
          throw new SampleDefinitionError("NAME_UNKNOWN", `${at}.titleField`);
        options.onPlace?.("titleField");
        out.titleField = `${id}-${field.titleField}`;
      }
    }
    return out;
  };

  const rows: SampleRows = {};
  if (input.size !== "structure") {
    const made = createSampleWorld(input);
    Object.assign(rows, SAMPLE_CONCEPTS.rows(made));
    for (const model of models)
      for (const [name, list] of Object.entries(model.rows(made))) {
        // (A model gives its own tables' rows — never a shared table's, never a table it lacks.)
        if (!Object.hasOwn(model.tables, name))
          throw new SampleDefinitionError(
            "NAME_UNKNOWN",
            `${model.id}: ${name}`,
          );
        rows[name] = list;
      }
  }

  const tableNames = numberedNames(
    Object.entries(tables).map(([name, table]) => [
      name,
      named(`§${name}`, table.name),
    ]),
    options.takenNames ?? new Set(),
  );
  const built: Record<string, BuiltSampleTable> = {};
  const ops = Object.entries(tables).map(([name, table]): DataOp => {
    const schema = Object.entries(table.fields).map(([key, field]) =>
      fieldOf(name, key, field),
    );
    checkRows(name, table, rows[name] ?? []);
    const collectionId = sampleTableId(world, name);
    built[name] = {
      collectionId,
      name: tableNames[name]!,
      fieldIds: Object.fromEntries(
        schema.map((field) => [field.key, field.id!]),
      ),
    };
    const periods = Object.entries(table.periods ?? {}).map(
      ([key, period]): CollectionPeriod => ({
        id: names.period("periods.id", `§${name}#${key}`, name),
        start: names.field("periods.start", period.start, name, name),
        end: names.field("periods.end", period.end, name, name),
        label: say(period.label),
        ...(period.dateOnly ? { dateOnly: true } : {}),
      }),
    );
    return {
      op: "create_collection",
      id: collectionId,
      name: tableNames[name]!,
      description: say(table.description),
      schema: schema as never,
      rows: rows[name] ?? [],
      source: "manual",
      keyField: names.field("table.keyField", table.keyField, name, name),
      ...(table.titleField
        ? {
            titleField: names.field(
              "table.titleField",
              table.titleField,
              name,
              name,
            ),
          }
        : {}),
      ...(periods.length ? { periods } : {}),
    };
  });
  const uses = [
    ...(SAMPLE_CONCEPTS.uses ?? []),
    ...models.flatMap((model) => model.uses ?? []),
  ].map((use): BuiltSampleUse => {
    const at = `use ${use.component} ${use.table}`;
    const all = (
      place: SampleNamePlace,
      value: SampleName | readonly SampleName[],
    ) =>
      typeof value === "string"
        ? names.field(place, value, at)
        : value.map((name) => names.field(place, name, at));
    return {
      component: use.component,
      collectionId: names.table("use.table", use.table, at),
      roles: Object.fromEntries(
        Object.entries(use.roles).map(([role, value]) => [
          role,
          all("use.roles", value),
        ]),
      ),
      ...(use.template
        ? {
            template: Object.fromEntries(
              Object.entries(use.template).map(([part, value]) => [
                part,
                all("use.template", value) as string[],
              ]),
            ),
          }
        : {}),
      ...(use.groupBy
        ? { groupBy: names.field("use.groupBy", use.groupBy, at) }
        : {}),
    };
  });
  const left = leftName({ ops, uses });
  if (left) throw new SampleDefinitionError("NAME_LEFT", left);
  return { ops, world, tables: built, uses };
}

/** The first definition name still in a value (its path); undefined = none. */
export function leftName(value: unknown, at = ""): string | undefined {
  if (typeof value === "string")
    return value.includes(SAMPLE_NAME_MARK) ? `${at}: ${value}` : undefined;
  if (value && typeof value === "object")
    for (const [key, item] of Object.entries(value)) {
      const found = key.includes(SAMPLE_NAME_MARK)
        ? `${at}.${key}`
        : leftName(item, `${at}.${key}`);
      if (found) return found;
    }
  return undefined;
}

/** A row holds stored fields only — a derived field's value is the Builder's to compute. */
function checkRows(
  name: string,
  table: SampleTable,
  rows: readonly SampleRow[],
): void {
  for (const row of rows)
    for (const key of Object.keys(row)) {
      const field = Object.hasOwn(table.fields, key)
        ? table.fields[key]
        : undefined;
      if (!field)
        throw new SampleDefinitionError("ROW_FIELD_UNKNOWN", `${name}.${key}`);
      if (field.formula || field.rollup || field.limitPart)
        throw new SampleDefinitionError("ROW_FIELD_DERIVED", `${name}.${key}`);
    }
}

/** 「Items」 · 「Stock」 → 「Items 2」 · 「Stock 2」: one number for the whole world. */
function numberedNames(
  names: readonly (readonly [string, string])[],
  taken: ReadonlySet<string>,
): Record<string, string> {
  for (let number = 1; ; number += 1) {
    const out = names.map(
      ([key, name]) =>
        [key, number === 1 ? name : `${name} ${number}`] as const,
    );
    if (out.every(([, name]) => !taken.has(name)))
      return Object.fromEntries(out);
  }
}
