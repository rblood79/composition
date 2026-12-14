import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { SHADCN_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/shadcn";
import { createDesignSystem } from "../../../../../../packages/shared/src/catalog/commands";
import { applyCatalogTransaction } from "../../../../../../packages/shared/src/catalog/transactions/transaction";
import type { CatalogCommand } from "../../../../../../packages/shared/src/catalog/commands/compose";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogDocument,
  DesignSystemEntry,
  EntryId,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  buildV2Generation,
  openV2Zip,
  packV2Zip,
  readV2Generation,
} from "../../../../../../packages/shared/src/assets/formatV2";
import {
  buildCatalogProjectJson,
  catalogProjectContent,
  importCatalogProjectContent,
  readCatalogProjectJson,
} from "../exchange";
import { newCatalogProjectDocument } from "../project";

/**
 * ADR-345 Phase 4 (G4) — the project file carries the stored sets (document entries) and, for a
 * published site, the one bundle the site draws with (`designSystem`: stored form · revision · CSS);
 * the import refuses a stored set the validator refuses before anything is written, and never
 * reads a file's bundle back.
 */
const SOURCE = "project:project:adr345-files" as EntryId<"project">;
const TARGET = "project:project:adr345-files-target" as EntryId<"project">;
const stored = (id: string): DesignSystemEntry => ({
  kind: "designSystem",
  id: `project:designSystem:${id}` as EntryId<"designSystem">,
  definition: { ...structuredClone(SHADCN_DESIGN_SYSTEM), id, name: id },
});
function exec(graph: CatalogGraph, command: CatalogCommand) {
  const plan = command(graph);
  applyCatalogTransaction(graph, {
    projectId: graph.projectId,
    expectedRevision: graph.revision,
    history: { kind: "record", label: plan.label },
    ops: plan.ops,
  });
}
async function projectWithSet() {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({ projectId: SOURCE, name: "Files" }),
    library,
  );
  const entry = stored("mine");
  exec(graph, createDesignSystem({ entry }));
  return { graph, library, entry };
}
const shipped = {
  definition: { id: "mine" },
  revision: 7,
  css: ".a{color:red}",
};

describe("ADR-345 4d — the project file and the published bundle", () => {
  it("the JSON file carries the stored set (document) and the shipped bundle, both back unchanged", async () => {
    const { graph, entry } = await projectWithSet();
    const content = catalogProjectContent(graph, { designSystem: shipped });
    const text = await buildCatalogProjectJson(content, async () => null);
    const read = await readCatalogProjectJson(text);
    expect(read.content.designSystem).toEqual(shipped);
    const document = read.content.document as CatalogDocument;
    expect(document.entries[entry.id]).toEqual(entry);
    expect(
      (document.entries[document.projectId] as ProjectEntry).designSystemIds,
    ).toEqual([entry.id]);
  });

  it("a v2 zip carries the shipped bundle as its own part", async () => {
    const { graph } = await projectWithSet();
    const content = catalogProjectContent(graph, { designSystem: shipped });
    const generation = await buildV2Generation(content, async () => null);
    expect(generation.manifest.parts.designSystem).toBeDefined();
    const bytes = new Uint8Array(
      await (await packV2Zip(generation)).arrayBuffer(),
    );
    const back = await readV2Generation(await openV2Zip(bytes));
    expect(back.content.designSystem).toEqual(shipped);
    // (a file without one has no such part)
    const plain = await buildV2Generation(
      catalogProjectContent(graph),
      async () => null,
    );
    expect(plain.manifest.parts.designSystem).toBeUndefined();
  });

  it("an import keeps a valid stored set and refuses one the validator refuses — before any write", async () => {
    const { graph, library, entry } = await projectWithSet();
    const written: CatalogDocument[] = [];
    const replace = async (document: CatalogDocument) => {
      written.push(document);
    };
    const ok = await importCatalogProjectContent({
      content: catalogProjectContent(graph),
      projectId: TARGET,
      library,
      replace,
    });
    expect(written).toHaveLength(1);
    expect(ok.document.entries[entry.id]).toEqual(entry);

    // a hostile file: an injected selector in a value, and a token the validator bounds
    const bad = structuredClone(entry);
    (bad.definition.rules as Record<string, any>).Button.sizes.M.paddingX =
      "1px}body{background:url(//evil)";
    const tampered = graph.exportDocument();
    const hostile: CatalogDocument = {
      ...tampered,
      entries: { ...tampered.entries, [bad.id]: bad },
    };
    await expect(
      importCatalogProjectContent({
        content: { ...catalogProjectContent(graph), document: hostile },
        projectId: TARGET,
        library,
        replace,
      }),
    ).rejects.toThrow(/INVALID_DESIGN_SYSTEM:mine/);
    expect(written).toHaveLength(1);
  }, 60_000);
});
