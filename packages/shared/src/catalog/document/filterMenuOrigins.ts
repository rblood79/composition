import type { LibraryTemplateNode } from "./types";

const prefix = "lib:template:component-filterbar__";
const menuNames = [
  "comparisonmenu",
  "actionmenu",
  "savedmenu",
  "rowmenu",
  "groupmenu",
] as const;
export type FilterMenuName = (typeof menuNames)[number];
export const filterMenuRoots = menuNames.map(
  (name) => `${prefix}${name}` as const,
);

/** 각 메뉴가 공유하는 후보 행의 원본. 후보 키와 이름은 조건·저장된 묶음에서 읽는다. */
export const filterMenuParts: readonly LibraryTemplateNode[] =
  menuNames.flatMap((name) => {
    const part = (
      suffix: string,
      type: string,
      children: string[],
      props: LibraryTemplateNode["props"] = {},
    ): LibraryTemplateNode => ({
      id: `${prefix}${name}${suffix}`,
      definitionId: `lib:definition:${type}`,
      children: children.map((child) => `${prefix}${name}${child}` as const),
      props,
      visual: {},
      fixedPart: true,
    });
    return [
      part("", "type-Popover", ["__list"], {
        placement:
          name === "actionmenu" || name === "rowmenu" || name === "groupmenu"
            ? "bottom end"
            : "bottom start",
      }),
      part("__list", "type-Menu", ["__row"]),
      part("__row", "type-MenuItem", ["__label"]),
      part("__label", "text", [], { slot: "label" }),
    ];
  });

const builder = `${prefix}builderdialog` as const;
export const filterBuilderRoot = builder;
const builderPart = (
  name: string,
  definition: string,
  children: string[] = [],
  props: LibraryTemplateNode["props"] = {},
  extra: Partial<LibraryTemplateNode> = {},
): LibraryTemplateNode => ({
  id: `${builder}${name}`,
  definitionId: `lib:definition:${definition}`,
  children: children.map((child) => `${builder}${child}` as const),
  props,
  visual: {},
  fixedPart: true,
  ...extra,
});
const button = (
  name: string,
  label: string,
  ko: string,
  props: LibraryTemplateNode["props"] = {},
) =>
  builderPart(
    name,
    "origin-component-actionbutton",
    [],
    { label, isQuiet: true, size: "S", ...props },
    { localizedProps: { label: { ko } } },
  );

export const filterBuilderParts: readonly LibraryTemplateNode[] = [
  builderPart("", "type-Popover", ["__dialog"], { placement: "bottom start" }),
  builderPart(
    "__dialog",
    "type-Dialog",
    ["__title", "__body"],
    {},
    { visual: { padding: 12, minWidth: 360 }, layout: { maxWidth: "90vw" } },
  ),
  builderPart(
    "__title",
    "origin-component-heading",
    [],
    { slot: "title", children: "Edit conditions" },
    { localizedProps: { children: { ko: "조건 편집" } } },
  ),
  builderPart(
    "__body",
    "type-frame",
    ["__tree", "__actions"],
    {},
    {
      layout: { display: "flex", flexDirection: "column" },
      visual: { gap: 8 },
    },
  ),
  builderPart("__tree", "type-Tree", ["__row"], { selectionMode: "none" }),
  builderPart("__row", "type-TreeItem", ["__content"]),
  builderPart("__content", "type-TreeItemContent", ["__rowline"]),
  builderPart(
    "__rowline",
    "type-frame",
    [
      "__drag",
      "__expand",
      "__groupop",
      "__field",
      "__comparison",
      "__value",
      "__rowactions",
    ],
    {},
    {
      layout: { display: "flex", alignItems: "center" },
      visual: { gap: 4, minHeight: 32 },
    },
  ),
  button("__drag", "", "", { slot: "drag", icon: "grip-vertical" }),
  button("__expand", "", "", { slot: "chevron", icon: "chevron-right" }),
  button("__groupop", "And", "그리고"),
  button("__field", "Field", "필드"),
  button("__comparison", "Comparison", "비교"),
  button("__value", "Value", "값"),
  button("__rowactions", "", "", { icon: "ellipsis" }),
  builderPart(
    "__actions",
    "type-frame",
    ["__add", "__addgroup"],
    {},
    { layout: { display: "flex" }, visual: { gap: 8 } },
  ),
  button("__add", "Add condition", "조건 추가"),
  button("__addgroup", "Add group", "묶음 추가"),
];

export const filterFieldsRoot = `${prefix}fieldmenu` as const;
const fieldPart = (
  name: string,
  type: string,
  children: string[] = [],
  props: LibraryTemplateNode["props"] = {},
): LibraryTemplateNode => ({
  id: `${filterFieldsRoot}${name}`,
  definitionId: `lib:definition:type-${type}`,
  children: children.map((child) => `${filterFieldsRoot}${child}` as const),
  props,
  visual: {},
  fixedPart: true,
});
export const filterFieldsParts = [
  fieldPart("", "Popover", ["__autocomplete"], { placement: "bottom start" }),
  fieldPart("__autocomplete", "Autocomplete", ["__search", "__list"]),
  fieldPart("__search", "SearchField", ["__input"]),
  fieldPart("__input", "Input"),
  fieldPart("__list", "Menu", ["__row", "__submenu"]),
  fieldPart("__row", "MenuItem"),
  fieldPart("__submenu", "SubmenuTrigger", ["__parent", "__subpopover"]),
  fieldPart("__parent", "MenuItem"),
  fieldPart("__subpopover", "Popover", ["__sublist"], { placement: "end top" }),
  fieldPart("__sublist", "Menu", ["__subrow"]),
  fieldPart("__subrow", "MenuItem"),
];
