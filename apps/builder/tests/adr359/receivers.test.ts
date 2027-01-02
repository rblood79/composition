// @vitest-environment node
/**
 * ADR-359 Phase 0 items 2 · 5 (§3.4) — who takes what: the receiver of each type against the installed
 * package, and what would stop the compile if every value handed to React Aria were held to its type.
 */
import { resolve } from "node:path";
import * as Rac from "react-aria-components";
import ts from "typescript";
import { expect, it } from "vitest";
import { componentCatalog } from "../../../../packages/shared/src/catalog/componentCatalog";
import { expectFrozen } from "./frozen";
import { RECEIVERS } from "./receivers";
import { countBy } from "./support";

const SHARED = resolve(import.meta.dirname, "../../../../packages/shared");

it("119 types and the installed parts that take them", () => {
  const rows = Object.entries(RECEIVERS);
  expect(rows).toHaveLength(119);
  const missing = rows.flatMap(([type, parts]) =>
    parts.filter((part) => !(part in Rac)).map((part) => `${type} -> ${part}`),
  );
  expect(missing).toEqual([]);
  const known = new Set<string>(componentCatalog.map((item) => item.type));
  expectFrozen("receivers", {
    notRegistered: rows
      .map(([type]) => type)
      .filter((type) => !known.has(type)),
    withoutReceiver: componentCatalog
      .filter((item) => item.kind === "primitive" && !(item.type in RECEIVERS))
      .map((item) => item.type)
      .sort(),
  });
});

interface Handed {
  file: string;
  to: string;
  key: string;
  why: "not declared" | "another type" | "against a type parameter";
}

it("values handed to React Aria that its types would refuse", () => {
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve(SHARED, "tsconfig.json"),
    { noEmit: true },
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} },
  )!;
  const files = config.fileNames.filter((file) =>
    /\/src\/(catalog\/runtime|components)\//.test(file),
  );
  const program = ts.createProgram(files, config.options);
  const checker = program.getTypeChecker();
  const found: Handed[] = [];
  let calls = 0;
  let jsx = 0;
  let open = 0;

  /** The props of a component that React Aria exports, or undefined. */
  const racProps = (node: ts.Expression) => {
    const symbol = checker.getSymbolAtLocation(node);
    const own =
      symbol && symbol.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(symbol)
        : symbol;
    const from = own?.declarations?.[0]?.getSourceFile().fileName ?? "";
    if (!from.includes("/node_modules/react-aria-components/"))
      return undefined;
    const parameter = checker
      .getSignaturesOfType(
        checker.getTypeAtLocation(node),
        ts.SignatureKind.Call,
      )[0]
      ?.getParameters()[0];
    return parameter && checker.getTypeOfSymbolAtLocation(parameter, node);
  };
  // (A `data-${string}` pattern is not open: only any key — a string index — forgets what is spread.)
  const isOpen = (type: ts.Type): boolean =>
    type.isUnion()
      ? type.types.some(isOpen)
      : !!(type.flags & ts.TypeFlags.Any) ||
        !!checker.getIndexTypeOfType(type, ts.IndexKind.String);
  /** `X as ElementType` is still X at run time — the cast only stops the compiler from judging. */
  const uncast = (node: ts.Expression): ts.Expression =>
    ts.isAsExpression(node) || ts.isParenthesizedExpression(node)
      ? uncast(node.expression)
      : node;
  /** A `Record<string, …>` is spread in: the object's type forgets it, so its keys are not judged. */
  const untyped = (at: ts.Node): boolean => {
    // (A JSX opening tag has no type of its own — TypeScript answers `any`: only its spreads count.)
    let found_ =
      !ts.isJsxOpeningElement(at) &&
      !ts.isJsxSelfClosingElement(at) &&
      isOpen(checker.getTypeAtLocation(at));
    const visit = (node: ts.Node): void => {
      if (
        (ts.isSpreadAssignment(node) || ts.isJsxSpreadAttribute(node)) &&
        isOpen(checker.getTypeAtLocation(node.expression))
      )
        found_ = true;
      // (Only this object's own spreads: a nested component is a call of its own.)
      if (!ts.isCallExpression(node) && !ts.isJsxElement(node))
        ts.forEachChild(node, visit);
    };
    ts.forEachChild(at, visit);
    return found_;
  };
  const judge = (
    file: string,
    to: string,
    props: ts.Type,
    given: ts.Type,
    at: ts.Node,
  ) => {
    calls += 1;
    if (untyped(at)) open += 1;
    for (const property of checker.getPropertiesOfType(given)) {
      const key = property.getName();
      if (key === "key" || key === "ref" || key.startsWith("data-")) continue;
      const declared = checker.getPropertyOfType(props, key);
      if (!declared) {
        found.push({ file, to, key, why: "not declared" });
        continue;
      }
      const wanted = checker.getTypeOfSymbolAtLocation(declared, at);
      if (
        !checker.isTypeAssignableTo(
          checker.getNonNullableType(
            checker.getTypeOfSymbolAtLocation(property, at),
          ),
          wanted,
        )
      )
        found.push({
          file,
          to,
          key,
          // (A generic part's own type parameter is not instantiated here — this test cannot tell;
          //  the adapter's `satisfies` judges it against the constraint.)
          why: /\b[TOMV]\b/.test(checker.typeToString(wanted))
            ? "against a type parameter"
            : "another type",
        });
    }
  };
  for (const name of files) {
    const source = program.getSourceFile(name)!;
    const file = name.slice(name.indexOf("/src/") + 5);
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression.getText(source);
        const [component, second, third] = node.arguments;
        if (callee === "createElement" && component && second) {
          const props = racProps(uncast(component));
          if (props)
            judge(
              file,
              uncast(component).getText(source),
              props,
              checker.getTypeAtLocation(
                ts.isAsExpression(second) ? second.expression : second,
              ),
              second,
            );
        }
        // (The fields' shared adapter: `own` answers what the field is given.)
        if (callee === "nodeTreeField" && component && third) {
          const props = racProps(component);
          const answer =
            ts.isArrowFunction(third) && !ts.isBlock(third.body)
              ? third.body
              : undefined;
          if (props && answer)
            judge(
              file,
              component.getText(source),
              props,
              checker.getTypeAtLocation(
                ts.isParenthesizedExpression(answer)
                  ? answer.expression
                  : answer,
              ),
              answer,
            );
        }
      }
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const props = racProps(node.tagName as ts.Expression);
        // A JSX attribute is judged by the compiler itself (`codex:typecheck`) — counted, and only
        // whether a spread forgets its keys is looked at here.
        if (props) {
          jsx += 1;
          if (untyped(node)) open += 1;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  found.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  expectFrozen("handed-to-react-aria", {
    calls,
    jsx,
    withAnUntypedSpread: open,
    counts: countBy(found, (row) => row.why),
    files: new Set(found.map((row) => row.file)).size,
    rows: found,
  });
});
