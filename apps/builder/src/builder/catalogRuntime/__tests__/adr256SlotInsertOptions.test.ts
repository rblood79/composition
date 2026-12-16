import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { REUSABLE_ORIGIN_TEMPLATES } from "../../../../../../packages/shared/src/catalog/document/generated/reusableOriginLibrary";
import { definitionTypeName } from "../../../../../../packages/shared/src/catalog/commands/context";
import {
  CATALOG_EMPTY_STATE_COLLECTIONS,
  CATALOG_EMPTY_STATE_TYPE,
  catalogChildKind,
} from "../../../../../../packages/shared/src/catalog/nesting/nestingRules";
import type {
  DefinitionId,
  EntryId,
  LibraryTemplateId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createComponent,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import { newCatalogProjectDocument } from "../project";
import {
  catalogSlotCommands,
  catalogSlotInsertOptions,
  catalogSlotPosition,
  catalogSlotTarget,
} from "../slots";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-256 G1 — the slot section's insert list is the position's children kind (ADR-256 Decision 4),
 * checked like the insert: re-runs the F3 probe (each slot of each built-in origin) and requires
 * that every listed choice goes in, and that a position taking items lists only its items.
 * (Before: every slot listed the same 5 primitives; Tabs · Table · CheckboxGroup ·
 * RadioGroup · TagGroup refused all 5 — `NESTING_NOT_ALLOWED`.)
 */
const PROJECT = "project:project:adr256-slots" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;

const templates = new Map(
  REUSABLE_ORIGIN_TEMPLATES.map((template) => [template.id, template]),
);

/** Slot positions inside an origin's own template (path from the root, the root excluded). */
function slotPaths(rootId: LibraryTemplateId): LibraryTemplateId[][] {
  const out: LibraryTemplateId[][] = [];
  const walk = (id: LibraryTemplateId, path: LibraryTemplateId[]) => {
    const template = templates.get(id);
    if (!template) return;
    if (template.slot && path.length > 1) out.push(path);
    for (const child of template.children) walk(child, [...path, child]);
  };
  walk(rootId, [rootId]);
  return out;
}

async function open() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: PROJECT, name: "Slots" }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr256-slots-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  return { workspace, graph: workspace.runtime.graph, library };
}

const ORIGINS = [
  "tabs",
  "table",
  "checkboxgroup",
  "radiogroup",
  "taggroup",
  "card",
];

