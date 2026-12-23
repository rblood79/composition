import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * ADR-307 (R4) — a composition root opened in stages holds only the records of the pages filled so
 * far. Code that walks the whole record map (`domInputs` · `canvasInputs`) reads a part of the
 * document until the fill ends, so every such walk is listed here with how it stays right:
 *
 * - `A` — a record that appears later is read when it appears (the walk runs again with the scene).
 * - `B` — the walk is told of a fill (the workspace's row listeners) and reads again.
 * - `C` — the reader fills first (`workspace.ensureAllPages` · `ensurePage`).
 * - `P` — a Preview · Publish root: other pages are shells, the shown page is filled before the
 *   session tells its readers (`fillShown` — a navigation, a new root at the shown page), and they
 *   read again on that change.
 *
 * A new walk fails this test: classify it and add it — or read by id (`get` · `recordsOfSource`).
 * (What the test cannot see: a walk over the map handed on as an argument or kept in a local.)
 */
const REPO = resolve(__dirname, "../../../../../..");
const SOURCES = [
  join(REPO, "apps/builder/src"),
  join(REPO, "packages/shared/src"),
];
const WALK =
  /(?:domInputs|canvasInputs)\.(?:values|keys|entries|forEach)\(|\bof\s+[\w.]*(?:domInputs|canvasInputs)\s*\)|\[\.\.\.[\w.]*(?:domInputs|canvasInputs)\s*[\].]/g;
/** file → [walks, class, how]. */
const KNOWN = new Map<string, readonly [number, string, string]>([
  [
    "apps/builder/src/builder/workspace/canvas/catalog/CatalogCanvas.tsx",
    [1, "B", "gridRecordSet — dropped on a step, a root change and a fill"],
  ],
  [
    "apps/builder/src/builder/components/property/RowDisplayChoice.tsx",
    [
      1,
      "B",
      "ADR-310 Phase 7 Pagination choices — the selected list's page is the filled one (a step reads again)",
    ],
  ],
  [
    "apps/builder/src/builder/main/CatalogBuilderCore.tsx",
    [
      1,
      "B",
      "font sync — reads again after a fill, and the document's written fonts",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts",
    [3, "P", "Preview interaction index"],
  ],
  [
    "packages/shared/src/catalog/runtime/catalogTableController.ts",
    [
      4,
      "P",
      "ADR-315 remembered Table states · a Table's authored search text (`startTableSearches`) — looked up after a root is built and after `fillShown` (`restoreDue`): another page's Tables when that page is shown. ADR-320 Phase 3 — a filter bar's lists read again (`readScopeLists`) and its candidate values' first list (`filterBarAccess` facet): the records of the shown page — another page's lists read the scope's tree when filled",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/catalogPreviewSession.ts",
    [
      1,
      "P",
      "「Remember sizes」 — the drawn Panels take the stored sizes (a layout's by its place), again when a page is filled",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/delegatedDom.base.ts",
    [1, "P", "Preview tag list"],
  ],
]);

/**
 * ADR-307 후속 — a read by document id (`recordsOfSource(nodeId)`) finds nothing while the node's
 * page is a shell. A read that may name a node on such a page goes through
 * `workspace.recordsOfNode` (fills the page first); the direct reads left are listed here:
 *
 * - `R` — a page root (its record is in the shell too) or the one root of a view.
 * - `A` — read per frame (badges · overlay) — the next frame after the fill reads it again.
 * - `F` — the filling read itself (`recordsOfNode`).
 * - `S` — under a record already drawn (a rule owner's record — its page is filled).
 * - `P` — a Preview · Publish root: other pages are shells, the shown page is filled before the
 *   session tells its readers (`fillShown` — a navigation, a new root at the shown page), and they
 *   read again on that change.
 * - `O` — the root's own reads.
 *
 * (A record identity read — `domInputs.get(identity)` — takes an identity the scene drew; not
 * counted.)
 */
const BY_ID = /\.recordsOfSource\(/g;
const KNOWN_BY_ID = new Map<string, readonly [number, string, string]>([
  [
    "apps/builder/src/builder/workspace/canvas/catalog/CatalogCanvas.tsx",
    [3, "R A", "reveal · loading roots · badges · overlay"],
  ],
  [
    "apps/builder/src/builder/catalogRuntime/workspace.ts",
    [1, "F", "recordsOfNode"],
  ],
  [
    "apps/builder/src/builder/catalogRuntime/componentsPage.ts",
    [1, "R", "the Components view's cards — its one root, filled first"],
  ],
  [
    "apps/builder/src/builder/catalogRuntime/openView.ts",
    [
      1,
      "R",
      "`catalogViewBodyRecord` — a page's body or a view's template root (compare · active page · header press · paste without a selection)",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/capabilityTarget.ts",
    [1, "S", "a rule target under the record that ran it"],
  ],
  [
    "packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts",
    [
      3,
      "P",
      "Preview interaction records (ADR-320 Phase 5 — a filter bar's records when its scope changes: When 「필터 변경」 · its named state; the change comes from the shown page)",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/catalogPreviewSession.ts",
    [
      8,
      "P",
      "Preview session (ADR-315 증분 5g — a collection's Table records, `boundTableRecords` · ADR-323 — a drawn Timeline loads every page, `timelinesRead` · ADR-327 — a drawn Chart loads every page, `chartReadsWhole` · ADR-338 — a drawn list loads what it points at, `referenceReads` · ADR-351 — the elements an edit may come from, `boundScreens`)",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/catalogTableController.ts",
    [
      3,
      "P",
      "Preview Tables (ADR-315 증분 4d — a column chooser's Table record · its Menu records; ADR-342 §4.3 — a bound node's Table record whose tree its server answers by parent, `nodeTreeRequest`)",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/compositionRoot.ts",
    [4, "O", "the root's own"],
  ],
]);

function count(pattern: RegExp): Record<string, number> {
  const found: Record<string, number> = {};
  for (const source of SOURCES)
    for (const path of walk(source)) {
      const n = readFileSync(path, "utf8").match(pattern)?.length ?? 0;
      if (n) found[relative(REPO, path)] = n;
    }
  return found;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "__tests__" && name !== "tests") walk(path, out);
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(path);
    }
  }
  return out;
}

describe("ADR-307 whole-record walks and by-id reads are classified", () => {
  it("every walk over a root's record map is listed with how it follows a staged fill", () => {
    expect(count(WALK)).toEqual(
      Object.fromEntries([...KNOWN].map(([file, [n]]) => [file, n])),
    );
  });

  it("every direct read by document id is listed — the rest go through workspace.recordsOfNode", () => {
    expect(count(BY_ID)).toEqual(
      Object.fromEntries([...KNOWN_BY_ID].map(([file, [n]]) => [file, n])),
    );
  });
});
