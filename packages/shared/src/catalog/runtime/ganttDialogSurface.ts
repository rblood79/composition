import { GANTT_EDITOR_TEMPLATE } from "../document/dialogIdentity";
import { catalogPartSource } from "../document/originFork";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
export function isGanttEditor(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode | undefined,
) {
  if (node?.ruleId !== "Modal") return false;
  const body = root.domInputs.get(node.children[0]!);
  return (
    !!body &&
    catalogPartSource(root.runtime.graph.library, body.sourceId) ===
      `${GANTT_EDITOR_TEMPLATE}__dialog`
  );
}

/** ADR-334 — the Table a Gantt part (its editor, its toolbar) works on: its timeline sibling. */
export function ganttTableOf(
  root: CatalogCompositionRoot,
  part: CatalogConsumerNode,
): string | undefined {
  return part.parentId ? ganttTableIn(root, part.parentId) : undefined;
}
/** The Table a Gantt record's view and rows are kept on: its part with the time axis. */
export function ganttTableIn(
  root: CatalogCompositionRoot,
  ganttId: string,
): string | undefined {
  return root.domInputs
    .get(ganttId)
    ?.children.find(
      (id) =>
        typeof root.domInputs.get(id)?.props.catalogTimelineSource === "string",
    );
}

// 막대와 빈 칸은 이미 시간축의 lazy 모듈 안에 있다. 첫 클릭에서 같은 편집기를 다시 suspend하지 않는다.
type Editor = typeof import("./ganttTaskEditorOrigin.components").default;
export let openedGanttEditor: Editor | undefined;
export function registerGanttEditor(editor: Editor) {
  openedGanttEditor = editor;
}
