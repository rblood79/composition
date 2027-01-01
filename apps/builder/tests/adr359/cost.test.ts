/**
 * ADR-359 Phase 0 item 6 (§7.3 — Phase 6 · 7, G4 · G5) — what one edit of an origin's state value
 * visits. Each scene runs twice from nothing and must count the same; the counts are the baseline, the
 * times only a direction (`ADR359_TIMES=<file>` writes them; nothing judges them). Real Rust layout in Node; synthetic pages — their size
 * is what is measured, not how people fill them.
 */
import "fake-indexeddb/auto";
import { appendFileSync } from "node:fs";
import { beforeAll, expect, it, vi } from "vitest";
import { preloadChartFamilies } from "@/builder/catalogRuntime/__tests__/support/chartFamilies";
import { countedNodeLayoutEngine } from "@/builder/catalogRuntime/__tests__/support/nodeLayoutEngine";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import {
  createComponent,
  insertNodes,
  setLibraryDefault,
} from "../../../../packages/shared/src/catalog/commands";
import {
  resetDocCounters,
  snapshotDocCounters,
} from "../../../../packages/shared/src/catalog/docCounters";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogLibrary,
  NodeId,
} from "../../../../packages/shared/src/catalog/document/types";
import { expectFrozen } from "./frozen";
import { nodeEntry, set } from "./support";

const TIMES = process.env.ADR359_TIMES;
const BODY = "project:node:home-body" as NodeId;
let library: CatalogLibrary;
beforeAll(async () => {
  // (The document counters run in a development build only.)
  vi.stubEnv("NODE_ENV", "development");
  library = await buildCodeCatalogLibrary();
  await preloadChartFamilies();
});

const many = (type: string, count: number) =>
  Array.from({ length: count }, (_, index) =>
    nodeEntry(
      `${type.toLowerCase()}-${index}`,
      catalogPaletteDefinitionId(library, type),
    ),
  );

