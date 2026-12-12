import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  NodeEntry,
  ThemeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createTheme,
  insertNodes,
  setActiveTheme,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { composeOver } from "../../../../../../packages/shared/src/catalog/commands/compose";
import { PersistentLayoutTree } from "../../../../../../packages/shared/src/catalog/runtime/persistentLayoutTree";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { loadThemeLadders } from "../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { catalogThemeState } from "../theme";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace, type CatalogWorkspaceOptions } from "../workspace";
import {
  CatalogCompositionRoot,
  type CatalogRootOptions,
  type CatalogTextMeasure,
} from "../compositionRoot";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { setRowDisplay } from "../../../../../../packages/shared/src/catalog/commands/rowDisplay";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as const;
const TEXT = "project:node:text" as const;
const opened: CatalogWorkspace[] = [];
afterEach(() => {
  opened.splice(0).forEach((w) => w.dispose());
  installThemeMaps(null);
  vi.restoreAllMocks();
});

async function open(options: Partial<CatalogWorkspaceOptions> = {}) {
  await loadThemeLadders();
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: "project:project:reuse",
    name: "Reuse",
  });
  const storage = new CatalogStorage(indexedDB, `reuse-${Math.random()}`);
  await storage.create(document, library);
  const engine = await nodeLayoutEngine();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    storage,
    {
      engine,
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
      ...options,
    },
  );
  opened.push(workspace);
  const text: NodeEntry = {
    kind: "node",
    id: TEXT,
    definitionId: "lib:definition:text",
    children: [],
    props: { children: { kind: "set", value: "Theme geometry" } },
    visual: { fontSize: { kind: "set", value: 14 } },
    sizing: {
      width: { kind: "set", value: 160 },
      height: { kind: "set", value: 60 },
    },
    descendantOverrides: [],
  };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [text],
      rootIds: [TEXT],
      newId: workspace.newId,
    }),
  );
  const tints = [
    "red",
    "orange",
    "yellow",
    "green",
    "turquoise",
    "cyan",
    "blue",
    "indigo",
    "purple",
    "pink",
  ];
  const themes = Array.from(
    { length: 20 },
    (_, i) =>
      ({
        kind: "theme",
        id: `project:theme:cold-${i}`,
        name: `Cold ${i}`,
        tokenIds: [],
        preset: {
          tint: tints[i % 10],
          neutral: i < 10 ? "neutral" : "mist",
          radius: "md",
          darkMode: i % 2 ? "dark" : "light",
          colorModel: "adaptive-v1",
        },
      }) as ThemeEntry,
  );
  for (const theme of themes) workspace.execute(createTheme({ theme }));
  const assertFresh = async (overrides: Partial<CatalogRootOptions> = {}) => {
    const fresh = new CatalogCompositionRoot(
      workspace.runtime,
      await nodeLayoutEngine(),
      options.viewportOf?.(workspace.root.breakpoint) ??
        options.viewport ?? { width: 1000, height: 800 },
      undefined,
      options.slotChrome,
      options.textMeasure,
      options.locale,
      {
        pageFrames: true,
        keepHidden: true,
        ...options.root,
        colorMode: workspace.root.colorMode,
        breakpoint: workspace.root.breakpoint,
        ...overrides,
      },
    );
    const ids = [
      ...workspace.root.domInputs.keys(),
      ...[...workspace.root.composedPartInputs.values()].flatMap((parts) =>
        parts.map((part) => part.id),
      ),
      "catalog:root",
    ];
    expect(workspace.root.domInputs).toEqual(fresh.domInputs);
    expect(workspace.root.composedPartInputs).toEqual(fresh.composedPartInputs);
    expect(workspace.root.getGeometry(ids)).toEqual(fresh.getGeometry(ids));
    expect(workspace.root.getStickyConstraints()).toEqual(
      fresh.getStickyConstraints(),
    );
    for (const id of ids)
      expect(workspace.root.getAppliedLayoutInput(id), id).toBe(
        fresh.getAppliedLayoutInput(id),
      );
  };
  const addType = (type: string, patch: Partial<NodeEntry> = {}) => {
    const node: NodeEntry = {
      kind: "node",
      id: `project:node:${type.toLowerCase()}`,
      definitionId: catalogPaletteDefinitionId(library, type),
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...patch,
    };
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [node],
        rootIds: [node.id],
        newId: workspace.newId,
      }),
    );
    return node.id;
  };
  return { workspace, engine, themes, assertFresh, addType };
}

