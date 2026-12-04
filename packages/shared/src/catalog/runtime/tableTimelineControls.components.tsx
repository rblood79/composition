import { useState } from "react";
import { Button } from "react-aria-components/Button";
import { Modal } from "react-aria-components/Modal";
import { Dialog } from "react-aria-components/Dialog";
import { Heading } from "react-aria-components/Heading";
import { Form } from "react-aria-components/Form";
import { TextField, Input } from "react-aria-components/TextField";
import { NumberField } from "react-aria-components/NumberField";
import { useCatalogLocalized } from "./localizedStrings";
import { GanttColorGrid } from "./ganttColorGrid.components";
import { GanttTaskDates } from "./ganttTaskDates.components";
import {
  DIALOG_ACCENT,
  DIALOG_FIELD,
  DIALOG_INPUT,
  DIALOG_NEGATIVE,
  DIALOG_SECONDARY,
  DialogActions,
  DialogFieldLabel,
  DialogPicker,
} from "./dialogParts.components";
import {
  ganttPeriod,
  shiftTimelineWall,
  timelineDayText,
} from "./tableTimelineDates";
import {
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
  creating = false,
  remove,
  resources,
  access,
  save,
  close,
}: {
  initial: GanttDraft;
  creating?: boolean;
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
            {...DIALOG_FIELD}
            value={draft.title}
            isReadOnly={!access.title}
            onChange={(title) => set({ ...draft, title })}
          >
            <DialogFieldLabel>{text.title}</DialogFieldLabel>
            <Input {...DIALOG_INPUT} />
          </TextField>
          <GanttTaskDates
            initial={initial}
            draft={draft}
            access={access}
            creating={creating}
            onChange={(start, end) => set({ ...draft, start, end })}
          />
          {access.resource && resources?.length ? (
            <DialogPicker
              label={text.resource}
              value={draft.resource ?? null}
              options={resources.map((resource) => ({
                id: resource.key,
                label: resource.label,
              }))}
              onChange={(resource) => set({ ...draft, resource })}
            />
          ) : null}
          {access.color && (
            <GanttColorGrid
              originalColor={initial.color}
              value={draft.color}
              onChange={(color) => set({ ...draft, color })}
            />
          )}
          <NumberField
            {...DIALOG_FIELD}
            value={draft.progress}
            minValue={0}
            maxValue={100}
            isReadOnly={!access.progress}
            onChange={(progress) => set({ ...draft, progress })}
          >
            <DialogFieldLabel>{text.progress}</DialogFieldLabel>
            <Input {...DIALOG_INPUT} />
          </NumberField>
          {failed && <p>{text.failed}</p>}
          <DialogActions>
            {remove && (
              <Button
                {...DIALOG_NEGATIVE}
                onPress={() => (remove() ? close() : report(true))}
              >
                {text.remove}
              </Button>
            )}
            <Button {...DIALOG_SECONDARY} onPress={close}>
              {text.close}
            </Button>
            {editable && (
              <Button {...DIALOG_ACCENT} type="submit">
                {text.save}
              </Button>
            )}
          </DialogActions>
        </Form>
      </Dialog>
    </Modal>
  );
}
