import { Select, SelectValue } from "react-aria-components/Select";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { useState } from "react";
import { parseDate, parseDateTime } from "@internationalized/date";
import { Button } from "react-aria-components/Button";
import { Modal } from "react-aria-components/Modal";
import { Dialog } from "react-aria-components/Dialog";
import { Heading } from "react-aria-components/Heading";
import { Form } from "react-aria-components/Form";
import { TextField, Input } from "react-aria-components/TextField";
import { NumberField } from "react-aria-components/NumberField";
import { Label } from "react-aria-components/Label";
import { Popover } from "react-aria-components/Popover";
import { useCatalogLocalized } from "./localizedStrings";
import { GanttColorGrid } from "./ganttColorGrid.components";
import { ScheduleDateField } from "./scheduleDateField.components";
import {
  ganttPeriod,
  shiftTimelineWall,
  timelineDayText,
} from "./tableTimelineDates";
import {
  GANTT_FEATURES,
  TABLE_TIMELINE_SCALES,
  tableTimelineZoomStep,
  type TableTimelineState,
} from "./tableState";
import type {
  GanttDraft,
  GanttScene,
  ganttAccess,
} from "./tableTimelineEditing";

export { ganttWords } from "../document/ganttLabels";
import { ganttWords } from "../document/ganttLabels";

export function changeGanttView(
  scene: GanttScene,
  id: React.Key,
  change: (state: TableTimelineState) => void,
) {
  const { view, duration, firstDay, todayDate, navigationDate } = scene;
  if (id === "reset") {
    change({
      ...view,
      hidden: [],
      barLabel: "inside",
      timelineLines: "vertical",
    });
    return;
  }
  if (id === "inside" || id === "outside" || id === "auto") {
    change({
      ...view,
      barLabel: id,
      hidden: view.hidden?.filter((item) => item !== "labels"),
    });
    return;
  }
  if (id === "vertical" || id === "both" || id === "none") {
    change({
      ...view,
      timelineLines: id,
      hidden: view.hidden?.filter((item) => item !== "grid"),
    });
    return;
  }
  const feature = GANTT_FEATURES.find((key) => id === "toggle-" + key);
  if (feature) {
    const hidden = new Set(view.hidden);
    if (hidden.has(feature)) hidden.delete(feature);
    else hidden.add(feature);
    change({ ...view, hidden: [...hidden] });
    return;
  }
  if (id === "plus" || id === "minus") {
    const zoom = tableTimelineZoomStep(view.zoom, id === "plus" ? 1 : -1);
    change({
      ...view,
      zoom,
      offset: (view.offset ?? 0) + (duration * (1 / view.zoom - 1 / zoom)) / 2,
    });
  } else {
    const scale = TABLE_TIMELINE_SCALES.find((s) => s === id) ?? view.scale;
    let anchor = Date.parse(id === "today" ? todayDate : navigationDate);
    if (id === "prev" || id === "next")
      anchor = shiftTimelineWall(anchor, scale, id === "prev" ? -1 : 1);
    const period = ganttPeriod(scale, anchor, firstDay);
    change({
      ...view,
      offset: 0,
      scale,
      anchor: timelineDayText(anchor),
      start: timelineDayText(period.start),
      end: timelineDayText(period.end),
      zoom: view.zoom,
    });
  }
}
export function GanttTaskDialog({
  initial,
  remove,
  resources,
  access,
  save,
  close,
}: {
  initial: GanttDraft;
  remove?: () => boolean;
  resources?: readonly { key: string; label: string }[];
  access: ReturnType<typeof ganttAccess>;
  save: (value: GanttDraft) => boolean;
  close: () => void;
}) {
  const text = useCatalogLocalized(ganttWords);
  const [draft, set] = useState(initial),
    [failed, report] = useState(false);
  const editable = Object.values(access).some(Boolean);
  return (
    <Modal
      isOpen
      isDismissable
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog data-gantt-task-dialog="" aria-label={initial.title}>
        <Heading slot="title">{editable ? text.edit : initial.title}</Heading>
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            if (save(draft)) close();
            else report(true);
          }}
        >
          <TextField
            value={draft.title}
            isReadOnly={!access.title}
            onChange={(title) => set({ ...draft, title })}
          >
            <Label>{text.title}</Label>
            <Input />
          </TextField>
          {(["start", "end"] as const).map((key) => {
            const day = (draft[key] || draft.start).length === 10;
            const value = draft[key]
              ? day
                ? parseDate(draft[key])
                : parseDateTime(draft[key])
              : null;
            return (
              <ScheduleDateField
                key={key}
                label={text[key]}
                value={value}
                isRequired={key === "start"}
                day={day}
                isReadOnly={!access[key]}
                onChange={(v) => set({ ...draft, [key]: v })}
              />
            );
          })}
          {access.resource && resources?.length ? (
            <Select
              value={draft.resource ?? null}
              onChange={(key) => {
                if (typeof key === "string") set({ ...draft, resource: key });
              }}
            >
              <Label>{text.resource}</Label>
              <Button>
                <SelectValue />
              </Button>
              <Popover>
                <ListBox>
                  {resources.map((resource) => (
                    <ListBoxItem key={resource.key} id={resource.key}>
                      {resource.label}
                    </ListBoxItem>
                  ))}
                </ListBox>
              </Popover>
            </Select>
          ) : null}
          {access.color && (
            <GanttColorGrid
              originalColor={initial.color}
              value={draft.color}
              onChange={(color) => set({ ...draft, color })}
            />
          )}
          <NumberField
            value={draft.progress}
            minValue={0}
            maxValue={100}
            isReadOnly={!access.progress}
            onChange={(progress) => set({ ...draft, progress })}
          >
            <Label>{text.progress}</Label>
            <Input />
          </NumberField>
          {failed && <p>{text.failed}</p>}
          {editable && <Button type="submit">{text.save}</Button>}
          {remove && (
            <Button onPress={() => (remove() ? close() : report(true))}>
              {text.remove}
            </Button>
          )}
          <Button onPress={close}>{text.close}</Button>
        </Form>
      </Dialog>
    </Modal>
  );
}
