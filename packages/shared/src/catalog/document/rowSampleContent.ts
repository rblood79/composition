import { ROW_TEMPLATE_BINDABLE_PROP_KEYS } from "../../collections/rowTemplateBindableProps";
import { componentTypeSet } from "../../domain/componentTraits";
import { CATALOG_ITEM_HOLDERS } from "./collectionItems";
import { catalogBaseLibrary } from "./originFork";
import {
  catalogCopyProps,
  catalogTextLinks,
  isTemplateBinding,
  type CatalogTextNode,
} from "./templateLocalizedProps";
import {
  WHOLE_TEMPLATE_BINDING,
  bindTemplateValue,
} from "./templateBindingValue";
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

/**
 * A component's writes at its row item's places without their samples: a literal where the origin
 * holds a `{key}` (`places` — the item's label) is what the item showed before the rows; the
 * component's own texts stay.
 */
export function withoutPlaceSamples(
  writes: PropWrites,
  places: Readonly<Record<string, unknown>>,
): PropWrites {
  return Object.fromEntries(
    Object.entries(writes).filter(
      ([key, write]) =>
        !isSampleContent(key, write) ||
        !isTemplateBinding(places[key] as AuthoredValue),
    ),
  ) as PropWrites;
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
  /** `CatalogTextLink.fixed`. */
  readonly fixed?: true;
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
        ? {
            value,
            of: templateOwnerType(base, template.id),
            ...(link.fixed ? { fixed: link.fixed } : {}),
          }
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
 *
 * What the node itself holds stays in two cases: a value its detached item gave in a prop no row fills
 * (an ActionButton's `icon` — `CatalogTextLink.fixed`), and the texts of a button in the row (`standing: "control"` — its 「Edit」 is what it does, not the row's sample: 사용자 결정
 * 2026-12-29).
 */
export function catalogRowProps(
  library: CatalogLibrary,
  node: CatalogTextNode & { readonly props: PropWrites },
  language: string,
  { item, component }: CatalogRowScope,
  {
    standing = "row",
    rowText,
  }: {
    readonly standing?: "row" | "control";
    /** The prop the row's label goes to (`catalogRowItemTextProp`) where the node is the row's item. */
    readonly rowText?: string;
  } = {},
): PropWrites {
  const content = catalogOriginContent(library, node);
  const own =
    standing === "control"
      ? catalogCopyProps(library, node, language)
      : catalogCopyProps(library, node, language, false);
  /** What the component gives the place (`{date}` of a Timeline's item — the row's, when it has one). */
  const given = ({ value, of }: OriginContent): AuthoredValue =>
    of !== undefined && of === component?.type
      ? bindTemplateValue(value, component.bindings)
      : value;
  const props: Record<string, PropWrites[string]> = {};
  for (const [key, write] of Object.entries(own))
    if (
      standing === "control" ||
      !isSampleContent(key, write) ||
      (content[key]?.fixed && given(content[key]) === content[key].value)
    )
      props[key] = write;
  for (const [key, place] of Object.entries(content)) {
    const { value, of } = place;
    // (A button's text is its own; one its item gave it — a filter chip's `{value}` — is the item's.)
    const ofItem = of !== undefined && of === item && isTemplateBinding(value);
    if (standing === "control" ? !ofItem : key in props) continue;
    if (key === rowText && !isTemplateBinding(value)) continue;
    const shown = given(place);
    if (isTemplateBinding(shown) && shown === value && of !== item) continue;
    props[key] = { kind: "set", value: shown };
  }
  return props as PropWrites;
}

/**
 * The buttons (`buttonChildHost`): inside a data row — not the row's own item — a button's texts are
 * its own and its origin's empty places (`{icon}`) stay empty.
 */
export const CATALOG_ROW_CONTROL_TYPES = componentTypeSet("buttonChildHost");

/**
 * The content props of an owned copy that still hold an empty place of the button it was copied from
 * (a Button's `{icon}` with no icon): no field of the row, whatever its name.
 */
export function catalogEmptyControlProps(
  library: CatalogLibrary,
  node: CatalogTextNode & { readonly props: PropWrites },
): ReadonlySet<string> {
  const empty = new Set<string>();
  for (const [key, { value, of }] of Object.entries(
    catalogOriginContent(library, node),
  )) {
    const write = node.props[key];
    if (
      of !== undefined &&
      CATALOG_ROW_CONTROL_TYPES.has(of) &&
      isTemplateBinding(value) &&
      write?.kind === "set" &&
      write.value === value
    )
      empty.add(key);
  }
  return empty;
}

/**
 * Where a node stands to the repeated item `itemId`: `row` — its content is the row's; `control` — a
 * button inside it or a node in one, whose texts are the button's; `static` — in an item of a list
 * inside it that does not repeat, whose texts are its own; `outside`.
 */
export function catalogRowStanding(
  reader: Pick<CatalogReader, "getEntry" | "ownerOf">,
  typeOf: (definitionId: DefinitionId) => string,
  id: string,
  itemId: string,
): "row" | "control" | "static" | "outside" {
  let place: "row" | "control" | "static" = "row";
  for (let at: string | undefined = id; at;) {
    if (at === itemId) return place;
    const owner = reader.ownerOf(at as NodeId);
    const entry = reader.getEntry(at);
    const above = owner === undefined ? undefined : reader.getEntry(owner);
    if (
      place === "row" &&
      entry?.kind === "node" &&
      CATALOG_ROW_CONTROL_TYPES.has(typeOf(entry.definitionId))
    )
      place = "control";
    if (
      at !== id &&
      place !== "static" &&
      entry?.kind === "node" &&
      !entry.repeat &&
      above?.kind === "node" &&
      CATALOG_ITEM_HOLDERS.get(typeOf(entry.definitionId))?.has(
        typeOf(above.definitionId),
      )
    )
      place = "static";
    at = owner;
  }
  return "outside";
}