async function page(entries: ReturnType<typeof nodeEntry>[], components = 0) {
  const { engine, takeSolveVisits } = await countedNodeLayoutEngine();
  let layouts = 0;
  const solve = engine.computeLayout.bind(engine);
  engine.computeLayout = (...args) => {
    layouts += 1;
    return solve(...args);
  };
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr359" as never,
        name: "ADR-359",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr359-cost-${Math.random()}`),
    {
      engine,
      viewport: { width: 1280, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const insert = (list: ReturnType<typeof nodeEntry>[]) =>
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: list,
        rootIds: list.map((entry) => entry.id),
        newId: workspace.newId,
      }),
    );
  if (entries.length) insert(entries);
  for (let index = 0; index < components; index += 1) {
    const own = nodeEntry(`own-${index}`, "lib:definition:type-frame");
    insert([own]);
    workspace.execute(
      createComponent({
        id: own.id,
        name: `Own ${index}`,
        newId: workspace.newId,
      }),
    );
  }
  const measure = (run: () => unknown) => {
    const graph = workspace.runtime.graph;
    const before = {
      records: new Map(workspace.root.canvasInputs),
      entries: graph.exportDocument().entries as Record<string, unknown>,
      history: workspace.history.getSnapshot().labels.length,
      revision: graph.revision,
    };
    resetDocCounters();
    takeSolveVisits();
    layouts = 0;
    const from = performance.now();
    run();
    const ms = performance.now() - from;
    const counters = snapshotDocCounters()!;
    const entries_ = graph.exportDocument().entries as Record<string, unknown>;
    return {
      ms,
      counts: {
        records: before.records.size,
        resolverVisits: counters.rootResolverVisits,
        layoutInputVisits: counters.rootLayoutInputVisits,
        overrideDependentsScanned: counters.overrideDependentsScanned,
        layoutCalls: layouts,
        solveVisits: takeSolveVisits(),
        // (No Canvas or Preview listens in Node: what is delivered is counted in the Builder.)
        queuedBytes: counters.persistStringifyBytes,
        newRecords: [...workspace.root.canvasInputs].filter(
          ([id, record]) => before.records.get(id) !== record,
        ).length,
        entriesChanged: Object.keys(entries_).filter(
          (id) => entries_[id] !== before.entries[id],
        ).length,
        history: workspace.history.getSnapshot().labels.length - before.history,
        revision: graph.revision - before.revision,
      },
    };
  };
  const button = catalogPaletteDefinitionId(library, "Button");
  const hover = (value: string | number, key = "backgroundColor") =>
    workspace.execute(
      setLibraryDefault({
        definitionId: button,
        scope: "stateRules",
        state: "hover",
        key,
        write: set(value),
        newId: workspace.newId,
      }),
    );
  const withHover = (value: string) =>
    [...workspace.root.canvasInputs.values()].filter(
      (record) =>
        (record.stateVisual?.hover as { backgroundColor?: unknown } | undefined)
          ?.backgroundColor === value,
    ).length;
  const openLibrary = (unlocked = true) => {
    workspace.showDefinition(button);
    workspace.setLibraryUnlocked(unlocked);
  };
  return { workspace, measure, hover, withHover, openLibrary };
}
type Page = Awaited<ReturnType<typeof page>>;
type Measured = ReturnType<Page["measure"]>;

/** The scene twice, each from a new workspace: the same counts, or it is no baseline. */
async function twice(
  name: string,
  scene: () => Promise<Record<string, Measured>>,
) {
  const first = await scene();
  const second = await scene();
  const counts = (run: Record<string, Measured>) =>
    Object.fromEntries(
      Object.entries(run).map(([step, { counts }]) => [step, counts]),
    );
  expect(counts(second)).toEqual(counts(first));
  for (const step of Object.keys(first))
    if (TIMES)
      appendFileSync(
        TIMES,
        `${name} · ${step}: ${first[step]!.ms.toFixed(1)} · ${second[step]!.ms.toFixed(1)} ms\n`,
      );
  return counts(first);
}

/** Written once (the override is made), then again: the second is the edit a drag repeats. */
const rewrite = (opened: Page) => {
  opened.hover("#127abc");
  const measured = opened.measure(() => opened.hover("#ab2345"));
  return {
    ...measured,
    counts: { ...measured.counts, shown: opened.withHover("#ab2345") },
  };
};

it("the Library: a Button origin's hover background, written again", async () => {
  const now: Record<string, unknown> = {};
  for (const components of [0, 50, 200])
    now[`${components} components of the project`] = await twice(
      `library + ${components}`,
      async () => {
        const opened = await page(many("Button", 1), components);
        try {
          opened.openLibrary();
          return { rewrite: rewrite(opened) };
        } finally {
          opened.workspace.dispose();
        }
      },
    );
  expectFrozen("cost-library", now);
});

it("a page: 21 Buttons and more Switches, then more Buttons", async () => {
  const now: Record<string, unknown> = {};
  const scenes: [string, () => ReturnType<typeof nodeEntry>[]][] = [
    ...[0, 30, 90].map((count): (typeof scenes)[number] => [
      `21 Buttons, ${count} Switches`,
      () => [
        ...many("Button", 1),
        ...many("ButtonGroup", 10),
        ...many("Switch", count),
      ],
    ]),
    ...[1, 30, 100, 300].map((count): (typeof scenes)[number] => [
      `${count} Buttons`,
      () => many("Button", count),
    ]),
  ];
  for (const [name, entries] of scenes)
    now[name] = await twice(name, async () => {
      const opened = await page(entries());
      try {
        return { rewrite: rewrite(opened) };
      } finally {
        opened.workspace.dispose();
      }
    });
  expectFrozen("cost-page", now);
});

it("a state shown and put back with today's preview", async () => {
  const shown = (opened: Page, pick: () => string | undefined) => {
    const id = pick()!;
    expect(id).toBeDefined();
    return {
      on: opened.measure(() =>
        opened.workspace.root.previewRecord(id, {
          visual: { backgroundColor: "#ab2345" },
        }),
      ),
      off: opened.measure(() => opened.workspace.root.previewRecord(id)),
    };
  };
  /** The Library's own (the unlocked origin's root), or the first Button the page draws. */
  const buttonOf = (opened: Page, inLibrary: boolean) => () => {
    const records = [...opened.workspace.root.canvasInputs.values()].filter(
      (record) => record.bindingId === "button",
    );
    if (!inLibrary) return records[0]?.id;
    const root = opened.workspace.runtime.graph.getDefinitionOverride(
      catalogPaletteDefinitionId(library, "Button") as never,
    )?.templateRootId;
    return records.find(
      (record) =>
        !!root && (record.sourceId === root || record.id.includes(root)),
    )?.id;
  };
  const now: Record<string, unknown> = {};
  for (const [name, type, library_] of [
    ["the Library's Button", "Button", true],
    ["a Button of a group", "ButtonGroup", false],
    ["a Select's button", "Select", false],
  ] as const)
    now[name] = await twice(`preview ${name}`, async () => {
      const opened = await page(many(type, 1));
      try {
        if (library_) opened.openLibrary();
        return shown(opened, buttonOf(opened, library_));
      } finally {
        opened.workspace.dispose();
      }
    });
  expectFrozen("cost-preview", now);
});

it("the edits a narrower update must not cut short", async () => {
  const on =
    (
      entries: () => ReturnType<typeof nodeEntry>[],
      steps: (opened: Page) => Record<string, Measured>,
      inLibrary = false,
    ) =>
    async () => {
      const opened = await page(entries());
      try {
        if (inLibrary) opened.openLibrary();
        return steps(opened);
      } finally {
        opened.workspace.dispose();
      }
    };
  const button = () => many("Button", 1);
  const scenes: Record<string, () => Promise<Record<string, Measured>>> = {
    "a hover padding (layout)": on(button, (opened) => {
      opened.hover(12, "paddingLeft");
      return {
        rewrite: opened.measure(() => opened.hover(20, "paddingLeft")),
      };
    }),
    "a hover text color (a child takes it)": on(button, (opened) => {
      opened.hover("#127abc", "color");
      return {
        rewrite: opened.measure(() => opened.hover("#ab2345", "color")),
      };
    }),
    "Buttons inside other origins": on(
      () => [...many("Select", 5), ...many("DatePicker", 5)],
      (opened) => ({ rewrite: rewrite(opened) }),
    ),
    "undo and redo in the Library": on(
      button,
      (opened) => {
        opened.hover("#127abc");
        opened.hover("#ab2345");
        return {
          undo: opened.measure(() => opened.workspace.undo()),
          redo: opened.measure(() => opened.workspace.redo()),
        };
      },
      true,
    ),
  };
  const now: Record<string, unknown> = {};
  for (const [name, scene] of Object.entries(scenes))
    now[name] = await twice(name, scene);
  expectFrozen("cost-unfavourable", now);
});
