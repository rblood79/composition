/**
 * ADR-353 Phase 4 — the Publish build's feature units.
 *
 * `publishFeatureSeams(manifest)` takes the manifest's modules (the data engine · a type's own logic —
 * what a document may never run) out of the first load without a change to the modules that call them:
 *
 * 1. A module of `manifest.coreImporters` that imports a unit's module receives a generated stand-in
 *    instead — every exported function a `featureExport(module, index)` (`scope/featureSlots.ts`), a
 *    literal constant as written, a re-export as written. Any other importer (a unit's module · a DOM
 *    family's own file) receives the module itself.
 * 2. Each unit is one generated install module: it imports the unit's modules and installs their
 *    functions in the stand-ins' order.
 * 3. `scope/featureUnits.ts` (no unit — the body of every other build) is replaced by the loaders of
 *    those install modules.
 *
 * A stand-in exports functions and literals only. An object · a class · a computed value has one
 * identity on both sides or the two disagree (a sentinel compared with `===`), so a module whose such
 * export a core importer reads is not in the manifest — if one is, the import fails the build
 * (「is not exported」), never the page.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import type { Plugin } from "vite";

export interface PublishFeatureManifest {
  /** unit → its modules (paths from the repository root, `/` separated). */
  readonly units: Readonly<Record<string, readonly string[]>>;
  /** The modules that reach a unit's module through its stand-in — the first load's own. */
  readonly coreImporters: readonly string[];
  /**
   * Modules that go in a unit's chunks without a stand-in of their own: they read unit modules and
   * only unit modules import them.
   */
  readonly followers?: Readonly<Record<string, readonly string[]>>;
  /**
   * Unit modules a later-loaded chunk outside the unit imports too (not a DOM family that installs
   * the unit) — left to the bundler; the rest of a unit is one chunk.
   */
  readonly shared?: readonly string[];
  /** Of `shared`: what DOM families outside the unit's own reach, with its import closure. */
  readonly base?: readonly string[];
}

const ROOT = resolve(import.meta.dirname, "../..");
const SCOPE = resolve(ROOT, "packages/shared/src/catalog/scope");
const SLOTS = resolve(SCOPE, "featureSlots.ts");
const UNITS = resolve(SCOPE, "featureUnits.ts");

export const PUBLISH_FEATURE_MANIFEST = resolve(
  SCOPE,
  "generated/publishFeatures.json",
);

const STAND_IN = "\0composition-feature-stand-in:";
const INSTALL = "\0composition-feature-install:";
const LOADERS = "\0composition-feature-units";

export function readPublishFeatureManifest(
  file = PUBLISH_FEATURE_MANIFEST,
): PublishFeatureManifest {
  return JSON.parse(readFileSync(file, "utf8")) as PublishFeatureManifest;
}

/** What a stand-in can carry of a module's exports. */
export interface FeatureExports {
  /** Exported functions, sorted — the index is the stand-in's and the install's. */
  readonly functions: readonly string[];
  /** Exported `const` literals: name → source text. */
  readonly literals: ReadonlyMap<string, string>;
  /** `export … from "…"` declarations: the specifier and the clause's text (`*` · `{ a, b as c }`). */
  readonly reexports: readonly { clause: string; specifier: string }[];
  /** Exports a stand-in cannot carry (objects · classes · computed values · enums). */
  readonly values: readonly string[];
}

function unwrapped(node: ts.Expression | undefined): ts.Expression | undefined {
  let current = node;
  while (
    current &&
    (ts.isAsExpression(current) ||
      ts.isSatisfiesExpression(current) ||
      ts.isParenthesizedExpression(current))
  )
    current = current.expression;
  return current;
}

function isLiteral(node: ts.Expression | undefined): boolean {
  const value = unwrapped(node);
  if (!value) return false;
  return (
    ts.isStringLiteral(value) ||
    ts.isNumericLiteral(value) ||
    ts.isNoSubstitutionTemplateLiteral(value) ||
    value.kind === ts.SyntaxKind.TrueKeyword ||
    value.kind === ts.SyntaxKind.FalseKeyword ||
    value.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isPrefixUnaryExpression(value) && ts.isNumericLiteral(value.operand))
  );
}

function isFunction(node: ts.Expression | undefined): boolean {
  const value = unwrapped(node);
  return (
    !!value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value))
  );
}

const exported = (node: ts.Node) =>
  ts.canHaveModifiers(node) &&
  !!ts
    .getModifiers(node)
    ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);

