/**
 * ADR-296 breakdown §4f — the code names of project entries, in one place: a page's component (and
 * file) name, a layout's. Names are display only — the anchors and symbol tables hold identity — and
 * deterministic (document order; a repeated name takes `2` · `3`).
 */
import type {
  CatalogReader,
  DefinitionEntry,
  EntryId,
  NodeEntry,
  PageEntry,
  ProjectEntry,
} from "../../catalog/document/types";

/** The names the App file itself uses (a page or layout never takes one). */
const APP_RESERVED = new Set([
  "App",
  "Theme",
  "Outlet",
  "RouterProvider",
  "MyToastRegion",
  "Toast",
  "ToastRegion",
  "ToastContent",
  "ToastQueue",
  "queue",
  "createBrowserRouter",
  "router",
]);

/** PascalCase of a display name (`about us` → `AboutUs`); empty → the fallback. */
export function pascal(raw: string, fallback: string): string {
  const name = raw
    .replace(/[^A-Za-z0-9_$\s-]/g, " ")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  const safe = name || fallback;
  return /^[0-9]/.test(safe) ? `_${safe}` : safe;
}

type Reader = Pick<CatalogReader, "projectId" | "getEntry">;

const projectOf = (reader: Reader) =>
  reader.getEntry(reader.projectId) as ProjectEntry;

/** Page id → its component name (unique among the pages and the layouts). */
export function codeViewPageNames(reader: Reader): Map<string, string> {
  return codeViewProjectNames(reader).pages;
}

/** The page, layout and component names, unique together. */
export function codeViewProjectNames(reader: Reader): {
  pages: Map<string, string>;
  layouts: Map<string, string>;
  /** ADR-296 Phase 5 — a user component's name (`src/components/<Name>.tsx` · `<Name …/>`). */
  components: Map<string, string>;
} {
  const taken = new Set(APP_RESERVED);
  const take = (raw: string, fallback: string) => {
    const base = pascal(raw, fallback);
    let name = base;
    for (let index = 2; taken.has(name); index += 1) name = `${base}${index}`;
    taken.add(name);
    return name;
  };
  const project = projectOf(reader);
  const pages = new Map<string, string>();
  for (const id of project.pageIds) {
    const page = reader.getEntry(id) as PageEntry | undefined;
    if (page?.kind === "page") pages.set(id, take(page.name, "Page"));
  }
  const layouts = new Map<string, string>();
  const components = new Map<string, string>();
  for (const id of project.definitionIds) {
    const definition = reader.getEntry(id) as DefinitionEntry | undefined;
    if (definition?.kind === "definition" && definition.usage === "layout")
      layouts.set(id, take(definition.name, "Layout"));
  }
  // R6 — a component never takes a React Aria name (`Button` → `Button2`): the palette's types.
  for (const definition of (
    reader as Partial<Pick<CatalogReader, "library">>
  ).library?.definitions.values() ?? [])
    taken.add(definition.name);
  for (const id of project.definitionIds) {
    const definition = reader.getEntry(id) as DefinitionEntry | undefined;
    if (
      definition?.kind === "definition" &&
      definition.usage !== "layout" &&
      definition.templateRootId
    )
      components.set(id, take(definition.name, "Component"));
  }
  return { pages, layouts, components };
}

/** The name a definition's own file takes — a user component's or a layout's. */
export function codeViewDefinitionFileName(
  reader: Reader,
  definitionId: string,
): string | undefined {
  const names = codeViewProjectNames(reader);
  return names.components.get(definitionId) ?? names.layouts.get(definitionId);
}

/**
 * The layout a page has (ADR-286 `applyLayout`): its body is an instance of a layout definition, or
 * its one root is. Undefined = none.
 */
export function codeViewPageLayout(
  reader: Reader,
  page: PageEntry,
): EntryId<"definition"> | undefined {
  if (page.children.length !== 1) return undefined;
  const root = reader.getEntry(page.children[0]!) as NodeEntry | undefined;
  if (root?.kind !== "node" || root.definitionId.startsWith("lib:"))
    return undefined;
  const definition = reader.getEntry(root.definitionId) as
    DefinitionEntry | undefined;
  return definition?.kind === "definition" && definition.usage === "layout"
    ? definition.id
    : undefined;
}

/**
 * A component a file's own function shares its name with (a Library origin's root `ActionButton`
 * in `export function ActionButton`) is imported under its module's name — S2's way with RAC
 * (`Button as RACButton`), 사용자 결정 2026-12-04: `ActionButton as ComponentsActionButton`. A name
 * the project already uses (a user component `ComponentsButton` the file may place) takes the next
 * number (`ComponentsButton2`).
 */
export function codeViewComponentsAlias(
  type: string,
  taken: ReadonlySet<string> = new Set(),
): string {
  const base = `Components${type}`;
  let name = base;
  for (let index = 2; taken.has(name); index += 1) name = `${base}${index}`;
  return name;
}

/**
 * The aliases a file's imports declare for its own name (`ActionButton as ComponentsActionButton`):
 * alias → type. The code reads them back from the import lines — the generator chose them.
 */
export function codeViewComponentsAliases(
  imports: readonly string[],
  ownName: string | undefined,
): ReadonlyMap<string, string> {
  const aliases = new Map<string, string>();
  if (!ownName) return aliases;
  for (const line of imports) {
    const names = /^import \{([^}]*)\} from /.exec(line.trim())?.[1] ?? "";
    for (const part of names.split(",")) {
      const m = /^([\w$]+) as ([\w$]+)$/.exec(part.trim());
      if (m?.[1] === ownName) aliases.set(m[2]!, ownName);
    }
  }
  return aliases;
}

/** A tag as its type: the file's own name's alias back (`ComponentsActionButton` → `ActionButton`). */
export function codeViewComponentsTagType(
  tag: string,
  aliases: ReadonlyMap<string, string> | undefined,
): string {
  return aliases?.get(tag) ?? tag;
}
