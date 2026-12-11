import { catalogFrameElementType } from "../document/frameElementType";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import { catalogHasDisplayedLayout } from "./layoutParticipation";
import { catalogPageLayoutOf } from "./pageLayout";

export interface CatalogLandmark {
  readonly role: "banner" | "main" | "complementary" | "navigation" | "region";
  readonly label?: string;
}

const FRAME_ROLES = {
  header: "banner",
  main: "main",
  aside: "complementary",
  nav: "navigation",
  section: "region",
} as const;

/**
 * The record is a node of its page's layout. A slot of a component the page uses (an App header's
 * `Navigation`, a user component's) is a slot too, and not one of these.
 */
function inPageLayout(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  const graph = root.runtime.graph;
  const body = node.instancePath?.[0];
  const layout = body ? catalogPageLayoutOf(graph, body) : undefined;
  if (!layout) return false;
  return [node.sourceId, ...(node.collapsedSourceIds ?? [])].some((source) => {
    for (
      let cursor: string | undefined = source;
      cursor;
      cursor = graph.ownerOf(cursor)
    ) {
      const definition = graph.definitionOfTemplateRoot(cursor);
      if (definition) return definition === layout.id;
    }
    return false;
  });
}

/**
 * ADR-340 사용자 결정 1 — the landmarks are a layout's slots only: a slot Frame that is a `header` ·
 * `main` · `aside` · `nav` · named `section`, and the `nav` slot's SideNavPanel itself. One that has no
 * box at this width is not one (`useLandmark` would move F6 to it and the focus would not arrive).
 */
export function catalogLandmarkOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogLandmark | undefined {
  if (
    !node.slot ||
    !inPageLayout(root, node) ||
    !catalogHasDisplayedLayout(node, root.domInputs)
  )
    return undefined;
  const type = root.typeOf(node);
  const named = node.ariaLabel ?? node.props["aria-label"];
  const label = typeof named === "string" && named ? named : undefined;
  if (type === "SideNavPanel")
    return node.slot.name === "nav" && label
      ? { role: "region", label }
      : undefined;
  if (type !== "frame") return undefined;
  const tag = catalogFrameElementType(node.props);
  const role = FRAME_ROLES[tag as keyof typeof FRAME_ROLES];
  if (!role || (role === "region" && !label)) return undefined;
  return label ? { role, label } : { role };
}

/** The page has a layout slot that is its `main` — what the skip link goes to. */
export function catalogHasMainSlot(
  root: CatalogCompositionRoot,
  body: CatalogConsumerNode,
): boolean {
  const pending = [...body.children];
  while (pending.length) {
    const record = root.domInputs.get(pending.pop()!);
    if (!record) continue;
    if (catalogLandmarkOf(root, record)?.role === "main") return true;
    pending.push(...record.children);
  }
  return false;
}
