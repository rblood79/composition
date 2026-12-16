import type {
  CatalogEntry,
  CatalogLibrary,
  CatalogReader,
  DefinitionOverrideEntry,
  EditTarget,
  EntryId,
  LibraryDefinition,
  LibraryDefinitionId,
  LibraryTemplateId,
  LibraryTemplateNode,
  NodeId,
  TemplateId,
} from "./types";

/**
 * ADR-282 — an unlocked library origin: the project override owns a copy of the origin's template
 * (`templateRootId`) and maps each library template node it copied to its copy (`templateMap`).
 */
export interface OriginFork {
  overrideId: EntryId<"definitionOverride">;
  templateRootId: NodeId;
  templateMap: Readonly<Record<LibraryTemplateId, NodeId>>;
}

/** The unlocked origins of a document read through `get` (its project's override list). */
export function originForksOf(
  get: (id: string) => CatalogEntry | undefined,
  projectId: string,
): Map<LibraryDefinitionId, OriginFork> {
  const forks = new Map<LibraryDefinitionId, OriginFork>();
  const project = get(projectId);
  if (project?.kind !== "project") return forks;
  for (const id of project.overrideIds) {
    const entry = get(id);
    if (entry?.kind === "definitionOverride" && entry.templateRootId)
      forks.set(entry.targetId, forkOf(entry));
  }
  return forks;
}

export function forkOf(entry: DefinitionOverrideEntry): OriginFork {
  return {
    overrideId: entry.id,
    templateRootId: entry.templateRootId!,
    templateMap: entry.templateMap ?? {},
  };
}

/** A read-only map whose values for some keys are replaced (`overlay`), the rest read from `base`. */
class OverlayMap<K, V> implements ReadonlyMap<K, V> {
  constructor(
    private readonly base: ReadonlyMap<K, V>,
    private readonly overlay: ReadonlyMap<K, V>,
  ) {}
  get size(): number {
    return this.base.size;
  }
  get(key: K): V | undefined {
    return this.overlay.get(key) ?? this.base.get(key);
  }
  has(key: K): boolean {
    return this.base.has(key);
  }
  keys(): MapIterator<K> {
    return this.base.keys();
  }
  *values(): MapIterator<V> {
    for (const [key, value] of this.base) yield this.overlay.get(key) ?? value;
  }
  *entries(): MapIterator<[K, V]> {
    for (const [key, value] of this.base)
      yield [key, this.overlay.get(key) ?? value];
  }
  [Symbol.iterator](): MapIterator<[K, V]> {
    return this.entries();
  }
  forEach(
    callback: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
    thisArg?: unknown,
  ): void {
    for (const [key, value] of this.entries())
      callback.call(thisArg, value, key, this);
  }
}

const BASE = Symbol("catalogBaseLibrary");

const originalParts = new WeakMap<
  CatalogLibrary,
  ReadonlyMap<string, string>
>();

/** A fork changes document addresses. Its controls still use the original part identity. */
export function catalogPartSource(library: CatalogLibrary, id: string): string {
  return originalParts.get(library)?.get(id) ?? id;
}

/** A filled library slot may already have owned children. Its fixed positions retain their source. */
export function catalogOwnedPartSource(
  reader: CatalogReader,
  id: string,
): string {
  const source = catalogPartSource(reader.library, id);
  if (source !== id || !id.startsWith("project:node:")) return source;
  const entry = reader.getEntry(id);
  if (entry?.kind !== "node") return id;
  if (entry.fixedPartOf) return entry.fixedPartOf;
  const owner = reader.getEntry(reader.ownerOf(id) ?? "");
  if (owner?.kind !== "node") return id;
  for (const fill of owner.descendantOverrides) {
    if (fill.kind !== "fillSlot") continue;
    const index = fill.childIds.indexOf(entry.id);
    if (index === -1) continue;
    const host = fill.address.instances.at(-1);
    const slot = reader.library.templates
      .get(host as LibraryTemplateId)
      ?.slotFills?.find(
        (item) =>
          item.templatePath.length === fill.address.templatePath.length &&
          item.templatePath.every(
            (step, i) => step === fill.address.templatePath[i],
          ),
      );
    if (slot?.childIds.length !== fill.childIds.length) continue;
    const original = reader.library.templates.get(slot.childIds[index]!);
    if (original?.fixedPart && original.definitionId === entry.definitionId)
      return original.id;
  }
  return id;
}

