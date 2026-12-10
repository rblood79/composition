import {
  GANTT_CREATE_MODAL_TEMPLATE,
  GANTT_CREATE_TEMPLATE,
  GANTT_EDITOR_DEFINITION,
  GANTT_EDITOR_TEMPLATE,
} from "./dialogIdentity";
import { scheduleDialogFrame } from "./scheduleDialogFrame";
import { GANTT_NAV_TEMPLATE, GANTT_ROOT_TEMPLATE } from "./ganttIdentity";
import { ganttDialogWords } from "./ganttDialogLabels";
import type {
  LibraryTemplateId,
  LibraryTemplateNode,
  PropValues,
} from "./types";

/** Gantt 루트가 여는 작업 편집기 (ADR-334 — 소유자는 Gantt 하나). */
const editor: LibraryTemplateId = GANTT_EDITOR_TEMPLATE;
export const ganttEditorId = GANTT_EDITOR_DEFINITION;
type Word = keyof typeof ganttDialogWords.en;

function taskForm(
  root: LibraryTemplateId,
  add: boolean,
): LibraryTemplateNode[] {
  const nodes: LibraryTemplateNode[] = [];
  const id = (name: string): LibraryTemplateId =>
    name ? `${root}__${name}` : root;
  const part = (
    name: string,
    definition: string,
    children: readonly string[] = [],
    props: PropValues = {},
    text?: [string, Word],
  ) => {
    const node: LibraryTemplateNode = {
      id: id(name),
      definitionId: `lib:definition:${definition}`,
      children: children.map(id),
      props: text
        ? { ...props, [text[0]]: ganttDialogWords.en[text[1]] }
        : props,
      visual: {},
      ...(text
        ? {
            localizedProps: { [text[0]]: { ko: ganttDialogWords.ko[text[1]] } },
          }
        : {}),
      ...(name ? { fixedPart: true } : {}),
    };
    nodes.push(node);
    return node;
  };
  const field = (
    name: string,
    type: string,
    label: Word,
    props: PropValues = {},
  ) => part(name, "origin-component-" + type, [], props, ["label", label]);
  const button = (name: string, label: Word, props: PropValues = {}) =>
    field(name, "button", label, props);
  const buttons = add ? ["close", "save"] : ["delete", "close", "save"];
  const frame = scheduleDialogFrame(part, id, {
    dialog: "dialog",
    headings: ["heading"],
    fields: add
      ? ["title", "parent", "color-label", "color"]
      : [
          "title",
          "allDay",
          "date",
          "start",
          "end",
          "add-end",
          "remove-end",
          "resource",
          "color-label",
          "color",
          "progress",
        ],
    buttons,
  });
  part("heading", "origin-component-heading", [], { slot: "title" }, [
    "children",
    add ? "addTask" : "edit",
  ]);
  field(
    "title",
    "textfield",
    "title",
    add
      ? {
          placeholder: "",
          name: "title",
          isRequired: true,
          autoFocus: true,
        }
      : { placeholder: "" },
  );
  if (add) field("parent", "select", "parentTask");
  else {
    // (사용자 결정 5 — the all-day Switch, as the calendar's editor.)
    // (Off as authored — the calendar editor's reason.)
    part("allDay", "origin-component-switch", [], { isSelected: false }, [
      "children",
      "allDay",
    ]);
    field("date", "datepicker", "date", { isRequired: true });
    field("start", "datepicker", "start", { isRequired: true });
    field("end", "datepicker", "end", { isRequired: true });
    button("add-end", "addEnd");
    button("remove-end", "removeEnd");
    field("resource", "select", "resource");
    field("progress", "numberfield", "progress", {
      hideStepper: true,
      minValue: 0,
      maxValue: 100,
    }).descendantPatches = [
      {
        templatePath: [
          "lib:template:component-numberfield",
          "lib:template:component-numberfield__2",
        ],
        props: { role: "presentation" },
      },
    ];
  }
  part("color-label", "text", [], {}, ["children", "color"]);
  part("color", "type-ListBox", ["choice"], {
    selectionMode: "single",
  }).layout = {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    rowGap: "4px",
    columnGap: "4px",
  };
  part("choice", "type-ListBoxItem", ["swatch"]).visual = { paddingY: 4 };
  part("swatch", "origin-component-colorswatch");
  part("error", "type-FieldError", [], {}, [
    "children",
    add ? "taskFailed" : "failed",
  ]);
  frame.actions();
  if (!add) button("delete", "remove", { variant: "negative" });
  button("close", "close", { variant: "secondary" });
  button("save", add ? "addTask" : "save", {
    variant: "accent",
    type: "submit",
  });
  return nodes;
}

const create: LibraryTemplateId = GANTT_CREATE_TEMPLATE;
const modal: LibraryTemplateId = GANTT_CREATE_MODAL_TEMPLATE;

/** The Gantt root's task-editor place (its `presentWith: "timelineColumn"` part). */
export const ganttEditorSlot: LibraryTemplateNode = {
  id: `${GANTT_ROOT_TEMPLATE}__task-editor`,
  definitionId: ganttEditorId,
  children: [],
  props: {},
  visual: {},
  fixedPart: true,
};

export const ganttDialogParts: LibraryTemplateNode[] = [
  {
    id: create,
    definitionId: "lib:definition:type-DialogTrigger",
    children: [`${GANTT_NAV_TEMPLATE}__addTask`, modal],
    props: {},
    visual: {},
  },
  ...taskForm(modal, true),
  ...taskForm(editor, false),
];
export const ganttEditorTemplate = editor;
