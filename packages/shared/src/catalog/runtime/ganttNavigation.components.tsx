import {
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { DEFAULT_SLOT } from "react-aria-components";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import { useGanttScene } from "./useGanttScene";
import { changeGanttView } from "./ganttNavigationState";
import { writeGanttView } from "./ganttViewChange";
import type { TableTimelineState } from "./tableState";
import { GanttAddTaskOrigin } from "./ganttAddTaskOrigin.components";
import { GANTT_SLOT_DEFAULTS, type GanttSlotStore } from "./ganttSlots";

/**
 * ADR-334 §5.1 — the Gantt root's controller: writes its slots' values (`ganttSlots`) from the
 * Gantt's scene. The presses and the scale's change read the scene drawn last (`latest`), so the
 * Button and Select values keep their identity across a pan · zoom and a row window move; only the
 * period heading follows the live view.
 */
export default function GanttSlotsController({
  root,
  owner,
  runtime,
  store,
}: {
  root: CatalogCompositionRoot;
  /** The Gantt's Table record (its timeline source). */
  owner: string;
  runtime: CatalogDomRuntime;
  store: GanttSlotStore;
}) {
  const live = useGanttScene(root, owner, runtime, true, "none");
  const recorded = useGanttScene(root, owner, runtime, false, "none");
  const tables = runtime.schedule?.tables;
  const latest = useRef(live ?? recorded);
  useLayoutEffect(() => {
    latest.current = live ?? recorded;
  });
  const action = useMemo(() => {
    if (!tables) return undefined;
    return (key: unknown) => {
      const now = latest.current;
      if (now && typeof key === "string")
        changeGanttView(now, key, (timeline: TableTimelineState) =>
          writeGanttView(root, runtime, owner, now, timeline),
        );
    };
  }, [tables, root, runtime, owner]);
  const button = useMemo(
    () =>
      action
        ? {
            slots: {
              [DEFAULT_SLOT]: {},
              today: { onPress: () => action("today") },
              previous: { onPress: () => action("prev") },
              next: { onPress: () => action("next") },
              zoomOut: { onPress: () => action("minus") },
              zoomIn: { onPress: () => action("plus") },
              // (Its DialogTrigger opens the add-task dialog — no press of its own.)
              addTask: {},
            },
          }
        : GANTT_SLOT_DEFAULTS.button,
    [action],
  );
  const scale = recorded?.scale;
  const select = useMemo(
    () =>
      action && scale
        ? {
            slots: {
              [DEFAULT_SLOT]: {},
              scale: { value: scale, onChange: action },
            },
          }
        : GANTT_SLOT_DEFAULTS.select,
    [action, scale],
  );
  const period = live?.periodLabel;
  const heading = useMemo(
    () =>
      period === undefined
        ? GANTT_SLOT_DEFAULTS.heading
        : { slots: { [DEFAULT_SLOT]: {}, title: { children: period } } },
    [period],
  );
  useLayoutEffect(() => {
    store.set({ button, heading, select });
  }, [store, button, heading, select]);
  useLayoutEffect(() => () => store.set(GANTT_SLOT_DEFAULTS), [store]);
  return null;
}

/** The add-task part (332's dialog opener): its DialogTrigger with the dialog the scene lists. */
export function GanttAddTaskPart({
  root,
  owner,
  runtime,
  node,
  element,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
  node: CatalogConsumerNode;
  element: ReactElement;
}) {
  return (
    <WithScene root={root} owner={owner} runtime={runtime} live={false}>
      {(now) => (
        <GanttAddTaskOrigin
          root={root}
          owner={owner}
          runtime={runtime}
          scene={now}
          node={node}
          element={element}
        />
      )}
    </WithScene>
  );
}

/** A Gantt part that reads the scene itself (`live` false = the record's view). */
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
  // (The add-task dialog's parent choices: every row — the record's view is laid out once.)
  const scene = useGanttScene(
    root,
    owner,
    runtime,
    live,
    live ? "drawn" : "all",
  );
  return scene ? children(scene) : null;
}
