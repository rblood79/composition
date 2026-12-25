#!/usr/bin/env node
/**
 * ADR-353 Phase 4 — makes the Publish build's feature manifest
 * (`packages/shared/src/catalog/scope/generated/publishFeatures.json`): which modules each feature
 * unit holds, and which first-load modules read them through stand-ins
 * (`apps/builder/vite.publishFeatures.ts`).
 *
 *   node apps/builder/scripts/publish-features-manifest.mjs           # write the manifest
 *   node apps/builder/scripts/publish-features-manifest.mjs --check   # exit 1 when it is stale
 *
 * A module is in a unit when all of these hold:
 *   1. its path is one of the unit's (`UNITS` below — the data engine · rule execution · edits);
 *   2. it is in the Publish first load today (the build's own module graph, features unsplit);
 *   3. every name a first-load module imports from it is a function or a literal — a stand-in carries
 *      nothing else (an object · a class has one identity on both sides or the two disagree);
 *   4. nothing calls it while the modules load, and no library definition drawn alone — under each of
 *      its prop choices — calls it in a project that does not install the unit
 *      (`featureNeeds.ts` decides; `publishFeatureTrace.test.tsx` records the calls on the Publish graph).
 *
 * What only a handler or arriving data calls is not seen by 4 — a miss at run time installs every unit
 * and draws again (`featureSlots.ts`), and the browser runs of the phase press what a document shows.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  featureExportsOf,
  PUBLISH_FEATURE_MANIFEST,
} from "../vite.publishFeatures.ts";
import { DATA_DOM_FAMILIES } from "../../../packages/shared/src/catalog/scope/featureNeeds.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const BUILDER = resolve(ROOT, "apps/builder");
const require = createRequire(resolve(BUILDER, "package.json"));
const ts = require("typescript");
const check = process.argv.includes("--check");

/** unit → the paths it may hold (from the repository root). First match wins. */
const UNITS = [
  ["edit", /^packages\/shared\/src\/catalog\/transactions\//],
  [
    "rules",
    /^packages\/shared\/src\/(?:interactions\/(?:dispatcher|constraints)|catalog\/resolution\/effectiveInteractions|catalog\/runtime\/capabilityTarget|collections\/businessAction(?:Text)?)\.ts$/,
  ],
  [
    "data",
    /^packages\/shared\/src\/(?:collections\/|catalog\/runtime\/(?:dataBinding|collection[A-Za-z]*|catalogTableController|aggregateCell|treeAggregateScope|endpointEnd|viewClock|viewQuery|wholePages|recordVariables|scopeSearchFields|columnChooser|filter[A-Za-z]*|table[A-Za-z]*|gantt(?:ScheduleTracks|NavigationState|Lanes))\.ts$|catalog\/resolution\/(?:tableTimelineSource|tableColumns|tableEditorPresence|fieldSource|positions)\.ts$|catalog\/document\/(?:collectionSave|ganttIdentity)\.ts$)/,
  ],
];
/**
 * Kept in the first load: read by a document that uses none of a unit's features, where no document
 * scan could tell — `showWhen` compares a state (\`view/comparison\`), a state variable · a
 * \`{{ }}\` template reads the variables (\`recordVariables\`), a Menu's selection asks whether it is a
 * column chooser (\`columnChooser\` — a handler, which the trace does not press), and a Tree's expand
 * asks whether its binding is a hierarchy (\`hierarchy\` — the same).
 */
const KEPT =
  /^packages\/shared\/src\/(?:collections\/(?:view\/comparison|hierarchy)|catalog\/runtime\/(?:recordVariables|columnChooser))\.ts$/;
const unitOf = (path) =>
  KEPT.test(path) ? undefined : UNITS.find(([, test]) => test.test(path))?.[0];

// 1 · 2 — the first load's modules and who imports whom (the Publish build, features unsplit).
process.env.NODE_ENV = "production";
process.env.PUBLISH_FEATURES = "off";
const { build } = await import(require.resolve("vite"));
const edges = new Map();
const dynamicEdges = new Map();
const built = await build({
  root: BUILDER,
  configFile: resolve(BUILDER, "vite.publish.config.ts"),
  logLevel: "silent",
  build: { write: false },
  plugins: [
    {
      name: "composition:feature-manifest-graph",
      moduleParsed(info) {
        edges.set(info.id, [...info.importedIds]);
        dynamicEdges.set(info.id, [...info.dynamicallyImportedIds]);
      },
    },
  ],
});
const output = (Array.isArray(built) ? built : [built]).flatMap(
  (part) => part.output,
);
const chunks = new Map(
  output.filter((item) => item.type === "chunk").map((c) => [c.fileName, c]),
);
const html = output.find(
  (item) =>
    item.type === "asset" && item.fileName.endsWith("publish/index.html"),
);
const files = new Set();
const walk = (file) => {
  const chunk = chunks.get(file);
  if (!chunk || files.has(file)) return;
  files.add(file);
  chunk.imports.forEach(walk);
};
for (const match of String(html.source).matchAll(
  /src="[^"]*\/(assets\/[^"]+\.js)"/g,
))
  walk(match[1]);
const relative = (id) => id.replace(`${ROOT}/`, "").replace(/\?.*$/, "");
const firstLoad = new Set();
for (const file of files)
  for (const id of Object.keys(chunks.get(file).modules))
    firstLoad.add(relative(id));
/** module → the first-load modules that import it. */
const importers = new Map();
for (const [id, imported] of edges) {
  const from = relative(id);
  if (!firstLoad.has(from)) continue;
  for (const target of imported) {
    const to = relative(target);
    (importers.get(to) ?? importers.set(to, new Set()).get(to)).add(from);
  }
}

// 3 — the names each first-load importer reads from a module.
const parsed = new Map();
const parse = (path) => {
  let file = parsed.get(path);
  if (!file) {
    file = ts.createSourceFile(
      path,
      readFileSync(resolve(ROOT, path), "utf8"),
      ts.ScriptTarget.Latest,
      true,
      path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    parsed.set(path, file);
  }
  return file;
};
function specifierTarget(from, specifier) {
  if (!specifier.startsWith(".")) return undefined;
  const base = resolve(ROOT, dirname(from), specifier);
  for (const candidate of [
    `${base}.ts`,
    `${base}.tsx`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
    base,
  ])
    if (existsSync(candidate) && /\.tsx?$/.test(candidate))
      return relative(candidate);
  return undefined;
}
/** The value names `from` imports (or re-exports) from `target` — `*` · `(side effect)` included. */
function namesRead(from, target) {
  const names = new Set();
  let found = false;
  for (const statement of parse(from).statements) {
    const declaration =
      ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)
        ? statement
        : undefined;
    if (!declaration?.moduleSpecifier) continue;
    if (specifierTarget(from, declaration.moduleSpecifier.text) !== target)
      continue;
    found = true;
    if (ts.isImportDeclaration(declaration)) {
      const clause = declaration.importClause;
      if (!clause) names.add("(side effect)");
      else if (!clause.isTypeOnly) {
        if (clause.name) names.add("default");
        const bindings = clause.namedBindings;
        if (bindings && ts.isNamespaceImport(bindings)) names.add("*");
        else if (bindings)
          for (const element of bindings.elements)
            if (!element.isTypeOnly)
              names.add((element.propertyName ?? element.name).text);
      }
    } else if (!declaration.isTypeOnly) {
      const clause = declaration.exportClause;
      if (!clause || !ts.isNamedExports(clause)) names.add("*");
      else
        for (const element of clause.elements)
          if (!element.isTypeOnly)
            names.add((element.propertyName ?? element.name).text);
    }
  }
  // (an import the syntax scan cannot place — an alias — is not answered: the module stays whole)
  if (!found) names.add("(unplaced import)");
  return names;
}

/** The names `from` imports from `target` and compares with `===` · `!==`. */
function comparedNames(from, target) {
  const file = parse(from);
  const locals = new Set();
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    if (specifierTarget(from, statement.moduleSpecifier.text) !== target)
      continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings))
      for (const element of bindings.elements) locals.add(element.name.text);
  }
  const compared = new Set();
  const equality = new Set([
    ts.SyntaxKind.EqualsEqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ts.SyntaxKind.EqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsToken,
  ]);
  const visit = (node) => {
    if (ts.isBinaryExpression(node) && equality.has(node.operatorToken.kind))
      for (const side of [node.left, node.right])
        if (ts.isIdentifier(side) && locals.has(side.text))
          compared.add(side.text);
    ts.forEachChild(node, visit);
  };
  if (locals.size) visit(file);
  return compared;
}

