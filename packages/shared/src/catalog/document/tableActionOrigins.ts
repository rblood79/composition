import type {
  LibraryTemplateId,
  LibraryTemplateNode,
  PropValues,
} from "./types";

export const tableMenuKinds = ["column-menu", "row-menu"] as const;
export type TableMenuKind = (typeof tableMenuKinds)[number];

export function tableMenuParts(
  owner: LibraryTemplateId,
  kind: TableMenuKind,
): LibraryTemplateNode[] {
  const id = (suffix: string): LibraryTemplateId =>
    `${owner}__${kind}${suffix}`;
  const part = (
    suffix: string,
    definition: string,
    children: string[],
    props: PropValues = {},
  ): LibraryTemplateNode => ({
    id: id(suffix),
    definitionId: `lib:definition:${definition}`,
    children: children.map(id),
    props,
    visual: {},
    fixedPart: true,
  });
  return [
    {
      ...part("", "type-Popover", ["__list"], {
        placement: kind === "column-menu" ? "bottom start" : "bottom end",
      }),
      visual: { padding: 0, width: "auto", minWidth: 0 },
      presentWith: kind,
    },
    {
      ...part("__list", "type-Menu", ["__row"]),
      visual: { minWidth: 128, borderWidth: 0 },
    },
    part("__row", "type-MenuItem", ["__label"]),
    part("__label", "text", [], { slot: "label" }),
  ];
}

export function cellEditorParts(
  owner: LibraryTemplateId,
): LibraryTemplateNode[] {
  const id = (suffix: string): LibraryTemplateId =>
    `${owner}__cell-editor${suffix}`;
  const part = (
    suffix: string,
    definition: string,
    children: string[],
    props: PropValues = {},
  ): LibraryTemplateNode => ({
    id: id(suffix),
    definitionId: `lib:definition:${definition}`,
    children: children.map(id),
    props,
    visual: {},
    fixedPart: true,
  });
  const action = (
    suffix: string,
    icon: string,
    label: string,
    ko: string,
  ): LibraryTemplateNode => ({
    ...part(suffix, "origin-component-actionbutton", [], {
      label: "",
      icon,
      isQuiet: true,
      "aria-label": label,
    }),
    localizedProps: { "aria-label": { ko } },
  });
  return [
    {
      ...part("", "type-Popover", ["__body"], { placement: "bottom start" }),
      presentWith: "cell-editor",
    },
    {
      ...part("__body", "type-frame", ["__form", "__actions"]),
      layout: { display: "flex", alignItems: "center" },
      visual: { width: "100%", padding: 8, gap: 16 },
    },
    {
      ...part("__form", "type-frame", []),
      layout: { flexGrow: "1" },
      visual: { minWidth: 0 },
    },
    {
      ...part("__actions", "type-frame", ["__cancel", "__save"]),
      layout: { display: "flex", flexShrink: "0" },
    },
    action("__cancel", "x", "Cancel", "취소"),
    action("__save", "check", "Save", "저장"),
  ];
}
