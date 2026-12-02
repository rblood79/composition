import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../document/codeCatalogLibrary";
import { createG1Fixture } from "../../document/fixture";
import { CatalogGraph, createCatalogGraph } from "../../document/graph";
import {
  CATALOG_S2_PROP_MIGRATIONS,
  migrateCatalogEntriesS2,
  migrateCatalogTableColumns,
} from "../../document/s2PropAlignment";
import type {
  CatalogDocument,
  CatalogEntry,
  CatalogLibrary,
  NodeEntry,
} from "../../document/types";
import { applyCatalogTransaction } from "../../transactions/transaction";
import { canonical } from "./graphFixture";

/**
 * Load-path invariants: the migrations `createCatalogGraph` runs on every load (storage · import ·
 * preview snapshot · publish).
 *
 * L1 the migrations are idempotent — M(M(d)) = M(d) — proven for the S2 prop table by exhausting
 *    its finite input partition: every migration rule branches only on literals written in
 *    `s2PropAlignment.ts`, so the domain {every literal in that file} ∪ {a non-literal string,
 *    numbers, booleans, an object, a mask} covers every branch of every rule.
 * L2 save → reload is the identity: whatever a transaction commits, `createCatalogGraph` of its
 *    export gives the same entries. REFUTED (F3): the validator accepts pre-migration values.
 */

const SOURCE = readFileSync(
  new URL("../../document/s2PropAlignment.ts", import.meta.url),
  "utf8",
);
const LITERALS = [
  ...new Set([...SOURCE.matchAll(/"([^"\\\n]*)"/g)].map((match) => match[1]!)),
];
const DOMAIN: unknown[] = [
  ...LITERALS,
  "not-a-literal",
  0,
  1,
  2,
  3,
  1.5,
  -1,
  true,
  false,
  { kind: "token", tokenId: "lib:token:x" },
];

let library: CatalogLibrary;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
}, 120_000);

const nodeOf = (type: string, patch: Partial<NodeEntry> = {}): NodeEntry => ({
  kind: "node",
  id: "project:node:probe",
  definitionId: `lib:definition:type-${type}`,
  children: [],
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
  ...patch,
});

function migrateTwice(entry: CatalogEntry) {
  const once = { [entry.id]: structuredClone(entry) };
  migrateCatalogEntriesS2(once, library);
  migrateCatalogTableColumns(once, library);
  const first = canonical(once);
  const twice = structuredClone(once);
  const changed =
    migrateCatalogEntriesS2(twice, library) ||
    migrateCatalogTableColumns(twice, library);
  return { first, second: canonical(twice), changed };
}

describe("L1 load migrations are idempotent", () => {
  it("every S2 rule × every value of its input partition, one key at a time", () => {
    let cases = 0;
    for (const [type, rules] of Object.entries(CATALOG_S2_PROP_MIGRATIONS))
      for (const key of Object.keys(rules))
        for (const value of [...DOMAIN, "mask"]) {
          const write =
            value === "mask"
              ? { kind: "mask" as const }
              : { kind: "set" as const, value: value as never };
          const { first, second, changed } = migrateTwice(
            nodeOf(type, { props: { [key]: write } }),
          );
          expect(second, `${type}.${key}=${JSON.stringify(value)}`).toBe(first);
          expect(changed, `${type}.${key}=${JSON.stringify(value)}`).toBe(
            false,
          );
          cases++;
        }
    expect(cases).toBeGreaterThan(1000);
  });

  it("every S2 rule table with all of its keys written at once (pairs of values)", () => {
    for (const [type, rules] of Object.entries(CATALOG_S2_PROP_MIGRATIONS)) {
      const keys = Object.keys(rules);
      if (keys.length < 2) continue;
      for (const a of DOMAIN)
        for (const b of DOMAIN) {
          const props = Object.fromEntries(
            keys.map((key, index) => [
              key,
              { kind: "set", value: index % 2 ? b : a },
            ]),
          ) as NodeEntry["props"];
          const { first, second } = migrateTwice(nodeOf(type, { props }));
          expect(second, `${type} ${JSON.stringify(props)}`).toBe(first);
        }
    }
  });

  it("table Column · Cell widths in sizing · visual · props", () => {
    const values = [
      "12",
      "12px",
      "12.5px",
      "25%",
      "2fr",
      "auto",
      12,
      0,
      -3,
      null,
    ];
    for (const type of ["Column", "Cell"])
      for (const scope of ["sizing", "visual", "props"] as const)
        for (const key of ["width", "minWidth", "maxWidth", "defaultWidth"])
          for (const value of values) {
            const patch = { [scope]: { [key]: { kind: "set", value } } };
            const { first, second } = migrateTwice(nodeOf(type, patch));
            expect(second, `${type}.${scope}.${key}=${value}`).toBe(first);
          }
  });
});

