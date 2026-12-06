import type {
  AuthoredValue,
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
 * The library texts an unlocked origin's copy node `id` leaves unwritten (ADR-282 — its library
 * node's translated texts, `localizedProps`, `symbolicCopy`), in `language`: what an unwritten one
 * shows, as the locked origin does. Not a copy node, or no translated texts: `undefined`.
 */
export function catalogCopyLibraryTexts(
  library: CatalogLibrary,
  id: string,
  language: string,
): Readonly<Record<string, AuthoredValue>> | undefined {
  const source = catalogPartSource(library, id);
  if (source === id) return undefined;
  const template = catalogBaseLibrary(library).templates.get(
    source as LibraryTemplateId,
  );
  const localized = template?.localizedProps as
    Readonly<Record<string, Readonly<Record<string, string>>>> | undefined;
  if (!template || !localized) return undefined;
  const lang = language.split("-")[0] ?? "en";
  const texts: Record<string, AuthoredValue> = {};
  for (const [key, translated] of Object.entries(localized))
    if (key in template.props)
      texts[key] = translated[lang] ?? template.props[key];
  return texts;
}

/**
 * An unlocked origin's copy node's props in `language` (ADR-282): an unwritten library text shows
 * the library's text in `language` (`catalogCopyLibraryTexts`) — locking or unlocking changes no
 * text, and the site's language is followed after the unlock too. A written text is the user's.
 */
export function catalogCopyProps(
  library: CatalogLibrary,
  node: { readonly id: string; readonly props: PropWrites },
  language: string,
): PropWrites {
  const texts = catalogCopyLibraryTexts(library, node.id, language);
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
 * A node as a copy carries it out of the unlocked origin (duplicate · copy · detach): its unwritten
 * library texts written in `language` (the site's) — the copy's id no longer names the library node.
 */
export function catalogCopiedEntry<E>(
  reader: Pick<CatalogReader, "library" | "projectId" | "getEntry">,
  entry: E,
  language: string = catalogSiteLanguage(reader),
): E {
  const node = entry as { kind?: string; id: string; props: PropWrites };
  if (node?.kind !== "node") return entry;
  const props = catalogCopyProps(reader.library, node, language);
  return props === node.props ? entry : ({ ...node, props } as E);
}