/** The part's name under an origin template (`prefix` ends with `__`) — `undefined` for another origin's part. */
export function catalogOwnedPartName(
  reader: CatalogReader,
  id: string,
  prefix: string,
): string | undefined {
  const source = catalogOwnedPartSource(reader, id);
  return source.startsWith(prefix) ? source.slice(prefix.length) : undefined;
}

export function catalogFixedPart(
  reader: CatalogReader,
  target: EditTarget,
): boolean {
  const id =
    target.kind === "node" ? target.id : target.address.templatePath.at(-1);
  return (
    !!id &&
    reader.library.templates.get(
      catalogOwnedPartSource(reader, id) as LibraryTemplateId,
    )?.fixedPart === true
  );
}

/** The code library under a forked view (the view itself is not one). */
export function catalogBaseLibrary(library: CatalogLibrary): CatalogLibrary {
  return (library as { [BASE]?: CatalogLibrary })[BASE] ?? library;
}

/** The root's Label control and a child's {label} edit the same composite default.
 * A Button has only the composite field. A DropZone has no child bound to label. */
export function boundLabelOrigin(
  library: CatalogLibrary,
  id: string | undefined,
): id is LibraryDefinitionId {
  if (!id?.startsWith("lib:definition:origin-")) return false;
  const base = catalogBaseLibrary(library);
  const definition = base.definitions.get(id as LibraryDefinitionId);
  if (definition?.accepts.label !== "string" || !definition.templateRootId)
    return false;
  const root = base.templates.get(
    definition.templateRootId as LibraryTemplateId,
  );
  if (
    !root ||
    base.definitions.get(root.definitionId as LibraryDefinitionId)?.accepts
      .label !== "string"
  )
    return false;
  const bindsLabel = (child: LibraryTemplateId): boolean => {
    const node = base.templates.get(child);
    return (
      node?.props.children === "{label}" || !!node?.children.some(bindsLabel)
    );
  };
  return root.children.some(bindsLabel);
}

/**
 * ADR-282 Decision 2 — the library as a document with unlocked origins reads it: an unlocked
 * origin's definition has its copy's root as `templateRootId`, and a library template node's
 * patches and slot fills (`descendantPatches` · `slotFills` — another origin's positions in this
 * one, e.g. the Select's Button part) go through the copies of an unlocked origin's nodes. Every
 * reader of the graph (`CatalogReader.library` — commands, address validation, the resolver)
 * reads this one view, so none of them sees the library template of an unlocked origin.
 */
export function forkedCatalogLibrary(
  library: CatalogLibrary,
  forks: ReadonlyMap<LibraryDefinitionId, OriginFork>,
): CatalogLibrary {
  const base = catalogBaseLibrary(library);
  if (!forks.size) return base;
  const definitions = new Map<LibraryDefinitionId, LibraryDefinition>();
  const copyOf = new Map<string, NodeId>();
  for (const [id, fork] of forks) {
    const definition = base.definitions.get(id);
    if (!definition) continue;
    definitions.set(id, { ...definition, templateRootId: fork.templateRootId });
    for (const [templateId, nodeId] of Object.entries(fork.templateMap))
      copyOf.set(templateId, nodeId);
  }
  const path = (ids: readonly TemplateId[]): readonly TemplateId[] =>
    ids.some((id) => copyOf.has(id))
      ? ids.map((id) => copyOf.get(id) ?? id)
      : ids;
  const templates = new Map<LibraryTemplateId, LibraryTemplateNode>();
  for (const [id, node] of base.templates) {
    if (!node.descendantPatches && !node.slotFills) continue;
    const patches = node.descendantPatches?.map((patch) => {
      const templatePath = path(patch.templatePath);
      return templatePath === patch.templatePath
        ? patch
        : { ...patch, templatePath };
    });
    const fills = node.slotFills?.map((fill) => {
      const templatePath = path(fill.templatePath);
      return templatePath === fill.templatePath
        ? fill
        : { ...fill, templatePath };
    });
    if (
      patches?.every((patch, at) => patch === node.descendantPatches![at]) !==
        false &&
      fills?.every((fill, at) => fill === node.slotFills![at]) !== false
    )
      continue;
    templates.set(id, {
      ...node,
      ...(patches ? { descendantPatches: patches } : {}),
      ...(fills ? { slotFills: fills } : {}),
    });
  }
  const view = {
    ...base,
    definitions: new OverlayMap(base.definitions, definitions),
    templates: new OverlayMap(base.templates, templates),
    [BASE]: base,
  } as CatalogLibrary;
  originalParts.set(
    view,
    new Map([...copyOf].map(([source, copy]) => [copy, source])),
  );
  return view;
}
