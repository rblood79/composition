import {
  cloneElement,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { parseDate, parseDateTime } from "@internationalized/date";
import { catalogOwnedPartSource } from "../document/originFork";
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
    const source = catalogOwnedPartSource(
      input.root.runtime.graph,
      part.sourceId,
    );
    const prefix = "lib:template:component-event-editor__";
    return source.startsWith(prefix) ? source.slice(prefix.length) : undefined;
  }
  const patch = (el: ReactElement, props: Record<string, unknown>) =>
    cloneElement(el as ReactElement<Record<string, unknown>>, props);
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
            const start = dateValue(draft.start, allDay)?.toString() ?? "";
            let end = dateValue(draft.end, allDay)?.toString() ?? "";
            if (allDay && start && end <= start)
              end = parseDate(start).add({ days: 1 }).toString();
            setDraft({ ...draft, allDay, start, end });
          },
        };
      if (key === "start" || key === "end")
        return {
          value: dateValue(draft[key], draft.allDay),
          granularity: draft.allDay ? "day" : "minute",
          isReadOnly: !writable,
          onChange: (next) => setDraft({ ...draft, [key]: String(next ?? "") }),
        };
    },
    controlPart(part, el) {
      if (part.id === surface.id)
        return patch(el, {
          isOpen: true,
          onOpenChange: (open: boolean) => {
            if (!open) close();
          },
        });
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
        case "end":
          return hasEnd ? el : null;
        case "error":
          return invalid ? patch(el, { role: "alert" }) : null;
        case "actions":
          return part.ariaLabel ? el : patch(el, { role: undefined });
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
