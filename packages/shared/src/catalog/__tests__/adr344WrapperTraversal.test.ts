import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../document/graph";
import { buildCatalogLibrary } from "../document/library";
import { createPencilFixtureLibrary } from "../document/pencilFixtureLibrary";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogEntry,
  type NodeEntry,
  type ProjectEntry,
  type DefinitionEntry,
} from "../document/types";
import { CatalogCompositionRoot } from "../runtime/compositionRoot";
import { CatalogRuntime } from "../runtime/controller";
import { NullLayoutEngine } from "../runtime/nullLayoutEngine";
import { CatalogStorage } from "../runtime/storage";
import { insertNodes } from "../commands/structure";
import { setFields } from "../commands/fields";
import * as presence from "../runtime/presence";
import * as libraryVisual from "../runtime/libraryVisual";
import { applyCatalogTransaction } from "../transactions/transaction";

const BODY = "project:node:body" as const;
function node(id: NodeEntry["id"]): NodeEntry {
  return {
    kind: "node",
    id,
    definitionId: "lib:definition:rectangle",
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
}
class RecordingEngine extends NullLayoutEngine {
  batch: { style: Record<string, unknown>; children: number[] }[] = [];
  override buildTreeBatch(json: string) {
    this.batch = JSON.parse(json);
    return super.buildTreeBatch(json);
  }
}
function open(
  count = 600,
  childDefinition: NodeEntry["definitionId"] = "lib:definition:rectangle",
) {
  const ids = Array.from(
    { length: count },
    (_, i) => `project:node:child-${i}` as const,
  );
  const project = "project:project:wrappers" as const;
  const page = "project:page:home" as const;
  const entries: Record<string, CatalogEntry> = {
    [project]: {
      kind: "project",
      id: project,
      name: "Wrappers",
      pageIds: [page],
      definitionIds: [],
      overrideIds: [],
      themeIds: [],
      tokenIds: [],
      stateVariableIds: [],
      interactionIds: [],
      assetIds: [],
    },
    [page]: {
      kind: "page",
      id: page,
      name: "Home",
      route: "/",
      children: [BODY],
    },
    [BODY]: {
      ...node(BODY),
      definitionId: "lib:definition:frame",
      children: ids,
    },
  };
  for (const id of ids)
    entries[id] = { ...node(id), definitionId: childDefinition };
  const document: CatalogDocument = {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: project,
    rootId: project,
    entries,
  };
  const runtime = new CatalogRuntime(
    new CatalogGraph(document, createPencilFixtureLibrary()),
    new CatalogStorage({
      cmp: () => {
        throw Error("No IndexedDB in geometry tests");
      },
      databases: async () => [],
      deleteDatabase: () => {
        throw Error("No IndexedDB in geometry tests");
      },
      open: () => {
        throw Error("No IndexedDB in geometry tests");
      },
    }),
  );
  const engine = new RecordingEngine();
  const root = new CatalogCompositionRoot(
    runtime,
    engine,
    { width: 1000, height: 800 },
    undefined,
    undefined,
    undefined,
    undefined,
    { pageFrames: true },
  );
  const body = root.recordsOfSource(BODY)[0];
  return { root, engine, body };
}

describe("ADR-344 wrapper 소속 선형 조회", () => {
  it("색을 상속할 owner가 없는 Frame과 Text는 저작 색상을 조회하지 않는다", () => {
    const read = vi.spyOn(libraryVisual, "catalogHasAuthoredColor");
    try {
      const { root, body } = open(2, "lib:definition:text");
      expect(root.domInputs.get(body)!.children).toHaveLength(2);
      expect(read).not.toHaveBeenCalled();
    } finally {
      read.mockRestore();
    }
  });

  it("Sheet가 아닌 recordStyle은 Sheet용 environmentLocale를 읽지 않는다", () => {
    const { root, body } = open(2);
    const id = root.domInputs.get(body)!.children[0];
    const expected = root.getLayoutInput(id);
    const locale = vi.spyOn(root, "environmentLocale", "get");
    try {
      expect(root.getLayoutInput(id)).toEqual(expected);
      expect(locale).not.toHaveBeenCalled();
    } finally {
      locale.mockRestore();
    }
  });

  it("siteLocale 한 호출은 graph를 한 번 읽고 locale 변경·inverse·graph 교체에 fresh하다", () => {
    const { root } = open(2);
    const original = root.runtime.graph;
    const graph = vi.spyOn(root.runtime, "graph", "get");
    try {
      graph.mockClear();
      expect(root.siteLocale()).toBeUndefined();
      expect(graph).toHaveBeenCalledTimes(1);
      const project = original.getEntry(original.projectId) as ProjectEntry;
      const result = applyCatalogTransaction(original, {
        projectId: original.projectId,
        expectedRevision: original.revision,
        history: { kind: "record", label: "Korean" },
        ops: [{ kind: "put", entry: { ...project, site: { lang: "ko-KR" } } }],
      });
      graph.mockClear();
      expect(root.siteLocale()).toBe("ko-KR");
      expect(graph).toHaveBeenCalledTimes(1);
      applyCatalogTransaction(original, {
        projectId: original.projectId,
        expectedRevision: original.revision,
        history: { kind: "record", label: "Undo locale" },
        ops: result.inverse,
      });
      expect(root.siteLocale()).toBeUndefined();
      const document = original.exportDocument();
      const next = new CatalogGraph(
        {
          ...document,
          entries: {
            ...document.entries,
            [project.id]: { ...project, site: { lang: "ja-JP" } },
          },
        },
        createPencilFixtureLibrary(),
      );
      graph.mockReturnValue(next).mockClear();
      expect(root.siteLocale()).toBe("ja-JP");
      expect(graph).toHaveBeenCalledTimes(1);
    } finally {
      graph.mockRestore();
    }
    expect(root.siteLocale()).toBeUndefined();
  });

  it("같은 graph revision의 600 type 조회는 동일 정의를 최대 한 번 읽는다", () => {
    const { root, body } = open(2);
    const record = root.domInputs.get(root.domInputs.get(body)!.children[0])!;
    const lookup = vi.spyOn(root.runtime.graph, "getDefinition");
    try {
      for (let i = 0; i < 600; i++)
        expect(root.typeOf(record)).toBe("Rectangle");
      expect(lookup.mock.calls.length).toBeLessThanOrEqual(1);
    } finally {
      lookup.mockRestore();
    }
  });

  it("없는 정의도 한 번 조회하고 정의 추가·inverse revision에서 다시 읽는다", () => {
    const { root, body } = open(2);
    const graph = root.runtime.graph;
    const definitionId = "project:definition:late" as const;
    const source = root.domInputs.get(body)!;
    const record = { ...source, definitionId };
    const lookup = vi.spyOn(graph, "getDefinition");
    try {
      for (let i = 0; i < 600; i++) expect(root.typeOf(record)).toBe("");
      expect(
        lookup.mock.calls.filter(([id]) => id === definitionId),
      ).toHaveLength(1);
      const project = graph.getEntry(graph.projectId) as ProjectEntry;
      const definition: DefinitionEntry = {
        kind: "definition",
        id: definitionId,
        name: "Late",
        mode: "native",
        bindingId: "rectangle",
        accepts: {},
        defaults: {},
        visual: {},
        stateRules: {},
      };
      const result = applyCatalogTransaction(graph, {
        projectId: graph.projectId,
        expectedRevision: graph.revision,
        history: { kind: "record", label: "Add definition" },
        ops: [
          { kind: "put", entry: definition },
          {
            kind: "put",
            entry: {
              ...project,
              definitionIds: [...project.definitionIds, definitionId],
            },
          },
        ],
      });
      lookup.mockClear();
      for (let i = 0; i < 600; i++) expect(root.typeOf(record)).toBe("Late");
      expect(
        lookup.mock.calls.filter(([id]) => id === definitionId),
      ).toHaveLength(1);
      applyCatalogTransaction(graph, {
        projectId: graph.projectId,
        expectedRevision: graph.revision,
        history: { kind: "record", label: "Undo definition" },
        ops: result.inverse,
      });
      lookup.mockClear();
      for (let i = 0; i < 600; i++) expect(root.typeOf(record)).toBe("");
      expect(
        lookup.mock.calls.filter(([id]) => id === definitionId),
      ).toHaveLength(1);
    } finally {
      lookup.mockRestore();
    }
  });

  it("같은 revision의 graph 교체와 record의 ruleId 변경은 즉시 반영한다", () => {
    const { root, body } = open(2);
    const record = root.domInputs.get(body)!;
    expect(root.typeOf(record)).toBe("Frame");
    const original = root.runtime.graph;
    const library = createPencilFixtureLibrary();
    const definitions = [...library.definitions.values()].map((definition) =>
      definition.id === record.definitionId
        ? { ...definition, name: "Alternate" }
        : definition,
    );
    const next = new CatalogGraph(
      original.exportDocument(),
      buildCatalogLibrary({
        contractVersion: library.contractVersion,
        revision: "alternate",
        definitions,
        tokens: [...library.tokens.values()],
        templates: [...library.templates.values()],
        bindingIds: ["frame", "rectangle", "text", "group", "slot"],
        actionOpCodes: [],
        triggerIds: [],
        capabilityIds: [],
      }),
    );
    const graph = vi.spyOn(root.runtime, "graph", "get").mockReturnValue(next);
    try {
      expect(next.revision).toBe(original.revision);
      expect(root.typeOf(record)).toBe("Alternate");
      expect(root.typeOf({ ...record, ruleId: "ChangedRule" })).toBe(
        "ChangedRule",
      );
      expect(root.typeOf({ ...record, ruleId: "" })).toBe("");
      expect(root.typeOf(record)).toBe("Alternate");
    } finally {
      graph.mockRestore();
    }
    expect(root.typeOf(record)).toBe("Frame");
  });

  it("한 recordStyle 호출은 같은 record의 type을 한 번만 직접 읽는다", () => {
    const { root, body } = open(2);
    const id = root.domInputs.get(body)!.children[0];
    const expected = root.getLayoutInput(id);
    const original = root.typeOf;
    let directReads = 0;
    const typeOf = vi.spyOn(root, "typeOf").mockImplementation((record) => {
      const caller = new Error().stack
        ?.split("\n")
        .find(
          (line) =>
            line.includes("/packages/shared/src/") &&
            !line.includes("/__tests__/"),
        );
      if (caller?.includes("recordStyle")) directReads++;
      return original(record);
    });
    try {
      expect(root.getLayoutInput(id)).toEqual(expected);
      expect(directReads).toBe(1);
    } finally {
      typeOf.mockRestore();
    }
  });

  it("다음 호출의 type 변경은 이전 함수 호출의 조회값을 재사용하지 않는다", () => {
    const { root, body } = open(2);
    const id = root.domInputs.get(body)!.children[0];
    const original = root.typeOf;
    let shownType = "Rectangle";
    const typeOf = vi
      .spyOn(root, "typeOf")
      .mockImplementation((record) =>
        record.id === id ? shownType : original(record),
      );
    try {
      const rectangle = root.getLayoutInput(id);
      shownType = "Skeleton";
      expect(root.getLayoutInput(id)).not.toEqual(rectangle);
      shownType = "Rectangle";
      expect(root.getLayoutInput(id)).toEqual(rectangle);
    } finally {
      typeOf.mockRestore();
    }
  });

  it("새 root의 600개 wraps 입력도 선형 횟수로 읽는다", () => {
    const original = presence.catalogComposedParts;
    let childReads = 0;
    const producer = vi
      .spyOn(presence, "catalogComposedParts")
      .mockImplementation((record, ...args) => {
        if (record.sourceId !== BODY) return original(record, ...args);
        const wraps = new Proxy(record.children, {
          get(target, key, receiver) {
            if (typeof key === "string" && /^\d+$/.test(key)) childReads++;
            return Reflect.get(target, key, receiver);
          },
        });
        return [{ id: "indexed", style: {}, wraps }];
      });
    try {
      const { root, body } = open();
      // Index once, then the batch child indexes and their stored id copy: 3 × 600.
      expect(childReads).toBeLessThanOrEqual(1800);
      const readsAfterBuild = childReads;
      for (const child of root.domInputs.get(body)!.children)
        expect(root.wrapperPartOf(child)?.id).toBe("indexed");
      expect(childReads).toBe(readsAfterBuild);
    } finally {
      producer.mockRestore();
    }
  });

  it("600개 자식 geometry와 재구축이 wraps를 자식마다 순회하지 않는다", () => {
    const { root, engine, body } = open();
    const part = root.composedPartInputs.get(body)![0];
    const wraps = part.wraps!;
    let comparisons = 0;
    const includes = vi.spyOn(wraps, "includes").mockImplementation((id) => {
      for (const child of wraps) {
        comparisons++;
        if (child === id) return true;
      }
      return false;
    });
    try {
      for (const id of wraps) expect(root.wrapperPartOf(id)).toBe(part);
      const before = structuredClone(engine.batch);
      root.getGeometry(wraps);
      root.restoreLayout();
      expect(engine.batch).toEqual(before);
      expect(comparisons).toBeLessThanOrEqual(1200);
      expect(includes).not.toHaveBeenCalled();
    } finally {
      includes.mockRestore();
    }
  });

  it("같은 root에 자식을 추가하면 새 wrapper 소속과 자식 순서를 읽는다", () => {
    const { root, body } = open(2);
    const before = root.composedPartInputs.get(body)![0];
    const added = node("project:node:added");
    root.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [added],
        rootIds: [added.id],
        newId: () => {
          throw Error("No allocated ID needed");
        },
      }),
    );
    const id = root.recordsOfSource(added.id)[0];
    const current = root.composedPartInputs.get(body)![0];
    expect(current).not.toBe(before);
    expect(current.wraps).toEqual(root.domInputs.get(body)!.children);
    expect(root.wrapperPartOf(id)).toBe(current);
    root.undo();
    expect(root.recordsOfSource(added.id)).toEqual([]);
    for (const child of root.domInputs.get(body)!.children)
      expect(root.wrapperPartOf(child)).toBe(
        root.composedPartInputs.get(body)![0],
      );
  });

  it("겹치는 wraps는 첫 wrapper가 이기고 없는 자식과 빈 wrapper가 순서를 바꾸지 않는다", () => {
    const original = presence.catalogComposedParts;
    const producer = vi
      .spyOn(presence, "catalogComposedParts")
      .mockImplementation((record, ...args) => {
        if (record.sourceId !== BODY) return original(record, ...args);
        const [a, b, c] = record.children;
        return [
          { id: "leading", style: {} },
          { id: "first", style: {}, wraps: [a, b, b, "absent"] },
          { id: "second", style: {}, wraps: [b, c] },
          { id: "empty", style: {}, wraps: [], standsEmpty: true },
          { id: "missing", style: {}, wraps: ["absent"] },
        ];
      });
    try {
      const { root, engine, body } = open(4);
      const parts = root.composedPartInputs.get(body)!;
      const children = root.domInputs.get(body)!.children;
      expect(root.wrapperPartOf(children[0])?.id).toBe("first");
      expect(root.wrapperPartOf(children[1])?.id).toBe("first");
      expect(root.wrapperPartOf(children[2])?.id).toBe("second");
      expect(root.wrapperPartOf(children[3])).toBe(parts.at(-1));
      expect(root.wrapperPartOf("absent")).toBeUndefined();
      const start = engine.batch.length - parts.length - 2;
      const index = (id: string) =>
        start + parts.findIndex((part) => part.id === id);
      expect(engine.batch.at(-2)!.children).toEqual([
        index("leading"),
        index("first"),
        index("second"),
        index(parts.at(-1)!.id),
        index("empty"),
      ]);
    } finally {
      producer.mockRestore();
    }
  });

  it("부분 교체와 Undo 및 실패 rollback이 현재 parts 버전의 소속을 복원한다", () => {
    const original = presence.catalogComposedParts;
    const producer = vi
      .spyOn(presence, "catalogComposedParts")
      .mockImplementation((record, ...args) => {
        if (record.sourceId !== BODY) return original(record, ...args);
        return [
          {
            id: "dynamic",
            style: {},
            wraps: [record.children[record.sizing.width === 240 ? 1 : 0]],
          },
        ];
      });
    try {
      const { root, engine, body } = open(2);
      const children = root.domInputs.get(body)!.children;
      const writeWidth = (width: number) =>
        root.execute(
          setFields({
            targets: [{ kind: "node", id: BODY }],
            sizing: { width: { kind: "set", value: width } },
          }),
        );
      expect(root.wrapperPartOf(children[0])?.id).toBe("dynamic");
      writeWidth(240);
      const changed = root.composedPartInputs.get(body)!;
      expect(root.wrapperPartOf(children[1])?.id).toBe("dynamic");
      expect(root.wrapperPartOf(children[0])).toBe(changed.at(-1));
      const document = root.runtime.graph.exportDocument();
      const fail = vi
        .spyOn(engine, "computeLayout")
        .mockImplementationOnce(() => {
          throw Error("WRAPPER_LAYOUT_FAILED");
        });
      expect(() => writeWidth(300)).toThrow();
      fail.mockRestore();
      expect(root.runtime.graph.exportDocument()).toEqual(document);
      expect(root.composedPartInputs.get(body)).toBe(changed);
      expect(root.wrapperPartOf(children[1])).toBe(changed[0]);
      root.undo();
      expect(root.wrapperPartOf(children[0])?.id).toBe("dynamic");
      expect(root.wrapperPartOf(children[1])).toBe(
        root.composedPartInputs.get(body)!.at(-1),
      );
    } finally {
      producer.mockRestore();
    }
  });
});
