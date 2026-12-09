import { getReusableOriginId } from "../../../../../packages/shared/src/catalog/componentCatalog";
import { catalogTypeDefinitionId } from "../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CatalogLibrary,
  LibraryDefinitionId,
} from "../../../../../packages/shared/src/catalog/document/types";

/**
 * The library definition a palette type creates: its reusable origin when the catalog has one (the
 * old palette made every such item an instance of that origin, ADR-228), else the type's
 * definition.
 */
/**
 * Part types whose new node is an original's instance though they are no palette reusable: S2
 * TableView's data cell is `Cell > Text{children}` (S2 `cellContent` span — 2026-11-19).
 */
const PART_ORIGINS: Readonly<Record<string, string>> = {
  Cell: "component-table-cell",
};

export function catalogPaletteDefinitionId(
  library: CatalogLibrary,
  type: string,
): LibraryDefinitionId {
  const reusableId = getReusableOriginId(type) ?? PART_ORIGINS[type];
  const origin = reusableId && `lib:definition:origin-${reusableId}`;
  return origin && library.definitions.has(origin as LibraryDefinitionId)
    ? (origin as LibraryDefinitionId)
    : catalogTypeDefinitionId(type);
}
