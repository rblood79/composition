/**
 * S2 방식 (사용자 결정 2026-12-05) — the names a component file `@composition/components/<file>`
 * exports, as S2's `exports/<Component>.ts` do (`s2/Dialog` exports Dialog · DialogTrigger · Heading ·
 * Content · ButtonGroup · Button; `s2/TableView` also `Collection`): the file's own parts (the
 * generated file table) and every component its palette origins place — read from the Library
 * templates, nested origins included, never listed by hand — unless S2 exports the component
 * alone (`s2/Form` = Form — 「S2 와 동일하게」, `CODE_VIEW_SOLE_FILES`): such a file exports its
 * own parts only. RAC's `Collection` comes with a file that exports a collection component
 * (`CODE_VIEW_COLLECTION_FILES`).
 *
 * A page imports a part from the outermost component around it whose file exports it (S2's docs: a
 * Button in a ButtonGroup in a FullscreenDialog comes from `s2/FullscreenDialog`); a component the
 * origin does not place (a TextField a user puts in a TableView) comes from its own file.
 */
import type { CatalogReader } from "../../catalog/document/types";
import { getReusableEntries } from "../../catalog/componentCatalog";
import {
  CODE_VIEW_COLLECTION_FILES,
  CODE_VIEW_COMPONENT_FILES,
  CODE_VIEW_SOLE_FILES,
} from "../generated/componentFiles";
import { codeViewTypeName } from "./styles";

type Reader = Pick<CatalogReader, "getEntry" | "library">;

const ORIGIN_PREFIX = "lib:definition:origin-";

/** A component's file name (`Row` → `Table`, `Button` → `Button`). */
export function codeViewComponentFile(type: string): string {
  return CODE_VIEW_COMPONENT_FILES[type] ?? type;
}

/** The members of each file: the types the file table puts there, and the file's own name. */
const MEMBERS: ReadonlyMap<string, readonly string[]> = (() => {
  const out = new Map<string, string[]>();
  for (const [type, file] of Object.entries(CODE_VIEW_COMPONENT_FILES))
    out.set(file, [...(out.get(file) ?? []), type]);
  return out;
})();

const cache = new WeakMap<object, Map<string, ReadonlySet<string>>>();

/** The names `@composition/components/<file>` exports (its parts and its origins' components). */
export function codeViewFileExports(
  reader: Reader,
  file: string,
): ReadonlySet<string> {
  let files = cache.get(reader.library);
  if (!files) cache.set(reader.library, (files = new Map()));
  const known = files.get(file);
  if (known) return known;
  const origins = new Map(
    getReusableEntries().map((entry) => [entry.type, entry.reusableId]),
  );
  // (A written type: a nested origin instance is its palette type — the generator's `originTag`.)
  const paletteType = new Map(
    getReusableEntries().map((entry) => [
      `${ORIGIN_PREFIX}${entry.reusableId}`,
      entry.type,
    ]),
  );
  const out = new Set<string>();
  const seen = new Set<string>();
  const placeOrigin = (type: string) => {
    const reusableId = origins.get(type);
    if (!reusableId || seen.has(type)) return;
    seen.add(type);
    const definition = reader.library.definitions.get(
      `${ORIGIN_PREFIX}${reusableId}` as never,
    );
    if (definition?.templateRootId) walk(definition.templateRootId);
  };
  const walk = (id: string) => {
    const template = reader.library.templates.get(id as never);
    if (!template) return;
    const type =
      paletteType.get(template.definitionId) ??
      codeViewTypeName(reader as never, template.definitionId);
    // (Lowercase = an HTML element — a frame's — not a component.)
    if (/^[A-Z]/.test(type)) {
      out.add(type);
      if (template.definitionId.startsWith(ORIGIN_PREFIX)) placeOrigin(type);
    }
    for (const child of template.children) walk(child as string);
  };
  const sole = CODE_VIEW_SOLE_FILES.includes(file);
  for (const type of [file, ...(MEMBERS.get(file) ?? [])]) {
    out.add(type);
    if (!sole) placeOrigin(type);
  }
  if (
    [...out].some((type) =>
      CODE_VIEW_COLLECTION_FILES.includes(codeViewComponentFile(type)),
    )
  )
    out.add("Collection");
  files.set(file, out);
  return out;
}
