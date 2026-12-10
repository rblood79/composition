/**
 * ADR-338 — the collections a document's reference fields point at, as fields only (no rows): what a
 * panel lists and what a Canvas sample names. The rows' own reading is `viewRunReferences`.
 */
import type { ReferenceTargets } from "../../collections/referenceCells";
import { viewRunSchema } from "../../collections/view/evaluate";
import type { CatalogReader } from "../document/types";

export const catalogReferenceTargets =
  (reader: Pick<CatalogReader, "getEntry">): ReferenceTargets =>
  (collectionId) => {
    const entry = reader.getEntry(`data:collection:${collectionId}` as never);
    return entry?.kind === "collection"
      ? { rows: [], schema: viewRunSchema(entry.schema) }
      : undefined;
  };
