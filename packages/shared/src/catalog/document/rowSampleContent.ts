import { ROW_TEMPLATE_BINDABLE_PROP_KEYS } from "../../collections/rowTemplateBindableProps";
import { COLLECTION_TYPE_TABLE } from "./collectionItems";
import { catalogBaseLibrary } from "./originFork";
import {
  catalogCopyProps,
  catalogTextLinks,
  isTemplateBinding,
  type CatalogTextNode,
} from "./templateLocalizedProps";
import { bindTemplateValue } from "./templateBindingValue";
import type {
  AuthoredValue,
  CatalogLibrary,
  CatalogReader,
  DefinitionId,
  LibraryDefinitionId,
  LibraryTemplateId,
  NodeId,
  PropWrites,
  WriteValue,
} from "./types";

/** The content props a row fills (the ADR-162 allowlist). */
export const isRowContentKey = (key: string): boolean =>
  (ROW_TEMPLATE_BINDABLE_PROP_KEYS as readonly string[]).includes(key);

/** A literal content write: what an item showed before the rows, not a `{field}` that reads one. */
const isSampleContent = (
  key: string,
  write: WriteValue<unknown> | undefined,
): boolean =>
  isRowContentKey(key) &&
  write?.kind === "set" &&
  typeof write.value === "string" &&
  write.value !== "" &&
  !write.value.includes("{");

/**
 * An owned row template's writes without its sample content (2026-10-14): a literal content prop
 * (the ADR-162 allowlist) is what the item showed before the rows; a `{field}` one reads the row.
 * An empty one is no sample — the author cleared the text (a Table row's selection Checkbox):
 * dropping it brought the origin's default back (「Checkbox」 in every row, 2026-11-15).
 */
export function withoutSampleContent(writes: PropWrites): PropWrites {
  const kept: Record<string, PropWrites[string]> = {};
  for (const [key, write] of Object.entries(writes))
    if (!isSampleContent(key, write)) kept[key] = write;
  return kept as PropWrites;
}

/** A library composite's type (its root's, through the composites it is an instance of). */
function compositeType(
  library: CatalogLibrary,
  definitionId: string,
): string | undefined {
  let definition = library.definitions.get(definitionId as LibraryDefinitionId);
  for (let depth = 0; definition?.templateRootId && depth < 16; depth++) {
    const root = library.templates.get(
      definition.templateRootId as LibraryTemplateId,
    );
    const next =
      root && library.definitions.get(root.definitionId as LibraryDefinitionId);
    if (!next) break;
    definition = next;
  }
  return definition?.name;
}

const templateTypes = new WeakMap<CatalogLibrary, Map<string, string>>();
/** The type of the component whose template a library position belongs to (its `{key}`s are of). */
function templateOwnerType(
  library: CatalogLibrary,
  id: LibraryTemplateId,
): string | undefined {
  let types = templateTypes.get(library);
  if (!types) {
    types = new Map();
    for (const definition of library.definitions.values()) {
      if (definition.mode !== "composite" || !definition.templateRootId)
        continue;
      const type = compositeType(library, definition.id);
      const stack = [definition.templateRootId as LibraryTemplateId];
      while (type && stack.length) {
        const at = stack.pop()!;
        types.set(at, type);
        stack.push(...(library.templates.get(at)?.children ?? []));
      }
    }
    templateTypes.set(library, types);
  }
  return types.get(id);
}

/** What an origin position a prop came from holds: `of` = the component type its `{key}` is of. */
interface OriginContent {
  readonly value: AuthoredValue;
  readonly of?: string;
}

/**
 * The content of the origin positions a node's props came from (`textsOf`): the `{key}` they bind, or
 * content of their own (a glyph's `check`). A translated text is the item's sample (a Timeline's 「Order
 * placed」), which a row does not show: one that came through another prop (the item's `label` in its
 * Text) is that prop's place.
 */
