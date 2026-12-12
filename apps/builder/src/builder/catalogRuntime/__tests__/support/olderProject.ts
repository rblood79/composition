import type {
  CatalogDocument,
  ProjectEntry,
} from "../../../../../../../packages/shared/src/catalog/document/types";

/**
 * An older project: no theme entry (ADR-302 — the virtual default theme). ADR-344 Phase 4 — a new
 * project starts with a real Default theme, so the tests of the older shape build it by hand from
 * a created document; no creation function makes it any more.
 */
export function withoutThemes(document: CatalogDocument): CatalogDocument {
  const project = document.entries[document.projectId] as ProjectEntry;
  const { activeThemeId: _active, ...rest } = project;
  const entries = {
    ...document.entries,
    [project.id]: { ...rest, themeIds: [] },
  };
  for (const id of project.themeIds) delete entries[id];
  return { ...document, entries } as CatalogDocument;
}
