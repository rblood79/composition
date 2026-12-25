/**
 * ADR-353 Phase 2 — which DOM families a library definition's records look up: the delegated · DOM
 * binding of its `bindingId`, the RAC component · internal renderer its rule's binding names, the RAC
 * slot context its type consumes, and the parts the core reads for its type (`CATALOG_DOM_FAMILY_TYPES`).
 *
 * The build's dependency table carries the answer per definition (`buildDependencyTable` → `dom`), so a
 * document's families are the union over its scope — computed from the file, before anything is drawn.
 */
import { getPrimitiveBinding } from "../bindings";
import type { LibraryDefinition } from "../document/types";
import { CATALOG_RAC_SLOT_CONSUMERS } from "../racSlotContract";
import {
  CATALOG_DOM_FAMILY_TYPES,
  catalogDomFamilyOfKey,
  type CatalogDomFamilyName,
} from "./domFamilies";

const familiesOfType = new Map<string, CatalogDomFamilyName[]>();
for (const [family, types] of Object.entries(CATALOG_DOM_FAMILY_TYPES) as [
  CatalogDomFamilyName,
  readonly string[],
][])
  for (const type of types) {
    if (!familiesOfType.has(type)) familiesOfType.set(type, []);
    familiesOfType.get(type)!.push(family);
  }

/** The DOM families of one definition (sorted · none for a type the core draws by itself). */
export function catalogDomFamiliesOfDefinition(
  definition: Pick<LibraryDefinition, "name" | "bindingId" | "ruleId">,
): CatalogDomFamilyName[] {
  const out = new Set<CatalogDomFamilyName>();
  const add = (family: CatalogDomFamilyName | undefined) => {
    if (family) out.add(family);
  };
  if (definition.bindingId) {
    add(catalogDomFamilyOfKey("delegated", definition.bindingId));
    add(catalogDomFamilyOfKey("bindings", definition.bindingId));
  }
  for (const type of new Set([definition.ruleId, definition.name])) {
    if (!type) continue;
    const source = getPrimitiveBinding(type)?.source;
    if (source?.kind === "rac")
      add(catalogDomFamilyOfKey("rac", source.component));
    if (source?.kind === "internal")
      add(catalogDomFamilyOfKey("internal", source.renderer));
    const context = (
      CATALOG_RAC_SLOT_CONSUMERS as Readonly<Record<string, string>>
    )[type];
    if (context) add(catalogDomFamilyOfKey("slotContexts", context));
    for (const family of familiesOfType.get(type) ?? []) add(family);
  }
  return [...out].sort();
}
