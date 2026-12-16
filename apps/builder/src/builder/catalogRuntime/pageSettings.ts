import {
  applyLayout,
  layoutContentSlotPath,
  moveNodes,
  catalogHomePageId,
  updatePage,
  updatePageRoutes,
} from "../../../../../packages/shared/src/catalog/commands";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import { generateSlugFromTitle } from "../../utils/slugValidator";
import { catalogParentOfNode } from "./insertParent";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  EditTarget,
  EntryId,
  InstanceAddress,
  NodeId,
  PageEntry,
  TemplateId,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  BODY_DEFINITION,
  isLayoutDefinition,
} from "../../../../../packages/shared/src/domain/predicates";

/** The graph reads the page settings need (`CatalogGraph` is one). */
export interface CatalogPageReader extends CatalogReader {
  ownerOf(id: string): string | undefined;
}

/** The old nested-route limit: a page sits at most this many levels deep. */
export const CATALOG_MAX_PAGE_DEPTH = 5;

/**
 * The page a node's page settings edit: a page root (the body, or the layout instance a layout
 * makes of it) or the body inside a layout's slot. Other nodes have none.
 */
export function catalogSettingsPage(
  graph: CatalogPageReader,
  nodeId: NodeId,
): EntryId<"page"> | undefined {
  const node = graph.getEntry(nodeId);
  if (node?.kind !== "node") return undefined;
  const owner = graph.ownerOf(nodeId);
  if (owner && graph.getEntry(owner)?.kind === "page")
    return owner as EntryId<"page">;
  if (node.definitionId !== BODY_DEFINITION) return undefined;
  for (let id = owner; id; id = graph.ownerOf(id))
    if (graph.getEntry(id)?.kind === "page") return id as EntryId<"page">;
  return undefined;
}

/** The project's reusable page layouts (definitions with `usage: "layout"`). */
export function catalogPageLayouts(
  graph: CatalogReader,
): { id: EntryId<"definition">; name: string }[] {
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") return [];
  return project.definitionIds.flatMap((id) => {
    const definition = graph.getEntry(id);
    return isLayoutDefinition(definition)
      ? [{ id, name: definition.name }]
      : [];
  });
}

/** The layout a page uses: its one root is an instance of a layout definition. */
export function catalogPageLayoutId(
  graph: CatalogReader,
  pageId: EntryId<"page">,
): EntryId<"definition"> | undefined {
  const page = graph.getEntry(pageId);
  if (page?.kind !== "page" || page.children.length !== 1) return undefined;
  const root = graph.getEntry(page.children[0]);
  if (root?.kind !== "node") return undefined;
  const definition = graph.getEntry(root.definitionId);
  return isLayoutDefinition(definition) ? definition.id : undefined;
}

/**
 * Where a page's content goes when nothing chosen holds it (a palette insert or a paste without a
 * selection, an AI add): the page body, or — a layout applied (the body is its instance) — the
 * slot the body's content fills (else the layout's content slot).
 */
export function catalogPageContentTarget(
  graph: CatalogReader,
  bodyId: NodeId,
): EditTarget | undefined {
  const body = graph.getEntry(bodyId);
  if (body?.kind !== "node") return undefined;
  const definition = graph.getEntry(body.definitionId);
  if (!isLayoutDefinition(definition)) return { kind: "node", id: bodyId };
  const fill = body.descendantOverrides.find(
    (item) => item.kind === "fillSlot",
  );
  const templatePath =
    fill?.kind === "fillSlot"
      ? fill.address.templatePath
      : layoutContentSlotPath(graph, definition.id);
  return templatePath
    ? {
        kind: "descendant",
        ownerId: bodyId,
        address: { instances: [bodyId], templatePath },
      }
    : undefined;
}

/** A declared slot of a page's layout: its template path (`applyLayout`'s `slotPath`) and name. */
export interface CatalogPageLayoutSlot {
  path: readonly TemplateId[];
  name: string;
}

