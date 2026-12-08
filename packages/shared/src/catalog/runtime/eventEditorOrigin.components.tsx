import {
  catalogDialogActions,
  openScheduleDialog,
  patchCatalogElement as patch,
} from "./patchCatalogElement";
import { useState, type FormEvent } from "react";
import { parseDate, parseDateTime } from "@internationalized/date";
import {
  scheduleAllDayTexts,
  schedulePeriodEnd,
  scheduleStoredEnd,
} from "./scheduleDraftDates";
import { catalogOwnedPartName } from "../document/originFork";
import { EVENT_EDITOR_TEMPLATE } from "../document/dialogIdentity";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { DelegatedDomInput } from "./delegatedDom.runtime";
import { withRuntime, type CatalogDomContext } from "./domBinding.runtime";
import type { ScheduleDraft, ScheduleTarget } from "./scheduleEditing";

function dateValue(text: string, day: boolean) {
  return !text
    ? null
    : day
      ? parseDate(text.slice(0, 10))
      : parseDateTime(text.length === 10 ? text + "T00:00" : text);
}

interface Props {
  input: DelegatedDomInput;
  surface: CatalogConsumerNode;
  target: ScheduleTarget;
  writable: boolean;
  titleWritable: boolean;
  hasEnd: boolean;
  resourceWritable?: boolean;
  remove?: () => boolean;
  save: (draft: ScheduleDraft) => boolean;
  close: () => void;
}

export function EventEditorOrigin({
  input,
  surface,
  target,
  writable,
  titleWritable,
  hasEnd,
  resourceWritable,
  remove,
  save,
  close,
}: Props) {
  const [draft, setDraft] = useState(target.draft);
  const [invalid, report] = useState(false);
  function name(part: CatalogConsumerNode) {
    return catalogOwnedPartName(
      input.root.runtime.graph,
      part.sourceId,
      `${EVENT_EDITOR_TEMPLATE}__`,
    );
  }
  const context: CatalogDomContext = {
    fieldOf(part) {
      const key = name(part);
      if (key === "title" || key === "resource") {
        const title = key === "title";
        return {
          value: title ? draft.label : String(draft.resource ?? ""),
          autoFocus: title && writable && titleWritable,
          isReadOnly: !writable || !(title ? titleWritable : resourceWritable),
          onChange: (value) =>
            setDraft({
              ...draft,
              [title ? "label" : "resource"]: String(value),
            }),
        };
      }
      if (key === "allDay")
        return {
          value: draft.allDay,
          isDisabled: !writable,
          onChange: (value) => {
            const allDay = !!value;
            setDraft({
              ...draft,
              allDay,
              ...scheduleAllDayTexts(draft.start, draft.end, allDay),
            });
          },
        };
      if (key === "date")
        return {
          value: dateValue(draft.start, draft.allDay),
          granularity: draft.allDay ? "day" : "minute",
          isReadOnly: !writable,
          onChange: (next) => setDraft({ ...draft, start: String(next ?? "") }),
        };
      if (key === "period")
        return {
          value:
            draft.start && draft.end
              ? {
                  start: dateValue(draft.start, draft.allDay),
                  end: dateValue(
                    schedulePeriodEnd(draft.end, draft.allDay),
                    draft.allDay,
                  ),
                }
              : null,
          granularity: draft.allDay ? "day" : "minute",
          isReadOnly: !writable,
          onChange: (next) => {
            const range = next as { start: unknown; end: unknown } | null;
            if (!range) return setDraft({ ...draft, start: "", end: "" });
            // (An end not moved keeps its text — the save then keeps the row's latest end, as
            //  another editor may have moved it; the same for the start.)
            const shown = (text: string, end: boolean) =>
              String(
                dateValue(
                  end ? schedulePeriodEnd(text, draft.allDay) : text,
                  draft.allDay,
                ),
              );
            const start = String(range.start),
              end = String(range.end);
            setDraft({
              ...draft,
              start: start === shown(draft.start, false) ? draft.start : start,
              end:
                end === shown(draft.end, true)
                  ? draft.end
                  : scheduleStoredEnd(end, draft.allDay),
            });
          },
        };
    },
    controlPart(part, el) {
      if (part.id === surface.id) return openScheduleDialog(el, close);
      switch (name(part)) {
        case "body":
          return target.row
            ? patch(el, { "aria-label": part.ariaLabel || target.row.label })
            : el;
        case "heading":
          return target.row ? null : el;
        case "edit-heading":
          return !target.row
            ? null
            : writable
              ? el
              : patch(el, { children: target.row.label });
        case "form":
          return withRuntime(el, {
            onSubmit: (event) => {
              (event as FormEvent).preventDefault();
              if (writable && save(draft)) close();
              else if (writable) report(true);
            },
          });
        case "resource":
          return resourceWritable === undefined ? null : el;
        // (One date without an end role, else the period — 사용자 결정 5.)
        case "date":
          return hasEnd ? null : el;
        case "period":
          return hasEnd ? el : null;
        case "error":
          return invalid ? patch(el, { role: "alert" }) : null;
        case "actions":
          return catalogDialogActions(part, el);
        case "close":
          return withRuntime(el, { onPress: close });
        case "save":
          return writable ? el : null;
        case "remove":
          return writable && remove
            ? withRuntime(el, {
                onPress: () => {
                  if (remove()) close();
                  else report(true);
                },
              })
            : null;
      }
    },
  };
  return input.renderChild(surface.id, context);
}
