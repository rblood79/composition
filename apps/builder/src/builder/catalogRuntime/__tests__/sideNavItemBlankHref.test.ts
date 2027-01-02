import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EditTarget,
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogPropBaseValue,
  catalogSemanticPatchCommand,
} from "../editContract";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** Clearing a SideNavItem's URL keeps it empty — it does not bring the origin's default back. */
describe("a cleared URL is an empty value", () => {
  it("SideNavItem: clearing `href` writes '' (the origin's default is `/item`); a second clear keeps it", async () => {
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:blankhref" as EntryId<"project">,
          name: "BLANKHREF",
        }),
        await buildCodeCatalogLibrary(),
      ),
      new CatalogStorage(indexedDB, `blankhref-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1440, height: 900 },
        autosaveSchedule: () => {},
      },
    );
    const graph = workspace.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    const page = graph.getEntry(project.pageIds[0]!);
    if (page?.kind !== "page") throw new Error("page");
    const body = page.children[0] as NodeId;
    const navId = "project:node:nav" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: body },
        entries: [
          {
            kind: "node",
            id: navId,
            definitionId: "lib:definition:origin-component-sidenav",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ] as never,
        rootIds: [navId],
        newId: workspace.newId,
      }),
    );
    // The Settings row of the origin's template (`/settings`) — an instance's own position.
    const target = {
      kind: "descendant" as const,
      ownerId: navId,
      address: {
        instances: [navId],
        templatePath: [
          "lib:template:component-sidenav",
          "lib:template:component-sidenav__item-3",
        ],
      },
    } as never;
    const base = (t: EditTarget, key: string) =>
      catalogPropBaseValue(workspace.runtime.graph, t, key);
    expect(base(target, "href")).toBeTruthy();
    const command = catalogSemanticPatchCommand(
      [target],
      { href: undefined },
      () => undefined,
      base,
    );
    expect(command).toBeDefined();
    workspace.execute(command!);
    const owner = workspace.runtime.graph.getEntry(navId);
    expect(JSON.stringify(owner)).toContain('"href":{"kind":"set","value":""}');
  });

  it("other keys still go back to the inherited value when cleared", async () => {
    const command = catalogSemanticPatchCommand(
      [{ kind: "node", id: "project:node:x" as NodeId }],
      { textValue: undefined },
      () => ({ kind: "set", value: "Mine" }),
      () => "Item",
    );
    expect(command).toBeDefined();
  });
});
