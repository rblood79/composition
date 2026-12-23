/**
 * ADR-351 Decision 5 — which hierarchy a binding or a table reads, in one place. A hierarchy is
 * declared once, on the collection's parent field (`reference.hierarchy` — a reference to the
 * collection's own rows); a binding's `fieldMap.parentId` and a Table's `treeFields` · `treeBy`
 * only name that field. Nothing else reads the parent role or the 「has children」 field
 * (`adr351HierarchyRead.static.test.ts`).
 */
import { fieldReferenceOf, type HierarchyKind } from "./fieldReference";
import { resolveField } from "./resolveBoundCollection";

interface HierarchyFieldLike {
  readonly id?: string;
  readonly key: string;
  readonly type?: string;
  readonly formula?: unknown;
  readonly reference?: Parameters<typeof fieldReferenceOf>[0] extends
    { readonly reference?: infer R } | null | undefined
    ? R
    : never;
}
type Schema = readonly HierarchyFieldLike[] | undefined;
/** A binding's field map, as much of it as names a hierarchy. */
interface ParentRole {
  readonly parentId?: unknown;
}

export interface CollectionHierarchy {
  /** The parent field's id (no `data:field:`) and its row key. */
  readonly fieldId: string;
  readonly key: string;
  /** The row key of the field a parent value names: the collection's declared key. */
  readonly keyField: string;
  readonly name: string;
  readonly kind: HierarchyKind;
  /** The field that says a row has children — this hierarchy's, never the screen's. */
  readonly childFlag?: { readonly id: string; readonly key: string };
  /** The server never sends the parent: a level's rows take the one asked for. */
  readonly parentFromRequest: boolean;
  /** A computed parent: read, never written. */
  readonly computed: boolean;
}

const raw = (ref: string) => ref.replace(/^data:field:/, "");

/** The hierarchy the field `ref` (an id, with or without `data:field:`, or a key) declares. */
export function fieldHierarchy(
  schema: Schema,
  ref: unknown,
): CollectionHierarchy | undefined {
  if (typeof ref !== "string" || !ref) return undefined;
  const field = resolveField(schema, raw(ref));
  const reference = fieldReferenceOf(field);
  const mark = reference?.hierarchy;
  if (!field || !reference || !mark) return undefined;
  const flag = mark.hasChildren
    ? schema?.find((item) => item.id === mark.hasChildren)
    : undefined;
  return {
    fieldId: field.id ?? field.key,
    key: field.key,
    keyField:
      resolveField(schema, reference.keyField)?.key ?? reference.keyField,
    name: mark.name,
    kind: mark.kind,
    ...(flag ? { childFlag: { id: flag.id!, key: flag.key } } : {}),
    parentFromRequest: mark.parentFromRequest === true,
    computed: field.formula !== undefined,
  };
}

/** A collection's hierarchies, in its schema's order. */
export function collectionHierarchies(schema: Schema): CollectionHierarchy[] {
  return (schema ?? []).flatMap((field) => {
    const found = fieldHierarchy(schema, field.id ?? field.key);
    return found ? [found] : [];
  });
}

/** Whether a binding reads a hierarchy at all (its parent role — declared or not yet loaded). */
export const bindsHierarchy = (fieldMap: ParentRole | undefined | null) =>
  typeof fieldMap?.parentId === "string" && !!fieldMap.parentId;

/** The parent field a binding names, as it names it (an id or a key). */
export const boundParentRef = (
  fieldMap: ParentRole | undefined | null,
): string | undefined =>
  bindsHierarchy(fieldMap) ? (fieldMap!.parentId as string) : undefined;

/** The hierarchy a binding names. */
export const boundHierarchy = (
  schema: Schema,
  fieldMap: ParentRole | undefined | null,
) => fieldHierarchy(schema, boundParentRef(fieldMap));

/** A Table's authored `treeBy` when its `treeFields` lists it (the ids may differ in their prefix). */
export function listedHierarchy(
  table:
    { readonly treeBy?: unknown; readonly treeFields?: unknown } | undefined,
): string | undefined {
  const by = table?.treeBy;
  if (typeof by !== "string" || !by || !Array.isArray(table?.treeFields))
    return undefined;
  return table.treeFields.some((entry) => {
    const ref = (entry as { parentId?: unknown } | null)?.parentId;
    return typeof ref === "string" && raw(ref) === raw(by);
  })
    ? by
    : undefined;
}

/**
 * ADR-351 Decision 5 — the hierarchy shown now: the first of the chosen ones (the viewer's
 * `treeBy`, then the authored one) that names a hierarchy, else the binding's. A binding with no
 * parent role shows none, whatever is chosen.
 */
export function activeHierarchy(
  schema: Schema,
  fieldMap: ParentRole | undefined | null,
  ...chosen: readonly unknown[]
): CollectionHierarchy | undefined {
  if (!bindsHierarchy(fieldMap)) return undefined;
  for (const ref of chosen) {
    const found = fieldHierarchy(schema, ref);
    if (found) return found;
  }
  return boundHierarchy(schema, fieldMap);
}

/** A binding's roles as the hierarchy `chosen` names reads them (its own when that names none). */
export function fieldMapOf<M extends ParentRole>(
  schema: Schema,
  fieldMap: M,
  chosen: unknown,
): M {
  const shown = activeHierarchy(schema, fieldMap, chosen);
  return shown
    ? { ...fieldMap, parentId: `data:field:${shown.fieldId}` }
    : fieldMap;
}
