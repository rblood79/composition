/**
 * ADR-320 — a filter bar's fields (사용자 결정 8): read by its panel (the Builder, lazy) and by a
 * running bar (the Preview session) — not by the first screen's resolver, so it is a module of its
 * own.
 */
import {
  fieldReferenceOf,
  type FieldReference,
} from "../../collections/fieldReference";
import { fieldVisibilityOf } from "../../collections/fieldMeaning";
import type { CatalogEntry, NodeEntry } from "../document/types";
import { catalogFilterBarCollection } from "./filterBar";

/** A prop's authored value (a `set` write). */
const setValue = (node: NodeEntry, key: string): unknown => {
  const write = node.props[key];
  return write?.kind === "set" ? write.value : undefined;
};

/**
 * A bar's fields in its order (`fieldOrder` first, then the schema's), each marked when it is hidden:
 * the author hides it (`hiddenFields`), or it is no filter candidate (a hidden or audit field —
 * ADR-341 사용자 결정 11) and the author did not turn it on (`shownFields`). A table that declares no
 * field meaning offers every field, as it did (사용자 결정 8). The panel lists them all; the running
 * bar offers the shown ones.
 */
export function catalogFilterBarFieldList(
  bar: NodeEntry,
  read: (id: string) => CatalogEntry | undefined,
): {
  id: string;
  key: string;
  label: string;
  type?: string;
  /** What the field points at (a 「Page」 field too) — its collection's data id and key field. */
  reference?: FieldReference;
  hidden: boolean;
  /** ADR-341 — the field is a filter candidate by what it declares (the bar's default list). */
  candidate: boolean;
}[] {
  const collectionId = catalogFilterBarCollection(bar, read);
  const collection = collectionId ? read(collectionId) : undefined;
  if (collection?.kind !== "collection") return [];
  const list = (key: string): string[] => {
    const value = setValue(bar, key);
    return Array.isArray(value) ? (value as string[]) : [];
  };
  const order = list("fieldOrder");
  const hidden = new Set(list("hiddenFields"));
  const turnedOn = new Set(list("shownFields"));
  const at = (id: string) => {
    const index = order.indexOf(id);
    return index === -1 ? order.length : index;
  };
  return collection.schema
    .flatMap((field) => (field.id ? [{ ...field, id: field.id }] : []))
    .map((field, index) => ({ field, index }))
    .sort((a, b) => at(a.field.id) - at(b.field.id) || a.index - b.index)
    .map(({ field }) => ({
      id: field.id,
      key: field.key,
      label: field.label ?? field.key,
      ...(field.type ? { type: field.type } : {}),
      ...(fieldReferenceOf(field)
        ? { reference: fieldReferenceOf(field)! }
        : {}),
      candidate: fieldVisibilityOf(field).filterable,
      hidden:
        hidden.has(field.id) ||
        (!fieldVisibilityOf(field).filterable && !turnedOn.has(field.id)),
    }));
}
