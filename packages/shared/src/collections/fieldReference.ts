/**
 * ADR-338 Decision 1 — what a data field points at: the one answer every reader of a reference
 * takes. A reference field's stored target (`DataField.reference`) or, for a page field (a 「Page」
 * column · the Pages collection's parent — `isPageField`), the Pages system collection (it stores
 * none — ADR-337 사용자 결정 4). The ids come in one form: the
 * collection's data id and the key field's id, both without their document prefix (a stored
 * reference holds them with or without it). Reading `field.reference` elsewhere misses the Page
 * fields — `adr338OneReference.static.test.ts`.
 */
import {
  isPageField,
  PAGE_FIELD_REFERENCE,
  PAGE_PARENT_REFERENCE,
} from "./pageField";
import { PAGES_PARENT_FIELD_ID } from "../catalog/document/pagesSystem";

/** ADR-351 Decision 2 — what a hierarchy is (the closed list; it names, it never changes a number). */
export const HIERARCHY_KINDS = [
  "classification",
  "containment",
  "membership",
  "other",
] as const;
export type HierarchyKind = (typeof HIERARCHY_KINDS)[number];

/**
 * ADR-351 Decision 1 — the mark that makes a reference to its own collection a hierarchy: the
 * field's cell holds the key of the row's parent.
 */
export interface FieldHierarchy {
  readonly name: string;
  readonly kind: HierarchyKind;
  /** The field of the same collection that says a row has children (its id). */
  readonly hasChildren?: string;
  /** Decision 1 — the server never sends the parent: a level's rows take the parent asked for. */
  readonly parentFromRequest?: true;
}

export interface FieldReference {
  /** The target collection's data id (`teams` — no `data:collection:`). */
  readonly collectionId: string;
  /** The target's field whose value the cell holds (its id — no `data:field:`). */
  readonly keyField: string;
  /** ADR-343 — the target's name for the other side of the reference (absent = none given). */
  readonly inverseLabel?: string;
  readonly constraints?: import("./relationConstraints").RelationConstraints;
  /** ADR-351 — set = the reference is a hierarchy of its own collection. */
  readonly hierarchy?: FieldHierarchy;
}

interface ReferenceFieldLike {
  readonly id?: string;
  readonly type?: string;
  readonly reference?: {
    readonly collectionId: string;
    readonly keyField: string;
    readonly inverseLabel?: string;
    readonly constraints?: import("./relationConstraints").RelationConstraints;
    readonly hierarchy?: FieldHierarchy;
  };
}

const read = new WeakMap<object, FieldReference>();

/** The field's target; undefined = it points at nothing. */
export function fieldReferenceOf(
  field: ReferenceFieldLike | null | undefined,
): FieldReference | undefined {
  // (A page field stores no reference; the Pages collection's own parent is the system's hierarchy.)
  const stored: ReferenceFieldLike["reference"] =
    field?.reference ??
    (field && isPageField(field)
      ? field.id === PAGES_PARENT_FIELD_ID
        ? PAGE_PARENT_REFERENCE
        : PAGE_FIELD_REFERENCE
      : undefined);
  if (!stored?.collectionId) return undefined;
  let reference = read.get(stored);
  if (!reference)
    read.set(
      stored,
      (reference = Object.freeze({
        collectionId: stored.collectionId.replace(/^data:collection:/, ""),
        keyField: stored.keyField.replace(/^data:field:/, ""),
        ...("constraints" in stored && stored.constraints
          ? { constraints: stored.constraints }
          : {}),
        ...((stored as { inverseLabel?: string }).inverseLabel
          ? { inverseLabel: (stored as { inverseLabel?: string }).inverseLabel }
          : {}),
        ...("hierarchy" in stored && stored.hierarchy
          ? {
              hierarchy: Object.freeze({
                ...stored.hierarchy,
                ...(stored.hierarchy.hasChildren
                  ? {
                      hasChildren: stored.hierarchy.hasChildren.replace(
                        /^data:field:/,
                        "",
                      ),
                    }
                  : {}),
              }),
            }
          : {}),
      })),
    );
  return reference;
}
