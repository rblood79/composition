import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  DesignSystemEntry,
  EntryId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createDesignSystem,
  updateDesignSystem,
} from "../../../../../../packages/shared/src/catalog/commands";
import { designSystemBundleCss } from "../../../../../../packages/shared/src/catalog/designSystem/bundleCss";
import { designSystemRevision } from "../../../../../../packages/shared/src/catalog/designSystem/revision";
import {
  designSystemAvailability,
  designSystemById,
} from "../../../../../../packages/shared/src/catalog/designSystem/registry";
import { applyCatalogTransaction } from "../../../../../../packages/shared/src/catalog/transactions/transaction";
import type { CatalogCommand } from "../../../../../../packages/shared/src/catalog/commands/compose";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import { loadThemeLadders } from "../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { RESERVED_DESIGN_SYSTEM_IDS } from "../../../../../../packages/shared/src/catalog/designSystem/defaultId";
import {
  BUILT_IN_DESIGN_SYSTEMS,
  onBuilderDesignSystemPrepared,
  publishedDesignSystemFor,
  registerBuilderDesignSystem,
  preparedBuilderDesignSystems,
  prepareCandidateDesignSystem,
  syncStoredDesignSystems,
} from "../designSystem";
import {
  CATALOG_PREVIEW_PAYLOAD_VERSION,
  parseCatalogPreviewDesignSystem,
} from "../../../../../../packages/shared/src/catalog/preview/protocol";
import { CatalogPreviewSession } from "../../../../../../packages/shared/src/catalog/runtime/catalogPreviewSession";
import { NullLayoutEngine } from "../nullLayoutEngine";
import { catalogThemeState } from "../theme";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import {
  createTheme,
  setActiveTheme,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CATALOG_DEFAULT_THEME_PRESET } from "../theme";
import { newCatalogProjectDocument } from "../project";
import { preloadChartFamilies } from "./support/chartFamilies";

/**
 * ADR-345 Phase 4 (4c) — the Builder registers and prepares the sets the project stores: one set
 * per id (a newer content replaces the older one), the same content is the same revision (an undo
 * finds the set it prepared), and a set the validator refuses is told, never registered.
 */
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const base = SPECTRUM2_DESIGN_SYSTEM;
const definition = (id: string, controlM: number) => ({
  id,
  name: id,
  tokens: {
    ...json(base.tokens),
    controlHeight: { ...base.tokens.controlHeight, M: controlM },
  },
  rules: {},
});
const definitionOf = definition;
const entry = (
  name: string,
  controlM: number,
  id = name,
): DesignSystemEntry => ({
  kind: "designSystem",
  id: `project:designSystem:${name}` as EntryId<"designSystem">,
  definition: definition(id, controlM),
});

beforeAll(async () => {
  await preloadChartFamilies();
  await loadThemeLadders();
});

async function graphWith() {
  return new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:adr345-stored" as EntryId<"project">,
      name: "Stored",
    }),
    await buildCodeCatalogLibrary(),
  );
}
function exec(graph: CatalogGraph, command: CatalogCommand) {
  const plan = command(graph);
  return applyCatalogTransaction(graph, {
    projectId: graph.projectId,
    expectedRevision: graph.revision,
    history: { kind: "record", label: plan.label },
    ops: plan.ops,
  });
}

