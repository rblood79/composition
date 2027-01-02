import "fake-indexeddb/auto";
import fc from "fast-check";
import { beforeAll, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { createCatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { CATALOG_S2_PROP_MIGRATIONS } from "../../../../../../packages/shared/src/catalog/document/s2PropAlignment";
import type {
  CatalogDocument,
  CatalogLibrary,
  NodeEntry,
  PropWrites,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { applyCatalogTransaction } from "../../../../../../packages/shared/src/catalog/transactions/transaction";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";

/**
 * ADR-359 Phase 1 — opening a document changes neither what the author wrote nor the object it was
 * given. Axes: where the color is written × the sharing beside it × the value × a frozen input.
 */
const SHARED = "lib:definition:origin-component-colorpicker--shared";
const PLAIN = "lib:definition:type-ColorPicker";
const NODE = "project:node:probe";
const OVERRIDE = "project:definitionOverride:probe";
const PROJECT = "project:project:adr359-load";

let library: CatalogLibrary;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
}, 120_000);

const freeze = <T>(value: T): T => {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** A project with one node of `definitionId`, and one override of it. */
function documentOf(
  definitionId: string,
  node: PropWrites,
  override?: PropWrites,
): CatalogDocument {
  const document = json(
    newCatalogProjectDocument({ projectId: PROJECT as never, name: "Load" }),
  ) as unknown as {
    entries: Record<string, { children?: string[]; overrideIds?: string[] }>;
  };
  const body = document.entries["project:node:home-body"]!;
  body.children = [...(body.children ?? []), NODE];
  document.entries[NODE] = {
    kind: "node",
    id: NODE,
    definitionId,
    children: [],
    props: node,
    visual: {},
    sizing: {},
    descendantOverrides: [],
  } as never;
  if (override) {
    document.entries[OVERRIDE] = {
      kind: "definitionOverride",
      id: OVERRIDE,
      targetId: definitionId,
      defaults: override,
      visual: {},
      stateRules: {},
    } as never;
    document.entries[PROJECT]!.overrideIds = [OVERRIDE];
  }
  return document as unknown as CatalogDocument;
}

const color = fc.constantFrom<PropWrites>(
  { defaultValue: { kind: "set", value: "#1247bb" } },
  { defaultValue: { kind: "set", value: "hsl(20, 50%, 50%)" } },
  { defaultValue: { kind: "mask" } },
  {},
);
const sharing = fc.constantFrom<PropWrites>(
  {},
  { sharesColor: { kind: "set", value: true } },
  { sharesColor: { kind: "set", value: false } },
  { sharesColor: { kind: "mask" } },
);
const writes = fc
  .tuple(color, sharing)
  .map(([a, b]): PropWrites => ({ ...a, ...b }));

it("keeps a ColorPicker's color wherever it is written, and the caller's object", async () => {
  let opened = 0;
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(SHARED, PLAIN),
      writes,
      fc.option(writes, { nil: undefined }),
      fc.boolean(),
      async (definitionId, node, override, frozen) => {
        const given = documentOf(definitionId, node, override);
        const before = JSON.stringify(given);
        if (frozen) freeze(given);
        let graph;
        try {
          graph = createCatalogGraph(given, library);
        } catch (error) {
          // (shared without a color of its own or of its origin — refused, not rewritten)
          expect((error as { code?: string }).code).toBe(
            "PROP_COMBINATION_MISMATCH",
          );
          expect(JSON.stringify(given)).toBe(before);
          return;
        }
        opened += 1;
        expect(JSON.stringify(given)).toBe(before);
        const now = json(graph.exportDocument());
        expect((now.entries[NODE] as NodeEntry).props).toEqual(node);
        if (override)
          expect(now.entries[OVERRIDE]).toMatchObject({ defaults: override });
        // A store made from it, opened again — and a file of that.
        const storage = new CatalogStorage(indexedDB, `l-${Math.random()}`);
        await storage.create(given, library);
        expect(JSON.stringify(given)).toBe(before);
        const again = json(
          (await storage.loadGraph(PROJECT as never, library)).exportDocument(),
        );
        expect(again).toEqual(now);
        expect(json(await storage.load(PROJECT as never, library))).toEqual(
          now,
        );
      },
    ),
    { numRuns: 60 },
  );
  expect(opened).toBeGreaterThan(20);
}, 60_000);

