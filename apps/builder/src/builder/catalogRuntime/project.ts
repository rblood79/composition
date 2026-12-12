import { LIBRARY_CONTRACT_VERSION } from "../../../../../packages/shared/src/catalog/document/types";
import type {
  CatalogDocument,
  CatalogLibrary,
  EntryId,
  NodeEntry,
  NodeId,
  PageEntry,
  ProjectEntry,
  ThemeEntry,
  ThemePreset,
} from "../../../../../packages/shared/src/catalog/document/types";
import { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import { newCatalogEntryId } from "../../../../../packages/shared/src/catalog/document/entryId";
import { CatalogStorage } from "./storage";
import { BODY_DEFINITION } from "../../../../../packages/shared/src/domain/predicates";

const PROJECT_PREFIX = "project:project:";

/** The Builder route segment of a project (`/builder/<segment>`). */
export function catalogRouteIdOf(projectId: EntryId<"project">): string {
  return projectId.slice(PROJECT_PREFIX.length);
}
/** The project id a Builder route segment opens; undefined for a segment no project id has. */
export function catalogProjectIdOf(
  routeId: string,
): EntryId<"project"> | undefined {
  return /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(routeId)
    ? (`${PROJECT_PREFIX}${routeId}` as EntryId<"project">)
    : undefined;
}
/** A new, unused project id. */
export function newCatalogProjectId(): EntryId<"project"> {
  return `${PROJECT_PREFIX}${crypto.randomUUID()}` as EntryId<"project">;
}

/**
 * ADR-344 Phase 4 — the preset of the Default theme a new project starts with: the Themes panel's
 * default (Blue · Neutral · md · light, `CATALOG_DEFAULT_THEME_PRESET`) on the `adaptive-v1` color
 * model. Written out here so the Dashboard's creation path does not load the theme runtime; a test
 * holds the two equal.
 */
export const NEW_PROJECT_THEME_PRESET: ThemePreset = {
  tint: "blue",
  neutral: "neutral",
  radius: "md",
  darkMode: "light",
  colorModel: "adaptive-v1",
};

/**
 * ADR-248 §4.2 new-project path: a project always starts in the new namespace and format. No
 * old store is read and no old document is converted. Its page has one root, the page body (the
 * page frame the Canvas draws on the page grid).
 */
export function newCatalogProjectDocument(options: {
  projectId: EntryId<"project">;
  name: string;
  /** The Default theme's id (a test pins it; default: a new random id). */
  themeId?: EntryId<"theme">;
}): CatalogDocument {
  const pageId = "project:page:home" as EntryId<"page">;
  const bodyId = "project:node:home-body" as NodeId;
  const body: NodeEntry = {
    kind: "node",
    id: bodyId,
    definitionId: BODY_DEFINITION,
    name: "Body",
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  // ADR-344: a new project starts with a real Default theme on the `adaptive-v1` color model (not
  // a History edit — revision 0). A project without themes (an older document) keeps ADR-302.
  const theme: ThemeEntry = {
    kind: "theme",
    id: options.themeId ?? newCatalogEntryId("theme"),
    name: "Default",
    tokenIds: [],
    preset: { ...NEW_PROJECT_THEME_PRESET },
  };
  const project: ProjectEntry = {
    kind: "project",
    id: options.projectId,
    name: options.name,
    pageIds: [pageId],
    definitionIds: [],
    overrideIds: [],
    themeIds: [theme.id],
    activeThemeId: theme.id,
    tokenIds: [],
    stateVariableIds: [],
    interactionIds: [],
    assetIds: [],
  };
  const page: PageEntry = {
    kind: "page",
    id: pageId,
    route: "/",
    name: "Home",
    children: [bodyId],
  };
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: options.projectId,
    rootId: options.projectId,
    entries: {
      [project.id]: project,
      [theme.id]: theme,
      [page.id]: page,
      [body.id]: body,
    },
  };
}

/** Create and store a new project; returns its graph at revision 0. */
export async function createCatalogProject(
  storage: CatalogStorage,
  library: CatalogLibrary,
  options: { projectId: EntryId<"project">; name: string },
): Promise<CatalogGraph> {
  const document = newCatalogProjectDocument(options);
  await storage.create(document, library);
  return new CatalogGraph(document, library);
}
