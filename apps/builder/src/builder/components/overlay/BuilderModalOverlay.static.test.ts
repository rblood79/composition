// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, it } from "vitest";

it("Builder의 RAC ModalOverlay는 단축키 모달 경계를 거친다", () => {
  const overlayDir = dirname(fileURLToPath(import.meta.url));
  const builderDir = resolve(overlayDir, "../..");
  const bypasses: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "__tests__") walk(path);
        continue;
      }
      if (!/\.tsx?$/.test(entry.name) || /\.test\./.test(entry.name)) continue;
      if (path === join(overlayDir, "BuilderModalOverlay.tsx")) continue;
      const source = ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const statement of source.statements) {
        if (
          !ts.isImportDeclaration(statement) ||
          !ts.isStringLiteral(statement.moduleSpecifier)
        )
          continue;
        if (
          !/^react-aria-components(?:\/Modal)?$/.test(
            statement.moduleSpecifier.text,
          )
        )
          continue;
        const bindings = statement.importClause?.namedBindings;
        if (
          bindings &&
          ts.isNamedImports(bindings) &&
          bindings.elements.some(
            (item) => (item.propertyName ?? item.name).text === "ModalOverlay",
          )
        )
          bypasses.push(relative(builderDir, path));
      }
    }
  };
  walk(builderDir);
  expect(bypasses).toEqual([]);
});
