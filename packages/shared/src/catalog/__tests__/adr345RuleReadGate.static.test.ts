/**
 * ADR-345 Phase 1 — the reads that bypass the active design system set, held to a fixed list.
 *
 * A design system set replaces the rule table and the base tokens (`designSystem/active.ts`). A
 * reader that names the build-time table, imports a rule value module, applies an S2 formula, copies
 * a token table at module load or restates a manual sheet's spacing as a number keeps the default
 * set's value after a switch. Five kinds, each a closed list (owner file → count): a new reader fails,
 * and so does a list entry that no longer reads (lower the list with the change that removes it).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../..",
);
const SOURCE_DIRS = [
  "packages/shared/src",
  "packages/rendering/src",
  "apps/builder/src",
  "apps/publish/src",
];

function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) {
        if (name !== "__tests__" && name !== "node_modules") walk(full);
      } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.|\.d\.ts$/.test(name))
        out.push(path.relative(ROOT, full).split(path.sep).join("/"));
    }
  };
  for (const dir of SOURCE_DIRS) walk(path.join(ROOT, dir));
  return out.sort();
}

const FILES = sourceFiles();
const parsed = new Map<string, ts.SourceFile>();
function sourceOf(file: string): ts.SourceFile {
  let sf = parsed.get(file);
  if (!sf) {
    sf = ts.createSourceFile(
      file,
      fs.readFileSync(path.join(ROOT, file), "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    parsed.set(file, sf);
  }
  return sf;
}

function visit(node: ts.Node, fn: (node: ts.Node) => void): void {
  fn(node);
  ts.forEachChild(node, (child) => visit(child, fn));
}
/** A function run at module load — `(() => …)()` — is no lazy boundary. */
const immediatelyInvoked = (fn: ts.Node) => {
  let outer: ts.Node = fn;
  while (ts.isParenthesizedExpression(outer.parent)) outer = outer.parent;
  return ts.isCallExpression(outer.parent) && outer.parent.expression === outer;
};
const insideFunction = (node: ts.Node) => {
  for (let parent = node.parent; parent; parent = parent.parent)
    if (ts.isFunctionLike(parent) && !immediatelyInvoked(parent)) return true;
  return false;
};
/** Local names a file binds to `exported` from any module (`import { X as Y }`). */
function localNamesOf(
  file: string,
  exported: ReadonlySet<string>,
): Set<string> {
  const names = new Set<string>();
  for (const statement of sourceOf(file).statements)
    if (
      ts.isImportDeclaration(statement) &&
      statement.importClause?.namedBindings &&
      ts.isNamedImports(statement.importClause.namedBindings)
    )
      for (const element of statement.importClause.namedBindings.elements)
        if (exported.has((element.propertyName ?? element.name).text))
          names.add(element.name.text);
  return names;
}
/** Identifier uses of `name` (not its import, not a property name). */
function identifierUses(
  file: string,
  names: ReadonlySet<string>,
  where: (node: ts.Identifier) => boolean = () => true,
): number {
  let count = 0;
  visit(sourceOf(file), (node) => {
    if (!ts.isIdentifier(node) || !names.has(node.text)) return;
    const parent = node.parent;
    if (ts.isImportSpecifier(parent) || ts.isImportClause(parent)) return;
    if (ts.isPropertyAccessExpression(parent) && parent.name === node) return;
    if (ts.isPropertyAssignment(parent) && parent.name === node) return;
    if (ts.isExportSpecifier(parent)) return;
    if (where(node)) count += 1;
  });
  return count;
}
const importsFrom = (file: string, test: (specifier: string) => boolean) =>
  sourceOf(file).statements.some(
    (statement) =>
      ts.isImportDeclaration(statement) &&
      !statement.importClause?.isTypeOnly &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      test(statement.moduleSpecifier.text),
  );

type Counts = Record<string, number>;
const sorted = (counts: Counts): Counts =>
  Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)),
  );

