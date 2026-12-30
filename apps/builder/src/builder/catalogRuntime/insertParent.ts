import type {
  CatalogReader,
  EditTarget,
  InstanceAddress,
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  childList,
  CommandDraft,
  listParent,
} from "../../../../../packages/shared/src/catalog/commands/context";
import { templateChildList } from "../../../../../packages/shared/src/catalog/commands/materialize";
import { itemContentParent } from "../../../../../packages/shared/src/catalog/commands/structure";
import { GROUP_ITEMS_WRAPPER } from "../../../../../packages/shared/src/domain/componentTraits";

const itemWrappers = new Set(Object.values(GROUP_ITEMS_WRAPPER));

/** An items wrapper instantiated by a template (ActionBar's Actions) stores its
 * buttons on the nested group's root slot, the same address used by listParent. */
export function catalogItemsSlotTarget(
  graph: CatalogReader,
  target: Extract<EditTarget, { kind: "descendant" }>,
) {
  const id = target.address.templatePath.at(-1);
  if (!id?.startsWith("lib:")) return target;
  const template = graph.library.templates.get(id as `lib:template:${string}`);
  if (!template?.slotFills?.length) return target;
  const definition = graph.library.definitions.get(
    template.definitionId as `lib:definition:${string}`,
  );
  if (definition?.mode !== "composite" || !itemWrappers.has(definition.name))
    return target;
  const parent = listParent(new CommandDraft(graph), target);
  return parent.kind === "descendant" ? parent : target;
}

/** The template node at an instance address (a library template or a project template node). */
export function catalogTemplateNodeAt(
  graph: CatalogReader,
  address: InstanceAddress,
): { slot?: NodeEntry["slot"] } | undefined {
  const id = address.templatePath[address.templatePath.length - 1];
  if (!id) return undefined;
  if (id.startsWith("lib:"))
    return graph.library.templates.get(id as `lib:template:${string}`);
  const node = graph.getEntry(id);
  return node?.kind === "node" ? node : undefined;
}

/**
 * ADR-261 Decision 1: where a drop · paste · reorder into a drawn element writes — its edit target.
 * An owned node takes children itself (an instance of a project component or layout: its template
 * root's slot only); a template position of an instance takes them only when it declares a slot (they become the instance's `fillSlot` — pen.dev: content goes into slots only,
 * user decision 2). `undefined` = not a place to put nodes (the caller goes on to the parent).
 * Never the template node itself: that wrote an instance's edit into its origin or its layout.
 */
export function catalogInsertParent(
  graph: CatalogReader,
  target: EditTarget,
): NodeParent | undefined {
  if (target.kind === "node") {
    // An instance of a project component or layout shows its template: content goes into the
    // template root's slot when it declares one, never into the instance's own `children`
    // (a layout body's are emptied by `applyLayout`). Library composites keep their own rule.
    const node = graph.getEntry(target.id);
    const definition =
      node?.kind === "node" &&
      node.definitionId.startsWith("project:definition:")
        ? graph.getEntry(node.definitionId)
        : undefined;
    if (definition?.kind !== "definition" || !definition.templateRootId)
      return { kind: "node", id: target.id };
    const address = {
      instances: [target.id],
      templatePath: [definition.templateRootId],
    } as unknown as InstanceAddress;
    return catalogTemplateNodeAt(graph, address)?.slot
      ? { kind: "descendant", ownerId: target.id, address }
      : undefined;
  }
  const slotTarget = catalogItemsSlotTarget(graph, target);
  return catalogTemplateNodeAt(graph, slotTarget.address)?.slot
    ? slotTarget
    : undefined;
}

/**
 * ADR-261 Decision 1: where an owned node lives in the document — the parent a paste after it or a
 * reorder writes to: its owner node's `children`, or the instance slot (`fillSlot`) holding it.
 * `undefined` = not movable (a template root, a replacement). Read from the document, not from the
 * drawn parent record: that record may be a template position projected from the origin.
 */
export function catalogParentOfNode(
  graph: CatalogReader,
  id: NodeId,
): NodeParent | undefined {
  const ownerId = graph.ownerOf(id);
  const owner = ownerId ? graph.getEntry(ownerId) : undefined;
  if (owner?.kind === "page") return { kind: "page", id: owner.id };
  if (owner?.kind !== "node") return undefined;
  if (owner.children.includes(id)) return { kind: "node", id: owner.id };
  for (const override of owner.descendantOverrides)
    if (override.kind === "fillSlot" && override.childIds.includes(id))
      return {
        kind: "descendant",
        ownerId: owner.id,
        address: override.address,
      };
  return undefined;
}

/** Where the document lists a node: its parent, and its index there. */
export function catalogListPlace(
  graph: CatalogReader,
  id: NodeId,
): CatalogPlace | undefined {
  const parent = catalogParentOfNode(graph, id);
  const index = parent
    ? (childList(new CommandDraft(graph), parent)?.indexOf(id) ?? -1)
    : -1;
  return parent && index >= 0 ? { parent, index } : undefined;
}

/** A place in the document's lists, as the structure commands take it. */
export interface CatalogPlace {
  readonly parent: NodeParent;
  readonly index: number;
}

