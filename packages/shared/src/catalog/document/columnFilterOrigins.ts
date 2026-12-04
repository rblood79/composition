import type {
  LibraryDefinition,
  LibraryTemplateId,
  LibraryTemplateNode,
  PropValues,
} from "./types";

const root = "lib:template:column-filter";
const id = (name: string): LibraryTemplateId =>
  name ? `${root}__${name}` : root;
export const columnFilterDefinition: LibraryDefinition = {
  id: "lib:definition:column-filter",
  name: "Column filter",
  templateRootId: root,
  mode: "composite",
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
};

export function columnFilterSlot(
  owner: LibraryTemplateId,
): LibraryTemplateNode {
  return {
    id: `${owner}__column-filter`,
    definitionId: columnFilterDefinition.id,
    props: {},
    visual: {},
    children: [],
    presentWith: "filterColumn",
    fixedPart: true,
  };
}

const part = (
  name: string,
  def: string,
  children: string[] = [],
  props: PropValues = {},
): LibraryTemplateNode => ({
  id: id(name),
  definitionId: `lib:definition:${def}`,
  children: children.map(id),
  props,
  visual: {},
  fixedPart: true,
});
const named = (
  name: string,
  def: string,
  en: string,
  ko: string,
  prop: string,
  props: PropValues = {},
): LibraryTemplateNode => ({
  ...part(name, def, [], { ...props, [prop]: en }),
  localizedProps: { [prop]: { ko } },
});
const field = (name: string, def: string, en: string, ko: string) =>
  named(
    name,
    "origin-component-" + def,
    en,
    ko,
    "label",
    def === "textfield" ? { placeholder: "" } : {},
  );
export const columnFilterParts: readonly LibraryTemplateNode[] = [
  {
    ...part("", "type-Popover", ["dialog"], { placement: "bottom start" }),
    visual: { width: 280 },
  },
  {
    ...part("dialog", "type-Dialog", ["form"]),
    visual: { paddingX: 16, paddingY: 16 },
  },
  {
    ...part("form", "type-Form", [
      "heading",
      "op",
      "date",
      "range-fields",
      "unit",
      "range",
      "search",
      "values",
      "failed",
      "more",
      "loaded",
      "actions",
    ]),
    layout: { display: "flex", flexDirection: "column" },
    visual: { gap: 12 },
  },
  named("heading", "origin-component-heading", "Filter", "필터", "children", {
    slot: "title",
  }),
  field("op", "select", "Condition", "조건"),
  field("date", "select", "Date", "날짜"),
  {
    ...part("range-fields", "type-frame", ["from", "to"]),
    layout: { display: "flex" },
    visual: { gap: 8, width: "100%" },
  },
  ...[
    field("from", "textfield", "Value", "값"),
    field("to", "textfield", "To", "끝"),
  ].map((node) => ({ ...node, layout: { flexBasis: "0px", flexGrow: "1" } })),
  field("unit", "select", "Unit", "단위"),
  part("range", "text", [], { slot: "description" }),
  field("search", "textfield", "Search values", "값 검색"),
  {
    ...part("values", "type-ListBox", ["row"]),
    visual: { overflow: "auto" },
    layout: { maxHeight: "200px" },
  },
  part("row", "type-ListBoxItem", ["row-label", "row-count"]),
  part("row-label", "text", [], { slot: "label" }),
  part("row-count", "text", [], { slot: "description" }),
  part("failed", "text", [], { slot: "description" }),
  part("more", "text", [], { slot: "description" }),
  part("loaded", "text", [], { slot: "description" }),
  {
    ...part("actions", "origin-component-buttongroup", ["clear", "apply"]),
    slotFills: [
      {
        templatePath: ["lib:template:component-buttongroup"],
        childIds: [id("clear"), id("apply")],
      },
    ],
  },
  named("clear", "origin-component-button", "Clear", "지우기", "label", {
    variant: "secondary",
  }),
  named("apply", "origin-component-button", "Apply", "적용", "label", {
    variant: "accent",
    type: "submit",
  }),
];
