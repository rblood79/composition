import "fake-indexeddb/auto";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createComponent,
  duplicateNodes,
  removeTargets,
} from "../../../../../../packages/shared/src/catalog/commands";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { SAMPLE_MODELS } from "../../panels/datatable/presets/world/models";
import type { SampleUse } from "../../panels/datatable/presets/world/types";
import {
  SAMPLE_USES,
  sampleUseModels,
  sampleUsesOf,
} from "../../panels/datatable/presets/world/uses";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogItemTextsCommand } from "../rowTemplate";
import { SAMPLE_CHART_TABLES } from "../../panels/datatable/presets/world/chartTables";
import { findSampleWorlds } from "../../panels/datatable/presets/world/mark";
import { applyOps, buildWorld, worlds } from "./support/sampleWorldBuild";
import { type ConnectSite, openConnect, shown } from "./support/sampleConnect";
import { tables } from "./support/sampleWorldHarness";

/**
 * ADR-355 Phase 5-B — the case table of the connection (breakdown §16):
 * K1 a component connected before reads the same as one connected first · K2 one step, one undo ·
 * K3 the rows that were there stay · K4 a refusal writes nothing — over the component (a Chart's
 * kind), what it was connected to before, and what of the world is in the document.
 */
const INDUSTRY = "manufacturing";
const KINDS = [
  ...new Set(
    SAMPLE_USES.flatMap((use) =>
      (use.charts ?? [""]).map((type) => `${use.component}|${type}`),
    ),
  ),
];
const usesOf = (kind: string) => {
  const [component, type] = kind.split("|") as [string, string];
  return sampleUsesOf(INDUSTRY, component, type || undefined);
};
/** A person's own table, its fields called as a Chart's default columns and an item's texts are. */
const OWN = {
  op: "create_collection",
  id: "own",
  name: "own",
  keyField: "o-id",
  schema: [
    ...["id", "category", "series", "description", "label"].map((key) => ({
      id: `o-${key}`,
      key,
      type: "string",
    })),
    { id: "o-value", key: "value", type: "number" },
    { id: "o-start", key: "start", type: "date" },
    { id: "o-obj", key: "obj", type: "object" },
  ],
  rows: [
    {
      id: "1",
      category: "a",
      series: "s",
      description: "d",
      label: "l",
      value: 3,
      start: "2026-01-02",
      obj: { name: "team" },
    },
  ],
} as never;

/** What is stored of the node and the items under it, without ids. */
function stored(site: ConnectSite, id: NodeId): unknown {
  // (The document's world, and the tables made by themselves.)
  const made = [
    ...worlds(),
    ...Object.keys(SAMPLE_CHART_TABLES).flatMap((name) =>
      findSampleWorlds(tables(), [name]),
    ),
  ].map(({ world }) => world);
  const read = (at: NodeId): unknown => {
    const {
      definitionId,
      props,
      binding,
      repeat,
      children,
      descendantOverrides,
    } = site.node(at);
    const { id: _key, ...rest } = props;
    return {
      definitionId,
      props: rest,
      binding,
      repeat,
      children: [
        ...children,
        ...descendantOverrides.flatMap(
          (item) => (item as { childIds?: readonly NodeId[] }).childIds ?? [],
        ),
      ].map(read),
      patches: descendantOverrides
        .filter((item) => item.kind !== "fillSlot")
        .map((item) => JSON.stringify("props" in item ? item.props : item.kind))
        // (A sample text the rows do not show may be let go: 「Unread messages」.)
        .filter(
          (text) => text.includes("{#") || !text.startsWith('{"children"'),
        ),
    };
  };
  return JSON.parse(
    made.reduce(
      (text, world) => text.replaceAll(world, "W"),
      JSON.stringify(read(id)),
    ),
  );
}

beforeAll(async () => {
  await loadFormulaEngine();
});

