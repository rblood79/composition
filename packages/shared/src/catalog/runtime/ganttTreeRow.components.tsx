import { useContext, type ReactNode } from "react";
import { GanttDragColumnContext } from "./ganttRowMove";
import { Button } from "react-aria-components/Button";
import { Icon } from "../../components/Icon";
import { useCatalogLocalized } from "./localizedStrings";
import { ganttWords } from "../document/ganttLabels";
import { tableTimelineScene } from "./tableTimelineScene";
import {
  useCatalogDomInput,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import type { CatalogCompositionRoot } from "./compositionRoot";

/**
 * A Gantt task cell's label with its reorder grip. The drag is RAC's (`useDragAndDrop` on the
 * Table — `ganttRowDragAndDrop.components.tsx`): a row drags by pointer, and from this
 * `slot="drag"` Button by keyboard and screen reader (the Row's drag slot) — unless a drag rule
 * gives the Table S2's drag column, whose Button is then that slot (`GanttDragColumnContext`).
 */
export default function GanttTreeRow({
  root,
  owner,
  part,
  runtime,
  children,
}: {
  children?: ReactNode;
  root: CatalogCompositionRoot;
  owner: string;
  part: string;
  runtime: CatalogDomRuntime;
}) {
  const table = useCatalogDomInput(root, owner);
  const scene =
    table && tableTimelineScene(table.props, root.environmentLocale);
  const row = scene?.trackOf.get(part);
  const tables = runtime.schedule?.tables;
  const text = useCatalogLocalized(ganttWords);
  const dragColumn = useContext(GanttDragColumnContext);
  const enabled =
    !dragColumn &&
    !!tables &&
    !!row &&
    !!scene &&
    !scene.readOnly &&
    !scene.hidden.has("reorder");
  if (!row || !scene || !tables) return <>{children}</>;

  return (
    <span
      data-gantt-row-key={part}
      style={{
        display: "flex",
        alignItems: "center",
        position: "relative",
      }}
    >
      {enabled && (
        <Button
          slot="drag"
          className="catalog-row-drag-handle"
          aria-label={text.reorder + " · " + row.title}
        >
          <Icon
            iconName="grip-vertical"
            aria-hidden="true"
            style={{ width: 12, height: 12 }}
          />
        </Button>
      )}
      <span className="table-tree-text">{children}</span>
    </span>
  );
}
