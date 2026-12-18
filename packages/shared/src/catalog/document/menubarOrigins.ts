import type { LibraryDefinition, LibraryTemplateNode } from "./types";

const ROOT = "lib:template:component-menubar";
const ACTION_MENU = "lib:template:component-actionmenu";

export const MENUBAR_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-menubar",
  name: "Menubar",
  mode: "composite",
  accepts: { menubarLoop: "boolean", orientation: "string" },
  defaults: { menubarLoop: true, orientation: "horizontal" },
  visual: {},
  stateRules: {},
  templateRootId: ROOT,
};

const menus = [
  ["content", "Content"],
  ["edit", "Edit"],
] as const;

export const MENUBAR_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: ROOT,
    definitionId: "lib:definition:type-Toolbar",
    children: menus.map(([key]) => `${ROOT}__${key}` as const),
    props: {
      catalogMenubar: true,
      menubarLoop: "{menubarLoop}",
      orientation: "{orientation}",
      "aria-label": "Page commands",
    },
    localizedProps: { "aria-label": { ko: "페이지 명령" } },
    slot: { name: "Actions", required: false },
    visual: {},
  },
  ...menus.map(([key, label]): LibraryTemplateNode => ({
    id: `${ROOT}__${key}`,
    definitionId: "lib:definition:origin-component-actionmenu",
    children: [],
    props: { isQuiet: true },
    visual: {},
    descendantPatches: [
      {
        templatePath: [ACTION_MENU, `${ACTION_MENU}__trigger`],
        props: { label, "aria-label": label },
      },
    ],
  })),
];
