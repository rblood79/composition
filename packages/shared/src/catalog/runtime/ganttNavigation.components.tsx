import type { CatalogDomRuntime } from "./domBinding.runtime";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { useGanttScene } from "./useGanttScene";
import { TimelineMenu } from "./tableTimelineControls.components";
import { GanttSlot } from "./ganttSlot.components";

/** The toolbar and the virtual grid are siblings. Only their view state is shared. */
export default function GanttNavigation({
  root,
  owner,
  runtime,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
}) {
  const tables = runtime.schedule?.tables;
  const scene = useGanttScene(root, owner, runtime);
  if (!scene || !tables) return null;
  return (
    <>
      <TimelineMenu
        scene={scene}
        change={(timeline) => tables.setTableState(owner, { timeline })}
      />
      <GanttSlot root={root} owner={owner} runtime={runtime} scene={scene} />
    </>
  );
}