describe("ADR-345 4c — syncStoredDesignSystems", () => {
  it("registers a stored set under its content-hash revision, prepares it, and the Preview feed holds one per id", async () => {
    const graph = await graphWith();
    const first = entry("stored-a", 40);
    exec(graph, createDesignSystem({ entry: first }));
    const heard: number[] = [];
    const stop = onBuilderDesignSystemPrepared((p) => heard.push(p.revision));
    expect(await syncStoredDesignSystems(graph)).toEqual([]);
    const revision = designSystemRevision(first.definition);
    const set = designSystemById("stored-a")!;
    expect(set.revision).toBe(revision);
    expect(designSystemAvailability("stored-a")).toBe("prepared");
    expect(designSystemBundleCss(set)).toBeTypeOf("string");
    expect(heard).toEqual([revision]);
    // (registering the same content again is not announced again)
    await registerBuilderDesignSystem(first.definition as never, { revision });
    expect(heard).toEqual([revision]);
    // (entries are immutable: syncing again is a no-op)
    expect(await syncStoredDesignSystems(graph)).toEqual([]);
    expect(heard).toEqual([revision]);

    // a new content under the same id replaces the older one in the feed
    const next = { ...first.definition, name: "stored-a v2" };
    next.tokens = {
      ...next.tokens,
      controlHeight: { ...next.tokens.controlHeight, M: 44 },
    };
    const original = graph.getEntry(first.id)!;
    exec(graph, updateDesignSystem({ id: first.id, definition: next }));
    expect(await syncStoredDesignSystems(graph)).toEqual([]);
    const nextRevision = designSystemRevision(next);
    expect(nextRevision).not.toBe(revision);
    expect(designSystemById("stored-a")!.revision).toBe(nextRevision);
    expect(
      preparedBuilderDesignSystems()
        .filter((p) => p.set.id === "stored-a")
        .map((p) => p.revision),
    ).toEqual([nextRevision]);

    // the older content coming back (an undo puts the same entry object back) is current again —
    // the same set object, announced anew
    const oldSet = set;
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "undo" },
      ops: [{ kind: "put", entry: original }],
    });
    expect(graph.getEntry(first.id)).toEqual(original);
    expect(await syncStoredDesignSystems(graph)).toEqual([]);
    expect(designSystemById("stored-a")).toBe(oldSet);
    expect(heard).toEqual([revision, nextRevision, revision]);
    stop();
  }, 60_000);

  it("a second sync while the first is still preparing waits for the same set", async () => {
    const graph = await graphWith();
    exec(graph, createDesignSystem({ entry: entry("stored-wait", 45) }));
    void syncStoredDesignSystems(graph);
    expect(designSystemAvailability("stored-wait")).toBe("preparing");
    expect(await syncStoredDesignSystems(graph)).toEqual([]);
    expect(designSystemAvailability("stored-wait")).toBe("prepared");
  }, 60_000);

  it("a set the validator refuses is told and never registered", async () => {
    const graph = await graphWith();
    const bad = entry("stored-bad", 40);
    exec(graph, createDesignSystem({ entry: bad }));
    // (a saved project may carry what a newer validator refuses — written straight)
    const doc = graph.exportDocument();
    const broken = {
      ...bad,
      definition: { ...bad.definition, tokens: { radius: "x" } },
    } as unknown as DesignSystemEntry;
    const reopened = new CatalogGraph(
      { ...doc, entries: { ...doc.entries, [bad.id]: broken } },
      graph.library,
    );
    const failures = await syncStoredDesignSystems(reopened);
    expect(failures.map((f) => f.setId)).toEqual(["stored-bad"]);
    expect(designSystemAvailability("stored-bad")).toBe("missing");
  }, 60_000);
});

describe("ADR-345 4a — the ids a stored set may not take", () => {
  it("are exactly the ids the Builder's picker lists as built in", () => {
    expect([...RESERVED_DESIGN_SYSTEM_IDS].sort()).toEqual(
      BUILT_IN_DESIGN_SYSTEMS.map((set) => set.id).sort(),
    );
  });
});

describe("ADR-345 4d — the Preview gets a stored set under its revision", () => {
  it("the message carries the revision (a number ≥ 0, else refused) and the Preview registers the set under it", async () => {
    const definition = definitionOf("preview-stored", 41);
    const revision = designSystemRevision(definition);
    const message = {
      type: "CATALOG_DESIGN_SYSTEM",
      version: CATALOG_PREVIEW_PAYLOAD_VERSION,
      definition,
      revision,
      css: ".x{}",
    };
    expect(parseCatalogPreviewDesignSystem(message)?.revision).toBe(revision);
    expect(
      parseCatalogPreviewDesignSystem({ ...message, revision: undefined }),
    ).not.toBeNull();
    for (const bad of [-1, 1.5, "7", Number.NaN])
      expect(
        parseCatalogPreviewDesignSystem({ ...message, revision: bad }),
      ).toBeNull();

    const library = await buildCodeCatalogLibrary();
    const session = new CatalogPreviewSession(library, {
      requestSnapshot: () => {},
      engine: () => new NullLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      stateStorage: null,
      theme: catalogThemeState,
      applyTheme: () => {},
    });
    await session.receiveDesignSystem(
      parseCatalogPreviewDesignSystem(message)!,
    );
    expect(designSystemById("preview-stored")?.revision).toBe(revision);
    expect(designSystemAvailability("preview-stored")).toBe("prepared");
    // (a new content under the same id arrives under its own revision — not refused as "same key")
    const next = definitionOf("preview-stored", 43);
    await session.receiveDesignSystem(
      parseCatalogPreviewDesignSystem({
        ...message,
        definition: next,
        revision: designSystemRevision(next),
      })!,
    );
    expect(designSystemById("preview-stored")?.revision).toBe(
      designSystemRevision(next),
    );
  }, 60_000);
});