const candidates = new Map(); // path → unit
const refused = [];
for (const path of [...firstLoad].sort()) {
  const unit = unitOf(path);
  if (!unit || !/\.tsx?$/.test(path)) continue;
  const exports = featureExportsOf(resolve(ROOT, path));
  if (!exports.functions.length) continue;
  const carried = new Set([...exports.functions, ...exports.literals.keys()]);
  const values = new Set(exports.values);
  const blocking = new Set();
  for (const from of importers.get(path) ?? [])
    for (const name of namesRead(from, path))
      // (a name that is none of the module's values · functions · literals is a type or a re-export)
      if (
        name === "*" ||
        name.startsWith("(") ||
        (!carried.has(name) && values.has(name))
      )
        blocking.add(name);
  // (a stand-in's function is not the module's own: a comparison with it would answer wrongly)
  for (const from of importers.get(path) ?? [])
    for (const name of comparedNames(from, path))
      blocking.add(`${name} (compared)`);
  if (blocking.size) refused.push(`${path} — ${[...blocking].join(" ")}`);
  else candidates.set(path, unit);
}

/** The DOM families that install a unit themselves (`featureNeeds.ts`). */
const UNIT_FAMILIES = { data: DATA_DOM_FAMILIES };
const familyOf = (path) =>
  /^packages\/shared\/src\/catalog\/runtime\/dom\/([a-z]+)\.ts$/.exec(
    path,
  )?.[1];
