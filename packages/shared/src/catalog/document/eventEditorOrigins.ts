import type {
  LibraryDefinition,
  LibraryTemplateId,
  LibraryTemplateNode,
  PropValues,
} from "./types";
import {
  EVENT_EDITOR_DEFINITION,
  EVENT_EDITOR_TEMPLATE,
} from "./dialogIdentity";
import { fixedTemplateParts } from "./fixedTemplateParts";
import { scheduleDialogFrame } from "./scheduleDialogFrame";

const root = EVENT_EDITOR_TEMPLATE;
const id = (name: string): LibraryTemplateId =>
  name ? `${root}__${name}` : root;
export const eventEditorDefinition: LibraryDefinition = {
  id: EVENT_EDITOR_DEFINITION,
  name: "Event editor",
  mode: "composite",
  templateRootId: root,
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
};

const fixed = fixedTemplateParts(id);
const { labeled } = fixed;
function field(
  name: string,
  type: string,
  en: string,
  ko: string,
  props: PropValues = {},
  key = "label",
) {
  return labeled(name, type, key, en, ko, props);
}

const buttons = ["remove", "close", "save"];
const fields = ["title", "resource", "allDay", "date", "start", "end"];
const frame = scheduleDialogFrame(fixed.part, id, {
  dialog: "body",
  headings: ["heading", "edit-heading"],
  fields,
  buttons,
});
export const eventEditorParts: readonly LibraryTemplateNode[] = [
  frame.modal,
  frame.dialog,
  field(
    "heading",
    "origin-component-heading",
    "Create event",
    "일정 만들기",
    { slot: "title" },
    "children",
  ),
  field(
    "edit-heading",
    "origin-component-heading",
    "Edit event",
    "일정 편집",
    { slot: "title" },
    "children",
  ),
  frame.form,
  field("title", "origin-component-textfield", "Title", "제목", {
    placeholder: "",
  }),
  field("resource", "origin-component-textfield", "Resource", "자원", {
    placeholder: "",
  }),
  // (The two editors' date input — an all-day Switch and DatePickers (hour · minute unless all
  //  day): one `date` when the binding has no end, else `start` and `end`. 사용자 결정 2026-12-10 —
  //  a single period picker with times did not fit the dialog.)
  // (Off as authored: without it the Switch origin's 「selected」 display state stays and the Canvas
  //  draws it on whatever the draft says.)
  field(
    "allDay",
    "origin-component-switch",
    "All day",
    "종일",
    { isSelected: false },
    "children",
  ),
  field("date", "origin-component-datepicker", "Date", "날짜", {
    isRequired: true,
    shouldForceLeadingZeros: false,
  }),
  field("start", "origin-component-datepicker", "Start", "시작일", {
    isRequired: true,
    shouldForceLeadingZeros: false,
  }),
  field("end", "origin-component-datepicker", "End", "종료일", {
    isRequired: true,
    shouldForceLeadingZeros: false,
  }),
  field(
    "error",
    "type-FieldError",
    "Could not save the event. Check the period and the writable fields.",
    "일정을 저장할 수 없습니다. 기간과 필드의 편집 권한을 확인하세요.",
    {},
    "children",
  ),
  frame.actions(),
  field("remove", "origin-component-button", "Delete", "삭제", {
    variant: "negative",
  }),
  field("close", "origin-component-button", "Close", "닫기", {
    variant: "secondary",
  }),
  field("save", "origin-component-button", "Save", "저장", {
    variant: "accent",
    type: "submit",
  }),
];
