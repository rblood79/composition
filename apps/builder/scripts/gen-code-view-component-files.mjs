#!/usr/bin/env node
// The file each catalog component is imported from in Code view (`@composition/components/<file>`,
// 사용자 결정 2026-12-04) — one import line per component file. Generated, never by hand:
//
//   1. RAC — the installed package's public per-component module that defines the part
//      (`react-aria-components/TagGroup` defines Tag; `TimeField` is its own module). The installed
//      RAC is the D1 authority; its example starters are not (ssot-hierarchy.md §1 D1 — removed
//      from the repo 2026-09-29), so their file grouping is not read.
//   2. S2 — the installed `@react-spectrum/s2` source file that defines it (CardPreview → Card).
//   3. composition — the catalog binding file that declares it (TimelineItem → Timeline).
//   4. else its own name.
//
// Only a type whose file is not its own name is written.
//
//   node apps/builder/scripts/gen-code-view-component-files.mjs [out.ts]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const BINDINGS = join(
  REPO,
  "packages/shared/src/catalog/bindings/primitiveBindingTable.ts",
);
export const CODE_VIEW_COMPONENT_FILES_OUT = join(
  REPO,
  "packages/shared/src/codeView/generated/componentFiles.ts",
);

function packageDir(name) {
  const require = createRequire(join(REPO, "apps/builder/package.json"));
  return dirname(require.resolve(`${name}/package.json`));
}

/** The catalog types (`PRIMITIVE_BINDINGS` keys) and the binding file declaring each. */
function catalogTypes() {
  const source = readFileSync(BINDINGS, "utf8");
  const fileOf = new Map();
  for (const m of source.matchAll(
    /import \{([^}]*)\} from "\.\/([A-Za-z]+)\.binding";/g,
  ))
    for (const name of m[1].split(","))
      if (name.trim()) fileOf.set(name.trim(), m[2]);
  const block = /export const PRIMITIVE_BINDINGS[^=]*= \{([\s\S]*?)\n\};/.exec(
    source,
  )?.[1];
  if (!block) throw new Error("PRIMITIVE_BINDINGS not found");
  const types = new Map();
  for (const m of block.matchAll(/^\s*([A-Za-z]\w*): (\w+),$/gm))
    types.set(m[1], fileOf.get(m[2]));
  return types;
}

/** RAC: name → the public module that defines it (its own name's module, else its private file's). */
function racModules() {
  const dir = join(packageDir("react-aria-components"), "dist/exports");
  const owners = new Map();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".mjs"))) {
    const module = file.slice(0, -4);
    if (!/^[A-Z]/.test(module)) continue;
    const source = readFileSync(join(dir, file), "utf8");
    for (const m of source.matchAll(
      /import \{([^}]*)\} from "\.\.\/private\/([A-Za-z]+)\.mjs";/g,
    ))
      for (const part of m[1].split(",")) {
        const name = part.trim().split(/\s+as\s+/)[0];
        if (!/^[A-Z]/.test(name)) continue;
        const list = owners.get(name) ?? [];
        list.push({ module, defined: m[2] === module });
        owners.set(name, list);
      }
  }
  const out = new Map();
  for (const [name, list] of owners) {
    // Its own module, else the module of the file defining it, else the first that exports it
    // (OverlayArrow — defined apart, exported with Popover · Tooltip).
    const own =
      list.find((entry) => entry.module === name) ??
      list.find((entry) => entry.defined) ??
      [...list].sort((a, b) => a.module.localeCompare(b.module))[0];
    out.set(name, own.module);
  }
  return out;
}

/** S2: name → the source file that defines and exports it. */
function s2Modules() {
  const dir = join(packageDir("@react-spectrum/s2"), "src");
  const out = new Map();
  for (const file of readdirSync(dir).filter((f) => /\.tsx?$/.test(f))) {
    const source = readFileSync(join(dir, file), "utf8");
    const names = [
      ...[
        ...source.matchAll(/^export (?:const|function|class|let) ([A-Z]\w*)/gm),
      ].map((m) => m[1]),
      // `export {MenuTrigger, UnavailableMenuItemTrigger};` — a local export list (not a re-export).
      ...[...source.matchAll(/^export \{([^}]*)\};/gm)].flatMap((m) =>
        m[1].split(",").map((part) =>
          part
            .trim()
            .split(/\s+as\s+/)
            .pop(),
        ),
      ),
    ];
    for (const name of names)
      if (name && /^[A-Z]/.test(name) && !out.has(name))
        out.set(name, file.replace(/\.tsx?$/, ""));
  }
  return out;
}