describe("ADR-345 reads that bypass the active design system set", () => {
  it("1. the build-time table and the default set by name — the definition, the default set and its seeds", () => {
    // (by any local name — `import { COMPONENT_RULES_TABLE as RULES }` counts too)
    // (`DEFAULT_RULE_TABLE` — the same table as the default set reads it: `defaultRuleTableSource.ts`,
    //  ADR-353)
    const EXPORTED = new Set([
      "COMPONENT_RULES_TABLE",
      "DEFAULT_RULE_TABLE",
      "SPECTRUM2_DESIGN_SYSTEM",
    ]);
    const counts: Counts = {};
    for (const file of FILES) {
      const text = fs.readFileSync(path.join(ROOT, file), "utf8");
      if (
        !/COMPONENT_RULES_TABLE|DEFAULT_RULE_TABLE|SPECTRUM2_DESIGN_SYSTEM/.test(
          text,
        )
      )
        continue;
      const names = new Set([...EXPORTED, ...localNamesOf(file, EXPORTED)]);
      const n = identifierUses(
        file,
        names,
        (node) => !ts.isTypeQueryNode(node.parent),
      );
      if (n) counts[file] = n;
    }
    expect(sorted(counts)).toEqual({
      // The active set starts as the default (Phase 2 switches it).
      "packages/shared/src/catalog/designSystem/active.ts": 1,
      // The default set — defined here, its table is the build-time table.
      "packages/shared/src/catalog/designSystem/spectrum2.ts": 2,
      // Every other set is the default plus its replaced types (Phase 2): the final table's base,
      // the registry's first entry, the validator's shape oracle (rules · tokens).
      // (2b: + the default rule's centring at the same size · the default table's contrast pairs are read once, in `contrastPairs.ts`)
      "packages/shared/src/catalog/designSystem/hydrate.ts": 2,
      "packages/shared/src/catalog/designSystem/registry.ts": 1,
      // Phase 3 — a set is written over the default set's rules (`authoring.ts`) and tokens (a stored-form patch).
      "packages/shared/src/catalog/designSystem/authoring.ts": 1,
      "packages/shared/src/catalog/designSystem/shadcn/tokens.ts": 1,
      // (the formula set: the default's tokens with the control sizes computed — `formula/index.ts`)
      "packages/shared/src/catalog/designSystem/formula/index.ts": 1,
      "packages/shared/src/catalog/designSystem/validate.ts": 2,
      // (2b) the candidate tokens' stand-in set takes the default table (only its seed is read), the
      //   generator-side checks compare a set with the default's sheets and pairs (unchanged = pass).
      "packages/shared/src/catalog/designSystem/candidateTokens.ts": 1,
      "packages/shared/src/catalog/designSystem/contrastPairs.ts": 1,
      "packages/shared/src/catalog/designSystem/outputChecks.ts": 1,
      // The Badge color names are D2 choices — the same in every set (V6).
      "packages/shared/src/catalog/rule/ganttBarColors.ts": 1,
      // The install seed of `{spacing.*}` (before any theme).
      "packages/shared/src/catalog/runtime/themeMaps.ts": 1,
      // ADR-353 Phase 3 — the Publish build's definition data is made from the whole table and the
      //   default set (build-time: `traceDefinitionReads` · the stored rows), and the Publish body
      //   of the default table is the object the default set holds (filled by installs).
      "packages/shared/src/catalog/scope/publishDefinitionData.ts": 2,
      "packages/shared/src/catalog/scope/scopedRuleTableSource.ts": 2,
      // (2c) the default set's identity in the session switch: a library made elsewhere (a fixture)
      //   is the default set's, the default set's values are "no theme" (null install), its library
      //   is the session's (`prepareDesignSystemLibrary()`), its bundle is the static sheet, and the
      //   Builder prepares only other sets; another set's library is checked against the default's
      //   ids (a set changes values, not identity).
      //   (ADR-353: + the default set's whole lists — the binding ids · execution vocabulary every
      //   scoped library is validated against are read once from it, and its own token list is that read)
      "packages/shared/src/catalog/designSystem/library.ts": 7,
      "packages/shared/src/catalog/runtime/designSystemInstall.ts": 1,
      "packages/shared/src/catalog/runtime/designSystemCss.dom.ts": 1,
      "apps/builder/src/builder/catalogRuntime/designSystem.ts": 1,
      "apps/builder/src/builder/catalogRuntime/storedDesignSystemOps.ts": 1,
      // (the table's own module — its entries refer to each other, and ADR-348's derivation of the copies
      //   runs over it once its lengths are defined)
      "packages/shared/src/catalog/generated/componentRulesTable.ts": 20,
    });
  });

  it("2. rule value modules — the five code-shaped types (user decision 9) and their readers", () => {
    const MODULES = [
      "card",
      "eventCalendarMetrics",
      "ganttBarColors",
      "rating",
      "segmentedControl",
      "selectionComposites",
      "skeletonLook",
      "stepList",
      "tableTimeline",
      "timeline",
    ];
    const found: Record<string, string[]> = {};
    for (const file of FILES)
      for (const name of MODULES) {
        if (file.endsWith(`/catalog/rule/${name}.ts`)) continue;
        if (
          importsFrom(
            file,
            (spec) =>
              spec.endsWith(`/rule/${name}`) ||
              (spec === `./${name}` && file.includes("/catalog/rule/")),
          )
        )
          (found[name] ??= []).push(file);
      }
    expect(found).toEqual({
      card: ["packages/shared/src/catalog/runtime/presence.ts"],
      eventCalendarMetrics: [
        "apps/builder/src/builder/catalogRuntime/eventCalendarShapes.ts",
        "packages/shared/src/catalog/rule/eventCalendar.ts",
        "packages/shared/src/catalog/runtime/eventCalendar.components.tsx",
        "packages/shared/src/catalog/runtime/eventCalendarScene.ts",
        "packages/shared/src/catalog/runtime/eventCalendarTimeGrid.components.tsx",
      ],
      ganttBarColors: [
        "apps/builder/src/builder/catalogRuntime/tableTimelineShapes.ts",
        "apps/builder/src/builder/panels/properties/generic/ColorValueField.tsx",
        "packages/shared/src/catalog/resolution/dialogSample.ts",
        "packages/shared/src/catalog/rule/eventCalendarColors.ts",
        "packages/shared/src/catalog/runtime/ganttDialogChoices.tsx",
        "packages/shared/src/catalog/runtime/tableTimelineColumn.components.tsx",
      ],
      rating: [
        "apps/builder/src/builder/catalogRuntime/ruleShapes.ts",
        "packages/shared/src/catalog/generated/componentRulesTable.ts",
        "packages/shared/src/catalog/runtime/rating.ts",
      ],
      segmentedControl: [
        "packages/shared/src/catalog/document/manualBoxRules.ts",
        "packages/shared/src/catalog/generated/componentRulesTable.ts",
        "packages/shared/src/catalog/runtime/compositionRoot.ts",
      ],
      selectionComposites: [
        "packages/shared/src/catalog/generated/componentRulesTable.ts",
        "packages/shared/src/catalog/runtime/actionBarForeground.ts",
        "packages/shared/src/components/actionBarChildren.ts",
      ],
      skeletonLook: [
        "apps/builder/src/builder/catalogRuntime/canvasBinding.ts",
        // (2b — a set's generated sheets include the Skeleton sheet, as the build script's did)
        "packages/shared/src/catalog/designSystem/css.ts",
        "packages/shared/src/catalog/runtime/domBinding.runtime.ts",
        "packages/shared/src/catalog/runtime/imageBox.components.tsx",
        "packages/shared/src/catalog/runtime/skeletonAnimation.ts",
        "packages/shared/src/catalog/runtime/skeletonContext.ts",
      ],
      stepList: [
        "apps/builder/src/builder/catalogRuntime/ruleShapes.ts",
        "packages/shared/src/catalog/generated/componentRulesTable.ts",
        "packages/shared/src/catalog/runtime/delegatedDom.base.ts",
        "packages/shared/src/catalog/runtime/delegatedDom.runtime.ts",
        "packages/shared/src/catalog/runtime/dom/delegated.steps.ts",
        "packages/shared/src/catalog/runtime/presence.ts",
        "packages/shared/src/catalog/runtime/stepList.ts",
      ],
      tableTimeline: [
        "apps/builder/src/builder/catalogRuntime/tableTimelineShapes.ts",
        "packages/shared/src/catalog/resolution/tableColumns.ts",
        // (the bar spotlight's opacities and the lit line — its generated CSS)
        "packages/shared/src/catalog/rule/gantt.ts",
        "packages/shared/src/catalog/runtime/ganttTrackBackground.ts",
        "packages/shared/src/catalog/runtime/tableTimelineColumn.components.tsx",
        "packages/shared/src/catalog/runtime/tableTimelineDates.ts",
        "packages/shared/src/catalog/runtime/tableTimelineScene.ts",
      ],
      timeline: [
        "apps/builder/src/builder/catalogRuntime/ruleShapes.ts",
        "packages/shared/src/catalog/generated/componentRulesTable.ts",
        "packages/shared/src/catalog/runtime/domBinding.runtime.ts",
        "packages/shared/src/catalog/runtime/presence.ts",
        "packages/shared/src/catalog/runtime/timeline.ts",
      ],
    });
  });

  it("3. S2 formulas applied outside the set — the control padding and the Toast edge", () => {
    const counts: Counts = {};
    const names = new Set(["s2ControlPaddingY", "S2_TOAST_EDGE"]);
    for (const file of FILES) {
      const text = fs.readFileSync(path.join(ROOT, file), "utf8");
      if (!/s2ControlPaddingY|S2_TOAST_EDGE/.test(text)) continue;
      const n = identifierUses(file, names);
      if (n) counts[file] = n;
    }
    expect(sorted(counts)).toEqual({
      // (the definitions — `S2_TOAST_EDGE` and the size tokens derived from it)
      "packages/rendering/src/primitives/device.ts": 4,
      "packages/rendering/src/renderers/CSSGenerator.ts": 1,
      "packages/rendering/src/renderers/utils/controlPadding.ts": 1,
      // (2b — §3.1 the centring judged on the rule's own block, stated on a set's sizes (`center` ·
      //   `explicit`), checked in the candidate's tokens — the same function, never a second formula)
      "packages/shared/src/catalog/designSystem/cssInputs.ts": 1,
      // (the stated control padding — the default size's choice first, ADR-348 — reads the same function)
      "packages/shared/src/catalog/designSystem/hydrate.ts": 4,
      "packages/shared/src/catalog/designSystem/validate.ts": 1,
      "packages/shared/src/catalog/document/codeCatalogLibrary.ts": 2,
      "packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox.ts": 2,
      "packages/shared/src/catalog/runtime/fieldPrefix.ts": 1,
    });
  });

  it("4. token tables read at module load — copies that do not follow an install", () => {
    const MAPS = new Set([
      "borderWidth",
      "darkColors",
      "darkShadows",
      "lightColors",
      "lightShadows",
      "radius",
      "size",
      "spacing",
      "typography",
    ]);
    const counts: Counts = {};
    for (const file of FILES) {
      if (!file.startsWith("packages/shared/") && !file.startsWith("apps/"))
        continue;
      const sf = sourceOf(file);
      const local = new Set<string>();
      for (const statement of sf.statements)
        if (
          ts.isImportDeclaration(statement) &&
          ts.isStringLiteral(statement.moduleSpecifier) &&
          statement.moduleSpecifier.text === "@composition/rendering" &&
          statement.importClause?.namedBindings &&
          ts.isNamedImports(statement.importClause.namedBindings)
        )
          for (const element of statement.importClause.namedBindings.elements)
            if (
              !element.isTypeOnly &&
              MAPS.has((element.propertyName ?? element.name).text)
            )
              local.add(element.name.text);
      if (!local.size) continue;
      const n = identifierUses(file, local, (node) => !insideFunction(node));
      if (n) counts[file] = n;
    }
    expect(sorted(counts)).toEqual({
      // (the default set reads the frozen S2 originals — `S2_*_TOKENS`, not these maps — since Phase 2)
      // The Loupe's drop shadow (`parseShadow(lightShadows.md)`) — not themed.
      "packages/shared/src/catalog/runtime/colorHandleDom.runtime.ts": 1,
      // The theme seeds (G0 check 3: three seeds — `RADIUS_BASE_PX` · `SEED_*` · `CODE_VALUES`).
      "packages/shared/src/catalog/runtime/radiusScaleToSkia.ts": 1,
      // (the color seeds — light · dark; the dimension seeds come from the set since Phase 1)
      "packages/shared/src/catalog/runtime/resolveThemeSnapshot.ts": 2,
      "packages/shared/src/catalog/runtime/themeMaps.ts": 9,
    });
  });

  it("5. Canvas numbers that restate a manual sheet's spacing · radius (`manualBoxRules.ts`)", () => {
    const KEYS =
      /^(padding|paddingX|paddingY|paddingTop|paddingRight|paddingBottom|paddingLeft|gap|rowGap|columnGap|margin|marginTop|marginRight|marginBottom|marginLeft|radius)$/;
    const found: string[] = [];
    const sf = sourceOf(
      "packages/shared/src/catalog/document/manualBoxRules.ts",
    );
    visit(sf, (node) => {
      if (
        !ts.isPropertyAssignment(node) ||
        !ts.isIdentifier(node.name) ||
        !KEYS.test(node.name.text)
      )
        return;
      const value = node.initializer;
      const literal =
        (ts.isNumericLiteral(value) && Number(value.text) !== 0) ||
        (ts.isStringLiteral(value) && /^[1-9][0-9.]*px$/.test(value.text));
      if (!literal) return;
      const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      found.push(`${node.name.text}: ${value.getText()} @${line}`);
    });
    expect(found.map((entry) => entry.replace(/ @\d+$/, ""))).toEqual([
      // GridList root corner — 8, dead: the DOM's `--radius-lg` 10 reaches the root record first
      // (G0 live — both 10). The section header and the item image read `{radius.lg}` · `{radius.sm}`
      // when drawn (ADR-345 2e).
      "radius: 8",
      // GridListItem rowGap — `GridList.css` `2px` (a literal on both sides).
      'rowGap: "2px"',
    ]);
  });
});
