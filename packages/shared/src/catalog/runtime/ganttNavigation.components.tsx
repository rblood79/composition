import {
  cloneElement,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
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
  // The toolbar draws the view its controls show (scale · bar label · lines · hidden parts) and the
  // live period: a pan · zoom, or a row window move (the record's source holds the rows in view),
  // redraws its controls only when those change. A press reads the scene drawn last (`latest`); the
  // add-task menu lists the record's rows and the create button places a task at the axis shown, so
  // each follows its scene itself.
  const live = useGanttScene(root, owner, runtime);
  const recorded = useGanttScene(root, owner, runtime, false);
  const tables = runtime.schedule?.tables;
  const latest = useRef(live ?? recorded);
  useLayoutEffect(() => {
    latest.current = live ?? recorded;
  });
  const periodLabel = live?.periodLabel;
  // (A key, so the memo sees a value: the record's scene is a new object at every window move.)
  const shownKey =
    recorded &&
    JSON.stringify({
      scale: recorded.scale,
      barLabel: recorded.view.barLabel,
      timelineLines: recorded.view.timelineLines,
      hidden: [...recorded.hidden].sort(),
    });
  return useMemo(() => {
    if (!shownKey || !tables)
      return renderControls((_node, element) => element);
    const scene = JSON.parse(shownKey) as {
      scale: string;
      barLabel: string;
      timelineLines: string;
      hidden: string[];
    };
    const hidden = new Set(scene.hidden);
    const change = (timeline: TableTimelineState) =>
      tables.setTableState(owner, { timeline });
    const action = (key: unknown) => {
      const now = latest.current;
      if (now && typeof key === "string") changeGanttView(now, key, change);
    };
    return renderControls((node, element) => {
      const part = ganttNavPart(node.sourceId);
      const patch = (props: Record<string, unknown>) =>
        cloneElement(element, props);
      switch (part) {
        case "minus":
        case "plus":
          if (hidden.has("zoomControl")) return null;
          return withRuntime(element, { onPress: () => action(part) });
        case "today":
        case "prev":
        case "next":
          return withRuntime(element, { onPress: () => action(part) });
        case "scale":
          return withRuntime(patch({ value: scene.scale }), {
            onChange: action,
          });
        case "menu": {
          const visibleOptions = GANTT_FEATURES.filter(
            (key) => key !== "grid" && !hidden.has(key),
          );
          return withRuntime(
            patch({
              selectionMode: "multiple",
              selectedKeys: [
                scene.scale,
                scene.barLabel,
                scene.timelineLines,
                ...visibleOptions.map((key) => "toggle-" + key),
              ],
            }),
            { onAction: action },
          );
        }
        case "addTask":
          return (
            <WithScene root={root} owner={owner} runtime={runtime} live={false}>
              {(now) => (
                <GanttAddTask
                  triggerId={node.id}
                  root={root}
                  owner={owner}
                  runtime={runtime}
                  scene={now}
                  trigger={element}
                />
              )}
            </WithScene>
          );
        case "create":
          return (
            <WithScene root={root} owner={owner} runtime={runtime}>
              {(now) => (
                <GanttSlot
                  root={root}
                  owner={owner}
                  runtime={runtime}
                  scene={now}
                  trigger={element}
                />
              )}
            </WithScene>
          );
      }
      return element;
    }, periodLabel);
  }, [shownKey, periodLabel, tables, renderControls, root, owner, runtime]);
}

/** A toolbar part that reads the scene itself (`live` false = the record's view). */
function WithScene({
  root,
  owner,
  runtime,
  live = true,
  children,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
  live?: boolean;
  children: (scene: NonNullable<ReturnType<typeof useGanttScene>>) => ReactNode;
}) {
  const scene = useGanttScene(root, owner, runtime, live);
  return scene ? children(scene) : null;
}