export function catalogOriginContent(
  library: CatalogLibrary,
  node: CatalogTextNode,
): Readonly<Record<string, OriginContent>> {
  const base = catalogBaseLibrary(library);
  const content: Record<string, OriginContent> = {};
  for (const [key, link] of Object.entries(
    catalogTextLinks(library, node) ?? {},
  )) {
    const template = base.templates.get(link.template);
    const value = template?.props[link.key];
    if (!template || value === undefined || !isRowContentKey(key)) continue;
    if (template.localizedProps?.[link.key]) {
      if (link.key !== key)
        content[key] = {
          value: `{${link.key}}`,
          of: compositeType(base, template.definitionId),
        };
    } else
      content[key] = isTemplateBinding(value)
        ? { value, of: templateOwnerType(base, template.id) }
        : { value };
  }
  return content;
}

/** Whose `{key}`s an owned copy in a data row reads. */
export interface CatalogRowScope {
  /** The type of the row's item: its `{label}` is the row's. */
  readonly item: string;
  /** The component the copy stands in the content of, and what it gives its own template. */
  readonly component?: {
    readonly type: string;
    readonly bindings: Readonly<Record<string, AuthoredValue>>;
  };
}

/**
 * An owned node's props where it stands in a data row: its sample content dropped, and what the
 * origin position it was copied from holds shown in its place (`textsOf`) — `{label}`, which reads the
 * row, or the origin's own content (a selection glyph's `check`). Without it, putting a node in a
 * bound list's item, which makes the item's content owned copies, emptied every row (2026-12-29).
 * A `{key}` is of one component: the copy reads what that component gives (an item's `icon`, a label
 * set to `{unit}`), then the row where it is the row's item — a detached Button's `{label}` in the
 * item is neither.
 */
export function catalogRowProps(
  library: CatalogLibrary,
  node: CatalogTextNode & { readonly props: PropWrites },
  language: string,
  { item, component }: CatalogRowScope,
): PropWrites {
  const props: Record<string, PropWrites[string]> = {
    ...withoutSampleContent(catalogCopyProps(library, node, language, false)),
  };
  for (const [key, { value, of }] of Object.entries(
    catalogOriginContent(library, node),
  )) {
    if (key in props) continue;
    const shown =
      of !== undefined && of === component?.type
        ? bindTemplateValue(value, component.bindings)
        : value;
    if (isTemplateBinding(shown) && shown === value && of !== item) continue;
    props[key] = { kind: "set", value: shown };
  }
  return props as PropWrites;
}

/** The collections (and their list parts · sections) an item type stands in. */
const ITEM_HOLDERS = new Map(
  COLLECTION_TYPE_TABLE.map((row) => [
    row.item,
    new Set(
      [row.owner, row.list, row.section, ...(row.pickers ?? [])].filter(
        Boolean,
      ) as string[],
    ),
  ]),
);

/**
 * Where a node stands to the repeated item `itemId`: `row` — its content is the row's; `static` — in
 * an item of a list inside it that does not repeat, whose texts are its own; `outside`.
 */
export function catalogRowStanding(
  reader: Pick<CatalogReader, "getEntry" | "ownerOf">,
  typeOf: (definitionId: DefinitionId) => string,
  id: string,
  itemId: string,
): "row" | "static" | "outside" {
  let place: "row" | "static" = "row";
  for (let at: string | undefined = id; at;) {
    if (at === itemId) return place;
    const owner = reader.ownerOf(at as NodeId);
    const entry = reader.getEntry(at);
    const above = owner === undefined ? undefined : reader.getEntry(owner);
    if (
      at !== id &&
      place === "row" &&
      entry?.kind === "node" &&
      !entry.repeat &&
      above?.kind === "node" &&
      ITEM_HOLDERS.get(typeOf(entry.definitionId))?.has(
        typeOf(above.definitionId),
      )
    )
      place = "static";
    at = owner;
  }
  return "outside";
}
