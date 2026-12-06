// 부품 조회 (frame 을 건너 부모 · 자식 찾기) — presence.ts 와 colorControlParts.ts 가 같이 쓴다.
// presence.ts 에 두면 두 파일이 서로를 import 한다.
import type { CatalogConsumerNode } from "./compositionRoot";
import { PART_FRAME_TYPES } from "../../domain/componentTraits";

/**
 * ADR-248 resting-state presence of a resolved node: which nodes a component does not show until
 * the user opens or selects something. Layout gives them no box (`display: none`) and the Canvas
 * does not draw them; the DOM binding reaches the same result through RAC (closed popovers,
 * unselected TabPanel, collapsed TreeItem).
 *
 * Pure over consumer records; `get`/`typeOf` are the caller's record lookup and type name.
 */
export type CatalogRecordLookup = (
  id: string,
) => CatalogConsumerNode | undefined;

export type CatalogTypeOf = (node: CatalogConsumerNode) => string;

export const childrenOf = (
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
) =>
  node.children.flatMap((id) => {
    const child = get(id);
    return child ? [child] : [];
  });

/** A node's parent with the layout frames it sits in skipped (`PART_FRAME_TYPES`). */
export function catalogPartParent(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode | undefined {
  let parent = get(node.parentId);
  while (parent && PART_FRAME_TYPES.has(typeOf(parent)))
    parent = get(parent.parentId);
  return parent;
}

/** A node's children with the layout frames among them opened (`PART_FRAME_TYPES`). */
/** A record's part children, past the layout frames the author puts around them. */
export function catalogPartChildren(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode[] {
  return partChildrenOf(node, get, typeOf);
}

export function partChildrenOf(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode[] {
  return childrenOf(node, get).flatMap((child) =>
    PART_FRAME_TYPES.has(typeOf(child))
      ? partChildrenOf(child, get, typeOf)
      : [child],
  );
}