it("what is no color opens as it did: dropped, and refused where the color is shared", () => {
  const set = (value: unknown) => ({ kind: "set", value }) as never;
  const open = (
    definitionId: string,
    node: PropWrites,
    override?: PropWrites,
  ) => {
    try {
      const { entries } = createCatalogGraph(
        freeze(documentOf(definitionId, node, override)),
        library,
      ).exportDocument();
      return json({
        node: (entries[NODE] as NodeEntry).props,
        ...(override
          ? { override: (entries[OVERRIDE] as { defaults?: unknown }).defaults }
          : {}),
      });
    } catch (error) {
      return (error as { code?: string }).code;
    }
  };
  for (const bad of ["blue", "", 5]) {
    const color = { defaultValue: set(bad) };
    const off = { sharesColor: set(false) };
    const on = { sharesColor: set(true) };
    expect(open(PLAIN, color)).toEqual({ node: {} });
    expect(open(PLAIN, {}, color)).toEqual({ node: {}, override: {} });
    expect(open(SHARED, {}, color)).toEqual({ node: {}, override: {} });
    for (const at of [PLAIN, SHARED]) {
      expect(open(at, { ...color, ...off })).toEqual({ node: off });
      expect(open(at, {}, { ...color, ...off })).toEqual({
        node: {},
        override: off,
      });
      expect(open(at, { ...color, ...on })).toBe("PROP_TYPE_MISMATCH");
    }
    expect(open(SHARED, color)).toBe("PROP_TYPE_MISMATCH");
  }
  for (const at of [PLAIN, SHARED]) {
    expect(open(at, { variant: set("x") })).toEqual({ node: {} });
    expect(open(at, {}, { variant: set("x") })).toEqual({
      node: {},
      override: {},
    });
  }
});

it("the color is one command, and the command's document is the one a load reads", () => {
  const graph = createCatalogGraph(
    documentOf(SHARED, {}, { sharesColor: { kind: "set", value: true } }),
    library,
  );
  for (const change of [
    { defaultValue: { kind: "set", value: "#1247bb" } },
    {
      defaultValue: { kind: "set", value: "#1247bb" },
      sharesColor: { kind: "set", value: false },
    },
    {},
  ] as PropWrites[]) {
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "color" },
      ops: [
        {
          kind: "put",
          entry: {
            ...(graph.getEntry(OVERRIDE) as object),
            defaults: change,
          } as never,
        } as never,
      ],
    });
    const now = json(graph.exportDocument());
    expect(now.entries[OVERRIDE]).toMatchObject({ defaults: change });
    expect(
      json(createCatalogGraph(json(now), library).exportDocument()),
    ).toEqual(now);
  }
});

it("an old value is still turned into its S2 form — in the graph, not in the given document", () => {
  let turned = 0;
  for (const [type, rules] of Object.entries(CATALOG_S2_PROP_MIGRATIONS))
    for (const key of Object.keys(rules)) {
      const definitionId = `lib:definition:type-${type}`;
      const accepts = library.definitions.get(definitionId as never)?.accepts;
      const value = {
        accentColor: "red",
        isDisabled: true,
        children: "Old",
        maxVisibleMonths: 2,
        type: "number",
        fillStyle: "outline",
        size: "M",
        variant: "accent",
      }[key];
      if (!accepts || value === undefined) continue;
      const given = freeze(
        documentOf(definitionId, { [key]: { kind: "set", value } as never }),
      );
      try {
        const now = createCatalogGraph(given, library).getEntry(
          NODE,
        ) as NodeEntry;
        if (now.props[key] === undefined) turned += 1;
      } catch (error) {
        expect((error as Error).constructor.name, `${type}.${key}`).toBe(
          "CatalogValidationError",
        );
      }
    }
  expect(turned).toBeGreaterThan(10);
});
