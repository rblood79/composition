// @vitest-environment jsdom
/**
 * 고친 버그를 속성으로 — 컬렉션 항목 key 는 복사 뒤에도 유일하다.
 *
 * - 1195f3956: duplicateNodes · pasteNodes 가 항목 `id` (RAC key) 를 그대로 복사해, 같은 그룹에
 *   key 가 겹치면 RAC 가 「Duplicate key」 를 던지고 Preview 가 멈췄다.
 *   → 복제 · 붙여넣기 · 이동 (항목 하나 · 여러 그룹에서 고른 여럿 · 그룹 전체, 어떤 순서로 몇
 *   번이든) 뒤 모든 그룹의 항목 key 는 유일하다.
 *
 * 한 입력의 정답표는 `selectBoxCopyKeys.test.tsx`.
 */
import "fake-indexeddb/auto";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import {
  copyNodes,
  duplicateNodes,
  insertNodes,
  moveNodes,
  pasteNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  CommandDraft,
  locate,
} from "../../../../../../packages/shared/src/catalog/commands/context";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;

/** The collections under test: owner type → item type. */
const FAMILIES = [
  { owner: "SelectBoxGroup", item: "SelectBox" },
  { owner: "ListBox", item: "ListBoxItem" },
] as const;

type Op =
  | { kind: "duplicate"; group: number; item: number }
  | { kind: "pasteItem"; from: number; item: number; into: number }
  /** An item of each of two groups, pasted or moved into a third. */
  | {
      kind: "pasteItems" | "moveItems";
      from: readonly [number, number];
      item: number;
      into: number;
    }
  | { kind: "pasteGroup"; group: number };

const op: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    kind: fc.constant("duplicate" as const),
    group: fc.nat(),
    item: fc.nat(),
  }),
  fc.record({
    kind: fc.constant("pasteItem" as const),
    from: fc.nat(),
    item: fc.nat(),
    into: fc.nat(),
  }),
  fc.record({
    kind: fc.constantFrom("pasteItems" as const, "moveItems" as const),
    from: fc.tuple(fc.nat(), fc.nat()),
    item: fc.nat(),
    into: fc.nat(),
  }),
  fc.record({ kind: fc.constant("pasteGroup" as const), group: fc.nat() }),
);

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

function open(family: (typeof FAMILIES)[number]) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:collection-keys" as EntryId<"project">,
        name: "Collection keys",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `collection-keys-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const group = "project:node:group" as NodeId;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: group,
          definitionId: catalogPaletteDefinitionId(library, family.owner),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [group],
      newId: workspace.newId,
    }),
  );
  const records = () => [...workspace.root.domInputs.values()];
  const typeOf = (r: ReturnType<typeof records>[number]) =>
    workspace.root.typeOf(r);
  /** Each collection's items: their resolved key and owned node. */
  const groups = () =>
    records()
      .filter((r) => typeOf(r) === family.owner)
      .map((owner) => {
        const items: { key: string; node: NodeId }[] = [];
        const visit = (id: string) => {
          const r = workspace.root.domInputs.get(id);
          if (!r) return;
          if (typeOf(r) === family.item) {
            items.push({
              key: String(r.props.id),
              node: r.id.split("::").pop() as NodeId,
            });
            return;
          }
          if (typeOf(r) === family.owner && r !== owner) return;
          r.children.forEach(visit);
        };
        owner.children.forEach(visit);
        return { node: owner.id.split("::").pop() as NodeId, items };
      });
  return { workspace, groups };
}

function apply(scene: ReturnType<typeof open>, step: Op) {
  const { workspace } = scene;
  const groups = scene.groups().filter((g) => g.items.length > 0);
  if (groups.length === 0) return;
  const pick = <T>(list: readonly T[], n: number) => list[n % list.length]!;
  try {
    if (step.kind === "duplicate") {
      const item = pick(pick(groups, step.group).items, step.item);
      workspace.execute(
        duplicateNodes({ ids: [item.node], newId: workspace.newId }),
      );
    } else if (step.kind === "pasteItem") {
      const item = pick(pick(groups, step.from).items, step.item);
      const into = pick(groups, step.into);
      workspace.execute(
        pasteNodes({
          clipboard: copyNodes(workspace.root.runtime.graph, [item.node]),
          parent: { kind: "node", id: into.node },
          newId: workspace.newId,
        }),
      );
    } else if (step.kind === "pasteGroup") {
      const group = pick(groups, step.group);
      workspace.execute(
        pasteNodes({
          clipboard: copyNodes(workspace.root.runtime.graph, [group.node]),
          parent: { kind: "node", id: BODY },
          newId: workspace.newId,
        }),
      );
    } else {
      const ids = [
        ...new Set(
          step.from.map((n) => pick(pick(groups, n).items, step.item).node),
        ),
      ];
      const graph = workspace.root.runtime.graph;
      // (Where the group's items are: its own list, or the slot its instance fills.)
      const { parent } = locate(
        new CommandDraft(graph),
        pick(groups, step.into).items[0]!.node,
      );
      workspace.execute(
        step.kind === "moveItems"
          ? moveNodes({ ids, parent, newId: workspace.newId })
          : pasteNodes({
              clipboard: copyNodes(graph, ids),
              parent,
              newId: workspace.newId,
            }),
      );
    }
  } catch (error) {
    // A refused edit (the command's own validation) is fine — the document is unchanged.
    if (!(error instanceof Error && "code" in error)) throw error;
  }
}

describe("collection item keys stay unique under copies and moves (1195f3956)", () => {
  for (const family of FAMILIES) {
    it(`${family.owner}: any sequence of duplicates, pastes and moves`, () => {
      fc.assert(
        fc.property(fc.array(op, { minLength: 1, maxLength: 5 }), (steps) => {
          const scene = open(family);
          apply(scene, { kind: "pasteGroup", group: 0 });
          // The placed collection starts with its template's items (more than one).
          expect(scene.groups()[0]!.items.length).toBeGreaterThan(1);
          for (const step of steps) {
            apply(scene, step);
            for (const group of scene.groups()) {
              const keys = group.items.map((i) => i.key);
              expect(new Set(keys).size, JSON.stringify(keys)).toBe(
                keys.length,
              );
            }
          }
        }),
        {
          numRuns: 25,
          examples: [
            // (An item in the group's own child list, then one put into its slot.)
            [
              [
                { kind: "pasteItem", from: 0, item: 0, into: 0 },
                { kind: "pasteItems", from: [0, 0], item: 2, into: 0 },
              ],
            ],
          ],
        },
      );
    });
  }
});
