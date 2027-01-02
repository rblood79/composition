import type {
  AuthoredValue,
  CatalogLibrary,
  CatalogReader,
  DefinitionId,
  DefinitionOverrideEntry,
  LibraryDefinition,
  LibraryDefinitionId,
  LibraryTemplateId,
  NodeEntry,
  PropWrites,
  WriteValue,
} from "./types";
import { catalogBaseLibrary } from "./originFork";

/**
 * ADR-359 Phase 2 — how a project's default for a library origin (`definitionOverride.defaults`)
 * stands to the origin's template root. The root shows an accepted key in one of three ways: bound
 * (`size: "{size}"` — the template binding brings the default), written as a literal, or not at all.
 * The last two never met the default: the panel said the project's value and the Canvas · the DOM
 * kept the template's. The default stands in for the template root's own value there — under
 * everything that is laid over the template (a library patch, an instance's write, a Form's or a
 * group's context, a display state), over the value the origin was made with.
 */
type OverrideDefaults = Pick<
  DefinitionOverrideEntry,
  "targetId" | "defaults" | "templateRootId"
>;
type RootRecord = { readonly props: Readonly<Record<string, unknown>> };

/** The project's override of a library definition (read off the project's list). */
export function projectOverrideOf(
  reader: Pick<CatalogReader, "projectId" | "getEntry">,
  definitionId: string,
): DefinitionOverrideEntry | undefined {
  const project = reader.getEntry(reader.projectId);
  if (project?.kind !== "project" || !definitionId.startsWith("lib:"))
    return undefined;
  for (const id of project.overrideIds) {
    const entry = reader.getEntry(id);
    if (entry?.kind === "definitionOverride" && entry.targetId === definitionId)
      return entry;
  }
  return undefined;
}

const BINDING = /\{([a-zA-Z][a-zA-Z0-9_-]*)\}/g;

/** Whether a template root value reads the origin's own keys (`{size}` · `{userAvatarSize}`). */
export function readsOriginKey(
  definition: {
    readonly accepts: Readonly<Record<string, unknown>>;
    readonly bindingMaps?: LibraryDefinition["bindingMaps"];
  },
  value: unknown,
): boolean {
  if (typeof value !== "string" || !value.includes("{")) return false;
  for (const [, name] of value.matchAll(BINDING))
    if (
      Object.hasOwn(definition.accepts, name!) ||
      (definition.bindingMaps && Object.hasOwn(definition.bindingMaps, name!))
    )
      return true;
  return false;
}

/** A root record's authored value of a key: a library template's own, a copy node's `set` write. */
function rootValue(root: RootRecord, key: string): unknown {
  const value = root.props[key];
  if (!value || typeof value !== "object" || !("kind" in value)) return value;
  const write = value as WriteValue<AuthoredValue>;
  return write.kind === "set" ? write.value : undefined;
}

/** The library's own root of an origin, whatever copy the project unlocked. */
function libraryRoot(library: CatalogLibrary, id: LibraryDefinitionId) {
  const base = catalogBaseLibrary(library);
  const rootId = base.definitions.get(id)?.templateRootId;
  return rootId ? base.templates.get(rootId as LibraryTemplateId) : undefined;
}

/**
 * Whether an unlocked origin's copy root holds its own value for a key — another one than the
 * library gave it. An edit made before the Library page kept such values as the origin's default
 * (`originRootEdit`): it stays what the instances show.
 */
export function copyRootWrites(
  library: CatalogLibrary,
  id: LibraryDefinitionId,
  copy: Pick<NodeEntry, "props">,
  key: string,
): boolean {
  const original = libraryRoot(library, id);
  const write = copy.props[key];
  // (The copy leaves a text the site's language translates unwritten — `symbolicCopy`.)
  const translated =
    !!original?.localizedProps && Object.hasOwn(original.localizedProps, key);
  if (!write) return !translated && original?.props[key] !== undefined;
  return (
    write.kind !== "set" ||
    JSON.stringify(write.value) !== JSON.stringify(original?.props[key])
  );
}

/** Whether the project's default for `key` stands in for the root's own value. */
export function originDefaultReachesRoot(
  library: CatalogLibrary,
  override: OverrideDefaults,
  root: RootRecord,
  key: string,
): boolean {
  const definition = library.definitions.get(override.targetId);
  if (!definition || !Object.hasOwn(definition.accepts, key)) return false;
  if (readsOriginKey(definition, rootValue(root, key))) return false;
  return !(
    override.templateRootId &&
    copyRootWrites(
      library,
      override.targetId,
      root as Pick<NodeEntry, "props">,
      key,
    )
  );
}

/** The project's defaults that stand in for the root's own values (`undefined` = none). */
export function originRootDefaults(
  library: CatalogLibrary,
  override: OverrideDefaults | undefined,
  root: RootRecord,
): PropWrites | undefined {
  if (!override) return undefined;
  let out: Record<string, PropWrites[string]> | undefined;
  for (const [key, write] of Object.entries(override.defaults))
    if (originDefaultReachesRoot(library, override, root, key))
      (out ??= {})[key] = write;
  return out;
}

/**
 * What a default written for an unlocked origin leaves on its copy root: a value the copy holds of
 * its own goes back to the library's, so the one value the user just wrote is what shows.
 * `undefined` = nothing to put back.
 */
export function copyRootRestore(
  library: CatalogLibrary,
  override: Pick<DefinitionOverrideEntry, "targetId" | "templateRootId">,
  copy: NodeEntry | undefined,
  key: string,
): WriteValue<AuthoredValue> | undefined {
  if (
    !override.templateRootId ||
    !copy ||
    !copyRootWrites(library, override.targetId, copy, key)
  )
    return undefined;
  const original = libraryRoot(library, override.targetId);
  const value = original?.props[key];
  return value === undefined ||
    (original?.localizedProps && Object.hasOwn(original.localizedProps, key))
    ? { kind: "remove" }
    : { kind: "set", value: value as AuthoredValue };
}

/** The unlocked library origin whose copy root a node is, when the origin itself takes `key`. */
export function originKeyOfCopyRoot(
  library: CatalogLibrary,
  definitionId: DefinitionId | undefined,
  key: string,
): definitionId is LibraryDefinitionId {
  return (
    !!definitionId?.startsWith("lib:") &&
    Object.hasOwn(
      library.definitions.get(definitionId as LibraryDefinitionId)?.accepts ??
        {},
      key,
    )
  );
}
