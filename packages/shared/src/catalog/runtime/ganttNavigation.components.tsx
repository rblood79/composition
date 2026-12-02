import { cloneElement, type ReactNode } from "react";
import { ganttNavPart } from "../document/ganttIdentity";
import {
  withRuntime,
  type CatalogDomContext,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { useGanttScene } from "./useGanttScene";
import { changeGanttView } from "./tableTimelineControls.components";
import { GANTT_FEATURES, type TableTimelineState } from "./tableState";
import { GanttSlot } from "./ganttSlot.components";
import { GanttAddTask } from "./ganttAddTask.components";

/** Behaviour for the toolbar's authored catalog children, scoped to its sibling table. */
export default function GanttNavigation({
  root,
  owner,
  runtime,
  renderControls,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
  renderControls: (
    control: NonNullable<CatalogDomContext["ganttControl"]>,
    periodLabel?: string,
  ) => ReactNode;
}) {
  const scene = useGanttScene(root, owner, runtime);
  const tables = runtime.schedule?.tables;
  if (!scene || !tables) return renderControls((_node, element) => element);
  const change = (timeline: TableTimelineState) =>
    tables.setTableState(owner, { timeline });
  const action = (key: unknown) => {
    if (typeof key === "string") changeGanttView(scene, key, change);
  };
  return renderControls((node, element) => {
    const part = ganttNavPart(node.sourceId);
    const patch = (props: Record<string, unknown>) =>
      cloneElement(element, props);
    switch (part) {
      case "minus":
      case "plus":
        if (scene.hidden.has("zoomControl")) return null;
        return withRuntime(element, { onPress: () => action(part) });
      case "today":
      case "prev":
      case "next":
        return withRuntime(element, { onPress: () => action(part) });
      case "scale":
        return withRuntime(patch({ value: scene.scale }), { onChange: action });
      case "menu": {
        const visibleOptions = GANTT_FEATURES.filter(
          (key) => key !== "grid" && !scene.hidden.has(key),
        );
        return withRuntime(
          patch({
            selectionMode: "multiple",
            selectedKeys: [
              scene.scale,
              scene.view.barLabel,
              scene.view.timelineLines,
              ...visibleOptions.map((key) => "toggle-" + key),
            ],
          }),
          { onAction: action },
        );
      }
      case "addTask":
        return (
          <GanttAddTask
            triggerId={node.id}
            root={root}
            owner={owner}
            runtime={runtime}
            scene={scene}
            trigger={element}
          />
        );
      case "create":
        return (
          <GanttSlot
            root={root}
            owner={owner}
            runtime={runtime}
            scene={scene}
            trigger={element}
          />
        );
    }
    return element;
  }, scene.periodLabel);
}
