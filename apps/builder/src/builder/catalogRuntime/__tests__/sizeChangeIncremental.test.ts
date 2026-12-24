import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogLibrary,
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogConsumerNode } from "../compositionRoot";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A size set after the insert resolves as the same size given at the insert (2026-12-24).
 *
 * The Canvas re-resolves only the records a prop change can reach (`partRuleChildren`); the Preview
 * applies whole entries and resolves the subtree again. A record the reach leaves out keeps the old
 * size's values on the Canvas alone — a ListBox's item icons stayed 18 at XS (the Preview's 14),
 * a Tag's words 14 at L (16).
 */
const BODY = "project:node:home-body" as NodeId;
const ROOT = "project:node:root" as NodeId;

async function open(
  library: CatalogLibrary,
  type: string,
  props: Record<string, string>,
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:size-change" as EntryId<"project">,
        name: "Size change",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `size-change-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  let next = 0;
  const newId = <K extends EntryKind>(kind: K) =>
    `project:${kind}:s${++next}` as EntryId<K>;
  const entry: NodeEntry = {
    kind: "node",
    id: ROOT,
    definitionId: catalogPaletteDefinitionId(library, type),
    children: [],
    props: Object.fromEntries(
      Object.entries(props).map(([key, value]) => [
        key,
        { kind: "set", value },
      ]),
    ),
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [entry],
      rootIds: [ROOT],
      newId,
    }),
  );
  return workspace;
}

/** What differs between two resolved trees — a record's props · visual · layout, by position. */
function differences(
  fresh: CatalogWorkspace,
  changed: CatalogWorkspace,
): string[] {
  const out: string[] = [];
  const rootOf = (workspace: CatalogWorkspace) =>
    [...workspace.root.canvasInputs.values()].find(
      (record) => record.sourceId === ROOT,
    );
  const text = (value: unknown) =>
    JSON.stringify(value)?.replace(/project:[a-z]+:[\w-]+/gi, "ID");
  const walk = (
    a: CatalogConsumerNode | undefined,
    b: CatalogConsumerNode | undefined,
    path: string,
  ) => {
    if (!a || !b) {
      out.push(`${path}: a record is missing`);
      return;
    }
    const type = fresh.root.typeOf(a);
    const here = `${path}/${type}${a.props.slot ? `[${String(a.props.slot)}]` : ""}`;
    for (const field of ["props", "visual", "layout"] as const) {
      const left = a[field] as Record<string, unknown>;
      const right = b[field] as Record<string, unknown>;
      for (const key of new Set([...Object.keys(left), ...Object.keys(right)]))
        if (key !== "id" && text(left[key]) !== text(right[key]))
          out.push(
            `${here}.${field}.${key}: inserted ${text(left[key])}, changed ${text(right[key])}`,
          );
    }
    if (a.children.length !== b.children.length) {
      out.push(`${here}: ${a.children.length} ≠ ${b.children.length} children`);
      return;
    }
    a.children.forEach((childId, index) =>
      walk(
        fresh.root.canvasInputs.get(childId),
        changed.root.canvasInputs.get(b.children[index]!),
        here,
      ),
    );
  };
  walk(rootOf(fresh), rootOf(changed), "");
  return out;
}

const setSize = (workspace: CatalogWorkspace, size: string) =>
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: ROOT }],
      props: { size: { kind: "set", value: size } },
    }),
  );

describe("a size set after the insert is the size given at the insert", () => {
  it("a ListBox's item icons take the new size's line (a `via` rule read through the item)", async () => {
    const library = await buildCodeCatalogLibrary();
    for (const size of ["XS", "S", "L", "XL"]) {
      const fresh = await open(library, "ListBox", { size });
      const changed = await open(library, "ListBox", {});
      setSize(changed, size);
      expect(differences(fresh, changed), size).toEqual([]);
    }
    // (the icon is the item text's line: 14 at XS, not the inserted M's 18)
    const xs = await open(library, "ListBox", {});
    setSize(xs, "XS");
    const icon = [...xs.root.canvasInputs.values()].find(
      (record) =>
        xs.root.typeOf(record) === "Icon" && record.props.slot === "icon",
    )!;
    expect(xs.root.getGeometry([icon.id]).get(icon.id)).toMatchObject({
      width: 14,
      height: 14,
    });
  });

  it("a Tag's words take the new size (a part in the Tag's content frame)", async () => {
    const library = await buildCodeCatalogLibrary();
    for (const size of ["S", "L"]) {
      const fresh = await open(library, "TagGroup", { size });
      const changed = await open(library, "TagGroup", {});
      setSize(changed, size);
      expect(differences(fresh, changed), size).toEqual([]);
    }
  });

  it("every palette type with sizes", async () => {
    const library = await buildCodeCatalogLibrary();
    const seen = new Set<string>();
    const found: string[] = [];
    let compared = 0;
    for (const definition of library.definitions.values()) {
      const sizes = (
        definition as { propChoices?: Record<string, readonly unknown[]> }
      ).propChoices?.size?.map(String);
      if (!sizes || sizes.length < 2 || seen.has(definition.name)) continue;
      seen.add(definition.name);
      for (const size of sizes) {
        let fresh: CatalogWorkspace;
        let changed: CatalogWorkspace;
        try {
          fresh = await open(library, definition.name, { size });
          changed = await open(library, definition.name, {});
        } catch {
          // (not a palette type, or one the page body does not take)
          break;
        }
        setSize(changed, size);
        compared += 1;
        found.push(
          ...differences(fresh, changed).map(
            (line) => `${definition.name} ${size} ${line}`,
          ),
        );
      }
    }
    expect(found).toEqual([]);
    // (the sweep ran: the palette has well over fifty sized types)
    expect(compared).toBeGreaterThan(150);
  }, 120_000);
});
