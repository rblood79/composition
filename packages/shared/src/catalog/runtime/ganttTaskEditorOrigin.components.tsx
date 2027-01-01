import { useEffect, useState, type ReactElement, type FormEvent } from "react";
import {
  parseDate,
  parseDateTime,
  toCalendarDate,
  toCalendarDateTime,
  type CalendarDate,
  type CalendarDateTime,
} from "@internationalized/date";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import { GANTT_EDITOR_TEMPLATE } from "../document/dialogIdentity";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import {
  withRuntime,
  type CatalogDomContext,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import {
  ganttDialogTarget,
  forgetGanttDialog,
  type GanttDialogTarget,
} from "./ganttDialogStore";
import { useGanttDialogChoices } from "./ganttDialogChoices";
import {
  catalogDialogActions,
  openScheduleDialog,
  patchCatalogElement as patch,
} from "./patchCatalogElement";
import { useGanttScene } from "./useGanttScene";
import { useCatalogLocalized } from "./localizedStrings";
import {
  scheduleRefusalText,
  scheduleRefusalWords,
} from "./scheduleWriteRules";
import { ganttTableOf } from "./ganttDialogSurface";
import {
  scheduleAllDayTexts,
  scheduleDraftAllDay,
  schedulePeriodEnd,
  scheduleStoredEnd,
} from "./scheduleDraftDates";
import {
  ganttDraft,
  ganttAccess,
  ganttBinding,
  ganttColorWritable,
  createGanttSchedule,
  deleteGanttSchedule,
  saveGanttTask,
  type GanttScene,
} from "./tableTimelineEditing";

type EditorProps = {
  root: CatalogCompositionRoot;
  node: CatalogConsumerNode;
  runtime: CatalogDomRuntime;
  draw: (context: CatalogDomContext) => ReactElement | null;
};
export default function GanttTaskEditorOrigin(props: EditorProps) {
  const { root, node, runtime } = props;
  // (ADR-334 — the editor is the Gantt root's part: its Table is the timeline sibling.)
  const ganttOwner = ganttTableOf(root, node) ?? node.parentId!;
  const scene = useGanttScene(root, ganttOwner, runtime);
  const current = ganttDialogTarget(runtime, node.id);
  const bar =
    current?.kind === "edit" ? scene?.bars.get(current.key) : undefined;
  const lost =
    current &&
    (current.kind === "edit"
      ? !bar ||
        bar.kind === "summary" ||
        bar.task.storeKey !== current.initial.storeKey
      : !scene?.trackOf.has(current.key));
  useEffect(() => {
    if (lost) {
      forgetGanttDialog(runtime, node.id);
      runtime.setRuntimeProps?.(node.id, { isOpen: false });
    }
  }, [lost, runtime, node.id]);
  if (!scene || lost) return null;
  if (current)
    return (
      <Editor
        key={current.key}
        {...props}
        owner={ganttOwner}
        scene={scene}
        target={current}
      />
    );
  const sample = scene.bars.get(String(node.props.catalogDialogTarget));
  if (!sample || sample.kind === "summary") return null;
  const initial = ganttDraft(sample.task, scene.zone);
  return initial ? (
    <Editor
      key={sample.key}
      {...props}
      owner={ganttOwner}
      scene={scene}
      target={{
        kind: "edit",
        key: sample.key,
        initial,
        bar: sample,
        binding: ganttBinding(root, ganttOwner, runtime),
      }}
    />
  ) : null;
}

const parseWall = (text: string) =>
  text.length === 10 ? parseDate(text) : parseDateTime(text);
type Wall = CalendarDate | CalendarDateTime;
function endpoint(value: Wall, day: boolean) {
  return day &&
    (!("hour" in value) ||
      !(value.hour || value.minute || value.second || value.millisecond))
    ? toCalendarDate(value).toString()
    : value.toString();
}

function Editor({
  root,
  runtime,
  node,
  draw,
  owner,
  scene,
  target,
}: EditorProps & {
  /** The Gantt's Table (`GanttTaskEditorOrigin`'s `ganttOwner`). */
  owner: string;
  scene: GanttScene;
  target: GanttDialogTarget;
}) {
  const { partName, options, colors, words, ownsPicker, colorLabel } =
    useGanttDialogChoices(root, `${GANTT_EDITOR_TEMPLATE}__`);
  // 사용자가 편집하는 동안 원래 행과 binding을 고정한다.
  const [opened] = useState(target);
  const { initial } = opened;
  const [draft, set] = useState(initial);
  // (Why it was not saved, or "" — the form's own words.)
  const [failed, report] = useState<string>();
  const refusals = useCatalogLocalized(scheduleRefusalWords);
  const binding = ganttBinding(root, owner, runtime);
  const bar = scene.bars.get(opened.key);
  const creating = opened.kind === "create";
  const access = creating
    ? {
        color: ganttColorWritable(binding),
        resource: false,
        title: !binding || binding.writable(binding.roles?.title),
        start: true,
        end: !binding || !!binding.roles?.end,
        progress: !binding || binding.writable(binding.roles?.progress),
      }
    : bar
      ? ganttAccess(binding, scene, bar)
      : undefined;
  const [range, setRange] = useState(
    !!initial.end &&
      !!access &&
      (access.end || !access.start) &&
      (initial.start !== initial.end ||
        initial.instants?.start !== initial.instants?.end),
  );
  const close = () => {
    forgetGanttDialog(runtime, node.id);
    runtime.setRuntimeProps?.(node.id, { isOpen: false });
  };
  if (!access) return null;
  const editable = Object.values(access).some(Boolean);
  // (A resource's track is named by what shows it — its key is what a save writes.)
  const resources = [
    ...new Map(
      [...scene.trackOf.values()].flatMap((t) =>
        t.events && t.resource && !t.readOnly
          ? [[t.resource, t.title] as const]
          : [],
      ),
    ),
  ].map(([key, label]) => ({ key, label }));
  // (사용자 결정 5 — all-day is the draft's: the Switch turns its texts into dates or times.)
  const dayRange = scheduleDraftAllDay(draft.start, draft.end || undefined);
  const dates = (start: string, end: string) => set({ ...draft, start, end });
  // (A picker's value at the draft's granularity.)
  const wallOf = (text: string) =>
    dayRange
      ? toCalendarDate(parseWall(text))
      : toCalendarDateTime(parseWall(text));
  const context: CatalogDomContext = {
    runtime,
    fieldOf: (part) => {
      switch (partName(part)) {
        case "title":
          return {
            value: draft.title,
            isReadOnly: !access.title,
            onChange: (value) => set({ ...draft, title: String(value) }),
          };
        case "progress":
          return {
            value: draft.progress,
            isReadOnly: !access.progress,
            onChange: (value) => set({ ...draft, progress: Number(value) }),
          };
        case "allDay":
          return {
            value: dayRange,
            isDisabled: !access.start || (range && !access.end),
            onChange: (value) => {
              const next = scheduleAllDayTexts(draft.start, draft.end, !!value);
              dates(next.start, next.end);
            },
          };
        case "date":
          return {
            granularity: dayRange ? "day" : "minute",
            value: draft.start ? parseWall(draft.start) : null,
            isReadOnly: !access.start,
            onChange: (value) => {
              const from = String(value ?? "");
              dates(from, draft.end || creating ? from : "");
            },
          };
        case "start":
          return {
            granularity: dayRange ? "day" : "minute",
            value: draft.start ? wallOf(draft.start) : null,
            isReadOnly: !access.start || !access.end,
            onChange: (value) =>
              dates(value ? endpoint(value as Wall, dayRange) : "", draft.end),
          };
        case "end": {
          const shown = schedulePeriodEnd(draft.end, dayRange);
          return {
            granularity: dayRange ? "day" : "minute",
            value: shown ? wallOf(shown) : null,
            // (RAC marks an end before the start invalid — the form does not submit.)
            minValue: draft.start ? wallOf(draft.start) : null,
            isReadOnly: !access.start || !access.end,
            onChange: (value) =>
              dates(
                draft.start,
                value
                  ? scheduleStoredEnd(
                      endpoint(value as Wall, dayRange),
                      dayRange,
                    )
                  : "",
              ),
          };
        }
      }
    },
    controlPart: (part, el) => {
      switch (partName(part)) {
        case "form":
          return withRuntime(el, {
            onSubmit: (event) => {
              (event as FormEvent).preventDefault();
              let why = "";
              const ok = (creating ? createGanttSchedule : saveGanttTask)(
                root,
                owner,
                runtime,
                opened.key,
                opened.binding,
                initial,
                draft,
                (refusal) => {
                  why = scheduleRefusalText(refusals, refusal);
                },
              );
              if (ok) {
                announce(
                  creating
                    ? draft.title
                    : [draft.title, draft.start, draft.end]
                        .filter(Boolean)
                        .join(", "),
                );
                close();
              } else {
                report(why);
                announce(why || words.failed);
              }
            },
          });
        case "dialog":
          return patch(el, { "aria-label": initial.title });
        case "date":
          return range ? null : el;
        case "start":
        case "end":
          return range ? el : null;
        case "add-end":
          return !range && access.end
            ? withRuntime(patch(el, { isDisabled: !draft.start }), {
                onPress: () => {
                  const start = parseWall(draft.start);
                  dates(
                    draft.start,
                    (dayRange
                      ? start.add({ days: 1 })
                      : toCalendarDateTime(start).add({ hours: 1 })
                    ).toString(),
                  );
                  setRange(true);
                },
              })
            : null;
        case "remove-end":
          return range && access.end && !creating
            ? withRuntime(el, {
                onPress: () => {
                  dates(draft.start, "");
                  setRange(false);
                },
              })
            : null;
        case "actions":
          return catalogDialogActions(part, el);
        case "color-label":
          return access.color
            ? patch(el, {
                children: [
                  String(part.props.children ?? words.color),
                  colorLabel(draft.color),
                ].join(" "),
              })
            : null;
        case "color":
          return access.color
            ? colors(
                part,
                el,
                draft.color,
                (color) => set({ ...draft, color }),
                initial.color,
              )
            : null;
        case "resource":
          return access.resource && resources.length
            ? patch(el, {
                value: draft.resource ?? null,
                onChange: (key: string) => set({ ...draft, resource: key }),
              })
            : null;
        case "delete":
          return !creating &&
            access.start &&
            opened.bar &&
            !opened.bar.task.series
            ? withRuntime(el, {
                onPress: () => {
                  if (
                    deleteGanttSchedule(
                      root,
                      owner,
                      runtime,
                      opened.bar!,
                      opened.binding,
                    )
                  )
                    close();
                  else report("");
                },
              })
            : null;
        case "close":
          return withRuntime(el, { onPress: close });
        case "save":
          return editable ? el : null;
        case "error":
          return failed === undefined
            ? null
            : failed
              ? patch(el, { children: failed })
              : el;
      }
      if (
        part.ruleId === "ListBox" &&
        resources.length &&
        ownsPicker(part, "resource")
      )
        return options(part, el, resources);
    },
  };
  const modal = draw(context);
  return modal && openScheduleDialog(modal, close);
}
