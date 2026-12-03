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
 *    export gives the same entries. Was REFUTED (F3) — fixed: a value the load would rewrite is
 *    refused on write. Proven for the S2 table over L1's partition.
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
/** Commits `node` onto a page: the graph, or the refusal's code. */
function commit(node: NodeEntry): { graph: CatalogGraph } | { code: string } {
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
  } catch (error) {
    return { code: String((error as { code?: string }).code ?? error) };
  }
  return { graph };
}

const reloaded = (graph: CatalogGraph, id: string) =>
  canonical(
    createCatalogGraph(
      JSON.parse(JSON.stringify(graph.exportDocument())),
      library,
    ).getEntry(id),
  );

const PROBE = "project:node:probe";

/** L2 for one node: refused, or the reload (and the frozen export's reopen) gives it back. */
function saveReloadHolds(node: NodeEntry): "refused" | "identity" {
  const result = commit(node);
  if ("code" in result) return "refused";
  const { graph } = result;
  expect(reloaded(graph, PROBE)).toBe(canonical(graph.getEntry(PROBE)));
  expect(() =>
    createCatalogGraph(graph.exportDocument(), library),
  ).not.toThrow();
  return "identity";
}

describe("L2 save → reload is the identity", () => {
  it("holds for a value already in S2 form (control)", () => {
    expect(
      saveReloadHolds(
        nodeOf("Checkbox", {
          props: { isEmphasized: { kind: "set", value: true } },
        }),
      ),
    ).toBe("identity");
  });

  it("every S2 rule × every value of its input partition: refused, or reloaded unchanged", () => {
    // The same finite partition as L1 — so this is a proof over the S2 table, not a sample.
    const outcomes = { refused: 0, identity: 0 };
    for (const [type, rules] of Object.entries(CATALOG_S2_PROP_MIGRATIONS))
      for (const key of Object.keys(rules))
        for (const value of [...DOMAIN, "mask"]) {
          const write =
            value === "mask"
              ? { kind: "mask" as const }
              : { kind: "set" as const, value: value as never };
          outcomes[
            saveReloadHolds(nodeOf(type, { props: { [key]: write } }))
          ]++;
        }
    expect(outcomes.refused).toBeGreaterThan(0);
    expect(outcomes.identity).toBeGreaterThan(0);
  });

  it("table Column · Cell widths in sizing · visual · props: refused, or reloaded unchanged", () => {
    const values = ["12", "12px", "25%", "2fr", "auto", 12, 0, null];
    for (const type of ["Column", "Cell"])
      for (const scope of ["sizing", "visual", "props"] as const)
        for (const key of ["width", "minWidth", "maxWidth", "defaultWidth"])
          for (const value of values)
            saveReloadHolds(
              nodeOf(type, { [scope]: { [key]: { kind: "set", value } } }),
            );
  });

  // F3 (fixed — 「쓸 때 거부」): the validator accepted values the load migration rewrites, so the
  // edit showed in the session and changed on the next load (or on opening the exported file).
  const refusal = (node: NodeEntry) => {
    const result = commit(node);
    return "code" in result ? result.code : "committed";
  };

  it('F3a (fixed) TextField type "number" is refused on write', () => {
    expect(
      refusal(
        nodeOf("TextField", {
          props: { type: { kind: "set", value: "number" } },
        }),
      ),
    ).toBe("LOAD_REWRITES_VALUE");
  });

  it("F3b (fixed) a Cell's Styles width is refused on write", () => {
    expect(
      refusal(nodeOf("Cell", { sizing: { width: { kind: "set", value: 120 } } })),
    ).toBe("LOAD_REWRITES_VALUE");
  });

  it("F3c (fixed) a Column's Styles width is refused on write (its width is the width prop)", () => {
    expect(
      refusal(
        nodeOf("Column", { sizing: { width: { kind: "set", value: 120 } } }),
      ),
    ).toBe("LOAD_REWRITES_VALUE");
    expect(
      refusal(nodeOf("Column", { props: { width: { kind: "set", value: 120 } } })),
    ).toBe("committed");
  });

  it('F3d (fixed) a Checkbox\'s old variant "emphasized" is refused, so no frozen export holds one', () => {
    expect(
      refusal(
        nodeOf("Checkbox", {
          props: { variant: { kind: "set", value: "emphasized" } },
        }),
      ),
    ).toBe("LOAD_REWRITES_VALUE");
  });
});
