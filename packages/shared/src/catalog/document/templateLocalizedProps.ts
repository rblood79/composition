import type {
  CatalogLibrary,
  CatalogReader,
  LibraryTemplateId,
  PropWrites,
} from "./types";
import { catalogBaseLibrary, catalogPartSource } from "./originFork";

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
 * An unlocked origin's copy node's props in `language` (ADR-282): the copy leaves its library
 * node's translated texts (`localizedProps`) unwritten (`symbolicCopy`), and an unwritten one shows
 * the library's text in `language`, as the locked origin does — locking or unlocking changes no
 * text, and the site's language is followed after the unlock too. A written text is the user's.
 */
export function catalogCopyProps(
  library: CatalogLibrary,
  node: { readonly id: string; readonly props: PropWrites },
  language: string,
): PropWrites {
  const source = catalogPartSource(library, node.id);
  if (source === node.id) return node.props;
  const template = catalogBaseLibrary(library).templates.get(
    source as LibraryTemplateId,
  );
  if (!template?.localizedProps) return node.props;
  const shown = catalogTemplateProps(template, language);
  let props: Record<string, PropWrites[string]> | undefined;
  for (const key of Object.keys(template.localizedProps)) {
    if (key in node.props || !(key in shown)) continue;
    props ??= { ...node.props };
    props[key] = { kind: "set", value: shown[key] };
  }
  return (props as PropWrites | undefined) ?? node.props;
}

/**
 * A node as a copy carries it out of the unlocked origin (duplicate · copy): its unwritten library
 * texts written in the site's language — the copy's id no longer names the library node.
 */
export function catalogCopiedEntry<E>(reader: CatalogReader, entry: E): E {
  const node = entry as { kind?: string; id: string; props: PropWrites };
  if (node?.kind !== "node") return entry;
  const props = catalogCopyProps(
    reader.library,
    node,
    catalogSiteLanguage(reader),
  );
  return props === node.props ? entry : ({ ...node, props } as E);
}
