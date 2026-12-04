import type {
  LibraryDefinition,
  LibraryTemplateId,
  LibraryTemplateNode,
  PropValues,
} from "./types";

const root = "lib:template:component-event-editor";
const id = (name: string): LibraryTemplateId =>
  name ? `${root}__${name}` : root;
export const eventEditorDefinition: LibraryDefinition = {
  id: "lib:definition:origin-event-editor",
  name: "Event editor",
  mode: "composite",
  templateRootId: root,
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
};

function part(
  name: string,
  definition: string,
  children: string[] = [],
  props: PropValues = {},
): LibraryTemplateNode {
  return {
    id: id(name),
    definitionId: `lib:definition:${definition}`,
    children: children.map(id),
    props,
    visual: {},
    fixedPart: true,
  };
}
function field(
  name: string,
  type: string,
  en: string,
  ko: string,
  props: PropValues = {},
  key = "label",
) {
  return {
    ...part(name, type, [], { ...props, [key]: en }),
    localizedProps: { [key]: { ko } },
  };
}

const buttons = ["remove", "close", "save"];
export const eventEditorParts: readonly LibraryTemplateNode[] = [
  part("", "type-Modal", ["body"], { isDismissable: true }),
  part("body", "type-Dialog", ["heading", "edit-heading", "form"]),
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
  part("form", "type-Form", [
    "title",
    "resource",
    "allDay",
    "start",
    "end",
    "error",
    "actions",
  ]),
  field("title", "origin-component-textfield", "Title", "제목", {
    placeholder: "",
  }),
  field("resource", "origin-component-textfield", "Resource", "자원", {
    placeholder: "",
  }),
  field(
    "allDay",
    "origin-component-checkbox",
    "All day",
    "종일",
    {},
    "children",
  ),
  field("start", "origin-component-datefield", "Start", "시작", {
    isRequired: true,
    shouldForceLeadingZeros: false,
  }),
  field("end", "origin-component-datefield", "End (exclusive)", "끝 (미포함)", {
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
  {
    ...part("actions", "origin-component-buttongroup", buttons),
    slotFills: [
      {
        templatePath: ["lib:template:component-buttongroup"],
        childIds: buttons.map(id),
      },
    ],
  },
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