function pageDocument(): CatalogDocument {
  const { document } = createG1Fixture();
  const entries = { ...document.entries };
  delete entries["project:node:cardA"];
  delete entries["project:node:cardB"];
  entries["project:page:main"] = {
    ...(entries["project:page:main"] as Extract<
      CatalogEntry,
      { kind: "page" }
    >),
    children: [],
  };
  return { ...document, entries };
}

/** Commit `node` onto the page; undefined when the validator refuses it. */
function committed(node: NodeEntry): CatalogGraph | undefined {
  const graph = new CatalogGraph(pageDocument(), library);
  const page = graph.getEntry("project:page:main")!;
  try {
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "write" },
      ops: [
        { kind: "put", entry: node },
        {
          kind: "put",
          entry: { ...page, children: [node.id] } as CatalogEntry,
        },
      ],
    });
  } catch {
    return undefined;
  }
  return graph;
}

const reloaded = (graph: CatalogGraph, id: string) =>
  canonical(
    createCatalogGraph(
      JSON.parse(JSON.stringify(graph.exportDocument())),
      library,
    ).getEntry(id),
  );

describe("L2 save → reload is the identity", () => {
  it("holds for a value already in S2 form (control)", () => {
    const graph = committed(
      nodeOf("Checkbox", {
        props: { isEmphasized: { kind: "set", value: true } },
      }),
    )!;
    expect(graph).toBeDefined();
    expect(reloaded(graph, "project:node:probe")).toBe(
      canonical(graph.getEntry("project:node:probe")),
    );
  });

  // F3 — the transaction validator accepts values the load migration rewrites: the edit shows in
  // the session and changes on the next load (or on opening the exported file).
  it.fails(
    'F3a TextField type "number" is accepted, then dropped on reload',
    () => {
      const graph = committed(
        nodeOf("TextField", {
          props: { type: { kind: "set", value: "number" } },
        }),
      );
      expect(graph).toBeDefined();
      expect(reloaded(graph!, "project:node:probe")).toBe(
        canonical(graph!.getEntry("project:node:probe")),
      );
    },
  );

  it.fails(
    "F3b a Cell's Styles width is accepted, then dropped on reload",
    () => {
      const graph = committed(
        nodeOf("Cell", { sizing: { width: { kind: "set", value: 120 } } }),
      );
      expect(graph).toBeDefined();
      expect(reloaded(graph!, "project:node:probe")).toBe(
        canonical(graph!.getEntry("project:node:probe")),
      );
    },
  );

  it.fails(
    "F3c a Column's sizing width becomes its width prop on reload",
    () => {
      const graph = committed(
        nodeOf("Column", { sizing: { width: { kind: "set", value: 120 } } }),
      );
      expect(graph).toBeDefined();
      expect(reloaded(graph!, "project:node:probe")).toBe(
        canonical(graph!.getEntry("project:node:probe")),
      );
    },
  );

  it.fails(
    "F3d reopening the graph's own (frozen) export throws once a pre-migration value is in it",
    () => {
      const graph = committed(
        nodeOf("Checkbox", {
          props: { variant: { kind: "set", value: "emphasized" } },
        }),
      );
      expect(graph).toBeDefined();
      // The migration's own comment relies on this: "an exported document's entries are the graph's
      // frozen records, and Publish reopens one" — it deletes the old key from a frozen object.
      expect(() =>
        createCatalogGraph(graph!.exportDocument(), library),
      ).not.toThrow();
    },
  );
});
