/**
 * ADR-345 §4 — the generator side of `validateDesignSystem`: the checks that generate the set's CSS.
 * Builder and tests only (it runs `generateCSS`; the Preview · Publish bundles never import it —
 * `scripts/codex/design-system-bundle-gate.mjs`).
 *
 * - V12 — every sheet generates (a throw stops the set before it is saved, switched or sent); a replaced
 *   type keeps every target its default sheet paints (root · `classAliases` · part aliases — the class
 *   names); a size block writes each property the rule writes at its other sizes (a declared 0 included).
 * - V9 — the types sharing a DOM root (`catalogSharedRootOwner` — TextArea → TextField) write the same
 *   size blocks and state blocks at their common sizes: the owner's spec generated with each member's
 *   sizes, the member's state blocks under the owner's class. The default set passes (gate).
 */
import { generateCSS, type ComponentSpec } from "@composition/rendering";
import { catalogSheetName } from "./cssInputs";
import { designSystemCssInputs, designSystemGeneratedSheets } from "./css";
import { catalogSharedRootOwner } from "./sharedRoot";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";
import type { DesignSystemRejection } from "./validate";

const CLASS = /\.react-aria-([A-Za-z0-9_-]+)/g;
const classNames = (css: string) =>
  new Set([...css.matchAll(CLASS)].map((m) => m[1]!));

/** `size → declarations` of a sheet's `.react-aria-<name>[data-size="<S>"] { … }` blocks (all of them). */
function sizeBlocks(css: string, name: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const re = new RegExp(
    `\\.react-aria-${name}\\[data-size="([A-Za-z0-9]+)"\\] \\{\\n([^}]*)\\}`,
    "g",
  );
  for (const [, size, body] of css.matchAll(re))
    out.set(size!, [...(out.get(size!) ?? []), ...body!.split("\n")]);
  return out;
}

const property = (line: string) => /^\s*([a-z-]+):/.exec(line)?.[1];

let defaultSheets: Map<string, string> | undefined;

function generate(
  spec: ComponentSpec<unknown>,
  inputs: ReturnType<typeof designSystemCssInputs>,
  paintName: string,
): string {
  return (
    generateCSS(
      spec,
      inputs.variantPaintCssFor(paintName),
      inputs.stateStylesCssFor(paintName),
      inputs.variantPaintCssFor(paintName, new Set(["color"])),
    ) ?? ""
  );
}

/** V9 output — each shared-root group's common sizes and states, in `set`'s final table. */
function sharedRootIssues(set: ActiveDesignSystem): DesignSystemRejection[] {
  const out: DesignSystemRejection[] = [];
  const inputs = designSystemCssInputs(set);
  const specs = inputs.buildVirtualSpecs({ sharedRoots: true });
  for (const member of specs) {
    const owner = catalogSharedRootOwner(member.name);
    if (!owner) continue;
    const ownerSpec = specs.find((spec) => spec.name === owner);
    if (!ownerSpec) continue;
    const own = sizeBlocks(generate(ownerSpec, inputs, owner), owner);
    const theirs = sizeBlocks(
      generate({ ...ownerSpec, sizes: member.sizes }, inputs, owner),
      owner,
    );
    for (const size of Object.keys(member.sizes))
      if (
        own.has(size) &&
        own.get(size)!.join("\n") !== theirs.get(size)?.join("\n")
      )
        out.push({
          check: "V9",
          path: `rules.${member.name}.sizes.${size}`,
          message: `its root output differs from ${owner}'s at ${size} — the DOM draws ${owner}'s sheet for both`,
        });
    const states = (name: string) =>
      (inputs.stateStylesCssFor(name) ?? [])
        .join("\n")
        .replaceAll(`.react-aria-${name}`, `.react-aria-${owner}`);
    if (states(member.name) !== states(owner))
      out.push({
        check: "V9",
        path: `rules.${member.name}.structure.stateStyles`,
        message: `its root state blocks differ from ${owner}'s — the DOM draws ${owner}'s sheet for both`,
      });
  }
  return out;
}

/** The generator-side reasons `set` is refused (V12 · V9) — empty = its CSS holds. */
export function designSystemOutputIssues(
  set: ActiveDesignSystem,
): DesignSystemRejection[] {
  let sheets: Map<string, string>;
  try {
    sheets = designSystemGeneratedSheets(set);
  } catch (error) {
    return [
      {
        check: "V12",
        path: "rules",
        message: `the CSS does not generate — ${(error as Error).message}`,
      },
    ];
  }
  defaultSheets ??= designSystemGeneratedSheets(SPECTRUM2_DESIGN_SYSTEM);
  const out: DesignSystemRejection[] = [];
  for (const type of set.replacedTypes) {
    const name = catalogSheetName(type);
    const before = defaultSheets.get(name);
    const after = sheets.get(name);
    if (before === undefined) continue;
    if (after === undefined) {
      out.push({
        check: "V12",
        path: `rules.${type}`,
        message: `its sheet is gone — the default set generates generated/${name}.css`,
      });
      continue;
    }
    const kept = classNames(after);
    for (const target of classNames(before))
      if (!kept.has(target))
        out.push({
          check: "V12",
          path: `rules.${type}`,
          message: `.react-aria-${target} is no longer painted — a set keeps the default's targets`,
        });
    // a property the sheet writes at one size is written at every other size of the rule
    const blocks = sizeBlocks(after, name);
    const written = new Set(
      [...blocks.values()].flat().flatMap((line) => property(line) ?? []),
    );
    const sizes = Object.keys(set.table[type]?.sizes ?? {});
    if (blocks.size === 0) continue;
    const props = (lines: readonly string[] | undefined) =>
      new Set((lines ?? []).flatMap((line) => property(line) ?? []));
    const defaultBlocks = sizeBlocks(before, name);
    // (ADR-348 — a key a size leaves out reads the default size's, so only the default size can be bare:
    //  nothing shows through there, and a bare default size is the same bare box on both consumers)
    const defaultSize = set.table[type]?.defaultSize ?? "M";
    for (const size of sizes) {
      if (size === defaultSize) continue;
      const here = props(blocks.get(size));
      // (a property the default sheet also leaves out at this size is the default set's own shape)
      const defaultHere = defaultBlocks.has(size)
        ? props(defaultBlocks.get(size))
        : undefined;
      for (const prop of written)
        if (!here.has(prop) && (!defaultHere || defaultHere.has(prop)))
          out.push({
            check: "V12",
            path: `rules.${type}.sizes.${size}`,
            message: `writes no ${prop} at ${size} while other sizes do — the root's value shows through on the DOM only`,
          });
    }
  }
  out.push(...sharedRootIssues(set));
  return out;
}
