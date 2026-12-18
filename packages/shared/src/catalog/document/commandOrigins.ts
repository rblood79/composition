import type { LibraryDefinition, LibraryTemplateNode } from "./types";

const ROOT = "lib:template:component-command";
const MODAL = `${ROOT}__modal` as const;
const DIALOG = `${ROOT}__dialog` as const;
const CONTENT = `${ROOT}__content` as const;
const AUTOCOMPLETE = `${ROOT}__autocomplete` as const;
const MENU = `${ROOT}__menu` as const;

export const COMMAND_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-command",
  name: "Command",
  mode: "composite",
  accepts: {
    commandFilter: "string",
    commandDefaultQuery: "string",
    commandAutoHighlight: "boolean",
    commandLoop: "boolean",
    commandCloseOnAction: "boolean",
  },
  defaults: {
    commandFilter: "contains",
    commandDefaultQuery: "",
    commandAutoHighlight: true,
    commandLoop: true,
    commandCloseOnAction: true,
  },
  visual: {},
  stateRules: {},
  templateRootId: ROOT,
};

const samples = [
  ["first", "First command", "첫 번째 명령"],
  ["second", "Second command", "두 번째 명령"],
] as const;

export const COMMAND_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: ROOT,
    definitionId: "lib:definition:type-DialogTrigger",
    children: [`${ROOT}__button`, MODAL],
    props: {
      catalogCommand: true,
      commandFilter: "{commandFilter}",
      commandDefaultQuery: "{commandDefaultQuery}",
      commandAutoHighlight: "{commandAutoHighlight}",
      commandLoop: "{commandLoop}",
      commandCloseOnAction: "{commandCloseOnAction}",
    },
    visual: {},
    slot: { name: "Parts", required: false },
  },
  {
    id: `${ROOT}__button`,
    definitionId: "lib:definition:origin-component-button",
    children: [],
    props: { label: "Open commands" },
    localizedProps: { label: { ko: "명령 열기" } },
    visual: {},
  },
  {
    id: MODAL,
    definitionId: "lib:definition:type-Modal",
    children: [DIALOG],
    props: { isDismissable: true, size: "M" },
    visual: {},
  },
  {
    id: DIALOG,
    definitionId: "lib:definition:type-Dialog",
    children: [CONTENT],
    props: { size: "M" },
    visual: {},
  },
  {
    id: CONTENT,
    definitionId: "lib:definition:type-Content",
    children: [AUTOCOMPLETE],
    props: {},
    visual: {},
    slot: { name: "Content", required: false },
  },
  {
    id: AUTOCOMPLETE,
    definitionId: "lib:definition:type-Autocomplete",
    children: [`${AUTOCOMPLETE}__search`, MENU],
    props: {},
    visual: {},
  },
  {
    id: `${AUTOCOMPLETE}__search`,
    definitionId: "lib:definition:origin-component-searchfield",
    children: [],
    props: {
      label: "Search commands",
      placeholder: "Search…",
      autoFocus: true,
    },
    localizedProps: {
      label: { ko: "명령 검색" },
      placeholder: { ko: "검색…" },
    },
    visual: {},
  },
  {
    id: MENU,
    definitionId: "lib:definition:type-Menu",
    children: [
      ...samples.map(([key]) => `${MENU}__${key}` as const),
      `${MENU}__empty`,
    ],
    props: { catalogCloseDialogOnAction: true, selectionMode: "none" },
    visual: {},
    slot: { name: "Items", required: false },
  },
  ...samples.flatMap(([key, label, ko]): LibraryTemplateNode[] => {
    const id = `${MENU}__${key}` as const;
    return [
      {
        id,
        definitionId: "lib:definition:type-MenuItem",
        children: [`${id}__label`],
        props: { id: key },
        visual: {},
      },
      {
        id: `${id}__label`,
        definitionId: "lib:definition:text",
        children: [],
        props: { slot: "label", children: label },
        localizedProps: { children: { ko } },
        visual: {},
      },
    ];
  }),
  {
    id: `${MENU}__empty`,
    definitionId: "lib:definition:text",
    children: [],
    props: { children: "No results" },
    localizedProps: { children: { ko: "검색 결과 없음" } },
    visual: {},
  },
];
