import { useState } from "react";
import { parseDate, parseDateTime } from "@internationalized/date";
import { Button } from "react-aria-components/Button";
import { Dialog } from "react-aria-components/Dialog";
import { Form } from "react-aria-components/Form";
import { Input, TextField } from "react-aria-components/TextField";
import { Modal } from "react-aria-components/Modal";
import { Heading } from "react-aria-components/Heading";
import { useCatalogLocalized } from "./localizedStrings";
import {
  DIALOG_ACCENT,
  DIALOG_FIELD,
  DIALOG_INPUT,
  DIALOG_NEGATIVE,
  DIALOG_SECONDARY,
  DialogActions,
  DialogCheckbox,
  DialogFieldLabel,
} from "./dialogParts.components";
import { ScheduleDateField } from "./scheduleDateField.components";
import type { ScheduleDraft, ScheduleTarget } from "./scheduleEditing";

const words = {
  en: {
    create: "Create event",
    edit: "Edit event",
    title: "Title",
    start: "Start",
    end: "End (exclusive)",
    allDay: "All day",
    save: "Save",
    remove: "Delete",
    resource: "Resource",
    close: "Close",
    error:
      "Could not save the event. Check the period and the writable fields.",
  },
  ko: {
    create: "일정 만들기",
    edit: "일정 편집",
    title: "제목",
    start: "시작",
    end: "끝 (미포함)",
    allDay: "종일",
    save: "저장",
    remove: "삭제",
    resource: "자원",
    close: "닫기",
    error: "일정을 저장할 수 없습니다. 기간과 필드의 편집 권한을 확인하세요.",
  },
};

function fieldValue(text: string, day: boolean) {
  return text
    ? day
      ? parseDate(text.slice(0, 10))
      : parseDateTime(text.length === 10 ? text + "T00:00" : text)
    : null;
}
export function ScheduleEditDialog({
  target,
  writable,
  titleWritable,
  hasEnd,
  resourceWritable,
  remove,
  save,
  close,
}: {
  target: ScheduleTarget;
  writable: boolean;
  titleWritable: boolean;
  hasEnd: boolean;
  resourceWritable?: boolean;
  remove?: () => boolean;
  save: (draft: ScheduleDraft) => boolean;
  close: () => void;
}) {
  const text = useCatalogLocalized(words);
  const [draft, setDraft] = useState(target.draft);
  const [error, setError] = useState(false);
  return (
    <Modal
      isOpen
      isDismissable
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog aria-label={target.row?.label || text.create}>
        <Heading slot="title">
          {target.row ? (writable ? text.edit : target.row.label) : text.create}
        </Heading>
        <Form
          onSubmit={(event) => {
            event.preventDefault();
            if (writable && save(draft)) close();
            else setError(true);
          }}
        >
          <TextField
            {...DIALOG_FIELD}
            value={draft.label}
            onChange={(label) => setDraft({ ...draft, label })}
            isReadOnly={!writable || !titleWritable}
            autoFocus={writable && titleWritable}
          >
            <DialogFieldLabel>{text.title}</DialogFieldLabel>
            <Input {...DIALOG_INPUT} />
          </TextField>
          {resourceWritable !== undefined && (
            <TextField
              {...DIALOG_FIELD}
              value={String(draft.resource ?? "")}
              isReadOnly={!writable || !resourceWritable}
              onChange={(resource) => setDraft({ ...draft, resource })}
            >
              <DialogFieldLabel>{text.resource}</DialogFieldLabel>
              <Input {...DIALOG_INPUT} />
            </TextField>
          )}
          <DialogCheckbox
            isSelected={draft.allDay}
            isDisabled={!writable}
            onChange={(allDay) => {
              const convert = (v: string) =>
                fieldValue(v, allDay)?.toString() ?? "";
              const start = convert(draft.start);
              let end = convert(draft.end);
              if (allDay && start && end <= start)
                end = parseDate(start).add({ days: 1 }).toString();
              setDraft({ ...draft, allDay, start, end });
            }}
          >
            {text.allDay}
          </DialogCheckbox>
          {(["start", "end"] as const)
            .filter((key) => key === "start" || hasEnd)
            .map((key) => (
              <ScheduleDateField
                key={key + draft.allDay}
                label={text[key]}
                isRequired
                isReadOnly={!writable}
                day={draft.allDay}
                value={fieldValue(draft[key], draft.allDay)}
                onChange={(value) => setDraft({ ...draft, [key]: value })}
              />
            ))}
          {error && <p role="alert">{text.error}</p>}
          <DialogActions>
            {writable && remove && (
              <Button
                {...DIALOG_NEGATIVE}
                type="button"
                onPress={() => {
                  if (remove()) close();
                  else setError(true);
                }}
              >
                {text.remove}
              </Button>
            )}
            <Button {...DIALOG_SECONDARY} type="button" onPress={close}>
              {text.close}
            </Button>
            {writable && (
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