/** module → every module that imports it statically (the whole graph). */
const staticImporters = new Map();
for (const [id, imported] of edges)
  for (const target of imported) {
    const to = relative(target);
    (staticImporters.get(to) ?? staticImporters.set(to, new Set()).get(to)).add(
      relative(id),
    );
  }
const dynamicTargets = new Set(
  [...dynamicEdges.values()].flat().map((id) => relative(id)),
);
/** The dynamic imports whose chunk reaches `path` without another dynamic import in between. */
function lazyRootsOf(path) {
  const roots = new Set();
  const seen = new Set([path]);
  const queue = [path];
  while (queue.length) {
    const at = queue.pop();
    if (dynamicTargets.has(at)) roots.add(at);
    for (const from of staticImporters.get(at) ?? [])
      if (!seen.has(from) && !firstLoad.has(from)) {
        seen.add(from);
        queue.push(from);
      }
  }
  return roots;
}
/**
 * The unit modules a later-loaded module outside the unit imports, unless everything that loads that
 * module is a DOM family which installs the unit anyway. They are left to the bundler (a chunk the two
 * share); the rest of a unit is one chunk (`publishFeatureChunkGroups`).
 */
function sharedOf(modules) {
  const shared = [];
  for (const [path, unit] of modules) {
    const families = UNIT_FAMILIES[unit] ?? new Set();
    const outside = [...(staticImporters.get(path) ?? [])].filter(
      (from) =>
        !firstLoad.has(from) &&
        !modules.has(from) &&
        !from.includes("composition-feature-"),
    );
    const own = outside.every((from) => {
      const roots = [...lazyRootsOf(from)];
      return (
        roots.length > 0 &&
        roots.every((root) => families.has(familyOf(root) ?? ""))
      );
    });
    if (!own) shared.push(path);
  }
  // (closed over its own imports: a chunk of shared modules that imported a unit's chunk would be
  //  imported back by it — a cycle, and a module of the cycle evaluated early reads values that are
  //  not there yet: the install arrays held `undefined`, 2026-12-25)
  const closed = new Set(shared);
  const seen = new Set(shared);
  const queue = [...shared];
  while (queue.length)
    for (const to of edges.get(absoluteId(queue.pop())) ?? []) {
      const next = relative(to);
      if (seen.has(next) || (firstLoad.has(next) && !modules.has(next)))
        continue;
      seen.add(next);
      queue.push(next);
      if (modules.has(next)) closed.add(next);
    }
  return [...closed].sort();
}

const absoluteId = (path) => `${ROOT}/${path}`;

/**
 * The shared modules a DOM family outside the unit's own families reaches when it is received — with
 * their import closure, a chunk of their own: a document with a ListBox or a Card receives those, not
 * everything the data families share.
 */