/**
 * The slots of the layout a page uses (template order) and the one its content fills (4e-6-37 —
 * the old page's slot choice): `undefined` without a layout.
 */
export function catalogPageLayoutSlots(
  graph: CatalogReader,
  pageId: EntryId<"page">,
): { slots: CatalogPageLayoutSlot[]; current: string | undefined } | undefined {
  const definitionId = catalogPageLayoutId(graph, pageId);
  const definition = definitionId ? graph.getEntry(definitionId) : undefined;
  if (definition?.kind !== "definition" || !definition.templateRootId)
    return undefined;
  const slots: CatalogPageLayoutSlot[] = [];
  // A slot inside a slot is named by its path (`main ▸ section`).
  const visit = (path: readonly TemplateId[], names: readonly string[]) => {
    const node = graph.getEntry(path[path.length - 1] as NodeId);
    if (node?.kind !== "node") return;
    const chain = node.slot ? [...names, node.slot.name] : names;
    if (node.slot) slots.push({ path, name: chain.join(" ▸ ") });
    for (const child of node.children)
      visit([...path, child as unknown as TemplateId], chain);
  };
  visit([definition.templateRootId as TemplateId], []);
  const page = graph.getEntry(pageId) as PageEntry;
  const instance = graph.getEntry(page.children[0]);
  const fill =
    instance?.kind === "node"
      ? instance.descendantOverrides.find((item) => item.kind === "fillSlot")
      : undefined;
  return {
    slots,
    // The slot the content fills, else the one it would (the layout's content slot).
    current:
      fill?.kind === "fillSlot"
        ? fill.address.templatePath.join()
        : layoutContentSlotPath(graph, definition.id)?.join(),
  };
}

/**
 * "Move to slot ▸" (the old per-element Target Slot, as a move): the slots of the layout the nodes'
 * page uses, each with the command that moves the nodes to its end (one step). The slot holding
 * all of them now is left out; empty when the nodes are not on one page with a layout.
 */
export function catalogMoveToSlotItems(
  graph: CatalogPageReader,
  ids: readonly NodeId[],
  newId: NewId,
): { name: string; path: string; command: CatalogCommand }[] {
  const pageOf = (id: string) => {
    for (let at = graph.ownerOf(id); at; at = graph.ownerOf(at))
      if (graph.getEntry(at)?.kind === "page") return at as EntryId<"page">;
    return undefined;
  };
  const pageId = ids.length ? pageOf(ids[0]) : undefined;
  if (!pageId || ids.some((id) => pageOf(id) !== pageId)) return [];
  const layout = catalogPageLayoutSlots(graph, pageId);
  const body = (graph.getEntry(pageId) as PageEntry).children[0];
  if (!layout || !body || ids.includes(body)) return [];
  // The slot a node is in: the layout instance's slot that holds it or an ancestor of it.
  const slotOf = (id: NodeId) => {
    for (let at: NodeId | undefined = id, hops = 0; at && hops < 64; hops++) {
      const parent = catalogParentOfNode(graph, at);
      if (parent?.kind === "descendant" && parent.ownerId === body)
        return parent.address.templatePath.join();
      at = parent?.kind === "node" ? parent.id : undefined;
    }
    return undefined;
  };
  const current = ids.map(slotOf);
  return layout.slots.flatMap((slot) => {
    const path = slot.path.join();
    if (current.every((at) => at === path)) return [];
    const address = {
      instances: [body],
      templatePath: slot.path,
    } as unknown as InstanceAddress;
    return [
      {
        name: slot.name,
        path,
        command: moveNodes({
          ids,
          parent: { kind: "descendant", ownerId: body, address },
          newId,
          label: "Move to slot",
        }),
      },
    ];
  });
}

function depthOf(
  byId: ReadonlyMap<string, PageEntry>,
  page: PageEntry,
): number {
  let depth = 0;
  for (
    let parent = page.parentId && byId.get(page.parentId);
    parent && depth <= byId.size;
    parent = parent.parentId && byId.get(parent.parentId)
  )
    depth++;
  return depth;
}

