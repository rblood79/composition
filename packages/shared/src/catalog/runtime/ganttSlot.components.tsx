import { openGanttDialog } from "./ganttDialogTarget";
import { useState } from "react";
import { Button } from "react-aria-components/Button";
import {
  ganttBinding,
  ganttSlot,
  type GanttScene,
} from "./tableTimelineEditing";
import { ganttWords } from "../document/ganttLabels";
import { useCatalogLocalized } from "./localizedStrings";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { useScheduleDrag } from "./scheduleDrag";

export function GanttSlot({
  root,
  owner,
  runtime,
  scene,
  part,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
  scene: GanttScene;
  part: string;
}) {
  const words = useCatalogLocalized(ganttWords);
  const track = scene.trackOf.get(part);
  const binding = ganttBinding(root, owner, runtime);
  const [hover, setHover] = useState<number>();
  const [hint, setHint] = useState<[number, number]>();
  const accepts = (row: NonNullable<typeof track>) =>
    scene.scheduleMode !== "single" ||
    !(row.events ?? [row]).some((event) => event.start);
  const title =
    track && !track.events && !track.start ? track.title : words.create;
  const open = (a: number, b: number) => {
    const draft = {
      ...ganttSlot(scene, a, b, title),
      progress:
        track && !track.events && !track.start
          ? Number(track.progress) || 0
          : 0,
      color: track && !track.events && !track.start ? track.color : undefined,
      storeKey: track?.storeKey,
    };
    openGanttDialog(root, owner, runtime, {
      kind: "create",
      key: part,
      initial: draft,
      binding,
    });
  };
  const drag = useScheduleDrag((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const first = (e.clientX - rect.left) / rect.width;
    let last = first;
    return {
      preview(dx) {
        last = first + dx / rect.width;
        setHint([Math.min(first, last), Math.abs(last - first)]);
      },
      restore() {
        setHint(undefined);
      },
      finish() {
        open(first, last);
      },
    };
  });
  const enabled =
    !scene.hidden.has("create") &&
    !scene.readOnly &&
    (!binding || binding.datesWritable) &&
    !!track &&
    accepts(track) &&
    !track.readOnly &&
    !track.summary &&
    (!binding || track.events || !track.start);
  if (!enabled) return null;
  return (
    <span
      style={{ display: "contents" }}
      onPointerMove={(e) => {
        if (scene.hidden.has("hints") || e.buttons) return;
        const rect = (e.target as Element)
          .closest("button")
          ?.getBoundingClientRect();
        if (rect?.width) setHover((e.clientX - rect.left) / rect.width);
      }}
      onPointerLeave={() => setHover(undefined)}
    >
      <Button
        data-gantt-create="slot"
        aria-label={words.create + (track ? " · " + track.title : "")}
        {...drag.pointerProps}
        onPress={(event) => {
          if (
            event.pointerType === "keyboard" ||
            event.pointerType === "virtual"
          )
            open(0, 0);
        }}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block",
          padding: 0,
          minHeight: 0,
          minWidth: 0,
          background: "transparent",
          border: 0,
          cursor: "crosshair",
        }}
      >
        {hint ? (
          <span
            style={{
              position: "absolute",
              left: hint[0] * 100 + "%",
              width: hint[1] * 100 + "%",
              top: "30%",
              bottom: "30%",
              background: "var(--accent-subtle)",
            }}
          />
        ) : hover !== undefined && !scene.hidden.has("hints") ? (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              left: hover * 100 + "%",
              top: "25%",
              bottom: "25%",
              borderInlineStart: "2px dashed var(--accent)",
              pointerEvents: "none",
            }}
          />
        ) : null}
      </Button>
    </span>
  );
}
