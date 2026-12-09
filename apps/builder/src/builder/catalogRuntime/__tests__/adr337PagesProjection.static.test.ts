import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-337 G1 (a) · (c) — the Pages system collection has one projection and one last check.
 *
 * (a) Every place that turns a document `CollectionEntry` into rows reads the Pages rows through
 *     `pagesSystemRows` — a file that reads an entry's `mockData` is either listed here with its
 *     role or the gate fails (a new row source that skips the projection draws stale · missing
 *     pages on one surface only — R1).
 * (c) Every write ends in a document command: the entry check (`pagesSystemEntryProblem`) and the
 *     cross-entry check (`validatePagesSystem`) are wired into the transaction's validation, and the
 *     Builder's data store writes the Pages table back through `pagesSystemStoredRows` (R2).
 *
 * The import check does not prove a call reaches the cache — the unit (`adr337PagesSystem` · the
 * page-command test) and live G3 do.
 */
const ROOT = resolve(__dirname, "../../../../../..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = join(dir, name);
    if (name === "__tests__" || name === "node_modules" || name === "dist")
      continue;
    if (statSync(join(ROOT, path)).isDirectory()) sources(path, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
      out.push(path);
  }
  return out;
}
/** Code without comments (a doc comment naming `mockData` is not a read). */
const code = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

/** Each file that reads a `CollectionEntry`'s rows, and why it may. */
const ENTRY_ROW_READERS: Record<string, string> = {
  "apps/builder/src/builder/catalogRuntime/catalogDataRead.ts":
    "projects — Canvas rows · the data store (`fromCollectionEntry`)",
  "packages/shared/src/catalog/runtime/catalogData.ts":
    "projects — Preview · Publish sessions (`collectionOf`)",
  "packages/shared/src/codeView/files/definitions.ts":
    "projects — the Code view's data file",
  "packages/shared/src/catalog/document/pagesSystem.ts":
    "the projection and its checks",
  "packages/shared/src/catalog/document/validation.ts":
    "the document check (row limit · row shape)",
  "packages/shared/src/catalog/document/apiSampleRows.ts":
    "standalone Publish clears API-filled collections' samples (Pages is never API-filled — PAGES_SYSTEM_COLLECTION)",
  "apps/builder/src/builder/catalogRuntime/catalogDataStore.ts":
    "the write-back (`toCollectionEntry` → `toPagesEntry`)",
  "packages/shared/src/catalog/runtime/catalogPreviewSession.ts":
    "reads its sources (`catalogRuntimeData` — already projected), entries only for `save` · `executionPolicy`",
};

describe("ADR-337 G1 — Pages projection · last check", () => {
  it("(a) a file reading a CollectionEntry's rows is a listed one", () => {
    const readers = [
      ...sources("apps/builder/src"),
      ...sources("packages/shared/src"),
    ]
      .filter((path) => {
        const text = code(read(path));
        return /\bCollectionEntry\b/.test(text) && /\.mockData\b/.test(text);
      })
      .map((path) => relative(ROOT, join(ROOT, path)))
      .sort();
    expect(readers).toEqual(Object.keys(ENTRY_ROW_READERS).sort());
  });

  it("(a) the three row sources call the one projection", () => {
    for (const [path, at] of [
      [
        "apps/builder/src/builder/catalogRuntime/catalogDataRead.ts",
        "fromCollectionEntry",
      ],
      ["packages/shared/src/catalog/runtime/catalogData.ts", "collectionOf"],
      [
        "packages/shared/src/codeView/files/definitions.ts",
        "generateCollectionFile",
      ],
    ] as const) {
      const text = code(read(path));
      const body = text.slice(text.indexOf(`function ${at}(`));
      expect(body.slice(0, 2400), `${path} ${at}`).toMatch(/pagesSystemRows\(/);
    }
  });

  it("(c) the transaction's checks and the store's write-back are wired", () => {
    const validation = code(
      read("packages/shared/src/catalog/document/validation.ts"),
    );
    expect(validation).toMatch(/pagesSystemEntryProblem\(/);
    const graph = code(read("packages/shared/src/catalog/document/graph.ts"));
    const structural = graph.slice(graph.indexOf("validateStructuralDelta("));
    expect(structural.slice(0, 6000)).toMatch(
      /validatePagesSystem\(root, staged, get\)/,
    );
    const store = code(
      read("apps/builder/src/builder/catalogRuntime/catalogDataStore.ts"),
    );
    expect(store).toMatch(/pagesSystemStoredRows\(/);
    expect(store).toMatch(/toCollectionEntry\(table, reader\)/);
  });
});
