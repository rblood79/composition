/**
 * ADR-336 Phase 4 (F13) — a schedule root's editor surface, one check for both roots: a `Modal`
 * part whose Dialog is the root's editor template (`gantt-task-editor__dialog` ·
 * `component-event-editor__body`) — read through the restored id (an unlocked origin's copy too).
 */
import { catalogPartSource } from "../document/originFork";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";

export function isScheduleEditor(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode | undefined,
  dialogTemplate: string,
): boolean {
  if (node?.ruleId !== "Modal") return false;
  const body = root.domInputs.get(node.children[0]!);
  return (
    !!body &&
    catalogPartSource(root.runtime.graph.library, body.sourceId) ===
      dialogTemplate
  );
}
