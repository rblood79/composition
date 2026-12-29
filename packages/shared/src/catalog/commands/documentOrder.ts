import { childPositions, nodePosition } from "../resolution/positions";
import type { CatalogPosition } from "../resolution/positions";
import type { CatalogReader, NodeId } from "../document/types";
import { ownedChildren } from "../document/ownedChildren";

/**
 * A node's owned children in the order it shows them: what fills its template's positions (a placed
 * collection's items, a slot's content) stands where its position is, then its own `children`. The
 * override list has no order of its own — an edited one is written last.
 */
function shownChildren(reader: CatalogReader, ownerId: string): string[] {
  const owner = reader.getEntry(ownerId);
  if (!owner) return [];
  const owned: string[] = ownedChildren(owner);
  if (owner.kind !== "node") return owned;
  const lists =
    owner.descendantOverrides.filter(
      (item) => item.kind === "fillSlot" || item.kind === "replace",
    ).length + (owner.children.length ? 1 : 0);
  if (lists < 2) return owned;
  const shown = new Set<string>();
  const visit = (position: CatalogPosition) => {
    for (const child of childPositions(reader, position))
      if (child.target.kind === "node") shown.add(child.target.id);
      else visit(child);
  };
  visit(nodePosition(reader, owner.id));
  // (A child at a position switched off is not shown: last.)
  return [...new Set([...shown, ...owned])];
}

/**
 * The nodes in the order the document shows them, whatever order they were picked in. Nodes of
 * different pages keep the order their pages were first picked in.
 */
export function inDocumentOrder(
  reader: CatalogReader,
  ids: readonly NodeId[],
): NodeId[] {
  if (ids.length < 2) return [...ids];
  const places = new Map<string, ReadonlyMap<string, number>>();
  const placeIn = (ownerId: string, id: string): number => {
    let place = places.get(ownerId);
    if (!place) {
      place = new Map(
        shownChildren(reader, ownerId).map((child, index) => [child, index]),
      );
      places.set(ownerId, place);
    }
    return place.get(id) ?? place.size;
  };
  const tops: string[] = [];
  const paths = new Map(
    ids.map((id) => {
      const path: number[] = [];
      let cursor: string = id;
      for (
        let owner = reader.ownerOf(cursor);
        owner && reader.getEntry(owner)?.kind !== "project";
        owner = reader.ownerOf(cursor)
      ) {
        path.unshift(placeIn(owner, cursor));
        cursor = owner;
      }
      if (!tops.includes(cursor)) tops.push(cursor);
      return [id, [tops.indexOf(cursor), ...path]];
    }),
  );
  return [...ids].sort((left, right) => {
    const a = paths.get(left)!;
    const b = paths.get(right)!;
    for (let step = 0; step < a.length && step < b.length; step++)
      if (a[step] !== b[step]) return a[step]! - b[step]!;
    return a.length - b.length;
  });
}
