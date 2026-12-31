/**
 * ADR-355 — a sample definition to a `DataChange`'s ops (breakdown §9): names (`§table.field`) to
 * the ids of the tables this change makes, texts to the world's language, the industry's names over
 * the common ones. Pure — it reads the clock nowhere, and throws before anything is written when a
 * name is unknown or left behind.
 */
import type { DataOp } from "@composition/shared";
import type {
  DataField,
  DataTable,
} from "../../../../../types/builder/data.types";
import type {
  CollectionPeriod,
  ViewConditionGroup,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import { limitLevelOptions } from "../../../../../../../../packages/shared/src/collections/limitLevel";
import { isDerivedField } from "../../../../../../../../packages/shared/src/collections/derivedField";
import { SAMPLE_CONCEPTS } from "./concepts";
import { sampleContent } from "./industries";
import { SAMPLE_LINES, SAMPLE_LINKS, type SampleLink } from "./links";
import { keyLabel } from "./modelFields";
import { SAMPLE_MODELS } from "./models";
import {
  type FoundSampleWorld,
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

/** Why a model cannot join the world there is (breakdown §3.4) — one line a table and field. */
export interface SampleMismatch {
  readonly kind:
    | "present" // the model's table is there already
    | "table" // a shared table lacks its key field
    | "field" // a field the model reads is gone
    | "keyTaken" // a field of the document has the key of one to be added
    | "declaration" // its type · unit · choices · target is another
    | "key" // a row the model points at is not there, or is there more than once
    | "value"; // its value is another
  /** As the document calls them. */
  readonly table: string;
  readonly field?: string;
  /** Rows that differ (`value`), or rows that hold the first such key (`key`). */
  readonly rows?: number;
  /** The first key that differs. */
  readonly key?: string;
}
/** Thrown before an op is made: the document's rows are a person's, and are left as they are. */
export class SampleAppendError extends Error {
  constructor(readonly mismatches: readonly SampleMismatch[]) {
    super(
      `SAMPLE_APPEND: ${mismatches.map((item) => `${item.kind} ${item.table}.${item.field ?? ""}`).join(", ")}`,
    );
    this.name = "SampleAppendError";
  }
}

export interface BuiltSampleTable {
  readonly collectionId: string;
  readonly name: string;
  /** A shared concept's table (else a model's). */
  readonly shared: boolean;
  /** Whether this change makes it; a world's shared tables are read as they stand. */
  readonly created: boolean;
  readonly rowCount: number;
  /** Labels of the fields added to a table that was there. */
  readonly added: readonly string[];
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
    /** The world's tables in the document, by name. */
    private readonly existing: Readonly<Record<string, string>> = {},
    private readonly onField?: (table: string, key: string) => void,
  ) {}
  tableId(table: string): string {
    return Object.hasOwn(this.existing, table)
      ? this.existing[table]!
      : sampleTableId(this.world, table);
  }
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
    return this.tableId(table);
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
    this.onField?.(table, key);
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
  /**
   * Add the models to this world of the document instead of making one: its own five inputs are used,
   * its shared tables' rows stay as they are, and `SampleAppendError` is thrown when the models'
   * rows would not fit them.
   */
  readonly existing?: {
    readonly found: FoundSampleWorld;
    readonly tables: Iterable<SampleDocumentTable>;
  };
}
/** A table as the data store holds it. */
export type SampleDocumentTable = Pick<
  DataTable,
  "id" | "name" | "keyField" | "schema" | "mockData"
>;

/** The shared tables and the chosen models' tables — or the models' alone — as one change. */
export function buildSampleChange(
  newInput: SampleWorldInput,
  models: readonly SampleModel[],
  options: BuildSampleOptions,
): BuiltSampleChange {
  const { existing } = options;
  const input = existing?.found.input ?? newInput;
  const content = sampleContent(input.industry);
  const say = (value: SampleText) => value[input.locale === "ko" ? 1 : 0];
  const world =
    existing?.found.world ?? options.newId().replace(/-/g, "").slice(0, 12);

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
  const isShared = (name: string) =>
    Object.hasOwn(SAMPLE_CONCEPTS.tables, name);
  const documentTables: Record<string, string> = {};
  if (existing)
    for (const name of Object.keys(SAMPLE_CONCEPTS.tables))
      documentTables[name] = existing.found.tables[name]!;
  // The references between two models (§5): of the tables that are now both there, one of them new.
  const newTables = new Set(
    Object.keys(tables).filter((name) => !isShared(name)),
  );
  const isNew = (name: string) => newTables.has(name);
  const isHeld = (name: string) =>
    !isNew(name) && !!existing && Object.hasOwn(existing.found.tables, name);
  const links = SAMPLE_LINKS.filter(
    ({ table, target }) =>
      (isNew(table) && (isNew(target) || isHeld(target))) ||
      (isHeld(table) && isNew(target)),
  );
  /** The definition of a table as it was made: its own fields, without those to be added now. */
  const madeFields: Record<string, SampleTable["fields"]> = Object.fromEntries(
    Object.entries(SAMPLE_CONCEPTS.tables).map(([name, { fields }]) => [
      name,
      fields,
    ]),
  );
  for (const name of new Set(
    links.flatMap(({ table, target }) => [table, target]),
  ))
    if (isHeld(name)) {
      tables[name] = modelOf(name).tables[name]!;
      madeFields[name] = tables[name]!.fields;
      documentTables[name] = existing!.found.tables[name]!;
    }
  for (const { table, key, field } of links) {
    const own = tables[table]!;
    if (Object.hasOwn(own.fields, key))
      throw new SampleDefinitionError("FIELD_DUPLICATE", `${table}.${key}`);
    tables[table] = { ...own, fields: { ...own.fields, [key]: field } };
  }
  /** The shared fields the change's names point at. */
  const pointedAt = new Set<string>();
  const names = new Names(
    world,
    tables,
    options.onPlace,
    documentTables,
    (table, key) => {
      if (isShared(table)) pointedAt.add(`${table}.${key}`);
    },
  );
  const named = (name: string, common: SampleText) =>
    say(content.names[name as SampleName] ?? common);

  const fieldOf = (table: string, key: string, field: SampleField) => {
    const at = `${table}.${key}`;
    const id = sampleFieldId(world, table, key);
    const isKey = tables[table]!.keyField === `§${at}`;
    const own = tables[table]!.name;
    const label = named(
      `§${at}`,
      // (A number called after its table follows the name the industry gives the table.)
      isKey && field.label[0] === keyLabel(own)[0]
        ? keyLabel(content.names[`§${table}`] ?? own)
        : field.label,
    );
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
  const madeRows: SampleRows = {};
  const madeWorld =
    input.size === "structure" ? undefined : createSampleWorld(input);
  if (madeWorld) {
    const made = madeWorld;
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
    // (What the tables in the document were made with — compared, never written again.)
    for (const name of Object.keys(madeFields))
      if (!isShared(name)) Object.assign(madeRows, modelOf(name).rows(made));
  }

  const linked = links.map((link) => ({
    link,
    of: new Map(
      madeWorld
        ? [...link.values(madeWorld)].map(
            ([row, source]) => [String(row), String(source)] as const,
          )
        : [],
    ),
  }));

  const documentOf = new Map(
    [...(existing?.tables ?? [])].map((table) => [table.id, table]),
  );
  const tableNames = numberedNames(
    Object.entries(tables)
      .filter(([name]) => !Object.hasOwn(documentTables, name))
      .map(([name, table]) => [name, named(`§${name}`, table.name)]),
    options.takenNames ?? new Set(),
    // (A second world's 「Items 2」 is joined by 「Placements 2」.)
    Math.max(
      1,
      ...Object.entries(documentTables).map(([name, id]) => {
        const base = named(`§${name}`, tables[name]!.name);
        const now = documentOf.get(id)?.name ?? "";
        return now.startsWith(`${base} `)
          ? Number(/^\d+$/.exec(now.slice(base.length + 1))?.[0] ?? 1)
          : 1;
      }),
    ),
  );
  const built: Record<string, BuiltSampleTable> = {};
  const added: DataOp[] = [];
  const mine = new Set<string>();
  // The values: in the rows that are made now, and written into those a document has.
  const linkedTo = existing
    ? linkTargets({
        linked,
        documentOf,
        tables,
        madeRows,
        isHeld,
        found: existing.found,
        world,
        fieldOf,
      })
    : undefined;

  for (const { link, of } of linked) {
    if (!isNew(link.table)) continue;
    const key = tables[link.table]!.keyField.split(".")[1]!;
    const lost = linkedTo?.lost.get(link);
    rows[link.table] = (rows[link.table] ?? []).map((row) => {
      const source = of.get(String(row[key]));
      return source === undefined || lost?.has(source)
        ? row
        : { ...row, [link.key]: source };
    });
  }
  const ops = Object.entries(tables).flatMap(([name, table]): DataOp[] => {
    if (Object.hasOwn(documentTables, name)) {
      const collectionId = documentTables[name]!;
      const own = madeFields[name]!;
      const fields = Object.entries(table.fields)
        .filter(
          ([key]) =>
            !Object.hasOwn(own, key) && !linkedTo?.kept.has(`${name}.${key}`),
        )
        .map(([key, field]) => fieldOf(name, key, field));
      for (const field of fields) {
        mine.add(`${name}.${field.key}`);
        added.push({ op: "add_field", collectionId, field: field as never });
      }
      const document = documentOf.get(collectionId);
      built[name] = {
        collectionId,
        name: document?.name ?? "",
        shared: isShared(name),
        created: false,
        rowCount: document?.mockData.length ?? 0,
        added: fields.map((field) => field.label!),
        fieldIds: Object.fromEntries(
          Object.keys(table.fields).map((key) => [
            key,
            sampleFieldId(world, name, key),
          ]),
        ),
      };
      return [];
    }
    const schema = Object.entries(table.fields).map(([key, field]) =>
      fieldOf(name, key, field),
    );
    checkRows(name, table, rows[name] ?? []);
    const collectionId = sampleTableId(world, name);
    built[name] = {
      collectionId,
      name: tableNames[name]!,
      shared: isShared(name),
      created: true,
      rowCount: rows[name]?.length ?? 0,
      added: [],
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
    return [
      {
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
      },
    ];
  });
  ops.push(...added, ...(linkedTo?.cells ?? []));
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
  if (existing) {
    const own = appendMismatches({
      found: existing.found,
      documentOf,
      models,
      tables,
      rows,
      pointedAt: [...pointedAt].filter((name) => !mine.has(name)),
      fieldOf,
      world,
    });
    // (A model that is there already says that, and nothing more.)
    const mismatches = own.some(({ kind }) => kind === "present")
      ? own
      : [...own, ...linkedTo!.mismatches];
    if (mismatches.length) throw new SampleAppendError(mismatches);
  }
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
  from: number,
): Record<string, string> {
  for (let number = from; ; number += 1) {
    const out = names.map(
      ([key, name]) =>
        [key, number === 1 ? name : `${name} ${number}`] as const,
    );
    if (out.every(([, name]) => !taken.has(name)))
      return Object.fromEntries(out);
  }
}

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === "";

const modelOf = (table: string) =>
  SAMPLE_MODELS.find((model) => Object.hasOwn(model.tables, table))!;
/** Whether a value a sample made is another now. */
const isChanged = (made: unknown, now: unknown) =>
  isBlank(made) ? !isBlank(now) : made !== now;

/**
 * Breakdown §5 — the references between models where one of the two tables is a document's: the cells
 * to write in its rows, found by their keys as they stand. A row a person took away has no reference,
 * and none is written to it; one there twice, or changed in what the two rows agree on — their lines
 * too — is refused.
 */
function linkTargets(input: {
  readonly linked: readonly {
    readonly link: SampleLink;
    readonly of: ReadonlyMap<string, string>;
  }[];
  readonly documentOf: ReadonlyMap<string, SampleDocumentTable>;
  readonly tables: Readonly<Record<string, SampleTable>>;
  readonly madeRows: SampleRows;
  readonly isHeld: (name: string) => boolean;
  readonly found: FoundSampleWorld;
  readonly world: string;
  readonly fieldOf: (
    table: string,
    key: string,
    field: SampleField,
  ) => DataField;
}): {
  readonly mismatches: readonly SampleMismatch[];
  readonly cells: readonly DataOp[];
  readonly lost: ReadonlyMap<SampleLink, ReadonlySet<string>>;
  /** Fields that are there from before (`table.key`): the other model was taken away and is back. */
  readonly kept: ReadonlySet<string>;
} {
  const { linked, documentOf, tables, madeRows, isHeld, found, world } = input;
  // (One line a table and field, whichever of the references asks: the most rows.)
  const lines = new Map<string, SampleMismatch>();
  const refuse = (item: SampleMismatch) => {
    const at = `${item.kind} ${item.table} ${item.field ?? ""}`;
    if ((lines.get(at)?.rows ?? -1) < (item.rows ?? 0)) lines.set(at, item);
  };
  const cells: DataOp[] = [];
  const lost = new Map<SampleLink, Set<string>>();
  const kept = new Set<string>();
  for (const { link, of } of linked) {
    const isFrom = isHeld(link.table);
    const name = isFrom ? link.table : link.target;
    if (!isHeld(name)) continue;
    const table = documentOf.get(found.tables[name]!)!;
    const now = (key: string) =>
      table.schema.find(
        (field) => field.id === sampleFieldId(world, name, key),
      );
    const key = tables[name]!.keyField.split(".")[1]!;
    const keyField = now(key);
    if (!keyField || table.keyField !== keyField.id) {
      refuse({ kind: "table", table: table.name });
      continue;
    }
    const before = isFrom ? now(link.key) : undefined;
    if (isFrom) {
      const taken = table.schema.find(
        (field) => field.key === link.key && field !== before,
      );
      if (taken)
        refuse({
          kind: "keyTaken",
          table: table.name,
          field: taken.label ?? taken.key,
        });
      if (before) {
        kept.add(`${name}.${link.key}`);
        if (!sameDeclaration(input.fieldOf(name, link.key, link.field), before))
          refuse({
            kind: "declaration",
            table: table.name,
            field: before.label ?? before.key,
          });
      }
    }
    // (The rows this one is about: those that get a value, or those that are pointed at.)
    const wanted = new Set(isFrom ? of.keys() : of.values());
    const at = new Map<string, number[]>();
    table.mockData.forEach((row, index) => {
      const value = String(row[keyField.key]);
      if (wanted.has(value)) at.set(value, [...(at.get(value) ?? []), index]);
    });
    const twice = [...at].find(([, list]) => list.length > 1);
    if (twice) {
      refuse({
        kind: "key",
        table: table.name,
        field: keyField.label ?? keyField.key,
        key: twice[0],
        rows: twice[1].length,
      });
      continue;
    }
    const made = new Map(
      (madeRows[name] ?? []).map((row) => [String(row[key]), row]),
    );
    for (const rest of link.rests) {
      const [owner, field] = rest.slice(1).split(".") as [string, string];
      if (owner !== name) continue;
      const defined = tables[name]!.fields[field];
      if (!defined) throw new SampleDefinitionError("NAME_UNKNOWN", rest);
      const own = now(field);
      const declared = input.fieldOf(name, field, defined);
      if (!own || !sameDeclaration(declared, own)) {
        refuse({
          kind: own ? "declaration" : "field",
          table: table.name,
          field: own?.label ?? declared.label,
        });
        continue;
      }
      const rows = [...at].filter(([value, [index]]) =>
        isChanged(made.get(value)?.[field], table.mockData[index!]![own.key]),
      ).length;
      if (rows)
        refuse({
          kind: "value",
          table: table.name,
          field: own.label ?? own.key,
          rows,
        });
    }
    changedLines(input, name, new Set(at.keys())).forEach(refuse);
    if (isFrom)
      for (const [value, [index]] of at) {
        // (What a field from before says already is a person's to keep.)
        if (before && !isBlank(table.mockData[index!]![before.key])) continue;
        cells.push({
          op: "set_cell",
          collectionId: found.tables[name]!,
          rowIndex: index!,
          fieldId: sampleFieldId(world, name, link.key),
          value: of.get(value)!,
        } as DataOp);
      }
    else lost.set(link, new Set([...wanted].filter((value) => !at.has(value))));
  }
  return { mismatches: [...lines.values()], cells, lost, kept };
}

/** Of these documents, those whose lines are not as they were made — one changed, added or gone. */
function changedLines(
  input: Pick<
    Parameters<typeof linkTargets>[0],
    "documentOf" | "madeRows" | "found" | "world"
  >,
  name: string,
  documents: ReadonlySet<string>,
): SampleMismatch[] {
  const lines = SAMPLE_LINES[name];
  const table =
    lines && input.documentOf.get(input.found.tables[lines.table] ?? "");
  if (!table) return [];
  const keyOf = (key: string) =>
    table.schema.find(
      (field) => field.id === sampleFieldId(input.world, lines.table, key),
    );
  const parent = keyOf(lines.parent);
  const label = (key: string) =>
    text(modelOf(lines.table).tables[lines.table]!.fields[key]!.label);
  const text = (value: SampleText) =>
    value[input.found.input.locale === "ko" ? 1 : 0];
  if (!parent)
    return [{ kind: "field", table: table.name, field: label(lines.parent) }];
  /** A document's key → its lines' values of a field, in no order. */
  const valuesOf = (rows: readonly SampleRow[], of: string, key: string) => {
    const values = new Map<string, unknown[]>();
    for (const row of rows) {
      const document = String(row[of]);
      if (documents.has(document))
        values.set(document, [...(values.get(document) ?? []), row[key]]);
    }
    return values;
  };
  return lines.rests.flatMap((rest): SampleMismatch[] => {
    const own = keyOf(rest);
    if (!own) return [{ kind: "field", table: table.name, field: label(rest) }];
    const [made, now] = [
      valuesOf(input.madeRows[lines.table] ?? [], lines.parent, rest),
      valuesOf(table.mockData, parent.key, own.key),
    ];
    const plain = (values: unknown[] | undefined) =>
      JSON.stringify((values ?? []).map(String).sort());
    const rows = [...documents].filter(
      (document) => plain(made.get(document)) !== plain(now.get(document)),
    ).length;
    return rows
      ? [
          {
            kind: "value",
            table: table.name,
            field: own.label ?? own.key,
            rows,
          },
        ]
      : [];
  });
}

/**
 * Breakdown §3.4 — whether the models' rows fit the shared tables as they are now. The data check
 * would not tell: it asks whether a key is there, not whether the item's unit or a component's hours
 * are still those the new rows were made with. Compared are the rows the new ones point at and those
 * these lead to through the fields the models rest on (a component's item), and every row of a table a
 * model rests on as a whole (`dependsOnAll`); what a person added or
 * changed elsewhere is theirs.
 */
function appendMismatches(input: {
  readonly found: FoundSampleWorld;
  readonly documentOf: ReadonlyMap<string, SampleDocumentTable>;
  readonly models: readonly SampleModel[];
  readonly tables: Readonly<Record<string, SampleTable>>;
  readonly rows: SampleRows;
  readonly pointedAt: readonly string[];
  readonly fieldOf: (
    table: string,
    key: string,
    field: SampleField,
  ) => DataField;
  readonly world: string;
}): SampleMismatch[] {
  const { found, documentOf, models, tables, rows, fieldOf, world } = input;
  const out: SampleMismatch[] = [];
  const documentTable = (name: string) => documentOf.get(found.tables[name]!)!;
  const documentField = (name: string, key: string) =>
    documentTable(name).schema.find(
      (field) => field.id === sampleFieldId(world, name, key),
    );
  const keyOf = (name: string) => tables[name]!.keyField.split(".")[1]!;

  for (const model of models) {
    for (const name of Object.keys(model.tables))
      if (Object.hasOwn(found.tables, name))
        out.push({
          kind: "present",
          table: documentOf.get(found.tables[name]!)?.name ?? name,
        });
  }
  if (out.length) return out;
  for (const model of models)
    for (const [name, fields] of Object.entries(model.sharedFields ?? {}))
      for (const key of Object.keys(fields)) {
        const table = documentTable(name);
        const taken = table.schema.find(
          (field) =>
            field.key === key || field.id === sampleFieldId(world, name, key),
        );
        if (taken)
          out.push({
            kind: "keyTaken",
            table: table.name,
            field: taken.label ?? taken.key,
          });
      }
  if (out.length) return out;

  const sharedNames = Object.keys(SAMPLE_CONCEPTS.tables);
  for (const name of sharedNames) {
    const table = documentTable(name);
    if (
      table.keyField !== sampleFieldId(world, name, keyOf(name)) ||
      !documentField(name, keyOf(name))
    )
      out.push({ kind: "table", table: table.name });
  }
  if (out.length) return out;

  // The fields: those the models rest on, and any other a new field's definition points at.
  const restsOn = new Set(
    models.flatMap((model) =>
      (model.dependsOn ?? []).map((name) => name.slice(1)),
    ),
  );
  const fields = [...new Set([...restsOn, ...input.pointedAt])].map((name) => {
    const [table, key] = name.split(".") as [string, string];
    const defined = SAMPLE_CONCEPTS.tables[table]?.fields[key];
    if (!defined) throw new SampleDefinitionError("NAME_UNKNOWN", `§${name}`);
    return { table, key, defined, made: fieldOf(table, key, defined) };
  });
  for (const { table, key, made } of fields) {
    const now = documentField(table, key);
    const at = { table: documentTable(table).name, field: made.label };
    if (!now) out.push({ kind: "field", ...at });
    else if (!sameDeclaration(made, now))
      out.push({ kind: "declaration", ...at, field: now.label ?? now.key });
  }
  if (out.length || found.input.size === "structure") return out;

  // The rows: what the new ones point at, and on through the references the models rest on.
  const madeRows = new Map(
    sharedNames.map((name) => [
      name,
      new Map(rows[name]!.map((row) => [String(row[keyOf(name)]), row])),
    ]),
  );
  const reached = new Map(sharedNames.map((name) => [name, new Set<string>()]));
  const queue: [string, string][] = [];
  const reach = (field: SampleField | undefined, value: unknown) => {
    const target = field?.reference?.collectionId.slice(1);
    if (!target || isBlank(value) || !reached.has(target)) return;
    const key = String(value);
    if (reached.get(target)!.has(key)) return;
    reached.get(target)!.add(key);
    queue.push([target, key]);
  };
  for (const model of models)
    for (const [name, table] of Object.entries(model.tables))
      for (const row of rows[name] ?? [])
        for (const [key, value] of Object.entries(row))
          reach(table.fields[key], value);
  for (const name of models.flatMap((model) => model.dependsOnAll ?? []))
    for (const key of madeRows.get(name.slice(1))!.keys()) {
      reached.get(name.slice(1))!.add(key);
      queue.push([name.slice(1), key]);
    }
  const onward = fields.filter(
    ({ table, key, defined }) =>
      defined.reference && restsOn.has(`${table}.${key}`),
  );
  for (let at = 0; at < queue.length; at += 1) {
    const [table, key] = queue[at]!;
    const row = madeRows.get(table)!.get(key)!;
    for (const field of onward)
      if (field.table === table) reach(field.defined, row[field.key]);
  }

  for (const name of sharedNames) {
    const keys = reached.get(name)!;
    if (!keys.size) continue;
    const table = documentTable(name);
    const keyField = documentField(name, keyOf(name))!;
    const held = new Map<string, Record<string, unknown>[]>();
    for (const row of table.mockData) {
      const key = String(row[keyField.key]);
      if (keys.has(key)) held.set(key, [...(held.get(key) ?? []), row]);
    }
    const label = keyField.label ?? keyField.key;
    const lost = [...keys].filter((key) => held.get(key)?.length !== 1);
    if (lost.length) {
      out.push({
        kind: "key",
        table: table.name,
        field: label,
        key: lost[0],
        rows: held.get(lost[0]!)?.length ?? 0,
      });
      continue;
    }
    for (const field of fields) {
      if (field.table !== name || field.key === keyOf(name)) continue;
      if (!restsOn.has(`${name}.${field.key}`)) continue;
      const now = documentField(name, field.key)!;
      const differs = [...keys].filter((key) => {
        const made = madeRows.get(name)!.get(key)![field.key];
        const value = held.get(key)![0]![now.key];
        return isChanged(made, value);
      });
      if (differs.length)
        out.push({
          kind: "value",
          table: table.name,
          field: now.label ?? now.key,
          rows: differs.length,
          key: differs[0],
        });
    }
  }
  return out;
}

/**
 * Type, unit, target, and every choice still there (one added is a person's). A stored field made a
 * computed one keeps its old values in the rows, while what is read of it is the computed value.
 */
function sameDeclaration(made: DataField, now: DataField): boolean {
  const values = new Set((now.options ?? []).map((option) => option.value));
  return (
    made.type === now.type &&
    isDerivedField(made) === isDerivedField(now) &&
    JSON.stringify(made.unit ?? null) === JSON.stringify(now.unit ?? null) &&
    made.reference?.collectionId === now.reference?.collectionId &&
    made.reference?.keyField === now.reference?.keyField &&
    (made.options ?? []).every((option) => values.has(option.value))
  );
}