describe("ADR-344 정확한 현재 입력의 테마 geometry 인계", () => {
  it("20개 cold 색과 문서 편집 뒤 전환에서 full resolve와 새 root를 유지하며 엔진 재구축을 생략한다", async () => {
    const { workspace, engine, themes } = await open();
    const compute = vi.spyOn(engine, "computeLayout");
    const build = vi.spyOn(engine, "buildTreeBatch");
    const clear = vi.spyOn(engine, "clear");
    const proto = CatalogCompositionRoot.prototype as unknown as {
      loadInitial(): void;
    };
    const resolve = vi.spyOn(proto, "loadInitial");
    const counts = [];
    const initial = workspace.root.getGeometry(workspace.root.domInputs.keys());
    for (const edited of [false, true]) {
      const phase = { edited, fullResolve: 0, build: 0, clear: 0, compute: 0 };
      for (let i = 0; i < themes.length; i++) {
        if (edited)
          workspace.execute(
            setFields({
              targets: [{ kind: "node", id: TEXT }],
              props: {
                children: { kind: "set", value: `Theme geometry ${i}` },
              },
            }),
          );
        const previous = workspace.root;
        compute.mockClear();
        build.mockClear();
        clear.mockClear();
        resolve.mockClear();
        workspace.execute(setActiveTheme({ id: themes[i].id }));
        expect(workspace.root).not.toBe(previous);
        expect(workspace.root.colorMode).toBe(themes[i].preset.darkMode);
        expect(workspace.root.domInputs.size).toBe(previous.domInputs.size);
        expect(
          workspace.root.getGeometry(workspace.root.domInputs.keys()),
        ).toEqual(initial);
        phase.fullResolve += resolve.mock.calls.length;
        phase.build += build.mock.calls.length;
        phase.clear += clear.mock.calls.length;
        phase.compute += compute.mock.calls.length;
      }
      counts.push(phase);
    }
    expect(counts).toEqual([
      { edited: false, fullResolve: 20, build: 0, clear: 0, compute: 0 },
      { edited: true, fullResolve: 20, build: 0, clear: 0, compute: 0 },
    ]);
  });

  it("실제 폭 변경을 함께 적용하면 새 입력으로 재구축하며 Undo/Redo도 보존한다", async () => {
    const { workspace, engine, themes, assertFresh } = await open();
    const build = vi.spyOn(engine, "buildTreeBatch");
    workspace.execute((reader) =>
      composeOver(reader, "Theme + width", [
        setActiveTheme({ id: themes[0].id }),
        setFields({
          targets: [{ kind: "node", id: TEXT }],
          sizing: { width: { kind: "set", value: 240 } },
        }),
      ]),
    );
    expect(build).toHaveBeenCalledTimes(1);
    const id = workspace.root.recordsOfSource(TEXT)[0];
    expect(workspace.root.getGeometry([id]).get(id)!.width).toBe(240);
    workspace.undo();
    expect(workspace.root.getGeometry([id]).get(id)!.width).toBe(160);
    workspace.redo();
    expect(workspace.root.getGeometry([id]).get(id)!.width).toBe(240);
    await assertFresh();
  });

  it("직전 width 편집의 최신 입력을 재사용하고 독립 fresh root와 일치한다", async () => {
    const { workspace, engine, themes, assertFresh } = await open();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: TEXT }],
        sizing: { width: { kind: "set", value: 240 } },
      }),
    );
    const build = vi.spyOn(engine, "buildTreeBatch");
    workspace.execute(setActiveTheme({ id: themes[0].id }));
    expect(build).not.toHaveBeenCalled();
    await assertFresh();
  });

  it("같은 step의 자식·parts·CSS order 변화는 정확한 새 배치로 fallback한다", async () => {
    const { workspace, engine, themes, assertFresh } = await open();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: BODY }],
        layout: { display: { kind: "set", value: "flex" } },
      }),
    );
    const added: NodeEntry = {
      kind: "node",
      id: "project:node:added",
      definitionId: catalogPaletteDefinitionId(
        workspace.runtime.graph.library,
        "frame",
      ),
      children: [],
      props: {},
      visual: {},
      sizing: {
        width: { kind: "set", value: 70 },
        height: { kind: "set", value: 40 },
      },
      descendantOverrides: [],
    };
    const build = vi.spyOn(engine, "buildTreeBatch");
    workspace.execute((reader) =>
      composeOver(reader, "Theme + children/order", [
        setActiveTheme({ id: themes[0].id }),
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [added],
          rootIds: [added.id],
          newId: workspace.newId,
        }),
        setFields({
          targets: [{ kind: "node", id: TEXT }],
          layout: { order: { kind: "set", value: "1" } },
        }),
      ]),
    );
    expect(build).toHaveBeenCalledTimes(1);
    const body = workspace.root.recordsOfSource(BODY)[0];
    expect(workspace.root.composedPartInputs.get(body)![0].wraps?.at(-1)).toBe(
      workspace.root.recordsOfSource(TEXT)[0],
    );
    await assertFresh();
    workspace.undo();
    await assertFresh();
    workspace.redo();
    await assertFresh();
  });

  it("sticky 제약도 인계된 실제 handle을 통해 fresh root와 같게 읽는다", async () => {
    const { workspace, themes, assertFresh } = await open();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: TEXT }],
        layout: {
          position: { kind: "set", value: "sticky" },
          insetTop: { kind: "set", value: "10px" },
        },
      }),
    );
    expect(workspace.root.getStickyConstraints().size).toBeGreaterThan(0);
    workspace.execute(setActiveTheme({ id: themes[0].id }));
    await assertFresh();
  });

  it.each(["match", "settler"])(
    "%s 실패 뒤 graph·이전 root·현재 engine geometry를 복구한다",
    async (kind) => {
      const { workspace, engine, themes, assertFresh } = await open();
      const previous = workspace.root;
      const document = workspace.runtime.graph.exportDocument();
      const geometry = previous.getGeometry(previous.domInputs.keys());
      const history = workspace.runtime.historyDepth;
      const pending = workspace.runtime.pendingCount;
      const roots = vi.fn();
      workspace.subscribeRoot(roots);
      if (kind === "match")
        vi.spyOn(
          PersistentLayoutTree.prototype,
          "tryAdoptCurrentInputs",
        ).mockImplementationOnce(() => {
          throw Error("MATCH_FAILED");
        });
      else {
        const proto = CatalogCompositionRoot.prototype as unknown as {
          settleListsInOverlays(): string[];
        };
        vi.spyOn(proto, "settleListsInOverlays").mockImplementationOnce(
          function (this: { layout: PersistentLayoutTree }) {
            const id = previous.recordsOfSource(TEXT)[0];
            this.layout.updateNodeStyle(id, { width: "999px", height: "60px" });
            this.layout.computeLayout(1000, 800);
            throw Error("SETTLER_FAILED");
          },
        );
      }
      expect(() =>
        workspace.execute(setActiveTheme({ id: themes[0].id })),
      ).toThrow();
      expect(workspace.runtime.graph.exportDocument()).toEqual(document);
      expect(workspace.root).toBe(previous);
      expect(workspace.root.getGeometry(previous.domInputs.keys())).toEqual(
        geometry,
      );
      expect(workspace.runtime.historyDepth).toEqual(history);
      expect(workspace.runtime.pendingCount).toBe(pending);
      expect(roots).not.toHaveBeenCalled();
      await assertFresh();
      expect(engine.nodeCount()).toBeGreaterThan(0);
    },
  );

  it.each([false, true])(
    "외부 rows가 이전 geometry를 읽으면 catch=%s여도 clear 뒤 full resolve를 다시 한다",
    async (caught) => {
      let current: CatalogWorkspace | undefined;
      let engineCount = () => 0;
      const rows = () => {
        if (current && engineCount() > 0) {
          const read = () =>
            current!.root.getGeometry(current!.root.domInputs.keys());
          if (caught) {
            try {
              read();
            } catch {}
          } else read();
        }
        return [
          {
            key: "row1",
            values: {
              id: "row1",
              label: "Row",
              name: "Row",
              description: "",
              value: "row1",
              icon: "",
            },
          },
        ];
      };
      const { workspace, engine, themes, addType, assertFresh } = await open({
        root: { rows },
      });
      current = workspace;
      engineCount = () => engine.nodeCount();
      addType("Table", {
        binding: { collectionId: "data:collection:rows", fieldMap: {} },
        sizing: {
          width: { kind: "set", value: 600 },
          height: { kind: "set", value: 300 },
        },
      });
      const build = vi.spyOn(engine, "buildTreeBatch"),
        clear = vi.spyOn(engine, "clear");
      workspace.execute(setActiveTheme({ id: themes[0].id }));
      expect(clear).toHaveBeenCalledTimes(1);
      expect(build).toHaveBeenCalledTimes(1);
      await assertFresh();
    },
  );

  it("가상 Grid와 bound Table은 새 full resolve의 records·parts·geometry와 같다", async () => {
    const rows = () =>
      Array.from({ length: 12 }, (_, i) => ({
        key: `r${i}`,
        values: {
          id: `r${i}`,
          name: `Row ${i}`,
          label: `Row ${i}`,
          value: `r${i}`,
          description: "",
          icon: "",
        },
      }));
    const { workspace, themes, addType, assertFresh } = await open({
      root: { rows, rowSample: true },
    });
    addType("Table", {
      binding: { collectionId: "data:collection:rows", fieldMap: {} },
      sizing: {
        width: { kind: "set", value: 600 },
        height: { kind: "set", value: 300 },
      },
    });
    const list = addType("GridList", {
      props: { layout: { kind: "set", value: "grid" } },
      binding: { collectionId: "data:collection:rows", fieldMap: {} },
      sizing: {
        width: { kind: "set", value: 430 },
        height: { kind: "set", value: 300 },
      },
    });
    workspace.execute(setRowDisplay(list, { mode: "virtual" }));
    workspace.execute(setActiveTheme({ id: themes[0].id }));
    await assertFresh();
  });

  it("폰트·inline 측정 입력 변경은 fallback하고 fresh fragments와 일치한다", async () => {
    const measure: CatalogTextMeasure = (text, font) => ({
      width: (text.length * font.fontSize) / 2,
      minWidth: font.fontSize,
      height: font.fontSize * 1.5,
    });
    measure.inline = (text, font) => ({
      text,
      clusters: [...text].map((_, i) => ({
        start: i,
        end: i + 1,
        width: font.fontSize / 2,
        height: font.fontSize * 1.5,
        baseline: font.fontSize,
      })),
      nowrap: false,
      breakAll: false,
      keepAll: false,
      preserveSpaces: false,
    });
    const { workspace, engine, themes, assertFresh } = await open({
      textMeasure: measure,
    });
    const build = vi.spyOn(engine, "buildTreeBatch");
    workspace.execute((reader) =>
      composeOver(reader, "Theme + font", [
        setActiveTheme({ id: themes[0].id }),
        setFields({
          targets: [{ kind: "node", id: TEXT }],
          visual: { fontSize: { kind: "set", value: 24 } },
          layout: { display: { kind: "set", value: "inline" } },
        }),
      ]),
    );
    expect(build).toHaveBeenCalledTimes(1);
    const id = workspace.root.recordsOfSource(TEXT)[0];
    expect(workspace.root.getAppliedLayoutInput(id)).toContain("inlineText");
    expect(
      workspace.root.getGeometry([id]).get(id)!.inlineFragments?.length,
    ).toBeGreaterThan(0);
    await assertFresh();
  });

  it("viewport·DPR·breakpoint 변경은 원래 재구축을 사용한다", async () => {
    let width = 1000;
    const { workspace, engine, themes, assertFresh } = await open({
      viewportOf: () => ({ width, height: 800 }),
    });
    const build = vi.spyOn(engine, "buildTreeBatch");
    width = 1100;
    workspace.execute(setActiveTheme({ id: themes[0].id }));
    expect(build).toHaveBeenCalledTimes(1);
    await assertFresh();
    build.mockClear();
    workspace.setDevicePixelRatio(2);
    expect(build).toHaveBeenCalledTimes(1);
    await assertFresh({ devicePixelRatio: 2 });
    build.mockClear();
    workspace.setBreakpoint("mobile");
    expect(build).toHaveBeenCalledTimes(1);
    await assertFresh({ devicePixelRatio: 2 });
  });

  it("현재 엔진 입력은 paint 색을 제외하지 않아도 동일함을 직접 확인한다", async () => {
    const { workspace, themes } = await open();
    const before = workspace.root;
    const original = PersistentLayoutTree.prototype.tryAdoptCurrentInputs;
    let compared = 0;
    const build = vi
      .spyOn(PersistentLayoutTree.prototype, "tryAdoptCurrentInputs")
      .mockImplementation(function (
        this: PersistentLayoutTree,
        source,
        id,
        batch,
        children,
        viewport,
      ) {
        for (const node of batch) {
          expect(JSON.stringify(node.style), node.elementId).toBe(
            before.getAppliedLayoutInput(node.elementId),
          );
          compared++;
        }
        return original.call(this, source, id, batch, children, viewport);
      });
    try {
      workspace.execute(setActiveTheme({ id: themes[0].id }));
    } finally {
      build.mockRestore();
    }
    // The exact comparator inspects the entire fresh batch even when buildFull is skipped.
    for (const id of before.domInputs.keys())
      expect(workspace.root.getAppliedLayoutInput(id)).toBe(
        before.getAppliedLayoutInput(id),
      );
    expect(compared).toBeGreaterThan(0);
  });
});
