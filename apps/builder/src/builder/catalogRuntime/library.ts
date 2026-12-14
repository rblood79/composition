import { prepareDesignSystemLibrary } from "../../../../../packages/shared/src/catalog/designSystem/library";
import type { CatalogLibrary } from "../../../../../packages/shared/src/catalog/document/types";

/**
 * ADR-248 Phase 4e: the library the Builder opens projects against — the code catalog (read-only,
 * built once per session). ADR-345: it is the default design system set's prepared library; another
 * set's library is prepared with that set (`designSystem.ts`) before a theme names it.
 */
export function loadCatalogProductLibrary(): Promise<CatalogLibrary> {
  return prepareDesignSystemLibrary();
}