/**
 * The document place of a spot among the children an element shows — before the `at`-th of them.
 * What it shows is no list of the document: a placed collection's items are in its root slot and
 * later ones may be in its own `children`, a bound list draws its template once per row, an empty
 * state is not drawn. So the spot is read from the neighbour there — after the one before it, else
 * before the next — in the list that holds that one: a template child's is the list the parent gets
 * at its first edit (`templateChildList` — a hidden part has its place there). A parent that keeps
 * its template children apart takes the node at the index its own list has there. `moved`: nodes
 * leaving their places (the index counts the list without them, as `moveNodes` does).
 */
export function catalogPlaceAmong<T>(
  graph: CatalogReader,
  parent: NodeParent,
  shown: readonly T[],
  targetOf: (child: T) => EditTarget | undefined,
  at: number,
  moved: readonly NodeId[] = [],
): CatalogPlace {
  const leaving = new Set<string>(moved);
  const nodeAt = (index: number): NodeId | undefined => {
    const target = index in shown ? targetOf(shown[index]!) : undefined;
    return target?.kind === "node" ? target.id : undefined;
  };
  const beside = (from: number, step: 1 | -1): CatalogPlace | undefined => {
    let index = from;
    let id = nodeAt(index);
    while (id && leaving.has(id)) id = nodeAt((index += step));
    const place = id && catalogListPlace(graph, id);
    if (!place || holderOf(place.parent) !== holderOf(parent)) return undefined;
    if (!leaving.size) return place;
    const list = childList(new CommandDraft(graph), place.parent)!;
    return {
      parent: place.parent,
      index: list.slice(0, place.index).filter((item) => !leaving.has(item))
        .length,
    };
  };
  const before = beside(at - 1, -1);
  if (before) return { parent: before.parent, index: before.index + 1 };
  const after = beside(at, 1);
  if (after) return after;
  const draft = new CommandDraft(graph);
  const into = itemContentParent(draft, parent);
  const list = listParent(draft, into);
  if (list.kind === "descendant" && !childList(draft, list)) {
    const { childIds } = templateChildList(draft, list);
    const indexOf = (child: number) => {
      const target = child in shown ? targetOf(shown[child]!) : undefined;
      if (target?.kind !== "descendant") return -1;
      // (A nested origin's instance is drawn as that origin's root: its position is a step before.)
      const { instances, templatePath } = target.address;
      const steps: readonly string[] = [...instances, ...templatePath];
      return childIds.findIndex((id) => steps.includes(id));
    };
    const previous = indexOf(at - 1);
    if (previous >= 0) return { parent: into, index: previous + 1 };
    const next = indexOf(at);
    if (next >= 0) return { parent: into, index: next };
  }
  let index = 0;
  for (let child = 0; child < at && child < shown.length; child++) {
    const id = nodeAt(child);
    if (id ? !leaving.has(id) : into.kind === "descendant") index++;
  }
  return { parent: into, index };
}
const holderOf = (parent: NodeParent): string =>
  parent.kind === "descendant" ? parent.ownerId : parent.id;

export type CatalogReorderStep = "front" | "forward" | "backward" | "back";
type ReorderRecords = ReadonlyMap<
  string,
  {
    readonly parentId: string;
    readonly sourceId: string;
    readonly children: readonly string[];
    readonly hidden?: true;
  }
>;
/**
 * Where a node goes in a reorder among the children its parent shows; `undefined` = it is there
 * already. The rows of one repeated node count as one, a child not shown (a filled list's empty
 * state) as none. The place is read when it is asked for: the action bar lists the four steps at
 * every selection and each place looks its neighbours up (ADR-246 count).
 */
export function catalogReorderPlaces(
  graph: CatalogReader,
  records: ReorderRecords,
  /** The node, and its record. */
  id: NodeId,
  self: string,
  nodeOf: (record: string) => NodeId | undefined,
): (step: CatalogReorderStep) => (() => CatalogPlace | undefined) | undefined {
  const record = records.get(self);
  const shown = (records.get(record?.parentId ?? "")?.children ?? []).filter(
    (child) => child === self || !records.get(child)?.hidden,
  );
  const from = shown.indexOf(self);
  // (One node's rows have one source: only those are looked up.)
  const isSelf = (child: string) =>
    records.get(child)?.sourceId === record?.sourceId && nodeOf(child) === id;
  return (step) => {
    if (from < 0) return undefined;
    const forward = step === "front" || step === "forward";
    const by = forward ? 1 : -1;
    let next = from + by;
    while (next in shown && isSelf(shown[next]!)) next += by;
    if (!(next in shown)) return undefined;
    return () => {
      const parent = catalogParentOfNode(graph, id);
      if (!parent) return undefined;
      let at = forward ? next + 1 : next;
      if (step === "front") at = shown.length;
      else if (step === "back") at = 0;
      else if (step === "backward") {
        const passed = nodeOf(shown[next]!);
        while (passed && at > 0 && nodeOf(shown[at - 1]!) === passed) at--;
      }
      return catalogPlaceAmong(
        graph,
        parent,
        shown,
        (child) => {
          const node = nodeOf(child);
          return node && { kind: "node", id: node };
        },
        at,
        [id],
      );
    };
  };
}
