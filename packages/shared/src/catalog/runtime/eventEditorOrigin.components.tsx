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
import type {
  ScheduleDraft,
  ScheduleResourceNames,
  ScheduleTarget,
} from "./scheduleEditing";
import { useCatalogLocalized } from "./localizedStrings";
import {
  scheduleRefusalText,
  scheduleRefusalWords,
  type ScheduleRefusal,
} from "./scheduleWriteRules";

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
  resources: ScheduleResourceNames;
  remove?: () => boolean;
  save: (
    draft: ScheduleDraft,
    onRefused: (refusal: ScheduleRefusal) => void,
  ) => boolean;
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
  resources,
  remove,
  save,
  close,
}: Props) {
  const [draft, setDraft] = useState(target.draft);
  // (The field shows the resource's name; a save writes the value it names — its key.)
  const [resourceText, setResourceText] = useState(() =>
    resources.nameOf(target.draft.resource),
  );
  // (Why it was not saved: a field's rule, or `true` — the form's own words.)
  const [invalid, report] = useState<ScheduleRefusal | boolean>(false);
  const refusals = useCatalogLocalized(scheduleRefusalWords);
  function name(part: CatalogConsumerNode) {
    return catalogOwnedPartName(
      input.root.runtime.graph,
      part.sourceId,
      `${EVENT_EDITOR_TEMPLATE}__`,
    );
  }
  /** Save the draft with the resource its text names; why not, else `undefined`. */
  function submit(): ScheduleRefusal | true | undefined {
    const named =
      resourceText === resources.nameOf(target.draft.resource)
        ? { value: target.draft.resource }
        : resources.valueOf(resourceText.trim() && resourceText);
    if ("refused" in named) return named.refused;
    let refused: ScheduleRefusal | undefined;
    const saved = save({ ...draft, resource: named.value }, (why) => {
      refused = why;
    });
    return saved ? undefined : (refused ?? true);
  }
  const context: CatalogDomContext = {
    fieldOf(part) {
      const key = name(part);
      if (key === "title" || key === "resource") {
        const title = key === "title";
        return {
          value: title ? draft.label : resourceText,
          autoFocus: title && writable && titleWritable,
          isReadOnly: !writable || !(title ? titleWritable : resourceWritable),
          onChange: (value) => {
            const text = String(value);
            if (title) return setDraft({ ...draft, label: text });
            setResourceText(text);
          },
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
      if (key === "date" || key === "start")
        return {
          value: dateValue(draft.start, draft.allDay),
          granularity: draft.allDay ? "day" : "minute",
          isReadOnly: !writable,
          onChange: (next) => setDraft({ ...draft, start: String(next ?? "") }),
        };
      if (key === "end")
        return {
          value: dateValue(
            schedulePeriodEnd(draft.end, draft.allDay),
            draft.allDay,
          ),
          // (RAC marks an end before the start invalid — the form does not submit.)
          minValue: dateValue(draft.start, draft.allDay),
          granularity: draft.allDay ? "day" : "minute",
          isReadOnly: !writable,
          onChange: (next) =>
            setDraft({
              ...draft,
              end: next ? scheduleStoredEnd(String(next), draft.allDay) : "",
            }),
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
              if (!writable) return;
              const failed = submit();
              if (failed) report(failed);
              else close();
            },
          });
        case "resource":
          return resourceWritable === undefined ? null : el;
        // (One date without an end role, else the start and the end.)
        case "date":
          return hasEnd ? null : el;
        case "start":
        case "end":
          return hasEnd ? el : null;
        case "error":
          return invalid
            ? patch(el, {
                role: "alert",
                ...(invalid === true
                  ? {}
                  : { children: scheduleRefusalText(refusals, invalid) }),
              })
            : null;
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