describe("ADR-256 G1 — slot insert list = children kind", () => {
  it("every listed choice goes in; an items position lists only its items", async () => {
    const { workspace, graph, library } = await open();
    const report: string[] = [];
    const empty: string[] = [];
    let positions = 0;
    for (const name of ORIGINS) {
      const definitionId =
        `lib:definition:origin-component-${name}` as DefinitionId;
      const origin = library.definitions.get(
        definitionId as `lib:definition:${string}`,
      ) as { templateRootId?: LibraryTemplateId } | undefined;
      expect(origin?.templateRootId, name).toBeTruthy();
      const instance = workspace.newId("node") as NodeId;
      const entry: NodeEntry = {
        kind: "node",
        id: instance,
        definitionId,
        children: [],
        props: {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      };
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [entry],
          rootIds: [instance],
          newId: workspace.newId,
        }),
      );
      for (const templatePath of slotPaths(origin!.templateRootId!)) {
        positions += 1;
        const target = {
          kind: "descendant" as const,
          ownerId: instance,
          address: { instances: [instance], templatePath },
        };
        const type = definitionTypeName(
          graph,
          templates.get(templatePath[templatePath.length - 1])!.definitionId,
        );
        const options = catalogSlotInsertOptions(graph, target);
        if (!options.length) empty.push(`${name} ${type}`);
        const kind = catalogChildKind(type);
        for (const option of options) {
          // (Besides its items, a collection lists its empty state — RAC `renderEmptyState`.)
          if (kind.kind === "items")
            expect(
              CATALOG_EMPTY_STATE_COLLECTIONS.has(type)
                ? [...kind.items, CATALOG_EMPTY_STATE_TYPE]
                : kind.items,
              `${name} ${type} lists ${option.label}`,
            ).toContain(definitionTypeName(graph, option.definitionId));
          try {
            workspace.execute(
              catalogSlotCommands.fill(
                target,
                option.definitionId,
                workspace.newId,
              ),
            );
            workspace.undo();
          } catch (error) {
            report.push(
              `${name} ${type} ← ${option.label}: ${(error as Error).message}`,
            );
          }
        }
      }
    }
    // (ADR-310 Phase 2 `02eb776c5`: the Tabs' TabList slot moved to the Tabs root slot — the root
    //   slot is the next test's — so the template positions are 9.)
    expect(positions).toBeGreaterThanOrEqual(9);
    expect(report).toEqual([]);
    // ADR-256 Phase 10: the Card takes the S2 structure — its Content holds its title · description
    // Text nodes (no binding to the card's props), so every slot position opens (F3 closed).
    // ADR-277: the palette Table starts aligned (3 starter columns · a 3-cell row) — a plain slot
    // fill of a Column or a Row would break the cell-per-column rule (ADR-256 Phase 5i), so its
    // header · body slots list nothing; the owner's Insert Column · Insert Row (`itemInsert`,
    // `ownerItemInsert.test.ts`) is their way in.
    // (ADR-315 Phase 5 `e266201f6`: the TableFooter's totals row follows the columns the same way.)
    expect(empty).toEqual([
      "table TableHeader",
      "table TableBody",
      "table TableFooter",
    ]);
    // (Inserts every listed choice of every palette type: ~4s alone — over the 5s default when the
    // unit project runs in parallel. 2026-12-03, 4-core cloud container: 30 s in a full run.)
  }, 120_000);

  // ADR-256 F4 — the slot on an origin's root (ListBox · Toolbar · Form …) fills from the instance.
  it("an instance fills its component's root slot from its own selection", async () => {
    const { workspace, graph } = await open();
    const place = (name: string) => {
      const instance = workspace.newId("node") as NodeId;
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [
            {
              kind: "node",
              id: instance,
              definitionId:
                `lib:definition:origin-component-${name}` as DefinitionId,
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [instance],
          newId: workspace.newId,
        }),
      );
      return { kind: "node" as const, id: instance };
    };
    const toolbar = place("toolbar");
    expect(catalogSlotPosition(graph, toolbar)?.slot.name).toBe("Actions");
    const options = catalogSlotInsertOptions(graph, toolbar);
    const button = options.find((option) => option.label === "Button");
    expect(button).toBeTruthy();
    workspace.execute(
      catalogSlotCommands.fill(
        catalogSlotTarget(graph, toolbar)!,
        button!.definitionId,
        workspace.newId,
      ),
    );
    // The first fill makes the template's 6 icons and divider the instance's own, then appends the Button.
    const fill = catalogSlotPosition(graph, toolbar)?.fillIds ?? [];
    expect(fill).toHaveLength(8);
    const added = graph.getEntry(fill[7]);
    expect(
      added?.kind === "node" && definitionTypeName(graph, added.definitionId),
    ).toBe("Button");

    const listbox = place("listbox");
    expect(
      catalogSlotInsertOptions(graph, listbox).map((option) =>
        definitionTypeName(graph, option.definitionId),
      ),
      // (No deprecated `Section` · list-level `Header` — 2026-10-22. Its empty state beside the
      // items — RAC `renderEmptyState`, 2026-10-23. A section's S2 Divider — 2026-11-22.)
    ).toEqual([
      "ListBoxItem",
      "ListBoxSection",
      "Separator",
      "IllustratedMessage",
    ]);
    // A group's root slot takes its items (`GROUP_ITEM_TYPES`), not the ~70 Library origins
    // (2026-10-22 user 「buttonGroup slot 추가에 왜 이렇게 많은 컴퍼넌트」) — and of the project's
    // components, the ones drawn by an item type.
    const component = (name: string, from: string) => {
      const node = place(from);
      workspace.execute(
        createComponent({ id: node.id, name, newId: workspace.newId }),
      );
    };
    component("Save button", "button");
    component("Status badge", "badge");
    expect(
      catalogSlotInsertOptions(graph, place("buttongroup")).map(
        (option) => option.label,
      ),
    ).toEqual(["Button", "Save button"]);
    for (const [name, item] of [
      ["buttongroup", "Button"],
      ["togglebuttongroup", "ToggleButton"],
      ["avatargroup", "Avatar"],
      ["accordion", "Disclosure"],
      ["nav", "Link"],
    ] as const) {
      const group = place(name);
      const types = catalogSlotInsertOptions(graph, group).map((option) =>
        definitionTypeName(graph, option.definitionId),
      );
      expect(types, name).toEqual(
        name === "buttongroup" ? [item, item] : [item],
      );
    }
    // A plain page node has no slot position.
    expect(catalogSlotPosition(graph, { kind: "node", id: BODY })).toBe(
      undefined,
    );
  });

  // 2026-12-05 user 「parts(slot) 는 전체 컴퍼넌트가 모두 추가되게 되어있는데 gantt에 slot 기능이
  // 필요한것인가?」 → 「목록만 좁힘」: the Gantt's `Parts` slot stays (a placed Gantt owns its
  // Toolbar · Table · editor, ADR-334 parts move anywhere in it), its list offers what the root's
  // RAC contexts link — not the ~70 Library origins.
  it("a Gantt's Parts slot lists its toolbar and the parts its contexts link", async () => {
    const { workspace, graph } = await open();
    const gantt = workspace.newId("node") as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: gantt,
            definitionId:
              "lib:definition:origin-component-gantt" as DefinitionId,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [gantt],
        newId: workspace.newId,
      }),
    );
    const target = { kind: "node" as const, id: gantt };
    const position = catalogSlotPosition(graph, target);
    expect(position?.slot.name).toBe("Parts");
    // (Placed, it owns its parts — the slot is what makes them its nodes.)
    expect(position?.fillIds?.length).toBe(3);
    const options = catalogSlotInsertOptions(graph, target);
    expect(
      options.map((option) => definitionTypeName(graph, option.definitionId)),
    ).toEqual(["Toolbar", "Heading", "Button", "ActionButton", "Select"]);
    // Each one goes in (the list is checked like the insert).
    for (const option of options)
      workspace.execute(
        catalogSlotCommands.fill(
          catalogSlotTarget(graph, target)!,
          option.definitionId as DefinitionId,
          workspace.newId,
        ),
      );
    expect(catalogSlotPosition(graph, target)?.fillIds).toHaveLength(
      3 + options.length,
    );
  });
});
