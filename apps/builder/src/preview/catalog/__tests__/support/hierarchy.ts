/**
 * ADR-351 — a fixture's hierarchies declared on its collections: the parent field is a reference to
 * the collection's own rows, with the 「has children」 field on it (never a binding's role).
 */
export interface FixtureHierarchy {
  parentId?: string;
  hasChildren?: string;
  name?: string;
  parentFromRequest?: boolean;
}

const raw = (ref: string) => ref.replace(/^data:field:/, "");

/** The collections of a `CATALOG_DATA` payload with the hierarchies declared. */
export function withHierarchies<D>(
  data: D,
  hierarchies: readonly FixtureHierarchy[],
): D {
  const collections = (data as { collections?: unknown[] }).collections;
  if (!collections) return data;
  return {
    ...data,
    collections: (collections as Record<string, unknown>[]).map(
      (collection) => ({
        ...collection,
        // (A hierarchy finds parents by the declared key.)
        ...((collection.schema as { id: string }[]).some((field) =>
          hierarchies.some(
            (item) => item.parentId && raw(item.parentId) === field.id,
          ),
        )
          ? { keyField: collection.keyField ?? "f-id" }
          : {}),
        schema: (collection.schema as Record<string, unknown>[]).map(
          (field) => {
            const found = hierarchies.find(
              (item) => item.parentId && raw(item.parentId) === field.id,
            );
            if (!found) return field;
            return {
              ...field,
              reference: {
                collectionId: collection.id,
                keyField: collection.keyField ?? "f-id",
                hierarchy: {
                  name: found.name ?? String(field.key),
                  kind: "containment",
                  ...(found.hasChildren
                    ? { hasChildren: raw(found.hasChildren) }
                    : {}),
                  ...(found.parentFromRequest
                    ? { parentFromRequest: true }
                    : {}),
                },
              },
            };
          },
        ),
      }),
    ),
  };
}

/** A binding's roles without the flag its hierarchy declares. */
export function roles<M extends Record<string, string>>(fieldMap: M) {
  const { hasChildren: _declared, ...rest } = fieldMap;
  return rest;
}
