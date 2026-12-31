import type {
  CatalogReader,
  EntryId,
  NodeEntry,
  NodeId,
} from "../document/types";

export const FRAME_DEFINITION = "lib:definition:type-frame";

/**
 * The layout a node belongs to, and whether it is the layout's template root (a preset applies to
 * the whole frame) or a Frame slot inside the template (a preset applies to a content area). The
 * one function the preset command, `moveLayoutContent`'s caller and the UI share — `ownerOf` is the
 * parent, which for a nested slot is a template node, not the layout.
 */
export function layoutContainerOf(
  reader: CatalogReader,
  nodeId: NodeId,
): { definitionId: EntryId<"definition">; isRoot: boolean } | undefined {
  const node = reader.getEntry(nodeId);
  if (node?.kind !== "node") return undefined;
  let ownerId = reader.ownerOf(nodeId);
  let owner = ownerId ? reader.getEntry(ownerId) : undefined;
  while (owner?.kind === "node") {
    ownerId = reader.ownerOf(owner.id);
    owner = ownerId ? reader.getEntry(ownerId) : undefined;
  }
  if (owner?.kind !== "definition" || owner.usage !== "layout")
    return undefined;
  const isRoot = owner.templateRootId === nodeId;
  if (!isRoot && !(node.slot && node.definitionId === FRAME_DEFINITION))
    return undefined;
  return { definitionId: owner.id, isRoot };
}

/** Whether the node stands over its siblings instead of among them. */
const outOfFlow = (node: NodeEntry | undefined) => {
  const position = node?.layout?.position;
  return (
    position?.kind === "set" &&
    (position.value === "absolute" || position.value === "fixed")
  );
};

/**
 * Where what is put in a layout's container without a place goes: before its footer, the end of the page
 * (user decision 2027-01-01). undefined = the end: no footer there, a slot of its own (a preset's), or
 * one placed over the page (it is painted over what stands before it).
 */
export function layoutAppendIndex(
  reader: CatalogReader,
  parentId: NodeId,
  added: readonly (NodeEntry | undefined)[],
): number | undefined {
  if (added.some((entry) => entry?.slot || outOfFlow(entry))) return undefined;
  if (!layoutContainerOf(reader, parentId)) return undefined;
  const parent = reader.getEntry(parentId);
  if (parent?.kind !== "node") return undefined;
  const at = parent.children.findLastIndex((id) => {
    const child = reader.getEntry(id);
    return child?.kind === "node" && child.slot?.name === "footer";
  });
  return at < 0 ? undefined : at;
}
