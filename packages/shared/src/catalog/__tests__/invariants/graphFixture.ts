import { createG1Fixture } from "../../document/fixture";
import { CatalogGraph } from "../../document/graph";
import type {
  CatalogDocument,
  CatalogEntry,
  NodeEntry,
  NodeId,
} from "../../document/types";

/**
 * Two pages, nested frames, a project composite (`tile`) with a template and a patched instance,
 * two library composite instances (`card`), a token, theme, state variable and an interaction —
 * the same shape as `transactions/__tests__/transactionImpact.test.ts`, so every index kind
 * (owner · definition · template · token · ref) has edges for the searches to disturb.
 */
export const node = (
  id: string,
  definitionId: NodeEntry["definitionId"],
  children: string[] = [],
  patch: Partial<NodeEntry> = {},
): NodeEntry => ({
  kind: "node",
  id: `project:node:${id}` as NodeId,
  definitionId,
  children: children.map((child) => `project:node:${child}` as NodeId),
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
  ...patch,
});

export function invariantDocument(): CatalogDocument {
  const { document } = createG1Fixture();
  const nodes: NodeEntry[] = [
    node("frameA", "lib:definition:box", ["leafA1", "leafA2"]),
    node("leafA1", "lib:definition:text"),
    node("leafA2", "lib:definition:box", ["leafA3"]),
    node("leafA3", "lib:definition:text"),
    node("tileA", "project:definition:tile"),
    node("frameB", "lib:definition:box", ["leafB1", "tileB"]),
    node("leafB1", "lib:definition:text"),
    node("tileB", "project:definition:tile", [], {
      descendantOverrides: [
        {
          kind: "patch",
          address: {
            instances: ["project:node:tileB"],
            templatePath: ["project:node:tileRoot", "project:node:tileText"],
          },
          props: { children: { kind: "set", value: "patched" } },
        },
      ],
    }),
    node("tileRoot", "lib:definition:box", ["tileText"]),
    node("tileText", "lib:definition:text"),
  ];
  const project = document.entries["project:project:g1"] as Extract<
    CatalogEntry,
    { kind: "project" }
  >;
  const entries: Record<string, CatalogEntry> = {
    ...document.entries,
    "project:project:g1": {
      ...project,
      pageIds: ["project:page:main", "project:page:second"],
      definitionIds: ["project:definition:tile"],
      themeIds: ["project:theme:brand"],
      tokenIds: ["project:token:brand"],
      stateVariableIds: ["project:stateVariable:open"],
      interactionIds: ["project:interaction:go"],
    },
    "project:page:main": {
      kind: "page",
      id: "project:page:main",
      name: "Main",
      route: "/",
      children: [
        "project:node:cardA",
        "project:node:cardB",
        "project:node:frameA",
        "project:node:tileA",
      ],
    },
    "project:page:second": {
      kind: "page",
      id: "project:page:second",
      name: "Second",
      route: "/second",
      children: ["project:node:frameB"],
    },
    "project:definition:tile": {
      kind: "definition",
      id: "project:definition:tile",
      name: "Tile",
      mode: "composite",
      templateRootId: "project:node:tileRoot",
      accepts: {},
      defaults: {},
      visual: {},
      stateRules: {},
    },
    "project:token:brand": {
      kind: "token",
      id: "project:token:brand",
      name: "brand",
      tokenType: "color",
      value: "#ff0000",
      source: "user-defined",
    },
    "project:theme:brand": {
      kind: "theme",
      id: "project:theme:brand",
      name: "Brand",
      tokenIds: ["project:token:brand"],
      preset: {
        tint: "blue",
        neutral: "gray",
        radius: "md",
        darkMode: "light",
      },
    } as CatalogEntry,
    "project:stateVariable:open": {
      kind: "stateVariable",
      id: "project:stateVariable:open",
      ownerId: "project:node:frameA",
      name: "open",
      valueType: "boolean",
      defaultValue: false,
    },
    "project:interaction:go": {
      kind: "interaction",
      id: "project:interaction:go",
      ownerId: "project:node:leafA1",
      trigger: "press",
      actions: [
        {
          opcode: "capability",
          target: { nodeId: "project:node:leafB1" },
          capabilityId: "selectItem",
        },
      ],
    } as CatalogEntry,
  };
  for (const item of nodes) entries[item.id] = item;
  return { ...document, entries };
}

export const invariantLibrary = () => createG1Fixture().library;

export const freshGraph = () =>
  new CatalogGraph(invariantDocument(), invariantLibrary());

/** Deterministic JSON (sorted keys) — structural equality of documents. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, (item as Record<string, unknown>)[key]]),
        )
      : item,
  );
}

/** The document without its revision. */
export const documentState = (graph: CatalogGraph) =>
  canonical(graph.exportDocument().entries);

/**
 * Every reverse index the graph keeps incrementally, read for every id the document mentions —
 * compared with the same reads of a graph built from scratch.
 */
export function indexState(graph: CatalogGraph): string {
  const ids = new Set<string>();
  const document = graph.exportDocument();
  JSON.stringify(document.entries, (_key, item) => {
    if (typeof item === "string" && /^(project|lib):/.test(item)) ids.add(item);
    return item;
  });
  const sorted = (set: ReadonlySet<string>) => [...set].sort();
  const indexes = graph.indexes;
  const flat = (map: ReadonlyMap<string, ReadonlySet<string>>) =>
    Object.fromEntries(
      [...map]
        .filter(([, set]) => set.size)
        .map(([key, set]) => [key, sorted(set)])
        .sort(([a], [b]) => (a! < b! ? -1 : 1)),
    );
  return canonical({
    definitionToInstances: flat(indexes.definitionToInstances),
    ownerToChildren: flat(indexes.ownerToChildren),
    childToOwner: Object.fromEntries([...indexes.childToOwner].sort()),
    tokenToConsumers: flat(indexes.tokenToConsumers),
    collectionToBindings: flat(indexes.collectionToBindings),
    reads: [...ids].sort().map((id) => ({
      id,
      owner: graph.ownerOf(id),
      referrers: sorted(graph.referrersOf(id)),
      instances: sorted(graph.instancesOf(id)),
      templateOf: graph.definitionOfTemplateRoot(id),
      bindings: sorted(graph.bindingsOf(id)),
      override: graph.getDefinitionOverride(id as never)?.id ?? null,
    })),
  });
}
