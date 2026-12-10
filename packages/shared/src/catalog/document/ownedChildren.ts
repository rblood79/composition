/** The nodes an entry owns — a leaf module so a document reader needs no graph import. */
import type { CatalogEntry, NodeId } from "./types";

export function ownedChildren(entry: CatalogEntry): NodeId[] {
  if (entry.kind === "page") return [...entry.children];
  // A definition owns its template root (ADR-279 — a component's origin lives on the Local page);
  // an unlocked library origin's override owns its template copy (ADR-282).
  if (entry.kind === "definition" || entry.kind === "definitionOverride")
    return entry.templateRootId ? [entry.templateRootId] : [];
  if (entry.kind !== "node") return [];
  const ids = [...entry.children];
  for (const override of entry.descendantOverrides) {
    if (override.kind === "replace") ids.push(override.replacementId);
    if (override.kind === "fillSlot") ids.push(...override.childIds);
  }
  return ids;
}
