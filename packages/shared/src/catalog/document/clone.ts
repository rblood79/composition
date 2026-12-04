import { mapNodeRefIds, mapShowWhenNodeIds } from "./stateOwnerRefs";
import { catalogActionsDeep } from "./interactionActions";
import type {
  CatalogReader,
  DefinitionId,
  DescendantOverride,
  EntryId,
  NodeEntry,
  NodeId,
  StateVariableEntry,
  InteractionEntry,
} from "./types";
import { positionLayout } from "./absoluteLayout";
import { mapBindingViewVariables } from "./viewRefs";
import { CatalogValidationError } from "./validation";

/**
 * Clones owned records only. Definition, library and external data references remain IDs.
 * `instanceOf` (ADR-279 Decision 7 — a paste of a component's origin): a node it names a
 * definition for is copied as an instance of that definition — a node of its own with no subtree,
 * at the node's position (its authored absolute `layout` keys — ADR-275).
 */
export function cloneNodeSubgraph(
  graph: Pick<CatalogReader, "getEntry" | "referrersOf">,
  rootId: NodeId,
  allocateId: (oldId: NodeId) => NodeId,
  allocateRelatedId?: (
    oldId: EntryId<"stateVariable"> | EntryId<"interaction">,
  ) => EntryId<"stateVariable"> | EntryId<"interaction">,
  instanceOf?: (id: NodeId) => DefinitionId | undefined,
): {
  rootId: NodeId;
  entries: readonly NodeEntry[];
  relatedEntries: readonly (StateVariableEntry | InteractionEntry)[];
  /** Each copied node's original id → its copy's (the copies of one call). */
  idMap: ReadonlyMap<NodeId, NodeId>;
} {
  const cloned = new Map<NodeId, NodeId>();
  const allocated = new Set<NodeId>();
  const ordered: NodeEntry[] = [];
  /** Origins copied as instances: original id → its definition. */
  const instanced = new Map<NodeId, DefinitionId>();
  const read = (id: NodeId): NodeEntry => {
    const entry = graph.getEntry(id);
    if (entry?.kind !== "node")
      throw new CatalogValidationError("NODE_REQUIRED", id);
    return entry;
  };
  const visit = (id: NodeId): void => {
    if (cloned.has(id)) return;
    const next = allocateId(id);
    if (allocated.has(next) || graph.getEntry(next))
      throw new CatalogValidationError("CLONE_ID_COLLISION", next);
    cloned.set(id, next);
    allocated.add(next);
    const node = read(id);
    const definitionId = instanceOf?.(id);
    if (definitionId) {
      instanced.set(id, definitionId);
      ordered.push(node);
      return;
    }
    for (const childId of node.children) visit(childId);
    for (const override of node.descendantOverrides) {
      if (override.kind === "replace") visit(override.replacementId);
      if (override.kind === "fillSlot")
        for (const childId of override.childIds) visit(childId);
    }
    ordered.push(node);
  };
  visit(rootId);
  const map = (id: NodeId) => cloned.get(id) ?? id;
  const overrides = (
    items: readonly DescendantOverride[],
  ): DescendantOverride[] =>
    items.map((item) => {
      const address = {
        instances: item.address.instances.map((id) =>
          id.startsWith("project:node:") ? map(id as NodeId) : id,
        ),
        templatePath: item.address.templatePath.map((id) =>
          id.startsWith("project:node:") ? map(id as NodeId) : id,
        ),
      };
      if (item.kind === "replace")
        return { ...item, address, replacementId: map(item.replacementId) };
      if (item.kind === "fillSlot")
        return { ...item, address, childIds: item.childIds.map(map) };
      return { ...item, address };
    });
  // Owned state variables and interactions, from the reverse reference index (no document scan).
  const related: (StateVariableEntry | InteractionEntry)[] = [];
  const seen = new Set<string>();
  for (const nodeId of cloned.keys())
    for (const referrerId of graph.referrersOf(nodeId)) {
      if (seen.has(referrerId)) continue;
      const entry = graph.getEntry(referrerId);
      if (
        (entry?.kind === "stateVariable" || entry?.kind === "interaction") &&
        cloned.has(entry.ownerId as NodeId) &&
        !instanced.has(entry.ownerId as NodeId)
      ) {
        seen.add(referrerId);
        related.push(entry);
      }
    }
  if (related.length && !allocateRelatedId)
    throw new CatalogValidationError(
      "CLONE_RELATED_ID_ALLOCATOR_REQUIRED",
      rootId,
    );
  const relatedIds = new Map<string, string>();
  for (const entry of related) {
    const id = allocateRelatedId!(entry.id);
    if (
      !id.startsWith(`project:${entry.kind}:`) ||
      graph.getEntry(id) ||
      allocated.has(id as NodeId)
    )
      throw new CatalogValidationError("CLONE_ID_COLLISION", id);
    if ([...relatedIds.values()].includes(id))
      throw new CatalogValidationError("CLONE_ID_COLLISION", id);
    relatedIds.set(entry.id, id);
  }
  const relatedEntries = related.map((entry) => {
    if (entry.kind === "stateVariable")
      return {
        ...structuredClone(entry),
        id: relatedIds.get(entry.id) as EntryId<"stateVariable">,
        ownerId: map(entry.ownerId as NodeId),
      };
    // (Nested Dos too — a toast's `onAction`.)
    const actions = structuredClone(entry.actions);
    for (const action of catalogActionsDeep(actions)) {
      if (
        action.opcode === "setState" &&
        action.variableId.startsWith("project:")
      )
        action.variableId = (relatedIds.get(action.variableId) ??
          action.variableId) as EntryId<"stateVariable">;
      if (action.opcode === "capability")
        action.target = mapNodeRefIds(action.target, map);
    }
    return {
      ...structuredClone(entry),
      id: relatedIds.get(entry.id) as EntryId<"interaction">,
      ownerId: map(entry.ownerId),
      ...(entry.address
        ? {
            address: {
              instances: entry.address.instances.map((id) =>
                id.startsWith("project:node:") ? map(id as NodeId) : id,
              ),
              templatePath: entry.address.templatePath.map((id) =>
                id.startsWith("project:node:") ? map(id as NodeId) : id,
              ),
            },
          }
        : {}),
      actions,
    };
  });
  return {
    rootId: map(rootId),
    entries: ordered.map((entry): NodeEntry => {
      const definitionId = instanced.get(entry.id);
      if (definitionId)
        return {
          kind: "node",
          id: map(entry.id),
          definitionId,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
          ...(entry.layout?.position?.kind === "set" &&
          (entry.layout.position.value === "absolute" ||
            entry.layout.position.value === "fixed")
            ? { layout: positionLayout(entry.layout) }
            : {}),
        };
      // ADR-320 (R5): a copied filter bar filters the copies of its lists copied with it — a list
      // outside the copy stays in the original's scope (one bar per list), so the copy drops it.
      const { filtersOf, fixedPartOf, ...rest } = structuredClone(entry);
      const copiedTargets = filtersOf?.flatMap((id) =>
        cloned.has(id) ? [map(id)] : [],
      );
      return {
        ...rest,
        ...(fixedPartOf && entry.id !== rootId ? { fixedPartOf } : {}),
        ...(copiedTargets?.length ? { filtersOf: copiedTargets } : {}),
        id: map(entry.id),
        children: entry.children.map(map),
        descendantOverrides: overrides(entry.descendantOverrides),
        // ADR-256 §1-1: a state owner inside the copy is the copy's (a reference outside stays).
        ...(entry.showWhen
          ? { showWhen: mapShowWhenNodeIds(entry.showWhen, map) }
          : {}),
        // ADR-284: a view reading an element variable of the copy reads the copy's.
        ...(entry.binding?.view
          ? {
              binding: mapBindingViewVariables(
                structuredClone(entry.binding),
                (id) => relatedIds.get(id),
              ),
            }
          : {}),
      };
    }),
    relatedEntries,
    idMap: cloned,
  };
}

/**
 * ADR-320 (R5) — the copies of one duplicate · paste, copied root by root: a copied filter bar
 * filters the copies of its lists copied with it in any of the roots (each root's clone kept only
 * its own). `original` reads the bar as it was copied.
 */
export function connectCopiedFilterBars(
  copies: readonly {
    readonly entries: readonly NodeEntry[];
    readonly idMap: ReadonlyMap<NodeId, NodeId>;
  }[],
  original: (id: NodeId) => NodeEntry | undefined,
): NodeEntry[][] {
  const all = new Map<NodeId, NodeId>();
  const back = new Map<NodeId, NodeId>();
  for (const copy of copies)
    for (const [from, to] of copy.idMap) {
      all.set(from, to);
      back.set(to, from);
    }
  return copies.map((copy) =>
    copy.entries.map((entry) => {
      const source = back.has(entry.id)
        ? original(back.get(entry.id)!)
        : undefined;
      if (!source?.filtersOf) return entry;
      const targets = source.filtersOf.flatMap((id) =>
        all.has(id) ? [all.get(id)!] : [],
      );
      const { filtersOf: _own, ...rest } = entry;
      return targets.length ? { ...rest, filtersOf: targets } : rest;
    }),
  );
}
