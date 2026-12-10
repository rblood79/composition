// @vitest-environment node
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * ADR-339 HC2 — one function answers which item a detail page shows. Only it, the document checks
 * and the commands read `PageEntry.record`; a panel, a consumer or the code view that reads the
 * stored value alone would miss the automatic answer.
 *
 * `record` is a common name, so the type checker decides: a read counts when the property is the
 * one `PageEntry` declares, whatever the variable is called.
 */
const REPO = join(__dirname, "../../../../../..");
const ROOTS = ["packages/shared/src", "apps/builder/src", "apps/publish/src"];
const TYPES = "packages/shared/src/catalog/document/types.ts";
const ALLOWED = new Set([
  "packages/shared/src/catalog/document/pageRecord.ts",
  "packages/shared/src/catalog/document/pageRecordCheck.ts",
  "packages/shared/src/catalog/document/graph.ts",
  "packages/shared/src/catalog/document/validation.ts",
  "packages/shared/src/catalog/commands/pageRecords.ts",
  "packages/shared/src/catalog/commands/project.ts",
]);

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return /^(__tests__|node_modules|dist)$/.test(entry.name)
        ? []
        : files(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });

/** The files of `paths` that read the `record` property `PageEntry` declares. */
function pageRecordReaders(paths: readonly string[]): string[] {
  const program = ts.createProgram([...paths], {
    noEmit: true,
    skipLibCheck: true,
    strict: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.Preserve,
    types: [],
  });
  const checker = program.getTypeChecker();
  const declared = (symbol: ts.Symbol | undefined) =>
    symbol?.declarations?.some(
      (node) =>
        ts.isPropertySignature(node) &&
        ts.isInterfaceDeclaration(node.parent) &&
        node.parent.name.text === "PageEntry",
    ) === true;
  const reads = (node: ts.Node): boolean => {
    if (ts.isPropertyAccessExpression(node) && node.name.text === "record") {
      if (declared(checker.getSymbolAtLocation(node.name))) return true;
    } else if (
      ts.isBindingElement(node) &&
      ts.isObjectBindingPattern(node.parent) &&
      (node.propertyName ?? node.name).getText() === "record"
    ) {
      const type = checker.getTypeAtLocation(node.parent);
      if (declared(type.getProperty("record"))) return true;
    }
    return ts.forEachChild(node, reads) === true;
  };
  return paths.filter((path) => reads(program.getSourceFile(path)!));
}

describe("ADR-339 — one judge", () => {
  it("only the allowed files read a page's `record`", () => {
    const candidates = ROOTS.flatMap((root) => files(join(REPO, root))).filter(
      (path) => /\brecord\b/.test(readFileSync(path, "utf8")),
    );
    const readers = pageRecordReaders(candidates)
      .map((path) => relative(REPO, path))
      .filter((path) => !ALLOWED.has(path));
    expect(readers).toEqual([]);
  }, 120_000);

  it("catches a read under any variable name, and not another `record`", () => {
    const dir = mkdtempSync(join(tmpdir(), "adr339-judge-"));
    try {
      const write = (name: string, body: string) => {
        const path = join(dir, name);
        writeFileSync(
          path,
          `import type { PageEntry } from ${JSON.stringify(join(REPO, TYPES.replace(/\.ts$/, "")))};\n${body}\n`,
        );
        return path;
      };
      const plain = write(
        "plain.ts",
        "export const f = (item: PageEntry) => item.record;",
      );
      const destructured = write(
        "destructured.ts",
        "export const f = (p: PageEntry) => { const { record } = p; return record; };",
      );
      const other = write(
        "other.ts",
        "export const f = (row: { record: number }) => row.record;",
      );
      expect(pageRecordReaders([plain, destructured, other])).toEqual([
        plain,
        destructured,
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
