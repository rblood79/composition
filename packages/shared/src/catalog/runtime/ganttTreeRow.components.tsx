import { useRef, type ReactNode } from "react";
import { useScheduleDrag } from "./scheduleDrag";
import { usePress } from "react-aria/usePress";
import { Checkbox } from "react-aria-components/Checkbox";
import { useDrag } from "react-aria/useDrag";
import { useDrop } from "react-aria/useDrop";
import { useCatalogLocalized } from "./localizedStrings";
import { ganttWords } from "./tableTimelineControls.components";
import { tableTimelineScene } from "./tableTimelineScene";
import {
  useCatalogDomInput,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import type { CatalogCompositionRoot } from "./compositionRoot";

const rowType = "application/x-composition-gantt-row";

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
  const grip = useRef<HTMLButtonElement>(null);
  const target = useRef<HTMLSpanElement>(null);
  const enabled =
    !!tables &&
    !!row &&
    !!scene &&
    !scene.readOnly &&
    !scene.hidden.has("reorder");
  function moveRow(key: string, relativeTo: string, after: boolean) {
    if (!enabled || !scene || !tables || key === relativeTo) return;
    const latest = tables.tableState(owner).timeline ?? scene.view;
    tables.setTableState(owner, {
      timeline: {
        ...latest,
        moves: [...(latest.moves ?? []), { key, before: relativeTo, after }],
      },
    });
  }
  const pointer = useScheduleDrag((event) => {
    if (!enabled) return;
    const element = event.currentTarget;
    const grid = element.closest('[role="grid"],[role="treegrid"]');
    const x = event.clientX,
      y = event.clientY;
    let destination: HTMLElement | undefined;
    let after = false;
    let originalOutline = "";
    const clear = () => {
      if (destination) destination.style.outline = originalOutline;
    };
    return {
      preview(dx, dy) {
        clear();
        const hit = element.ownerDocument
          .elementFromPoint(x + dx, y + dy)
          ?.closest('[role="row"]');
        destination =
          hit && grid?.contains(hit)
            ? (hit.querySelector<HTMLElement>("[data-gantt-row-key]") ??
              undefined)
            : undefined;
        if (!destination) return;
        after = dy > 0;
        originalOutline = destination.style.outline;
        destination.style.outline = "2px solid var(--accent)";
      },
      restore: clear,
      finish(moved) {
        const key = destination?.dataset.ganttRowKey;
        if (moved && key && destination?.isConnected) moveRow(part, key, after);
      },
    };
  });
  const { dragProps, dragButtonProps } = useDrag({
    isDisabled: !enabled,
    getItems: () => [
      {
        [rowType]: JSON.stringify({ owner, key: part, parent: row?.parentKey }),
      },
    ],
    getAllowedDropOperations: () => ["move"],
  });
  const { pressProps } = usePress({ ...dragButtonProps, ref: grip });
  const { dropProps, isDropTarget } = useDrop({
    ref: target,
    isDisabled: !enabled,
    getDropOperation: (types) => (types.has(rowType) ? "move" : "cancel"),
    async onDrop(e) {
      const item = e.items.find(
        (item) => item.kind === "text" && item.types.has(rowType),
      );
      if (item?.kind !== "text" || !scene || !tables) return;
      let source;
      try {
        source = JSON.parse(await item.getText(rowType));
      } catch {
        return;
      }
      if (
        source?.owner !== owner ||
        typeof source.key !== "string" ||
        source.key === part
      )
        return;
      const keys = [...scene.trackOf.keys()];
      moveRow(source.key, part, keys.indexOf(source.key) < keys.indexOf(part));
    },
  });
  if (!row || !scene || !tables) return <>{children}</>;

  return (
    <span
      role="group"
      data-gantt-row-key={part}
      {...dropProps}
      ref={target}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 3,
        marginInlineEnd: 3,
        outline: isDropTarget ? "2px solid var(--accent)" : undefined,
      }}
      aria-label={row.title}
    >
      {enabled && (
        <button
          {...pressProps}
          {...dragProps}
          draggable={false}
          onPointerDown={(e) => {
            e.stopPropagation();
            pointer.start(e);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            pressProps.onClick?.(e);
          }}
          type="button"
          ref={grip}
          aria-label={text.reorder + " · " + row.title}
          style={{
            cursor: "grab",
            border: 0,
            padding: "0 2px",
            background: "transparent",
            color: "var(--fg-muted)",
            touchAction: "none",
          }}
        >
          ⠿
        </button>
      )}
      {!row.summary && !scene.hidden.has("checkboxes") && (
        <Checkbox slot="selection" aria-label={row.title}>
          {({ isSelected }) => (
            <span aria-hidden="true">{isSelected ? "☑" : "☐"}</span>
          )}
        </Checkbox>
      )}
      {children}
    </span>
  );
}
