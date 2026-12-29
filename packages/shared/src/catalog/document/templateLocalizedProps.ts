import type {
  AuthoredValue,
  CatalogLibrary,
  CatalogReader,
  LibraryTemplateId,
  CatalogTextLink,
  CatalogTextLinks,
  PropWrites,
} from "./types";
import { catalogBaseLibrary, catalogPartSource } from "./originFork";
import { WHOLE_TEMPLATE_BINDING } from "./templateBindingValue";

/**
 * The site's language (`ProjectEntry.site.lang`) — none set: the environment's (`navigator.language`,
 * what RAC and the Canvas read then — `CatalogCompositionRoot.environmentLocale`), else `"en"`.
 */
export function catalogSiteLanguage(
  reader: Pick<CatalogReader, "projectId" | "getEntry">,
): string {
  const project = reader.getEntry(reader.projectId);
  return (
    (project?.kind === "project" && project.site?.lang) ||
    (typeof navigator !== "undefined" && navigator.language) ||
    "en"
  );
}

/**
 * A template node's props in `language` (a library origin's `localizedProps` — its literal texts
 * in the site's language; English and any language without a text keep `props`).
 */
export function catalogTemplateProps<
  P extends Readonly<Record<string, unknown>>,
>(
  template: { readonly props: P; readonly localizedProps?: unknown },
  language: string,
): P {
  const localized = template.localizedProps as
    Readonly<Record<string, Readonly<Record<string, string>>>> | undefined;
  if (!localized) return template.props;
  const lang = language.split("-")[0] ?? "en";
  let props: Record<string, unknown> | undefined;
  for (const [key, texts] of Object.entries(localized)) {
    const text = texts[lang];
    if (text === undefined || !(key in template.props)) continue;
    props ??= { ...template.props };
    props[key] = text;
  }
  return (props as P | undefined) ?? template.props;
}

/**
 * An origin definition's defaults its library template root translates (`localizedProps`): each
 * default → the root's text (사용자 요청 2026-12-07 — an origin placed inside another origin, as the
 * Cascader's search box, binds the definition's defaults: the root's translation reaches them; a
 * detached instance keeps them following the site's language). An unlocked origin's definition
 * names its copy root — its library node's texts (ADR-282).
 */
export function catalogDefinitionTextLinks(
  library: CatalogLibrary,
  definition: {
    readonly defaults: Readonly<Record<string, unknown>>;
    readonly templateRootId?: string;
  },
): CatalogTextLinks | undefined {
  const source =
    definition.templateRootId &&
    catalogPartSource(library, definition.templateRootId);
  const root = source?.startsWith("lib:")
    ? catalogBaseLibrary(library).templates.get(source as LibraryTemplateId)
    : undefined;
  if (!root?.localizedProps) return undefined;
  let out: Record<string, CatalogTextLink> | undefined;
  for (const key of Object.keys(root.localizedProps))
    if (
      definition.defaults[key] !== undefined &&
      definition.defaults[key] === root.props[key]
    )
      (out ??= {})[key] = { template: root.id, key };
  return out;
}

/** An origin definition's defaults in `language` (`catalogDefinitionTextLinks`). */
export function catalogDefinitionDefaults<
  D extends Readonly<Record<string, unknown>>,
>(
  library: CatalogLibrary,
  definition: { readonly defaults: D; readonly templateRootId?: string },
  language: string,
): D {
  const links = catalogDefinitionTextLinks(library, definition);
  if (!links) return definition.defaults;
  const lang = language.split("-")[0] ?? "en";
  let defaults: Record<string, unknown> | undefined;
  for (const [key, link] of Object.entries(links)) {
    const text = catalogBaseLibrary(library).templates.get(link.template)
      ?.localizedProps?.[link.key]?.[lang];
    if (text === undefined) continue;
    defaults ??= { ...definition.defaults };
    defaults[key] = text;
  }
  return (defaults as D | undefined) ?? definition.defaults;
}

/** A node as the language-following texts read it: its id and the library texts it names. */
export type CatalogTextNode = {
  readonly id: string;
  readonly textsOf?: LibraryTemplateId | CatalogTextLinks;
};

/** A library template node's translated props, each by its own name (`textsOf` as a template id). */
function templateLinks(
  library: CatalogLibrary,
  id: string,
): CatalogTextLinks | undefined {
  const template = catalogBaseLibrary(library).templates.get(
    id as LibraryTemplateId,
  );
  if (!template?.localizedProps) return undefined;
  const links: Record<string, CatalogTextLink> = {};
  for (const key of Object.keys(template.localizedProps))
    if (key in template.props) links[key] = { template: template.id, key };
  return links;
}

/**
 * The library texts a node shows where it leaves a prop unwritten (prop → library text): an owned
 * copy's `textsOf` (사용자 결정 2026-12-07 — a template id: its translated props by their names; a
 * map: texts that came from elsewhere), else an unlocked origin's copy node's library node (ADR-282
 * — its id names it). None: `undefined`.
 */
export function catalogTextLinks(
  library: CatalogLibrary,
  node: CatalogTextNode,
): CatalogTextLinks | undefined {
  if (node.textsOf && typeof node.textsOf === "object") return node.textsOf;
  const source = node.textsOf ?? catalogPartSource(library, node.id);
  if (!node.textsOf && source === node.id) return undefined;
  return templateLinks(library, source);
}

/** A value that is one `{key}` of the component its position belongs to. */
export const isTemplateBinding = (value: AuthoredValue): boolean =>
  typeof value === "string" && WHOLE_TEMPLATE_BINDING.test(value);

