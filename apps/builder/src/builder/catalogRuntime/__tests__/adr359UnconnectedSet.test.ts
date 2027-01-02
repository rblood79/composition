import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { designSystemAvailability } from "../../../../../../packages/shared/src/catalog/designSystem/registry";
import { SHADCN_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/shadcn";
import type { DesignSystemDefinition } from "../../../../../../packages/shared/src/catalog/designSystem/types";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { createCatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogDocument,
  EntryId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { COMPONENT_RULES_TABLE } from "../../../../../../packages/shared/src/catalog/generated/componentRulesTable";
import { CATALOG_DEFAULT_THEME_PRESET } from "../../../../../../packages/shared/src/catalog/runtime/theme";
import { useToastStore } from "../../stores/toast";
import {
  publishedDesignSystemFor,
  syncStoredDesignSystems,
} from "../designSystem";
import { newCatalogProjectDocument } from "../project";
import { createStoredDesignSystemOps } from "../storedDesignSystemOps";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-359 §8.4 — a project holds a sound set this build cannot draw (here: the running Card moved
 * to another element). The set stays the author's: kept, renamed, re-valued, copied, undone. It is
 * not applied, and a theme that names it is not published in another look.
 */
const PROJECT = "project:project:adr359-unconnected";
const THEME = "project:theme:named";
const ENTRY = "project:designSystem:held";
const structure = (
  COMPONENT_RULES_TABLE as unknown as Record<
    string,
    { structure: { element?: string } }
  >
).Card!.structure;
const element = structure.element;
afterEach(() => {
  structure.element = element;
});

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const held = (id: string): DesignSystemDefinition => ({
  ...json(SHADCN_DESIGN_SYSTEM),
  id,
  name: id,
});

async function open(id: string) {
  const document = json(
    newCatalogProjectDocument({ projectId: PROJECT as never, name: "Held" }),
  ) as unknown as { entries: Record<string, Record<string, unknown>> };
  document.entries[ENTRY] = {
    kind: "designSystem",
    id: ENTRY,
    definition: held(id),
  };
  document.entries[THEME] = {
    kind: "theme",
    id: THEME,
    name: "Named",
    tokenIds: [],
    preset: { ...CATALOG_DEFAULT_THEME_PRESET, designSystem: id },
  };
  const project = document.entries[PROJECT]!;
  project.designSystemIds = [ENTRY];
  project.themeIds = [...((project.themeIds as string[]) ?? []), THEME];
  project.activeThemeId = THEME;
  const library = await buildCodeCatalogLibrary();
  const graph = createCatalogGraph(
    document as unknown as CatalogDocument,
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `unconnected-${id}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  return { workspace, graph };
}
const definitionAt = (workspace: CatalogWorkspace, id: string) =>
  (
    workspace.runtime.graph.getEntry(id as EntryId<"designSystem">) as {
      definition: DesignSystemDefinition;
    }
  ).definition;

describe("a stored set this build cannot draw", () => {
  it("stays editable, and is neither applied nor published", async () => {
    structure.element = "section";
    const { workspace, graph } = await open("held-a");
    const ops = createStoredDesignSystemOps(workspace);
    const before = json(definitionAt(workspace, ENTRY));
    const [failure] = await syncStoredDesignSystems(graph);
    expect(failure).toMatchObject({ setId: "held-a" });
    // (the set, the type, the place and why)
    expect(failure!.reason).toContain("held-a");
    expect(failure!.reason).toContain("rules.Card.structure.element");
    expect(designSystemAvailability("held-a")).toBe("missing");
    await expect(publishedDesignSystemFor(graph)).rejects.toMatchObject({
      name: "DesignSystemNotPublishableError",
      designSystem: "held-a",
    });
    expect(definitionAt(workspace, ENTRY)).toEqual(before);

    // one token, one change
    expect(await ops.setToken(ENTRY, { group: "radius", key: "md" }, 11)).toBe(
      true,
    );
    expect(definitionAt(workspace, ENTRY)).toEqual({
      ...before,
      tokens: { ...before.tokens, radius: { ...before.tokens.radius, md: 11 } },
    });
    workspace.undo();
    expect(definitionAt(workspace, ENTRY)).toEqual(before);
    workspace.redo();
    expect(definitionAt(workspace, ENTRY).tokens.radius.md).toBe(11);
    expect(await ops.rename(ENTRY, "Ours")).toBe(true);
    expect(definitionAt(workspace, ENTRY).rules).toEqual(before.rules);

    // a copy differs by its id and name
    expect(await ops.add({ entryId: ENTRY })).toBe(true);
    const copy = ops.entries().find((entry) => entry.id !== ENTRY)!;
    expect(copy.definition).toEqual({
      ...definitionAt(workspace, ENTRY),
      id: copy.definition.id,
      name: copy.definition.name,
    });

    // a set from outside is not taken in while it cannot be drawn
    useToastStore.setState({ toasts: [] } as never);
    expect(await ops.importText(JSON.stringify(held("from-outside")))).toBe(
      false,
    );
    expect(ops.entries()).toHaveLength(2);

    // the same document, where the element is the one the set was made for
    structure.element = element;
    const reopened = createCatalogGraph(
      json(workspace.runtime.graph.exportDocument()),
      graph.codeLibrary,
    );
    expect(await syncStoredDesignSystems(reopened, { force: true })).toEqual(
      [],
    );
    expect(designSystemAvailability("held-a")).toBe("prepared");
    expect(
      (await publishedDesignSystemFor(reopened))?.definition,
    ).toMatchObject({ id: "held-a", name: "Ours" });
    workspace.dispose();
  }, 60_000);

  it("does not fall back to another content its id named before", async () => {
    const first = await open("held-d");
    expect(await syncStoredDesignSystems(first.graph)).toEqual([]);
    expect(designSystemAvailability("held-d")).toBe("prepared");
    first.workspace.dispose();
    structure.element = "section";
    const { graph, workspace } = await open("held-d");
    const entry = json(graph.exportDocument()) as unknown as {
      entries: Record<string, { definition: { name: string } }>;
    };
    entry.entries[ENTRY]!.definition.name = "Another project's";
    const other = createCatalogGraph(entry, graph.codeLibrary);
    expect(await syncStoredDesignSystems(other)).toHaveLength(1);
    expect(designSystemAvailability("held-d")).toBe("missing");
    await expect(publishedDesignSystemFor(other)).rejects.toThrow("held-d");
    workspace.dispose();
  }, 60_000);

  it("a damaged set is refused by the command whatever this build draws", async () => {
    const { workspace } = await open("held-b");
    const ops = createStoredDesignSystemOps(workspace);
    const broken = json(held("held-c")) as unknown as {
      rules: Record<string, { structure: { element?: string } }>;
    };
    structure.element = "section";
    broken.rules.Card!.structure.element = "section";
    expect(await ops.importText(JSON.stringify(broken))).toBe(false);
    expect(ops.entries()).toHaveLength(1);
    workspace.dispose();
  }, 60_000);
});
