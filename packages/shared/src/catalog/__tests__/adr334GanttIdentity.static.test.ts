import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-334 §6.3 (G3, 정적): a Gantt is read from the tree — its type (`catalogIsGantt` · a record's
 * `ruleId`), its Table (`catalogGanttTableOf`), its parts' RAC `slot` — not from its origin's ids.
 * Only the files that build the origins name them (and the library's assembly of the Table
 * origin's filter slot). A run-time branch on an id would miss an unlocked origin's project copy.
 */
const ROOT = resolve(__dirname, "../../../../..");
const SOURCES = ["packages/shared/src", "apps/builder/src", "apps/publish/src"];
const OLD = [
  /component-gantt/,
  /\bGANTT_(?:ID|TABLE_ID|ROOT_TEMPLATE|TABLE_TEMPLATE|NAV_TEMPLATE|NAV_ID|CREATE_TEMPLATE)\b/,
  // (The toolbar · its add-task trigger by id, as a string — ADR-332 had one. A dialog's part
  //  prefix — `gantt-nav__create__modal__`, like `gantt-task-editor__` — names its own parts.)
  /["'`]lib:(?:template|definition):gantt-nav(?:__create)?["'`]/,
];
/** The origin builders: their template ids are the origin's own. */
const BUILDERS = new Set([
  "packages/shared/src/catalog/document/ganttIdentity.ts",
  "packages/shared/src/catalog/document/ganttOrigins.ts",
  "packages/shared/src/catalog/document/ganttDialogOrigins.ts",
  "packages/shared/src/catalog/document/codeCatalogLibrary.ts",
  // (ADR-332's dialog ids — the add-task trigger's id is built here, its modal's part prefix read.)
  "packages/shared/src/catalog/document/dialogIdentity.ts",
  // (ADR-353 — a generated table of every library definition id → its DOM families: data the boot
  //  module looks an id up in, not a branch. An unlocked origin's project copy is found by its
  //  `bindingId` there, and the plan the app installs with reads the document — `requiredSetOf`.)
  "packages/shared/src/catalog/scope/generated/domFamilyHints.ts",
  // (ADR-359 — one contract version's rules as data: a stored set is read against it, nothing branches.)
  "packages/shared/src/catalog/designSystem/generated/storedRuleContract.ts",
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return name === "__tests__" || name === "node_modules"
        ? []
        : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)
      ? [path]
      : [];
  });
}

describe("ADR-334 Gantt identity", () => {
  it("no run-time source file branches on the Gantt origins' ids", () => {
    const hits = SOURCES.flatMap((source) =>
      sourceFiles(join(ROOT, source)).flatMap((file) => {
        const path = relative(ROOT, file);
        if (BUILDERS.has(path)) return [];
        return readFileSync(file, "utf8")
          .split("\n")
          .flatMap((line, index) =>
            // (A comment that tells the history is not a branch.)
            !/^\s*(\*|\/\/)/.test(line) &&
            // (A table key alone — a rule's `originSpacing` names the node its value is written on.)
            !/^\s*"component-gantt__[\w-]+": \{$/.test(line) &&
            OLD.some((pattern) => pattern.test(line))
              ? [`${path}:${index + 1}: ${line.trim()}`]
              : [],
          );
      }),
    );
    expect(hits).toEqual([]);
  });
});
