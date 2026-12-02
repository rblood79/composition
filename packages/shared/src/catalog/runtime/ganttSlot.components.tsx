import { cloneElement, useState, type ReactElement } from "react";
import { Button } from "react-aria-components/Button";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import {
  createGanttSchedule,
  ganttBinding,
  ganttColorWritable,
  ganttSlot,
  type GanttDraft,
  type GanttScene,
} from "./tableTimelineEditing";
import {
  ganttWords,
  GanttTaskDialog,
} from "./tableTimelineControls.components";
import { useCatalogLocalized } from "./localizedStrings";
import { withRuntime, type CatalogDomRuntime } from "./domBinding.runtime";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { useScheduleDrag } from "./scheduleDrag";

export function GanttSlot({
  root,
  owner,
  runtime,
  scene,
  part,
  trigger,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
  scene: GanttScene;
} & (
  { part: string; trigger?: never } | { part?: never; trigger: ReactElement }
)) {
  const words = useCatalogLocalized(ganttWords);
  const track = part === undefined ? undefined : scene.trackOf.get(part);
  const binding = ganttBinding(root, owner, runtime);
  const [form, setForm] = useState<{
    draft: GanttDraft;
    binding: typeof binding;
  }>();
  const [hover, setHover] = useState<number>();
  const [hint, setHint] = useState<[number, number]>();
  const accepts = (row: NonNullable<typeof track>) =>
    scene.scheduleMode !== "single" ||
    !(row.events ?? [row]).some((event) => event.start);
  const authoredTracks =
    !binding && part === undefined
      ? [...scene.trackOf.values()].filter(
          (row) => !row.summary && !row.readOnly && accepts(row),
        )
      : [];
  const title =
    track && !track.events && !track.start ? track.title : words.create;
  const open = (a: number, b: number) =>
    setForm({
      draft: {
        ...ganttSlot(scene, a, b, title),
        progress:
          track && !track.events && !track.start
            ? Number(track.progress) || 0
            : 0,
        color: track && !track.events && !track.start ? track.color : undefined,
        storeKey: track?.storeKey,
        resource: authoredTracks[0]?.key,
      },
      binding,
    });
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
    (part === undefined
      ? !!binding || authoredTracks.length > 0
      : !!track &&
        accepts(track) &&
        !track.readOnly &&
        !track.summary &&
        (!binding || track.events || !track.start));
  if (!enabled) return null;
  return (
    <>
      {trigger ? (
        withRuntime(
          cloneElement(trigger, { "data-gantt-create": "task" } as Record<
            string,
            unknown
          >),
          { onPress: () => open(0, 0) },
        )
      ) : (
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
      )}
      {form && (
        <GanttTaskDialog
          creating
          initial={form.draft}
          resources={authoredTracks.map((row) => ({
            key: row.key,
            label: row.title,
          }))}
          access={{
            color: ganttColorWritable(binding),
            resource: authoredTracks.length > 0,
            title: !binding || binding.writable(binding.roles?.title),
            start: true,
            end: !binding || !!binding.roles?.end,
            progress: !binding || binding.writable(binding.roles?.progress),
          }}
          close={() => setForm(undefined)}
          save={(draft) => {
            const ok = createGanttSchedule(
              root,
              owner,
              runtime,
              part ?? (!binding ? draft.resource : undefined),
              form.binding,
              form.draft,
              draft,
            );
            if (ok) announce(draft.title);
            return ok;
          }}
        />
      )}
    </>
  );
}
