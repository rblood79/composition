import { useEffect, useRef } from "react";
import { useMove } from "react-aria/useMove";
import { useCatalogLocalized } from "./localizedStrings";
import { ganttWords } from "./tableTimelineControls.components";
import {
  useCatalogDomInput,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import { tableTimelineScene } from "./tableTimelineScene";
import type { CatalogCompositionRoot } from "./compositionRoot";

export default function GanttSplitter({
  root,
  owner,
  runtime,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const value = useRef(0);
  const table = useCatalogDomInput(root, owner);
  const scene =
    table && tableTimelineScene(table.props, root.environmentLocale);
  const words = useCatalogLocalized(ganttWords);
  const column = () => ref.current?.closest('[role="columnheader"]');
  const bounds = () =>
    Math.max(
      80,
      (ref.current
        ?.closest('[role="grid"],[role="treegrid"]')
        ?.getBoundingClientRect().width ?? 720) - 100,
    );
  const width = () => column()?.getBoundingClientRect().width ?? 200;
  // (The state's view, not this record's: a pan · zoom since its last projection is kept.)
  const latest = () =>
    runtime.schedule?.tables?.tableState(owner).timeline ?? scene?.view;
  function set(next: number) {
    const view = latest();
    if (!view) return;
    value.current = Math.max(80, Math.min(bounds(), Math.round(next)));
    runtime.schedule?.tables?.setTableState(owner, {
      timeline: { ...view, treeWidth: value.current },
    });
  }
  const { moveProps } = useMove({
    onMoveStart() {
      value.current = width();
    },
    onMove(e) {
      if (e.pointerType !== "keyboard") set(value.current + e.deltaX);
    },
  });
  // RAC handles grid navigation in capture. A focused separator owns these four keys.
  useEffect(() => {
    const handle = ref.current;
    if (!handle || !scene) return;
    function onKey(event: KeyboardEvent) {
      if (event.target !== handle) return;
      let next: number;
      switch (event.key) {
        case "ArrowLeft":
          next =
            width() -
            (getComputedStyle(handle!).direction === "rtl" ? -16 : 16);
          break;
        case "ArrowRight":
          next =
            width() +
            (getComputedStyle(handle!).direction === "rtl" ? -16 : 16);
          break;
        case "Home":
          next = 80;
          break;
        case "End":
          next = bounds();
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
      set(next);
    }
    const doc = handle.ownerDocument;
    doc.addEventListener("keydown", onKey, true);
    return () => doc.removeEventListener("keydown", onKey, true);
  }, [scene, owner, runtime]);
  if (!scene) return null;
  return (
    <button
      type="button"
      data-react-aria-prevent-focus=""
      onDoubleClick={() => {
        const view = latest();
        if (view)
          runtime.schedule?.tables?.setTableState(owner, {
            timeline: { ...view, treeWidth: undefined },
          });
      }}
      onFocusCapture={(e) => e.stopPropagation()}
      {...moveProps}
      ref={ref}
      role="separator"
      aria-label={words.treeWidth}
      aria-orientation="vertical"
      aria-valuemin={80}
      aria-valuemax={bounds()}
      aria-valuenow={scene.view.treeWidth ?? width()}
      tabIndex={0}
      style={{
        position: "absolute",
        right: 0,
        top: 0,
        bottom: 0,
        width: 8,
        cursor: "col-resize",
        touchAction: "none",
        background: "transparent",
        padding: 0,
        border: 0,
        borderInlineEnd: "1px solid var(--border)",
        zIndex: 2,
      }}
    />
  );
}