/** Read `file`'s exports (syntax only — nothing is run). */
export function featureExportsOf(file: string, text?: string): FeatureExports {
  const source = ts.createSourceFile(
    file,
    text ?? readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  type Kind = "function" | "literal" | "value";
  const locals = new Map<string, { kind: Kind; text?: string }>();
  const functions = new Set<string>();
  const literals = new Map<string, string>();
  const values = new Set<string>();
  const reexports: { clause: string; specifier: string }[] = [];
  const expose = (name: string, local: { kind: Kind; text?: string }) => {
    if (local.kind === "function") functions.add(name);
    else if (local.kind === "literal") literals.set(name, local.text ?? "");
    else values.add(name);
  };
  const pending: { name: string; local: string }[] = [];
  /** local name → where it was imported from (a re-export written as `import` then `export { … }`). */
  const imported = new Map<string, { name: string; specifier: string }>();
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      const specifier = (statement.moduleSpecifier as ts.StringLiteral).text;
      if (!clause || clause.isTypeOnly) continue;
      if (clause.name)
        imported.set(clause.name.text, { name: "default", specifier });
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings))
        imported.set(bindings.name.text, { name: "*", specifier });
      else if (bindings)
        for (const element of bindings.elements)
          if (!element.isTypeOnly)
            imported.set(element.name.text, {
              name: (element.propertyName ?? element.name).text,
              specifier,
            });
      continue;
    }
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      const local = { kind: "function" as const };
      locals.set(statement.name.text, local);
      if (exported(statement))
        expose(
          ts
            .getModifiers(statement)
            ?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)
            ? "default"
            : statement.name.text,
          local,
        );
    } else if (ts.isClassDeclaration(statement) && statement.name) {
      const local = { kind: "value" as const };
      locals.set(statement.name.text, local);
      if (exported(statement)) expose(statement.name.text, local);
    } else if (ts.isEnumDeclaration(statement)) {
      const local = { kind: "value" as const };
      locals.set(statement.name.text, local);
      if (exported(statement)) expose(statement.name.text, local);
    } else if (ts.isVariableStatement(statement)) {
      const constant =
        (statement.declarationList.flags & ts.NodeFlags.Const) !== 0;
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) continue;
        const local: { kind: Kind; text?: string } = isFunction(
          declaration.initializer,
        )
          ? { kind: "function" }
          : constant && isLiteral(declaration.initializer)
            ? {
                kind: "literal",
                text: unwrapped(declaration.initializer)!.getText(source),
              }
            : { kind: "value" };
        locals.set(declaration.name.text, local);
        if (exported(statement)) expose(declaration.name.text, local);
      }
    } else if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      if (statement.moduleSpecifier) {
        const specifier = (statement.moduleSpecifier as ts.StringLiteral).text;
        if (!statement.exportClause) reexports.push({ clause: "*", specifier });
        else if (ts.isNamedExports(statement.exportClause)) {
          const names = statement.exportClause.elements
            .filter((element) => !element.isTypeOnly)
            .map((element) => element.getText(source));
          if (names.length)
            reexports.push({ clause: `{ ${names.join(", ")} }`, specifier });
        } else
          reexports.push({
            clause: statement.exportClause.getText(source),
            specifier,
          });
      } else if (
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause)
      )
        for (const element of statement.exportClause.elements)
          if (!element.isTypeOnly)
            pending.push({
              name: element.name.text,
              local: (element.propertyName ?? element.name).text,
            });
    } else if (ts.isExportAssignment(statement)) values.add("default");
  }
  // (`export { a as b }` — a local declared anywhere in the file; a name that is none is a type)
  for (const { name, local } of pending) {
    const found = locals.get(local);
    if (found) expose(name, found);
    else {
      const origin = imported.get(local);
      if (origin)
        reexports.push({
          clause:
            origin.name === "*"
              ? `* as ${name}`
              : `{ ${origin.name === name ? name : `${origin.name} as ${name}`} }`,
          specifier: origin.specifier,
        });
    }
  }
  return {
    functions: [...functions].sort(),
    literals,
    reexports,
    values: [...values].sort(),
  };
}

const text = (value: string) => JSON.stringify(value);

/**
 * Up to three chunks per unit (rolldown `codeSplitting.groups`): the unit's own modules with its
 * install module, and — apart, imported by it, never importing it — the ones later-loaded chunks
 * import too (`manifest.shared`), of which the ones other DOM families reach first
 * (`manifest.base`, which imports neither of the other two). Without it every module a DOM family's file also imports is a chunk of its
 * own, compressed alone.
 */