describe("ADR-345 4d — what the Preview channel sends and what a publish ships", () => {
  it("the channel sends the stored set with its revision; the publish step ships the active theme's set (and nothing for the default)", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:adr345-ship" as EntryId<"project">,
          name: "Ship",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `adr345-ship-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    const stored = entry("ship-set", 42);
    workspace.execute(createDesignSystem({ entry: stored }));
    await syncStoredDesignSystems(workspace.runtime.graph);
    const revision = designSystemRevision(stored.definition);
    const posted: { type: string; revision?: number; id?: string }[] = [];
    const channel = workspace.attachPreview({
      post: (message) =>
        posted.push(message as unknown as { type: string; revision?: number }),
    });
    channel.onReady();
    const sent = posted.filter((m) => m.type === "CATALOG_DESIGN_SYSTEM");
    expect(sent.map((m) => m.revision)).toContain(revision);

    // the default theme ships nothing; a theme naming the set ships its stored form · revision · CSS
    workspace.execute(
      createTheme({
        theme: {
          kind: "theme",
          id: "project:theme:ship-default" as EntryId<"theme">,
          name: "d",
          tokenIds: [],
          preset: { ...CATALOG_DEFAULT_THEME_PRESET },
        },
        activate: true,
      }),
    );
    expect(
      await publishedDesignSystemFor(workspace.runtime.graph),
    ).toBeUndefined();
    workspace.execute(
      createTheme({
        theme: {
          kind: "theme",
          id: "project:theme:ship-named" as EntryId<"theme">,
          name: "n",
          tokenIds: [],
          preset: { ...CATALOG_DEFAULT_THEME_PRESET, designSystem: "ship-set" },
        },
      }),
    );
    workspace.execute(
      setActiveTheme({ id: "project:theme:ship-named" as EntryId<"theme"> }),
    );
    const shipped = await publishedDesignSystemFor(workspace.runtime.graph);
    expect(shipped?.revision).toBe(revision);
    expect((shipped?.definition as { id: string }).id).toBe("ship-set");
    expect(shipped?.css).toBeTypeOf("string");
    // (the CSS text itself is the browser files' — vitest drops raw CSS imports)
    workspace.dispose();
  }, 60_000);
});

describe("ADR-345 4c — a candidate is not what its id names (review: unrelated step rollback)", () => {
  it("preparing a candidate leaves the registry on the document's set until a write stores it", async () => {
    const graph = await graphWith();
    const stored = entry("cand-a", 40);
    exec(graph, createDesignSystem({ entry: stored }));
    expect(await syncStoredDesignSystems(graph)).toEqual([]);
    const current = designSystemById("cand-a")!;

    const candidate = definitionOf("cand-a", 46);
    const running = prepareCandidateDesignSystem(candidate as never, {
      revision: designSystemRevision(candidate),
    });
    // (a theme step running now reads the document's own, prepared set)
    expect(designSystemById("cand-a")).toBe(current);
    expect(designSystemAvailability("cand-a")).toBe("prepared");
    await running;
    expect(designSystemById("cand-a")).toBe(current);

    // the write that stores it registers it — already prepared, nothing to wait for
    exec(graph, updateDesignSystem({ id: stored.id, definition: candidate }));
    expect(await syncStoredDesignSystems(graph)).toEqual([]);
    expect(designSystemById("cand-a")!.revision).toBe(
      designSystemRevision(candidate),
    );
    expect(designSystemAvailability("cand-a")).toBe("prepared");
  });

  it("a refused candidate is told and never registered", async () => {
    const bad = { ...definitionOf("cand-b", 40), id: "Bad Id" };
    await expect(
      prepareCandidateDesignSystem(bad as never, { revision: 1 }),
    ).rejects.toThrow();
    expect(designSystemById("Bad Id")).toBeUndefined();
  });
});
