/**
 * ADR-351 Decision 3 — declaring a hierarchy: the parent column becomes a reference to its own table
 * with the hierarchy mark (name · kind), found by the table's declared key. One list of data ops for
 * every place that declares one — the connection panel, the column editor, the presets — so the key
 * (사용자 결정 4) and a parent-less API's mapping (사용자 결정 8) are written in the same step.
 */
import { endpointReadsTemplate } from "../../../../../../../packages/shared/src/collections/executeCollectionEndpoint";
import { isDerivedField } from "../../../../../../../packages/shared/src/collections/derivedField";
import {
  fieldReferenceOf,
  type FieldHierarchy,
  type HierarchyKind,
} from "../../../../../../../packages/shared/src/collections/fieldReference";
import { resolveFieldByKey } from "../../../../../../../packages/shared/src/collections/resolveBoundCollection";
import { collectionHierarchies } from "../../../../../../../packages/shared/src/collections/hierarchy";
import type { ApiEndpointDefinition } from "../../../../../../../packages/shared/src/types/collection.types";
import type { DataOp } from "../../../../../../../packages/shared/src/schemas/dataChange";
import type {
  ApiEndpoint,
  DataField,
  DataTable,
} from "../../../../types/builder/data.types";
import { toEndpointDraft } from "../../../stores/utils/dataChange";

type Table = Pick<DataTable, "id" | "schema" | "keyField">;

/** The rows' keys as they are read with none declared (`collectionRowKeyOf`). */
const READ_KEYS = ["id", "key", "value"];
const keyTypes = new Set<string>(["string", "number"]);

/** The table's key a hierarchy goes by: the declared one, else the field read as the key now. */
export function hierarchyKeyOf(table: Table): string | undefined {
  if (table.keyField) return table.keyField;
  for (const key of READ_KEYS) {
    const field = resolveFieldByKey(table.schema, key);
    if (field?.id && keyTypes.has(field.type) && !isDerivedField(field))
      return field.id;
  }
  return undefined;
}

/** The columns a new hierarchy may take as its parent (a computed one counts — ADR-342 Decision 8). */
export function hierarchyParentChoices(table: Table): DataField[] {
  const key = hierarchyKeyOf(table);
  if (!key) return [];
  return table.schema.filter(
    (field) =>
      !!field.id &&
      field.id !== key &&
      keyTypes.has(field.type) &&
      !field.rollup &&
      !field.limitPart &&
      !fieldReferenceOf(field),
  );
}

/** The endpoint that fills a table one parent at a time (`{{ parentKey }}` in its address). */
export function parentTemplateEndpoint(
  table: Table,
  endpoints: Iterable<ApiEndpoint>,
): ApiEndpoint | undefined {
  for (const endpoint of endpoints)
    if (
      endpoint.targetCollectionId === table.id &&
      endpointReadsTemplate(
        endpoint as unknown as ApiEndpointDefinition,
        "parentKey",
      )
    )
      return endpoint;
  return undefined;
}

export type HierarchyChoice =
  | { readonly kind: "field"; readonly fieldId: string }
  /** 사용자 결정 8 — the server sends no parent: a column the requests fill. */
  | { readonly kind: "request"; readonly label: string };

export interface HierarchyDeclaration {
  readonly ops: DataOp[];
  readonly fieldId: string;
  /** The endpoint's template answers another hierarchy: it was left as it is. */
  readonly templateTaken?: true;
}

/**
 * The ops that declare a hierarchy, or why it cannot be: no column to be the key, or — for a parent
 * only the requests know — an endpoint whose template already answers another hierarchy (it is
 * never written over).
 */
export function declareHierarchy(
  table: Table,
  choice: HierarchyChoice,
  endpoint?: ApiEndpoint,
  mark?: Partial<FieldHierarchy>,
): HierarchyDeclaration | { readonly refuse: "key" | "template" } {
  const keyField = hierarchyKeyOf(table);
  if (!keyField || (choice.kind === "field" && choice.fieldId === keyField))
    return { refuse: "key" };
  const ops: DataOp[] = table.keyField
    ? []
    : [
        {
          op: "update_collection",
          collectionId: table.id,
          patch: { keyField },
        },
      ];
  const reference = (hierarchy: FieldHierarchy) => ({
    collectionId: table.id,
    keyField,
    hierarchy: { ...hierarchy, ...mark },
  });
  let fieldId: string;
  let key: string;
  if (choice.kind === "field") {
    const field = table.schema.find((item) => item.id === choice.fieldId)!;
    fieldId = choice.fieldId;
    key = field.key;
    ops.push({
      op: "update_field",
      collectionId: table.id,
      fieldId,
      patch: {
        // (A computed column keeps its result's type.)
        ...(isDerivedField(field) ? {} : { type: "reference" as const }),
        reference: reference({ name: field.label || field.key, kind: "other" }),
      },
    });
  } else {
    // (The rows' own 「has children」 column, when there is just one it can be.)
    const flags = table.schema.filter((item) => item.type === "boolean");
    fieldId = crypto.randomUUID();
    const taken = new Set(table.schema.map((item) => item.key));
    key = "parentId";
    for (let at = 2; taken.has(key); at += 1) key = `parentId${at}`;
    ops.push({
      op: "add_field",
      collectionId: table.id,
      field: {
        id: fieldId,
        key,
        type: "reference",
        label: choice.label,
        reference: reference({
          name: choice.label,
          kind: "other",
          parentFromRequest: true,
          ...(flags.length === 1 ? { hasChildren: flags[0]!.id! } : {}),
        }),
      },
    });
  }
  if (endpoint) {
    const format = endpoint.querySerialization;
    const answers = format?.childTemplateField;
    // (A name no hierarchy has any more is free to take.)
    const held =
      typeof answers === "string" &&
      collectionHierarchies(table.schema).some((item) => item.key === answers);
    if (held)
      return choice.kind === "request"
        ? { refuse: "template" }
        : { ops, fieldId, templateTaken: true };
    ops.push({
      op: "define_endpoint",
      endpoint: {
        ...toEndpointDraft(endpoint),
        querySerialization: {
          ...(format ?? { kind: "none" }),
          childTemplateField: key,
        } as never,
      },
    });
  }
  return { ops, fieldId };
}

/** A preset's schema with its hierarchy declared (the columns by their keys). */
export function withPresetHierarchy(
  schema: readonly DataField[],
  hierarchy:
    | {
        readonly parent: string;
        readonly key: string;
        readonly kind: HierarchyKind;
      }
    | undefined,
): { schema: DataField[]; keyField?: string } {
  if (!hierarchy) return { schema: [...schema] };
  const fields = schema.map((field) => ({
    ...field,
    id: field.id || crypto.randomUUID(),
  }));
  const keyField = fields.find((field) => field.key === hierarchy.key)!.id;
  return {
    keyField,
    schema: fields.map((field) =>
      field.key === hierarchy.parent
        ? {
            ...field,
            type: "reference" as const,
            reference: {
              collectionId: "",
              keyField,
              hierarchy: {
                name: field.label || field.key,
                kind: hierarchy.kind,
              },
            },
          }
        : field,
    ),
  };
}