export function publishFeatureChunkGroups(manifest: PublishFeatureManifest) {
  const shared = new Set(manifest.shared ?? []);
  const base = new Set(manifest.base ?? []);
  return Object.entries(manifest.units).flatMap(([unit, carried]) => {
    const modules = [...carried, ...(manifest.followers?.[unit] ?? [])];
    const group = (
      name: string,
      paths: readonly string[],
      install: boolean,
    ) => {
      const members = new Set(paths.map((path) => resolve(ROOT, path)));
      return {
        name,
        test: (id: string) =>
          (install && id === `${INSTALL}${unit}`) ||
          members.has(id.replace(/\?.*$/, "")),
        includeDependenciesRecursively: false,
        priority: 3,
      };
    };
    return [
      group(
        `publish-feature-${unit}-base`,
        modules.filter((path) => base.has(path)),
        false,
      ),
      group(
        `publish-feature-${unit}-shared`,
        modules.filter((path) => shared.has(path) && !base.has(path)),
        false,
      ),
      group(
        `publish-feature-${unit}`,
        modules.filter((path) => !shared.has(path)),
        true,
      ),
    ];
  });
}

export function publishFeatureSeams(manifest: PublishFeatureManifest): Plugin {
  const absolute = (path: string) => resolve(ROOT, path);
  /** module (absolute) → its number: the order of the manifest's modules, sorted. */
  const numbers = new Map<string, number>();
  [...new Set(Object.values(manifest.units).flat())]
    .sort()
    .forEach((path, index) => numbers.set(absolute(path), index));
  const core = new Set(manifest.coreImporters.map(absolute));
  // (a cheap first filter: only an import whose last segment names one of the modules is resolved)
  const stem = (path: string) =>
    (path.split(/[\\/]/).pop() ?? "").replace(/\.[cm]?[jt]sx?$/, "");
  const stems = new Set([...numbers.keys(), UNITS].map(stem));
  const exportsOf = new Map<string, FeatureExports>();
  const read = (file: string) => {
    let found = exportsOf.get(file);
    if (!found) exportsOf.set(file, (found = featureExportsOf(file)));
    return found;
  };
  const binding = (number: number, index: number) => `m${number}_${index}`;

  return {
    name: "composition:publish-feature-seams",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (
        source === LOADERS ||
        source.startsWith(INSTALL) ||
        source.startsWith(STAND_IN)
      )
        return source;
      if (!importer || !stems.has(stem(source.replace(/\?.*$/, ""))))
        return null;
      // (a stand-in's own imports are the module's: resolve them from its place)
      const standIn = importer.startsWith(STAND_IN);
      const from = standIn
        ? importer.slice(STAND_IN.length)
        : importer.replace(/\?.*$/, "");
      if (importer.startsWith("\0") && !standIn && !source.startsWith("/"))
        return null;
      const resolved = await this.resolve(source, from, {
        ...options,
        skipSelf: true,
      });
      if (!resolved) return null;
      const id = resolved.id.replace(/\?.*$/, "");
      if (id === UNITS) return LOADERS;
      if (numbers.has(id) && (standIn || core.has(from)))
        return `${STAND_IN}${id}`;
      return null;
    },
    async load(id) {
      if (id === LOADERS)
        return `export const FEATURE_UNIT_LOADERS = {\n${Object.keys(
          manifest.units,
        )
          .map(
            (unit) => `  ${text(unit)}: () => import(${text(INSTALL + unit)}),`,
          )
          .join("\n")}\n};\n`;
      if (id.startsWith(INSTALL)) {
        const unit = id.slice(INSTALL.length);
        const lines = [`import { installFeatureModule } from ${text(SLOTS)};`];
        for (const path of manifest.units[unit] ?? []) {
          const file = absolute(path);
          const number = numbers.get(file)!;
          const { functions } = read(file);
          if (!functions.length) continue;
          lines.push(
            `import { ${functions
              .map((name, index) => `${name} as ${binding(number, index)}`)
              .join(", ")} } from ${text(file)};`,
            `installFeatureModule(${number}, [${functions
              .map((_, index) => binding(number, index))
              .join(", ")}]);`,
          );
        }
        return `${lines.join("\n")}\n`;
      }
      if (id.startsWith(STAND_IN)) {
        const file = id.slice(STAND_IN.length);
        const number = numbers.get(file);
        if (number === undefined)
          this.error(
            `[ADR-353] a stand-in of a module the manifest does not hold: ${JSON.stringify(id)} (of ${numbers.size})`,
          );
        const { functions, literals, reexports } = read(file);
        this.addWatchFile(file);
        const lines = [`import { featureExport } from ${text(SLOTS)};`];
        functions.forEach((name, index) => {
          const call = `/* @__PURE__ */ featureExport(${number}, ${index})`;
          lines.push(
            name === "default"
              ? `export default ${call};`
              : `export const ${name} = ${call};`,
          );
        });
        for (const [name, literal] of literals)
          lines.push(`export const ${name} = ${literal};`);
        for (const { clause, specifier } of reexports) {
          const target = await this.resolve(specifier, file, {
            skipSelf: true,
          });
          lines.push(`export ${clause} from ${text(target?.id ?? specifier)};`);
        }
        return `${lines.join("\n")}\n`;
      }
      return null;
    },
  };
}
