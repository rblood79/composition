// @vitest-environment node
/**
 * ADR-359 Phase 3 (§3.4) — the receiver table is the execution layer's: nothing the document's layer
 * reaches, directly or through another module (a type-only import counts), is it.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const SRC = resolve(import.meta.dirname, "../../..");
const RECEIVERS = resolve(SRC, "catalog/runtime/receivers.ts");
const DOCUMENT_LAYER = [
  "document",
  "resolution",
  "commands",
  "transactions",
  "designSystem",
];

const sources = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((item) => item.isFile() && /\.tsx?$/.test(item.name))
    .map((item) => resolve(item.parentPath, item.name))
    .filter((file) => !/__tests__|\.test\./.test(file));

/** The modules of this package a file names — `import` · `export from` · `import()`, types too. */
function importsOf(file: string): string[] {
  return ts
    .preProcessFile(readFileSync(file, "utf8"))
    .importedFiles.map((item) => item.fileName)
    .filter((name) => name.startsWith("."))
    .flatMap((name) => {
      const base = resolve(dirname(file), name);
      const found = [
        base,
        `${base}.ts`,
        `${base}.tsx`,
        resolve(base, "index.ts"),
        resolve(base, "index.tsx"),
      ].find((path) => existsSync(path) && statSync(path).isFile());
      return found && /\.tsx?$/.test(found) ? [found] : [];
    });
}

it("the document's layer does not reach the receiver table", () => {
  const roots = DOCUMENT_LAYER.flatMap((folder) =>
    sources(resolve(SRC, "catalog", folder)),
  );
  expect(roots.length).toBeGreaterThan(50);
  const from = new Map<string, string | undefined>(
    roots.map((file) => [file, undefined]),
  );
  const queue = [...roots];
  for (const file of queue)
    for (const next of importsOf(file))
      if (!from.has(next)) {
        from.set(next, file);
        queue.push(next);
      }
  /** The chain that reaches it, for the failure to name. */
  const chain: string[] = [];
  for (
    let file = from.has(RECEIVERS) ? RECEIVERS : undefined;
    file;
    file = from.get(file)
  )
    chain.unshift(file.slice(SRC.length + 1));
  expect(chain).toEqual([]);
  // (It is a module of this tree, so an empty chain is not a renamed file.)
  expect(existsSync(RECEIVERS)).toBe(true);
});
