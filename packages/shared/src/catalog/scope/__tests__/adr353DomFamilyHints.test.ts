/**
 * ADR-353 Phase 2 — the DOM family hints (`generated/domFamilyHints.ts`) are what the library gives
 * today, and reading them from a project file's text names the families the document's plan names.
 *
 * The hints only move a request earlier (Publish's boot module); a stale table would hint the wrong
 * families — a wasted request or a late one — without failing anything. So the file is checked here.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { prepareDesignSystemLibrary } from "../../designSystem/library";
import { LIBRARY_CONTRACT_VERSION } from "../../document/types";
import { buildDependencyTable } from "../buildDependencyTable";
import { buildDomFamilyHints } from "../buildDomFamilyHints";
import type { CatalogDependencyTable } from "../dependencyTable";
import { catalogDomFamilyHintsOf } from "../domFamilyHints";
import { CATALOG_DOM_FAMILY_HINTS } from "../generated/domFamilyHints";
import { requiredSetOf } from "../requiredSet";

let table: CatalogDependencyTable;

beforeAll(async () => {
  table = buildDependencyTable(await prepareDesignSystemLibrary());
}, 120_000);

/** A project file's text whose one page holds one node of `definitionId` (+ `more` entries). */
function fileOf(definitionId: string, more: object[] = []) {
  const entries = [
    {
      kind: "project",
      id: "project:project:hint",
      pageIds: ["project:page:home"],
    },
    { kind: "page", id: "project:page:home", children: ["project:node:body"] },
    {
      kind: "node",
      id: "project:node:body",
      definitionId: "lib:definition:type-body",
      children: ["project:node:one"],
    },
    { kind: "node", id: "project:node:one", definitionId, children: [] },
    ...more,
  ];
  const document = {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: "project:project:hint",
    rootId: "project:project:hint",
    entries: Object.fromEntries(
      entries.map((entry) => [(entry as { id: string }).id, entry]),
    ),
  };
  return { document, text: JSON.stringify({ document }, null, 2) };
}

describe("the DOM family hints", () => {
  it("the generated table is the library's (run `pnpm -F @composition/shared generate:dom-family-hints`)", () => {
    expect(CATALOG_DOM_FAMILY_HINTS).toEqual(buildDomFamilyHints(table));
  });

  it("a file's text names the families its document's plan names — every definition alone", () => {
    const different: string[] = [];
    for (const id of Object.keys(table.definitions)) {
      const { document, text } = fileOf(id);
      const hinted = catalogDomFamilyHintsOf(text, CATALOG_DOM_FAMILY_HINTS);
      const planned = requiredSetOf(document, table).domFamilies;
      if (hinted.join() !== planned.join())
        different.push(`${id}: ${hinted.join()} ≠ ${planned.join()}`);
    }
    expect(different).toEqual([]);
    expect(Object.keys(table.definitions).length).toBeGreaterThan(400);
  });

  it("a project definition's `bindingId` names its families", () => {
    const { document, text } = fileOf("project:definition:mine", [
      {
        kind: "definition",
        id: "project:definition:mine",
        bindingId: "button",
      },
    ]);
    const hinted = catalogDomFamilyHintsOf(text, CATALOG_DOM_FAMILY_HINTS);
    expect(hinted).toEqual(requiredSetOf(document, table).domFamilies);
    expect(hinted).toContain("button");
  });

  it("text that names nothing — or an object's own method name — hints nothing", () => {
    expect(catalogDomFamilyHintsOf("", CATALOG_DOM_FAMILY_HINTS)).toEqual([]);
    expect(
      catalogDomFamilyHintsOf(
        '{"definitionId":"lib:definition:constructor","bindingId":"toString","x":"lib:definition:__proto__"}',
        CATALOG_DOM_FAMILY_HINTS,
      ),
    ).toEqual([]);
    // (a ZIP's bytes read as text)
    expect(
      catalogDomFamilyHintsOf(
        "PK\u0003\u0004\u0000binary",
        CATALOG_DOM_FAMILY_HINTS,
      ),
    ).toEqual([]);
  });
});
