import type {
  NodeEntry,
  NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import { BODY_DEFINITION } from "../../../../../packages/shared/src/domain/predicates";

/** Home, new route pages and Local inherit the same Body defaults from the catalog. */
export function newCatalogPageBody(
  id: NodeId,
  children: NodeId[] = [],
): NodeEntry {
  return {
    kind: "node",
    id,
    definitionId: BODY_DEFINITION,
    name: "Body",
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
}
