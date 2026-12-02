import type { CatalogConsumerNode } from "./compositionRoot";

type Lookup = (id: string) => CatalogConsumerNode | undefined;

export function catalogSegmentItems(
  owner: CatalogConsumerNode,
  get: Lookup,
): CatalogConsumerNode[] {
  const items: CatalogConsumerNode[] = [];
  const visit = (node: CatalogConsumerNode) => {
    for (const id of node.children) {
      const child = get(id);
      if (!child) continue;
      if (child.bindingId === "segmentedcontrolitem") items.push(child);
      else if (child.bindingId !== "segmentedcontrol") visit(child);
    }
  };
  visit(owner);
  return items;
}

export function catalogSegmentOwner(
  node: CatalogConsumerNode,
  get: Lookup,
): CatalogConsumerNode | undefined {
  let current = get(node.parentId);
  while (current) {
    if (current.bindingId === "segmentedcontrol") return current;
    current = get(current.parentId);
  }
}