/**
 * Pages a page can nest under: not itself, not one of its descendants, and not so deep that the
 * page would pass the nesting limit. Each with its depth (the list indents by it).
 */
export function catalogParentPageOptions(
  pages: readonly PageEntry[],
  pageId: EntryId<"page">,
): { page: PageEntry; depth: number }[] {
  const byId = new Map(pages.map((page) => [page.id, page]));
  const descendant = (page: PageEntry): boolean => {
    for (
      let cursor: PageEntry | undefined = page, hops = 0;
      cursor && hops <= pages.length;
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined, hops++
    )
      if (cursor.id === pageId) return true;
    return false;
  };
  // (Home is the pages' root — it nests under none.)
  if (catalogIsHomePage(pages, pageId)) return [];
  return pages.flatMap((page) => {
    if (descendant(page)) return [];
    const depth = depthOf(byId, page);
    return depth + 1 < CATALOG_MAX_PAGE_DEPTH ? [{ page, depth }] : [];
  });
}

export type CatalogRouteRefusal =
  | "ROUTE_EMPTY"
  | "ROUTE_CHARACTERS"
  | "ROUTE_SLASHES"
  | "ROUTE_TAKEN"
  | "ROUTE_HOME";

/** Whether `pageId` is the project's Home page (`catalogHomePageId` — `pages` in project order). */
export function catalogIsHomePage(
  pages: readonly PageEntry[],
  pageId: EntryId<"page">,
): boolean {
  return catalogHomePageId(pages.map((page) => page.id)) === pageId;
}

/**
 * A route edit as one command, or why it is refused: a route starts with `/`, each segment is
 * letters, digits and hyphens or a `:name` param (`/detail/:id` — what the Preview router matches,
 * `{{ params.id }}`), single slashes, no slash at the end (except `/`) and no other page has it.
 * Home's route is `/` (an old document's Home elsewhere can only come back to it).
 */