function baseOf(modules, shared) {
  const families = [...firstLoad, ...dynamicTargets].filter(
    (path, at, all) => familyOf(path) && all.indexOf(path) === at,
  );
  const base = new Set();
  const reach = (start, enter) => {
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length)
      for (const to of edges.get(absoluteId(queue.pop())) ?? []) {
        const next = relative(to);
        if (seen.has(next) || !enter(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    return seen;
  };
  const own = (path) => !firstLoad.has(path) || modules.has(path);
  for (const family of families)
    for (const path of reach(family, own)) {
      const unit = modules.get(path);
      if (unit && !(UNIT_FAMILIES[unit] ?? new Set()).has(familyOf(family)))
        base.add(path);
    }
  for (const path of [...base])
    for (const next of reach(path, own)) if (modules.has(next)) base.add(next);
  return shared.filter((path) => base.has(path));
}

/**
 * A module that reads unit modules and that only unit modules (or other followers) import: it is
 * not core — it goes with the unit, reading the modules themselves. Left as a core importer it
 * reads stand-ins, the bundler puts it beside the install module, and the two chunks import each
 * other (`filterScopeSession.ts` — only the Table controller makes it, 2026-12-25).
 */
function followersOf(modules, core) {
  const followers = new Map();
  for (let grew = true; grew;) {
    grew = false;
    for (const path of core) {
      if (followers.has(path)) continue;
      const by = [...(staticImporters.get(path) ?? [])];
      const units = by.map((from) => modules.get(from) ?? followers.get(from));
      if (!by.length || dynamicTargets.has(path) || !units.every(Boolean))
        continue;
      if (new Set(units).size !== 1) continue;
      followers.set(path, units[0]);
      grew = true;
    }
  }
  return followers;
}

const manifestOf = (modules) => {
  const units = {};
  for (const [unit] of UNITS) units[unit] = [];
  for (const [path, unit] of [...modules].sort(([a], [b]) => (a < b ? -1 : 1)))
    units[unit].push(path);
  for (const unit of Object.keys(units))
    if (!units[unit].length) delete units[unit];
  const core = new Set();
  for (const path of modules.keys())
    for (const from of importers.get(path) ?? [])
      if (!modules.has(from)) core.add(from);
  const following = followersOf(modules, core);
  const followers = {};
  for (const [path, unit] of [...following].sort(([a], [b]) =>
    a < b ? -1 : 1,
  ))
    (followers[unit] ??= []).push(path);
  for (const path of following.keys()) core.delete(path);
  const members = new Map([...modules, ...following]);
  const shared = sharedOf(members);
  return {
    units,
    followers,
    coreImporters: [...core].sort(),
    shared,
    base: baseOf(members, shared),
  };
};

// 4 — the calls, recorded on the Publish graph with every candidate behind a stand-in.
const work = mkdtempSync(join(tmpdir(), "publish-features-"));
const candidateFile = join(work, "candidates.json");
const traceFile = join(work, "trace.json");
writeFileSync(candidateFile, JSON.stringify(manifestOf(candidates)));
const run = spawnSync(
  "pnpm",
  [
    "-F",
    "@composition/publish",
    "exec",
    "vitest",
    "run",
    "--config",
    "vitest.features.config.ts",
    "src/__features__/publishFeatureTrace.test.tsx",
  ],
  {
    cwd: ROOT,
    encoding: "utf8",
    env: {
      ...process.env,
      NODE_ENV: "test",
      PUBLISH_FEATURES_MANIFEST: candidateFile,
      PUBLISH_FEATURES_TRACE_OUT: traceFile,
    },
  },
);
if (run.status !== 0 || !existsSync(traceFile)) {
  process.stderr.write(`${run.stdout}\n${run.stderr}\n`);
  throw new Error("[ADR-353] the feature trace did not run");
}
const trace = JSON.parse(readFileSync(traceFile, "utf8"));
const numbered = [...candidates.keys()].sort();
const dropped = new Map();
for (const number of trace.load)
  dropped.set(numbered[number], "called at load");
for (const [number, by] of Object.entries(trace.violations))
  dropped.set(
    numbered[number],
    `called without its unit — ${by.slice(0, 3).join(" · ")}${by.length > 3 ? ` +${by.length - 3}` : ""}`,
  );
const kept = new Map([...candidates].filter(([path]) => !dropped.has(path)));
const manifest = manifestOf(kept);
const text = `${JSON.stringify(manifest, null, 2)}\n`;

const summary = Object.entries(manifest.units)
  .map(([unit, modules]) => `${unit} ${modules.length}`)
  .join(" · ");
console.log(
  `[publish-features] ${summary} · stand-ins read by ${manifest.coreImporters.length} modules · ${manifest.shared.length} shared with other chunks (${manifest.base.length} with other families)`,
);
if (process.argv.includes("--report")) {
  console.log(`\nnot carried (a value export is read) — ${refused.length}`);
  for (const line of refused) console.log(`  ${line}`);
  console.log(`\ndropped by the trace — ${dropped.size}`);
  for (const [path, why] of dropped) console.log(`  ${path} — ${why}`);
}
const current = existsSync(PUBLISH_FEATURE_MANIFEST)
  ? readFileSync(PUBLISH_FEATURE_MANIFEST, "utf8")
  : "";
if (check) {
  if (current !== text) {
    console.error(
      "[publish-features] the manifest is stale — run `pnpm generate:publish-features`",
    );
    process.exit(1);
  }
} else if (current !== text) {
  writeFileSync(PUBLISH_FEATURE_MANIFEST, text);
  console.log(`[publish-features] wrote ${relative(PUBLISH_FEATURE_MANIFEST)}`);
}
