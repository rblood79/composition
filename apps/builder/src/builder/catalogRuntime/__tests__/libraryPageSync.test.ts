/**
 * User 2026-10-31 「toast 컴퍼넌트 origin 이 library 에 없다」 — the Library page is stored the first
 * time it opens (ADR-282 Phase 3), so an origin that joined the palette later (Toast — 295 후속 C9)
 * never got a card there. The stored Library page records the origins it has given a card
 * (`PageEntry.originIds`): an origin not listed gets its card on open, in Library order, with no
 * history entry; a card the user deleted is not given again (user 2026-10-31 「Library 에서 지운
 * 카드는 다시 넣지 마라」); a page stored before the list gives every missing card once.
 */
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { removeTargets } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
  PageEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogOperation } from "../../../../../../packages/shared/src/catalog/transactions/transaction";
import {
  LIBRARY_CARD_AREA,
  placeCards,
  catalogComponentPageId,
  catalogComponentsPageCards,
} from "../componentsPage";
import {
  COMPONENTS_VIEW,
  componentPageNodeId,
  ORIGIN_VIEW_NODE,
  originCardId,
  originInstanceId,
  originSampleId,
} from "../originView";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const LIBRARY_PAGE = catalogComponentPageId(COMPONENTS_VIEW);

/** A project whose Library page is stored (opened once), then closed. */
async function stored() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:library-sync" as const,
        name: "Library sync",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `library-sync-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const graph = workspace.runtime.graph;
  const origin = (type: string) =>
    catalogPaletteDefinitionId(library, type) as LibraryDefinitionId;
  workspace.showDefinition(COMPONENTS_VIEW);
  workspace.showDefinition(undefined);
  const toastCard = componentPageNodeId(originCardId(origin("Toast")));
  const alertCard = componentPageNodeId(originCardId(origin("InlineAlert")));
  const body = () => {
    const entry = graph.storedEntry(ORIGIN_VIEW_NODE);
    return entry?.kind === "node" ? entry.children : [];
  };
  const page = () => graph.storedEntry(LIBRARY_PAGE) as PageEntry;
  const subtree = (id: string): string[] => {
    const entry = graph.storedEntry(id);
    return entry?.kind === "node"
      ? [id, ...entry.children.flatMap(subtree)]
      : [id];
  };
  /** The page as one stored before Toast joined: no Toast card, `originIds` as given. */
  const withoutToast = (originIds: readonly string[] | undefined) => {
    const removed = subtree(toastCard);
    const { originIds: _, ...rest } = page();
    workspace.runtime.load("Old page", [
      ...removed.map((id): CatalogOperation => ({
        kind: "remove",
        id: id as NodeId,
      })),
      {
        kind: "put",
        entry: {
          ...graph.storedEntry(ORIGIN_VIEW_NODE)!,
          children: body().filter((id) => id !== toastCard),
        } as never,
      },
      {
        kind: "put",
        entry: (originIds ? { ...rest, originIds } : rest) as never,
      },
    ]);
    expect(graph.storedEntry(toastCard)).toBeUndefined();
    return removed;
  };
  const toastBack = (removed: string[]) => {
    expect(body()[body().indexOf(alertCard) + 1]).toBe(toastCard);
    // The same card as a fresh page stores: every node back, the ◆ holder pointing at the origin.
    expect(subtree(toastCard).sort()).toEqual([...removed].sort());
    expect(
      subtree(toastCard).some((id) => {
        const entry = graph.storedEntry(id);
        return entry?.kind === "node" && entry.originOf === origin("Toast");
      }),
    ).toBe(true);
  };
  return {
    workspace,
    graph,
    origin,
    toastCard,
    alertCard,
    body,
    page,
    withoutToast,
    toastBack,
  };
}

// ADR-306 — the Library page stores its Chart type cards once the families are loaded.
beforeAll(preloadChartFamilies);

describe("stored Library page follows the built-in origins", () => {
  it("adds the selected toggle once to a saved single-control stage and respects later deletion", async () => {
    const { workspace, graph, origin } = await stored();
    const checkbox = origin("Checkbox");
    const id = componentPageNodeId(originInstanceId(checkbox, "selected"));
    const card = graph.storedEntry(
      componentPageNodeId(originCardId(checkbox)),
    ) as NodeEntry;
    const stage = () => graph.storedEntry(card.children[1]!) as NodeEntry;
    expect(stage().children).toEqual([id]);
    workspace.runtime.load("Previous single toggle", [
      { kind: "remove", id },
      {
        kind: "put",
        entry: {
          ...stage(),
          children: [],
          layout: {
            ...stage().layout,
            flexDirection: { kind: "set", value: "row" },
          },
        },
      },
    ]);
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(stage().children).toEqual([id]);
    expect(stage().layout?.flexDirection).toEqual({
      kind: "set",
      value: "column",
    });
    expect(workspace.itemsOfNode(id)).toHaveLength(1);
    workspace.setLibraryUnlocked(true);
    workspace.execute(removeTargets({ targets: [{ kind: "node", id }] }));
    workspace.setLibraryUnlocked(false);
    workspace.showDefinition(undefined);
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(workspace.itemsOfNode(id)).toHaveLength(0);
    workspace.dispose();
  });

  it.each(["GridList", "Menu"])(
    "hides a saved %s Item line without deleting its frame or saving the sample selection",
    async (host) => {
      const { workspace, graph, origin } = await stored();
      const group = origin(host);
      const item: LibraryDefinitionId = `lib:definition:origin-component-${host.toLowerCase()}-item-default`;
      const card = graph.storedEntry(
        componentPageNodeId(originCardId(group)),
      ) as NodeEntry;
      const line = componentPageNodeId(
        `${ORIGIN_VIEW_NODE}/origin/${group}/lines`,
      );
      const cell = componentPageNodeId(
        `${ORIGIN_VIEW_NODE}/origin/${group}/line/items/1`,
      );
      workspace.runtime.load("Earlier collection card", [
        {
          kind: "put",
          entry: {
            ...card,
            id: cell,
            name: "Item",
            children: [],
            originOf: item,
          },
        },
        {
          kind: "put",
          entry: { ...card, id: line, name: "Item", children: [cell] },
        },
        { kind: "put", entry: { ...card, children: [...card.children, line] } },
      ]);
      const before = graph.exportDocument();
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(workspace.itemsOfNode(line)).toHaveLength(0);
      expect(workspace.itemsOfNode(originSampleId(item))).toHaveLength(1);
      expect(graph.exportDocument()).toEqual(before);
      workspace.setLibraryUnlocked(true);
      const fork = graph.getDefinitionOverride(group)!;
      const copy =
        host === "Menu"
          ? fork.templateMap!["lib:template:component-menu__menu"]!
          : fork.templateRootId!;
      const template = graph.storedEntry(copy) as NodeEntry;
      expect(template.props.selectionMode).toEqual({
        kind: "set",
        value: host === "Menu" ? "{selectionMode}" : "none",
      });
      expect(template.props.selectedKeys).toBeUndefined();
      expect(workspace.itemsOfNode(line)).toHaveLength(0);
      expect(
        workspace.libraryOriginItems(
          graph.getDefinitionOverride(item)!.templateRootId!,
        ),
      ).toHaveLength(1);
      workspace.showDefinition(undefined);
      expect(graph.storedEntry(line)).toBeDefined();
      workspace.dispose();
    },
  );

  it("shows one origin on a saved page that still owns the two older cards without rewriting its frames", async () => {
    const { workspace, graph, origin, body, toastCard, page } = await stored();
    const parts = ["StepList", "Disclosure"].map(origin);
    const cards = parts.map((id) => componentPageNodeId(originCardId(id)));
    const frame = graph.storedEntry(toastCard) as NodeEntry;
    const root = graph.storedEntry(ORIGIN_VIEW_NODE) as NodeEntry;
    workspace.runtime.load("Earlier Library", [
      ...cards.map((id, i): CatalogOperation => ({
        kind: "put",
        entry: {
          ...frame,
          id,
          children: [],
          originOf: parts[i],
          name: "Custom title",
        },
      })),
      {
        kind: "put",
        entry: { ...root, children: [...root.children, ...cards] },
      },
      {
        kind: "put",
        entry: { ...page(), originIds: [...page().originIds!, ...parts] },
      },
    ]);
    const revision = graph.revision;
    for (let i = 0; i < 2; i++) {
      workspace.showDefinition(COMPONENTS_VIEW);
      for (const card of cards) {
        expect(catalogComponentsPageCards(graph)).not.toContain(card);
        expect(workspace.itemsOfNode(card)).toHaveLength(0);
        expect(body()).toContain(card);
      }
      for (const part of parts)
        expect(workspace.itemsOfNode(originSampleId(part))).toHaveLength(1);
      workspace.showDefinition(undefined);
    }
    expect(graph.revision).toBe(revision);
    workspace.dispose();
  });

  it.each([false, true])(
    "regroups a saved automatic grid once and keeps a custom layout (moved: %s)",
    async (moved) => {
      const { workspace, graph, body, page } = await stored();
      const frame = (id: NodeId) => graph.storedEntry(id) as NodeEntry;
      const original = body();
      const palette = [
        original[0]!,
        ...page().originIds!.map((id) => componentPageNodeId(originCardId(id))),
      ];
      const placements = placeCards(
        palette,
        (id) => LIBRARY_CARD_AREA[frame(id).name!]!,
        12,
      );
      const coords = (ids: readonly NodeId[]) =>
        ids.map((id) => [
          id,
          frame(id).layout?.gridColumnStart,
          frame(id).layout?.gridRowStart,
        ]);
      const grouped = coords(original);
      workspace.runtime.load("Saved automatic grid", [
        ...placements.map(({ item, column, row }, i): CatalogOperation => ({
          kind: "put",
          entry: {
            ...frame(item),
            layout: {
              ...frame(item).layout,
              gridColumnStart: { kind: "set", value: String(column + 1) },
              gridRowStart: {
                kind: "set",
                value: String(moved && i === 1 ? 80 : row + 1),
              },
            },
          },
        })),
        {
          kind: "put",
          entry: { ...frame(ORIGIN_VIEW_NODE), children: palette },
        },
      ]);
      const saved = coords(body());
      expect(saved).not.toEqual(grouped);
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(coords(body())).toEqual(moved ? saved : grouped);
      const revision = graph.revision;
      workspace.showDefinition(undefined);
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(graph.revision).toBe(revision);
      expect(workspace.history.getSnapshot().labels).toEqual([]);
      workspace.dispose();
    },
  );

  it("a new Library page records the origins it gave a card", async () => {
    const { workspace, page, origin, body, alertCard, toastCard } =
      await stored();
    expect(page().originIds).toContain(origin("Toast"));
    expect(page().originIds).toContain(origin("ColorSwatch"));
    expect(body()[body().indexOf(alertCard) + 1]).toBe(toastCard);
    workspace.dispose();
  });

  it("an origin the page has not given (Toast joined later) gets its card on open — after InlineAlert's, no history; then nothing to do", async () => {
    const { workspace, graph, origin, page, withoutToast, toastBack } =
      await stored();
    const removed = withoutToast(
      page().originIds!.filter((id) => id !== origin("Toast")),
    );
    const history = workspace.history.getSnapshot().labels;
    workspace.showDefinition(COMPONENTS_VIEW);
    toastBack(removed);
    expect(page().originIds).toContain(origin("Toast"));
    expect(workspace.history.getSnapshot().labels).toEqual(history);
    const revision = graph.revision;
    workspace.showDefinition(undefined);
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(graph.revision).toBe(revision);
    workspace.dispose();
  });

  it("a page stored before the list gives every missing card once, then records them", async () => {
    const { workspace, origin, page, withoutToast, toastBack } = await stored();
    const removed = withoutToast(undefined);
    workspace.showDefinition(COMPONENTS_VIEW);
    toastBack(removed);
    expect(page().originIds).toContain(origin("Toast"));
    workspace.dispose();
  });

  it("a card the user deleted is not given again", async () => {
    const { workspace, graph, page, origin, toastCard } = await stored();
    workspace.showDefinition(COMPONENTS_VIEW);
    workspace.setLibraryUnlocked(true);
    workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: toastCard }] }),
    );
    workspace.setLibraryUnlocked(false);
    expect(graph.storedEntry(toastCard)).toBeUndefined();
    workspace.showDefinition(undefined);
    const revision = graph.revision;
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(graph.storedEntry(toastCard)).toBeUndefined();
    expect(graph.revision).toBe(revision);
    expect(page().originIds).toContain(origin("Toast"));
    workspace.dispose();
  });
});
