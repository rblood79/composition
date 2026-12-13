import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../document/graph";
import { buildCatalogLibrary } from "../../document/library";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogEntry,
  type CatalogFillLayer,
  type DefinitionEntry,
  type NodeEntry,
} from "../../document/types";
import {
  catalogFillTokenRef,
  catalogResolvedTokenRef,
  resolveCatalogNode,
} from "../resolver";
import { applyCatalogTransaction } from "../../transactions/transaction";

const ROOT = "project:node:root" as const;
function graphOf(
  label = "First",
  projectDefinition = false,
  tokenDefaults = false,
  authoredTokens = false,
) {
  const library = buildCatalogLibrary({
    contractVersion: LIBRARY_CONTRACT_VERSION,
    revision: label,
    bindingIds: ["frame", "rectangle"],
    actionOpCodes: [],
    triggerIds: [],
    capabilityIds: [],
    templates: [],
    tokens:
      tokenDefaults || authoredTokens
        ? [
            {
              id: "lib:token:accent",
              tokenType: "color",
              value: "#123456",
              source: "spec-token",
              ref: "{color.base}",
            },
          ]
        : [],
    definitions: [
      {
        id: "lib:definition:frame",
        name: "frame",
        mode: "native",
        bindingId: "frame",
        accepts: {},
        defaults: {},
        visual: {},
        stateRules: {},
      },
      {
        id: "lib:definition:rectangle",
        name: "Rectangle",
        mode: "primitive",
        bindingId: "rectangle",
        accepts: { children: "string" },
        defaults: { children: label },
        visual: tokenDefaults
          ? { color: { kind: "token", tokenId: "lib:token:accent" } }
          : {},
        stateRules: {},
      },
    ],
  });
  const ids = Array.from(
    { length: 120 },
    (_, i) => `project:node:child-${i}` as const,
  );
  const node = (
    id: NodeEntry["id"],
    definitionId: NodeEntry["definitionId"],
    children: NodeEntry["children"],
  ): NodeEntry => ({
    kind: "node",
    id,
    definitionId,
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  });
  const entries: Record<string, CatalogEntry> = {
    "project:project:lookup": {
      kind: "project",
      id: "project:project:lookup",
      name: "Lookup",
      pageIds: ["project:page:home"],
      definitionIds: projectDefinition ? ["project:definition:rectangle"] : [],
      overrideIds: [],
      themeIds: [],
      tokenIds: [],
      stateVariableIds: [],
      interactionIds: [],
      assetIds: [],
    },
    "project:page:home": {
      kind: "page",
      id: "project:page:home",
      name: "Home",
      route: "/",
      children: [ROOT],
    },
    [ROOT]: node(ROOT, "lib:definition:frame", ids),
  };
  if (projectDefinition)
    entries["project:definition:rectangle"] = {
      kind: "definition",
      id: "project:definition:rectangle",
      name: "Rectangle",
      mode: "primitive",
      bindingId: "rectangle",
      accepts: { children: "string" },
      defaults: { children: label },
      visual: {},
      stateRules: {},
    };
  for (const id of ids)
    entries[id] = node(
      id,
      projectDefinition
        ? "project:definition:rectangle"
        : "lib:definition:rectangle",
      [],
    );
  if (authoredTokens)
    for (const id of ids)
      (entries[id] as NodeEntry).visual = {
        color: {
          kind: "set",
          value: { kind: "token", tokenId: "lib:token:accent" },
        },
      };
  if (tokenDefaults || authoredTokens)
    (entries[ids[0]!] as NodeEntry).visual = {
      color: { kind: "set", value: "#ffffff" },
    };
  const doc: CatalogDocument = {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: "project:project:lookup",
    rootId: "project:project:lookup",
    entries,
  };
  return new CatalogGraph(doc, library);
}

