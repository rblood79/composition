/**
 * ADR-353 — what the scope tests share: a project of one node of a library definition, and its page
 * drawn by a module graph's own tools.
 */
import type { renderToStaticMarkup } from "react-dom/server";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogLibrary,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogPreviewSession } from "../../../../../packages/shared/src/catalog/runtime/catalogPreviewSession";
import type { renderCatalogDom } from "../../../../../packages/shared/src/catalog/runtime/domBinding.runtime";
import type { NullLayoutEngine } from "../../../../../packages/shared/src/catalog/runtime/nullLayoutEngine";
import type { catalogThemeState } from "../../../../../packages/shared/src/catalog/runtime/theme";

const PROJECT = "project:project:defs";

/** A project whose one page holds one node of `definitionId` (with `props` written on it). */
export function documentOf(
  definitionId: string,
  props: Readonly<Record<string, unknown>> = {},
): CatalogDocument {
  const entries = [
    {
      kind: "project",
      id: PROJECT,
      name: "Defs",
      pageIds: ["project:page:home"],
      definitionIds: [],
      overrideIds: [],
      themeIds: [],
      tokenIds: [],
      stateVariableIds: [],
      interactionIds: [],
      assetIds: [],
    },
    {
      kind: "page",
      id: "project:page:home",
      route: "/",
      name: "Home",
      children: ["project:node:body"],
    },
    {
      kind: "node",
      id: "project:node:body",
      definitionId: "lib:definition:type-body",
      children: ["project:node:one"],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    },
    {
      kind: "node",
      id: "project:node:one",
      definitionId,
      children: [],
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      ),
      visual: {},
      sizing: {},
      descendantOverrides: [],
    },
  ];
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: PROJECT,
    rootId: PROJECT,
    entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
  } as unknown as CatalogDocument;
}

export interface DrawTools {
  CatalogPreviewSession: typeof CatalogPreviewSession;
  renderCatalogDom: typeof renderCatalogDom;
  NullLayoutEngine: typeof NullLayoutEngine;
  catalogThemeState: typeof catalogThemeState;
  renderToStaticMarkup: typeof renderToStaticMarkup;
}

/** The page of `document` drawn with `library` — or why it could not be. */
export function draw(
  tools: DrawTools,
  document: CatalogDocument,
  library: CatalogLibrary,
): string {
  const session = new tools.CatalogPreviewSession(library, {
    requestSnapshot: () => {},
    engine: () => new tools.NullLayoutEngine(),
    viewport: { width: 1280, height: 800 },
    locale: "en-US",
    theme: tools.catalogThemeState,
    applyTheme: () => {},
    standalone: true,
  });
  try {
    const receipt = session.receive({
      type: "CATALOG_SNAPSHOT",
      version: 1,
      projectId: document.projectId,
      revision: document.revision,
      document,
    });
    if (receipt.kind !== "snapshot") return "refused";
    const { root, pageRecord } = session;
    if (!root || !pageRecord) return "no page";
    return tools.renderToStaticMarkup(
      tools.renderCatalogDom(root, pageRecord, { slotMode: "page" }),
    );
  } catch (error) {
    // (a part that cannot stand alone throws with the whole install too — the two are compared)
    return `threw:${error instanceof Error ? error.message : String(error)}`;
  } finally {
    session.dispose();
  }
}
