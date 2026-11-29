import { useState } from "react";
import {
  parseDate,
  parseDateTime,
  type CalendarDate,
  type CalendarDateTime,
} from "@internationalized/date";
import { Button } from "react-aria-components/Button";
import { Modal } from "react-aria-components/Modal";
import { Dialog } from "react-aria-components/Dialog";
import { Heading } from "react-aria-components/Heading";
import { Form } from "react-aria-components/Form";
import { TextField, Input } from "react-aria-components/TextField";
import {
  DateField,
  DateInput,
  DateSegment,
} from "react-aria-components/DateField";
import { NumberField } from "react-aria-components/NumberField";
import { Label } from "react-aria-components/Label";
import { Menu, MenuItem, MenuTrigger } from "react-aria-components/Menu";
import { Popover } from "react-aria-components/Popover";
import { useCatalogLocalized } from "./localizedStrings";
import { shiftTimelineWall } from "./tableTimelineDates";
import type { TableTimelineState } from "./tableState";
import type { GanttDraft, ganttAccess } from "./tableTimelineEditing";

export const ganttWords = {
  en: {
    settings: "Time axis",
    day: "Day",
    week: "Week",
    month: "Month",
    quarter: "Quarter",
    year: "Year",
    plus: "Zoom in",
    minus: "Zoom out",
    prev: "Previous period",
    next: "Next period",
    edit: "Edit task",
    title: "Task",
    start: "Start",
    end: "End (exclusive)",
    progress: "Progress (%)",
    save: "Save",
    close: "Close",
    cancelled: "Cancelled",
    failed:
      "Could not save the task. Check the period and the writable fields.",
  },
  ko: {
    settings: "시간축",
    day: "일",
    week: "주",
    month: "월",
    quarter: "분기",
    year: "년",
    plus: "확대",
    minus: "축소",
    prev: "이전 기간",
    next: "다음 기간",
    edit: "작업 편집",
    title: "작업",
    start: "시작",
    end: "끝 (미포함)",
    progress: "진행률 (%)",
    save: "저장",
    close: "닫기",
    cancelled: "취소됨",
    failed: "작업을 저장할 수 없습니다. 기간과 필드의 편집 권한을 확인하세요.",
  },
};

export function TimelineMenu({
  view,
  change,
}: {
  view: TableTimelineState;
  change: (state: TableTimelineState) => void;
}) {
  const text = useCatalogLocalized(ganttWords);
  const scales = ["day", "week", "month", "quarter", "year"] as const;
  function select(id: React.Key) {
    if (id === "plus" || id === "minus")
      change({
        ...view,
        zoom: Math.max(
          0.5,
          Math.min(3, view.zoom + (id === "plus" ? 0.25 : -0.25)),
        ),
      });
    else if (id === "prev" || id === "next") {
      const offset = id === "prev" ? -1 : 1;
      const move = (date: string) =>
        new Date(shiftTimelineWall(Date.parse(date), view.scale, offset))
          .toISOString()
          .slice(0, 10);
      change({ ...view, start: move(view.start), end: move(view.end) });
    } else if (scales.some((scale) => scale === id))
      change({ ...view, scale: id as TableTimelineState["scale"] });
  }
  return (
    <MenuTrigger>
      <Button
        aria-label={text.settings}
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          zIndex: 1,
          minWidth: 18,
          minHeight: 14,
          width: 18,
          height: 14,
          padding: 0,
          lineHeight: 1,
        }}
      >
        ⋯
      </Button>
      <Popover>
        <Menu aria-label={text.settings} onAction={select}>
          {([...scales, "plus", "minus", "prev", "next"] as const).map((id) => (
            <MenuItem key={id} id={id}>
              {text[id]}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

export function GanttTaskDialog({
  initial,
  access,
  save,
  close,
}: {
  initial: GanttDraft;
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
      <Dialog aria-label={initial.title}>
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
              <DateField<CalendarDate | CalendarDateTime>
                key={key}
                value={value}
                isRequired={key === "start"}
                granularity={day ? "day" : "minute"}
                isReadOnly={!access[key]}
                onChange={(v) => set({ ...draft, [key]: v?.toString() ?? "" })}
              >
                <Label>{text[key]}</Label>
                <DateInput>
                  {(segment) => <DateSegment segment={segment} />}
                </DateInput>
              </DateField>
            );
          })}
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
          <Button onPress={close}>{text.close}</Button>
        </Form>
      </Dialog>
    </Modal>
  );
}