describe("ADR-344 해석 중 정의 조회", () => {
  it("owner prop을 받지 않는 노드는 저작 prop 이름을 열거하지 않는다", () => {
    const graph = graphOf();
    const writes = new Set(
      Array.from({ length: 120 }, (_, i) => {
        const child = graph.getEntry(`project:node:child-${i}`);
        if (child?.kind !== "node") throw new Error("missing child");
        return child.props;
      }),
    );
    const keys = vi.spyOn(Object, "keys");
    let enumerations: number;
    try {
      expect(resolveCatalogNode(graph, ROOT).children).toHaveLength(120);
      enumerations = keys.mock.calls.filter(([object]) =>
        writes.has(object),
      ).length;
    } finally {
      keys.mockRestore();
    }
    expect(enumerations).toBe(0);
  });

  it("같은 해석에서 공유 정의를 노드마다 반복 읽지 않는다", () => {
    const graph = graphOf();
    const lookup = vi.spyOn(graph, "getDefinition");
    const resolved = resolveCatalogNode(graph, ROOT);
    const distinct = new Set(lookup.mock.calls.map(([id]) => id)).size;
    expect(resolved.children).toHaveLength(120);
    expect(resolved.children.every((n) => n.props.children === "First")).toBe(
      true,
    );
    expect(lookup).toHaveBeenCalledTimes(distinct);
  });

  it("다음 해석은 해당 graph와 library의 현재 값을 읽는다", () => {
    const a = resolveCatalogNode(graphOf("First"), ROOT);
    const b = resolveCatalogNode(graphOf("Second"), ROOT);
    expect(a.children.every((n) => n.props.children === "First")).toBe(true);
    expect(b.children.every((n) => n.props.children === "Second")).toBe(true);
  });

  it("같은 graph의 정의 수정과 inverse 뒤 다음 해석은 새 값을 읽는다", () => {
    const graph = graphOf("First", true);
    const definition = graph.getEntry(
      "project:definition:rectangle",
    ) as DefinitionEntry;
    const first = resolveCatalogNode(graph, ROOT);
    const result = applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "Change definition" },
      ops: [
        {
          kind: "put",
          entry: { ...definition, defaults: { children: "Changed" } },
        },
      ],
    });
    const changed = resolveCatalogNode(graph, ROOT);
    expect(first.children.every((n) => n.props.children === "First")).toBe(
      true,
    );
    expect(changed.children.every((n) => n.props.children === "Changed")).toBe(
      true,
    );
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "Restore definition" },
      ops: result.inverse,
    });
    expect(resolveCatalogNode(graph, ROOT)).toEqual(first);
  });

  it("공유 기본 토큰은 한번 풀고 각 instance의 값과 ref는 독립적으로 유지한다", () => {
    const graph = graphOf("First", false, true);
    const lookup = vi.spyOn(graph, "getToken");
    const resolved = resolveCatalogNode(graph, ROOT);
    expect(resolved.children[0]!.visual.color).toBe("#ffffff");
    expect(
      catalogResolvedTokenRef(resolved.children[0]!.visual, "color"),
    ).toBeUndefined();
    for (const child of resolved.children.slice(1)) {
      expect(child.visual.color).toBe("#123456");
      expect(catalogResolvedTokenRef(child.visual, "color")).toBe(
        "{color.base}",
      );
    }
    expect(resolved.children[0]!.visual).not.toBe(resolved.children[1]!.visual);
    expect(lookup.mock.calls.length).toBeLessThanOrEqual(4);
  });

  it("반복된 명시 토큰도 해석별로 공유하고 다음 colorMode는 새로 읽는다", () => {
    const graph = graphOf("First", false, false, true);
    const lookup = vi.spyOn(graph, "getToken");
    const resolved = resolveCatalogNode(graph, ROOT);
    expect(resolved.children[0]!.visual.color).toBe("#ffffff");
    expect(resolved.children[1]!.visual.color).toBe("#123456");
    expect(lookup.mock.calls.length).toBeLessThanOrEqual(2);
    const light = resolveCatalogNode(
      graph,
      ROOT,
      undefined,
      undefined,
      "desktop",
      "light",
    );
    const dark = resolveCatalogNode(
      graph,
      ROOT,
      undefined,
      undefined,
      "desktop",
      "dark",
    );
    expect(light.children[1]!.visual.color).not.toBe(
      dark.children[1]!.visual.color,
    );
    expect(light.children[0]!.visual.color).toBe("#ffffff");
    expect(dark.children[0]!.visual.color).toBe("#ffffff");
  });

  it("반복된 채움과 gradient stop도 색상과 token ref를 보존한다", () => {
    const graph = graphOf("First", false, false, true);
    const root = graph.getEntry(ROOT) as NodeEntry;
    const token = { kind: "token", tokenId: "lib:token:accent" } as const;
    const base = { enabled: true, opacity: 0.7, blendMode: "normal" } as const;
    const fills: readonly CatalogFillLayer[] = [
      { ...base, id: "solid", kind: "color", color: token },
      {
        ...base,
        id: "gradient",
        kind: "linear-gradient",
        rotation: 45,
        stops: [
          { position: 0, color: token },
          { position: 0.5, color: "#abcdef80" },
          { position: 1, color: token },
        ],
      },
    ];
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "Set token fills" },
      ops: root.children.map((id) => ({
        kind: "put" as const,
        entry: { ...(graph.getEntry(id) as NodeEntry), fills },
      })),
    });
    const lookup = vi.spyOn(graph, "getToken");
    const first = resolveCatalogNode(graph, ROOT);
    expect(lookup.mock.calls.length).toBeLessThanOrEqual(2);
    for (const child of first.children) {
      const [solid, gradient] = child.fills!;
      expect(solid).toEqual({ ...fills[0], color: "#123456ff" });
      expect(catalogFillTokenRef(solid!)).toBe("{color.base}");
      expect(gradient!.kind).toBe("linear-gradient");
      if (gradient!.kind !== "linear-gradient")
        throw Error("gradient required");
      expect(gradient!.stops.map((s) => s.color)).toEqual([
        "#123456ff",
        "#abcdef80",
        "#123456ff",
      ]);
      expect(gradient!.stops.map(catalogFillTokenRef)).toEqual([
        "{color.base}",
        undefined,
        "{color.base}",
      ]);
    }
    expect(first.children[0]!.fills).not.toBe(first.children[1]!.fills);
    expect(fills[0]!.kind === "color" && fills[0]!.color).toEqual(token);
  });
});