export function buildCodeViewComponentFiles() {
  const rac = racModules();
  const s2 = s2Modules();
  const bindings = catalogTypes();
  // Every name the code may write: the catalog's binding types and RAC's · S2's components (a type
  // with no binding of its own — TabPanel, MenuItem — is still RAC's part). Lowercase tags are HTML
  // elements and contexts are not components.
  const names = [...new Set([...bindings.keys(), ...rac.keys(), ...s2.keys()])]
    .filter((name) => /^[A-Z]/.test(name) && !/Context$/.test(name))
    .sort((a, b) => a.localeCompare(b));
  const table = {};
  for (const name of names) {
    const file = rac.get(name) ?? s2.get(name) ?? bindings.get(name) ?? name;
    if (file !== name) table[name] = file;
  }
  return table;
}

/**
 * The component files that also export RAC's `Collection` (S2 방식, 사용자 결정 2026-12-05): the
 * installed RAC's public modules that re-export it (`react-aria-components/Table` · `ListBox` …) — as
 * S2's `TableView` · `Picker` re-export it.
 */
export function buildCodeViewCollectionFiles() {
  const dir = join(packageDir("react-aria-components"), "dist/exports");
  return readdirSync(dir)
    .filter((f) => /^[A-Z]\w*\.mjs$/.test(f) && f !== "Collection.mjs")
    .filter((f) =>
      /\bCollection\b/.test(
        [...readFileSync(join(dir, f), "utf8").matchAll(/export \{([^}]*)\}/g)]
          .map((m) => m[1])
          .join(","),
      ),
    )
    .map((f) => f.slice(0, -4))
    .filter((module) => module !== "CollectionBuilder")
    .sort((a, b) => a.localeCompare(b));
}

/**
 * The component files S2 exports alone (사용자 결정 2026-12-05 — 「S2 와 동일하게 Form 만」): the
 * installed S2's `exports/<Module>.ts` whose only component is the module's own (`s2/Form` = Form ·
 * FormContext). Such a file exports no part its origin places — a TextField in a Form comes from
 * its own file.
 */
export function buildCodeViewSoleFiles() {
  const dir = join(packageDir("@react-spectrum/s2"), "exports");
  return readdirSync(dir)
    .filter((f) => /^[A-Z]\w*\.ts$/.test(f))
    .filter((f) => {
      const module = f.slice(0, -3);
      const names = [
        ...readFileSync(join(dir, f), "utf8").matchAll(/^export \{([^}]*)\}/gm),
      ]
        .flatMap((m) =>
          m[1].split(",").map((part) =>
            part
              .trim()
              .split(/\s+as\s+/)
              .pop(),
          ),
        )
        .filter(
          (name) => name && /^[A-Z]/.test(name) && !/Context$/.test(name),
        );
      return names.length === 1 && names[0] === module;
    })
    .map((f) => f.slice(0, -3))
    .sort((a, b) => a.localeCompare(b));
}

export function renderCodeViewComponentFiles(
  table,
  collection = buildCodeViewCollectionFiles(),
  sole = buildCodeViewSoleFiles(),
) {
  const body = Object.entries(table)
    .map(([type, file]) => `  ${type}: ${JSON.stringify(file)},`)
    .join("\n");
  return `// GENERATED by apps/builder/scripts/gen-code-view-component-files.mjs — do not edit by hand.
// The \`@composition/components/<file>\` a catalog type is imported from in Code view when the file is
// not the type's own name: RAC's public module · S2's source file · the catalog binding file.

export const CODE_VIEW_COMPONENT_FILES: Readonly<Record<string, string>> = {
${body}
};

// The files that also export RAC's \`Collection\` — RAC's public modules re-exporting it (as S2's
// TableView · Picker do).
export const CODE_VIEW_COLLECTION_FILES: readonly string[] = ${JSON.stringify(collection)};

// The files S2 exports alone (\`s2/Form\` = Form) — they export no part their origin places.
export const CODE_VIEW_SOLE_FILES: readonly string[] = ${JSON.stringify(sole)};
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? CODE_VIEW_COMPONENT_FILES_OUT;
  writeFileSync(
    out,
    renderCodeViewComponentFiles(buildCodeViewComponentFiles()),
  );
  console.log(`wrote ${out}`);
}
