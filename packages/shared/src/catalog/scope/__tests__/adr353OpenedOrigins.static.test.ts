/**
 * ADR-353 G3 — code that reads the library by a constant id · name declares it (`openedOrigins.ts`).
 * A document's references do not reach such an entry: an undeclared one is missing from a scoped
 * library. (Rows read through the rule table by name are covered by drawing every definition with
 * only its scope's rows — `adr353DefinitionScope.test.tsx`.)
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { GANTT_TASK_TEMPLATE } from "../../document/ganttOrigins";
import { CATALOG_OPENED_ORIGINS, CATALOG_SHELL_RULES } from "../openedOrigins";

const shared = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const roots = [
  "catalog/runtime",
  "catalog/resolution",
  "catalog/rule",
  "components",
];

/** The template constants a read may name. A new one is added here with its declaration. */
const TEMPLATE_CONSTANTS: Record<string, string> = { GANTT_TASK_TEMPLATE };

/** Reads of the rule of the type whose own renderer this is — the type is in the document. */
const OWN_TYPE_RULES: Record<string, string> = {
  "catalog/runtime/dom/delegated.nav.ts": "SideNavItem",
};

const sources = roots.flatMap((root) =>
  readdirSync(join(shared, root), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/__tests__|\.test\./.test(file))
    .map((file) => join(shared, root, file)),
);

interface Read {
  readonly file: string;
  readonly kind: "rule" | "template" | "definition";
  readonly id: string;
}

const ARGUMENT = String.raw`\s*("[^"]+"|[A-Z][A-Z0-9_]+)\s*[,)]`;
const LIBRARY_GET = new RegExp(
  String.raw`library\s*\.\s*(rules|templates|definitions)\s*\.\s*get\(` +
    ARGUMENT,
  "g",
);
const PROJECT_TEMPLATE = new RegExp(
  String.raw`projectTemplate\(\s*\w+,` + ARGUMENT,
  "g",
);

function readsOf(path: string): Read[] {
  const file = relative(shared, path);
  const text = readFileSync(path, "utf8");
  const literal = (argument: string) =>
    argument.startsWith('"') ? argument.slice(1, -1) : argument;
  return [
    ...[...text.matchAll(LIBRARY_GET)].map((match) => ({
      file,
      kind: match[1]!.slice(0, -1) as Read["kind"],
      id: literal(match[2]!),
    })),
    ...[...text.matchAll(PROJECT_TEMPLATE)].map((match) => ({
      file,
      kind: "template" as const,
      id: literal(match[1]!),
    })),
  ];
}

const opened = Object.values(CATALOG_OPENED_ORIGINS);
const declaredRules = new Set<string>([
  ...opened.flatMap((entry) => entry.rules ?? []),
  ...CATALOG_SHELL_RULES,
]);
const declaredTemplates = new Set<string>(
  opened.flatMap((entry) => entry.templates ?? []),
);

describe("ADR-353 G3 — constant library reads are declared", () => {
  const reads = sources.flatMap(readsOf);

  it("finds the reads it guards", () => {
    expect(reads.map((read) => read.id)).toEqual(
      expect.arrayContaining(["GANTT_TASK_TEMPLATE", "Modal", "Toast"]),
    );
  });

  it("every one of them is declared", () => {
    const undeclared = reads.filter((read) => {
      if (read.kind === "rule") {
        return (
          !declaredRules.has(read.id) && OWN_TYPE_RULES[read.file] !== read.id
        );
      }
      if (read.kind === "template") {
        const id = TEMPLATE_CONSTANTS[read.id] ?? read.id;
        return !declaredTemplates.has(id);
      }
      return true;
    });
    expect(undeclared).toEqual([]);
  });
});
