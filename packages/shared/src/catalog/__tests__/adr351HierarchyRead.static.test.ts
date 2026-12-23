/**
 * ADR-351 G3 — one place reads which hierarchy a binding names and 「has children」
 * (`collections/hierarchy.ts`). A new reader asks it: a direct read of the role answers with a
 * column that may be no hierarchy, or the screen's flag for another hierarchy's rows.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, it } from "vitest";

const ROOT = join(__dirname, "../../../../..");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? ["__tests__", "node_modules"].includes(entry.name)
        ? []
        : files(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );

it("the parent role and 「has children」 are read off a field map in one file", () => {
  const reading = ["packages/shared/src", "apps/builder/src"]
    .flatMap((dir) => files(join(ROOT, dir)))
    .filter((file) =>
      /[fF]ieldMap\b[?!]?\s*(?:\??\.\s*(?:parentId|hasChildren)\b|(?:\?\.)?\[\s*["'](?:parentId|hasChildren)["'])/.test(
        readFileSync(file, "utf8").replace(
          /\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm,
          "",
        ),
      ),
    )
    .map((file) => relative(ROOT, file));
  expect(reading).toEqual(["packages/shared/src/collections/hierarchy.ts"]);
});