export function catalogPageRouteEdit(
  pages: readonly PageEntry[],
  pageId: EntryId<"page">,
  raw: string,
): { command: CatalogCommand } | { refused: CatalogRouteRefusal } {
  const text = raw.trim();
  if (!text) return { refused: "ROUTE_EMPTY" };
  const route = text.startsWith("/") ? text : `/${text}`;
  if (
    !route
      .split("/")
      .every(
        (segment) =>
          segment === "" ||
          /^[a-z0-9-]+$/i.test(segment) ||
          /^:[A-Za-z_][A-Za-z0-9_]*$/.test(segment),
      )
  )
    return { refused: "ROUTE_CHARACTERS" };
  if (/\/\//.test(route) || (route.length > 1 && route.endsWith("/")))
    return { refused: "ROUTE_SLASHES" };
  if (pages.some((page) => page.id !== pageId && page.route === route))
    return { refused: "ROUTE_TAKEN" };
  if (route !== "/" && catalogIsHomePage(pages, pageId))
    return { refused: "ROUTE_HOME" };
  return {
    command: updatePage({ id: pageId, fields: { route }, label: "Page route" }),
  };
}

/**
 * The route the page's name gives (the old Slug field's "Generate from Title"): its parent's
 * route, then the name as a slug — empty when the name has no Latin letters or digits.
 */
export function catalogGeneratedRoute(
  pages: readonly PageEntry[],
  pageId: EntryId<"page">,
): string {
  const page = pages.find((entry) => entry.id === pageId);
  const slug = generateSlugFromTitle(page?.name);
  if (!slug) return "";
  const parent = page?.parentId
    ? pages.find((entry) => entry.id === page.parentId)
    : undefined;
  return `${parent && parent.route !== "/" ? parent.route : ""}/${slug}`;
}

/** The resolved route over a route table (`catalogResolvedRoute` · a follow edit in progress). */
function resolvedRouteIn(
  page: PageEntry | undefined,
  routes: ReadonlyMap<string, string>,
): string | undefined {
  const route = page && routes.get(page.id);
  if (!page || !route || route === "/") return undefined;
  const parent = page.parentId ? routes.get(page.parentId) : undefined;
  return `${parent && parent !== "/" ? parent : ""}/${route.split("/").at(-1)}`;
}

/**
 * The route a page has under its parent (the old Slug field's "Resolved URL"): the parent's route,
 * then the page's own last segment. `undefined` for the root route `/`, which follows nothing.
 */
export function catalogResolvedRoute(
  pages: readonly PageEntry[],
  pageId: EntryId<"page">,
): string | undefined {
  return resolvedRouteIn(
    pages.find((page) => page.id === pageId),
    new Map(pages.map((page) => [page.id, page.route])),
  );
}

/**
 * Bring pages' routes in line with their parents as one command (one step): each page gets its
 * resolved route, and its descendants whose routes sit under its old route move along (the old
 * derived URL followed a parent). Refused when a new route is another page's; `undefined` when
 * every route already follows.
 */
export function catalogRouteFollowEdit(
  pages: readonly PageEntry[],
  pageIds: readonly EntryId<"page">[],
): { command: CatalogCommand } | { refused: "ROUTE_TAKEN" } | undefined {
  if (!pageIds.length) return undefined;
  const byId = new Map<EntryId<"page">, PageEntry>();
  const routes = new Map<EntryId<"page">, string>();
  const children = new Map<EntryId<"page">, EntryId<"page">[]>();
  for (const page of pages) {
    byId.set(page.id, page);
    routes.set(page.id, page.route);
    if (page.parentId) {
      const siblings = children.get(page.parentId);
      if (siblings) siblings.push(page.id);
      else children.set(page.parentId, [page.id]);
    }
  }
  const changed = new Map<EntryId<"page">, string>();
  for (const pageId of pageIds) {
    const from = routes.get(pageId);
    const to = resolvedRouteIn(byId.get(pageId), routes);
    if (!from || !to || to === from) continue;
    const prefix = from + "/";
    const pending = [pageId];
    for (let index = 0; index < pending.length; index++) {
      const id = pending[index]!;
      // A custom route can still have descendants that follow the original prefix.
      const nested = children.get(id);
      if (nested)
        for (const child of nested) {
          // Single-parent tree. A cycle reachable from this root must include it.
          if (child !== pageId) pending.push(child);
        }
      const route = routes.get(id)!;
      if (id !== pageId && !route.startsWith(prefix)) continue;
      const next = to + route.slice(from.length);
      routes.set(id, next);
      changed.set(id, next);
    }
  }
  if (!changed.size) return undefined;
  // Check the final route table once, including conflicts between two moved pages.
  const destinations = new Set(changed.values());
  if (
    destinations.size !== changed.size ||
    pages.some((page) => !changed.has(page.id) && destinations.has(page.route))
  )
    return { refused: "ROUTE_TAKEN" };
  return { command: updatePageRoutes(changed) };
}

/**
 * ADR-248 Phase 4e-4: the page section's commands — each one history step. Removing a layout
 * puts the page's content back on the page; a parent is a route hierarchy only.
 */
export const catalogPageCommands = {
  parent: (
    pageId: EntryId<"page">,
    parentId: EntryId<"page"> | undefined,
  ): CatalogCommand =>
    updatePage({
      id: pageId,
      fields: { parentId },
      label: "Parent page",
    }),
  layout: (
    pageId: EntryId<"page">,
    definitionId: EntryId<"definition"> | undefined,
    newId: NewId,
    slotPath?: readonly TemplateId[],
  ): CatalogCommand =>
    applyLayout({
      pageId,
      definitionId,
      newId,
      ...(slotPath ? { slotPath, label: "Layout slot" } : {}),
    }),
};