/** A library text in `language` (its English `props` value when that language has none). */
function linkText(
  library: CatalogLibrary,
  link: CatalogTextLink,
  lang: string,
): AuthoredValue | undefined {
  const template = catalogBaseLibrary(library).templates.get(link.template);
  if (!template || !(link.key in template.props)) return undefined;
  const localized = template.localizedProps as
    Readonly<Record<string, Readonly<Record<string, string>>>> | undefined;
  return localized?.[link.key]?.[lang] ?? template.props[link.key];
}

/**
 * The library texts a node leaves unwritten (`catalogTextLinks`), in `language`: what an unwritten
 * one shows, as the locked origin does. None: `undefined`. (A `{key}` the origin position binds shows
 * empty, as where its component gives no value — left out with `bindingsEmpty: false`; only a data row
 * reads it: `catalogRowProps`.)
 */
export function catalogCopyLibraryTexts(
  library: CatalogLibrary,
  node: CatalogTextNode,
  language: string,
  bindingsEmpty = true,
): Readonly<Record<string, AuthoredValue>> | undefined {
  const links = catalogTextLinks(library, node);
  if (!links) return undefined;
  const lang = language.split("-")[0] ?? "en";
  const texts: Record<string, AuthoredValue> = {};
  for (const [key, link] of Object.entries(links)) {
    const text = linkText(library, link, lang);
    if (text === undefined) continue;
    if (!isTemplateBinding(text)) texts[key] = text;
    else if (bindingsEmpty) texts[key] = "";
  }
  return texts;
}

/**
 * A node's props in `language`: an unwritten library text shows the library's text in `language`
 * (`catalogCopyLibraryTexts`) — an owned copy of an origin position and an unlocked origin's copy
 * node follow the site's language, and locking or unlocking changes no text. A written text is the
 * user's.
 */
export function catalogCopyProps(
  library: CatalogLibrary,
  node: CatalogTextNode & { readonly props: PropWrites },
  language: string,
  bindingsEmpty = true,
): PropWrites {
  const texts = catalogCopyLibraryTexts(library, node, language, bindingsEmpty);
  if (!texts) return node.props;
  let props: Record<string, PropWrites[string]> | undefined;
  for (const key of Object.keys(texts)) {
    if (key in node.props) continue;
    props ??= { ...node.props };
    props[key] = { kind: "set", value: texts[key] };
  }
  return (props as PropWrites | undefined) ?? node.props;
}

/**
 * The library texts a node leaves unwritten — the props `catalogCopyProps` fills — as links. None:
 * `undefined`.
 */
export function catalogUnwrittenTexts(
  library: CatalogLibrary,
  node: CatalogTextNode & { readonly props: PropWrites },
): CatalogTextLinks | undefined {
  const links = catalogTextLinks(library, node);
  if (!links) return undefined;
  let out: Record<string, CatalogTextLink> | undefined;
  for (const [key, link] of Object.entries(links))
    if (!(key in node.props)) (out ??= {})[key] = link;
  return out;
}

/**
 * `links` as a node stores them (`textsOf`): one template's translated props by their own names
 * is that template's id, anything else the map.
 */
export function catalogStoredTextLinks(
  library: CatalogLibrary,
  links: CatalogTextLinks,
): LibraryTemplateId | CatalogTextLinks {
  const entries = Object.entries(links);
  const template = entries[0]?.[1].template;
  const whole = template && templateLinks(library, template);
  return whole &&
    entries.every(
      ([key, link]) => link.template === template && link.key === key,
    ) &&
    Object.keys(whole).length === entries.length
    ? template
    : links;
}

/**
 * A node as a copy carries it out of where it stands (duplicate · copy · paste — 사용자 결정
 * 2026-12-07): its unwritten library texts stay unwritten and keep following the site's language —
 * the copy names the library node (`textsOf`), since its new id no longer does.
 */
export function catalogLinkedCopyEntry<E>(
  library: CatalogLibrary,
  entry: E,
): E {
  const node = entry as {
    kind?: string;
    id: string;
    props: PropWrites;
    textsOf?: LibraryTemplateId | CatalogTextLinks;
  };
  if (node?.kind !== "node" || node.textsOf) return entry;
  const unwritten = catalogUnwrittenTexts(library, node);
  return unwritten
    ? ({
        ...node,
        textsOf: catalogStoredTextLinks(library, unwritten),
      } as E)
    : entry;
}

/**
 * A node with its unwritten library texts written in `language` (the site's): what it shows, as
 * values — a template binding's value (detach) and the Code view's line read them.
 */
export function catalogCopiedEntry<E>(
  reader: Pick<CatalogReader, "library" | "projectId" | "getEntry">,
  entry: E,
  language: string = catalogSiteLanguage(reader),
  bindingsEmpty = true,
): E {
  const node = entry as { kind?: string; id: string; props: PropWrites };
  if (node?.kind !== "node") return entry;
  const props = catalogCopyProps(reader.library, node, language, bindingsEmpty);
  return props === node.props ? entry : ({ ...node, props } as E);
}

/**
 * A reader whose nodes show their unwritten library texts written in `language` (default: the
 * site's) — the Code view writes what a node shows (사용자 결정 2026-12-07: a placed origin's owned
 * nodes leave them unwritten), and an untouched line reads back as no edit.
 */
export function catalogShownTextsReader<
  R extends Pick<CatalogReader, "library" | "projectId" | "getEntry">,
>(reader: R, language: string = catalogSiteLanguage(reader)): R {
  const getEntry = (id: string) =>
    catalogCopiedEntry(reader, reader.getEntry(id), language, false);
  return new Proxy(reader, {
    get(target, property) {
      if (property === "getEntry") return getEntry;
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