describe("ADR-355 — a component is connected", () => {
  it("K1 · K2 · K3 whatever it read before and whatever is in the document", async () => {
    let joined = 0;
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...KINDS),
        fc.nat(),
        fc.array(fc.option(fc.nat(), { nil: undefined }), { maxLength: 2 }),
        fc.constantFrom("none", "shared", "model", "all"),
        async (kind, pick, before, state) => {
          const uses = usesOf(kind);
          fc.pre(uses.length > 0);
          const use: SampleUse = uses[pick % uses.length]!;
          const [component, type] = kind.split("|") as [string, string];
          // (The other run connects a second one first: the same tables — and their added fields — are there.)
          const run = async (own: boolean) => {
            const site = await openConnect("connect-any");
            await applyOps([OWN]);
            if (state !== "none")
              await applyOps(
                buildWorld(
                  { industry: INDUSTRY },
                  state === "shared"
                    ? []
                    : SAMPLE_MODELS.filter((model) =>
                        state === "all"
                          ? model.industries.includes(INDUSTRY)
                          : sampleUseModels(use).includes(model),
                      ),
                ).ops,
              );
            const id = site.add(component, type || undefined);
            const first = own ? id : site.add(component, type || undefined);
            for (const other of before)
              if (other === undefined)
                site.workspace.execute(
                  catalogBindingCommand(
                    [{ kind: "node", id: site.owner(first).id }],
                    {
                      collectionId: "data:collection:own",
                      fieldMap: {},
                    } as never,
                    site.workspace.newId,
                  ),
                );
              else
                await site.connect(
                  first,
                  uses[other % uses.length]!,
                  INDUSTRY,
                  undefined,
                  true,
                );
            const rows = new Map(
              tables().map((table) => [table.id, table.mockData]),
            );
            const depth = site.workspace.runtime.historyDepth.undo;
            const past = structuredClone(site.node(id));
            await site.connect(id, use, INDUSTRY, undefined, true);
            expect(site.workspace.runtime.historyDepth.undo).toBe(depth + 1);
            for (const table of tables())
              if (rows.has(table.id) && state !== "none")
                // (A reference to a document of a model that came later is a new field's.)
                expect(table.mockData.length).toBe(rows.get(table.id)!.length);
            const read = {
              stored: stored(site, id),
              shown: shown(site, id).sort(),
            };
            const tableCount = tables().length;
            site.workspace.undo();
            await site.workspace.runtime.settled();
            expect(site.node(id)).toEqual(past);
            expect(tables().length).toBe(rows.size);
            joined += tableCount > rows.size ? 1 : 0;
            return read;
          };
          expect(await run(true)).toEqual(await run(false));
        },
      ),
      { numRuns: Number(process.env.RUNS ?? 60) },
    );
    expect(joined).toBeGreaterThan(10);
  }, 120_000);

  it("K4: an element that is gone, connected elsewhere, or made another kind", async () => {
    for (const change of ["deleted", "connected", "kind"] as const) {
      const site = await openConnect("connect-refused");
      await applyOps([OWN]);
      const id = site.add("Chart", "bar");
      const at = site.target(id);
      const { workspace } = site;
      if (change === "deleted")
        workspace.execute(
          removeTargets({ targets: [{ kind: "node", id: id }] }),
        );
      else if (change === "connected")
        workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id }],
            { collectionId: "data:collection:own", fieldMap: {} } as never,
            workspace.newId,
          ),
        );
      else
        workspace.execute(() => ({
          label: "kind",
          ops: [
            {
              kind: "patchNodeProp",
              id,
              key: "chartType",
              write: { kind: "set", value: "pie" },
            } as never,
          ],
        }));
      const revision = workspace.runtime.graph.revision;
      await expect(
        site.connect(id, usesOf("Chart|bar")[0]!, INDUSTRY, at),
      ).rejects.toThrow(/QUICK_CONNECT_/);
      expect(workspace.runtime.graph.revision).toBe(revision);
      expect(tables()).toHaveLength(1);
    }
  });

  it("K4: a field the use reads was taken away — told, nothing written", async () => {
    const site = await openConnect("connect-lost");
    const made = buildWorld({ industry: INDUSTRY }, []);
    await applyOps(made.ops);
    await applyOps([
      {
        op: "remove_field",
        collectionId: made.tables.people!.collectionId,
        fieldId: made.tables.people!.fieldIds.jobFamily!,
      } as never,
    ]);
    const id = site.add("GridList");
    const revision = site.workspace.runtime.graph.revision;
    const use = usesOf("GridList|").find((one) => one.table === "§people")!;
    await expect(site.connect(id, use, INDUSTRY)).rejects.toMatchObject({
      mismatches: [{ kind: "field", field: "직군" }],
    });
    expect(site.workspace.runtime.graph.revision).toBe(revision);
  });

  const TEXTS = [
    "GridList",
    "ListBox",
    "CardView",
    "SelectBoxGroup",
    "Timeline",
  ];
  const toOwn = (site: ConnectSite, id: NodeId, bound = true) =>
    site.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id }],
        bound
          ? ({ collectionId: "data:collection:own", fieldMap: {} } as never)
          : undefined,
        site.workspace.newId,
      ),
    );

  it.each([...TEXTS, "Card"])(
    "K5 %s: another table connected any other way, and none, leave no field of the sample's",
    async (type) => {
      for (const use of usesOf(`${type}|`)) {
        const site = await openConnect("connect-after");
        await applyOps([OWN]);
        const [id, plainOne] = [site.add(type), site.add(type)];
        await site.connect(id, use, INDUSTRY);
        toOwn(site, id);
        toOwn(site, plainOne);
        expect(shown(site, id).sort()).toEqual(shown(site, plainOne).sort());
        toOwn(site, id, false);
        expect(JSON.stringify(site.node(id))).not.toContain("{#");
      }
    },
  );

  it.each(TEXTS)(
    "K6 %s: an instance is connected and the others of its component stay",
    async (type) => {
      for (const isBound of [true, false]) {
        const site = await openConnect("connect-instance");
        await applyOps([OWN]);
        const { workspace } = site;
        const id = site.add(type);
        if (isBound) toOwn(site, id);
        const made = workspace.execute(
          createComponent({ id, name: "Mine", newId: workspace.newId }),
        );
        const [first] = (made.plan.selectAfter ?? [id]) as NodeId[];
        const second = workspace.execute(
          duplicateNodes({ ids: [first!], newId: workspace.newId }),
        ).plan.selectAfter![0] as NodeId;
        const before = shown(site, second).sort();
        expect(before.length).toBeGreaterThan(0);
        const use = usesOf(`${type}|`)[0]!;
        await site.connect(first!, use, INDUSTRY);
        expect([isBound, shown(site, second).sort()]).toEqual([
          isBound,
          before,
        ]);
        expect(
          shown(site, first!).filter((text) => text.includes("{#")),
        ).toEqual([]);
      }
    },
  );

  it.each(["GridList", "ListBox", "CardView", "Timeline"])(
    "K7 %s: what the author wrote stays — another view of the table, unbound and back",
    async (type) => {
      for (const text of [
        "{#o-category}",
        "{#o-obj.name}",
        "at {#o-value|number}",
        "{description}",
      ]) {
        const site = await openConnect("connect-authored");
        await applyOps([OWN]);
        const id = site.add(type);
        toOwn(site, id);
        site.workspace.execute(
          catalogItemTextsCommand(id, { description: text }),
        );
        const before = shown(site, id);
        site.workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id }],
            {
              collectionId: "data:collection:own",
              fieldMap: {},
              view: {
                where: { id: "w", op: "and", items: [] },
                sort: [
                  { field: ["data:field:o-value"], direction: "ascending" },
                ],
              },
            } as never,
            site.workspace.newId,
          ),
        );
        expect([text, shown(site, id)]).toEqual([text, before]);
        expect(JSON.stringify(site.graph.exportDocument())).toContain(text);
      }
      // (Nothing written: the row's own description is there again.)
      const site = await openConnect("connect-again");
      await applyOps([OWN]);
      const id = site.add(type);
      toOwn(site, id);
      const before = shown(site, id).sort();
      toOwn(site, id, false);
      toOwn(site, id);
      expect(shown(site, id).sort()).toEqual(before);
    },
  );
});
