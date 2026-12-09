// ADR-304 Phase 1 — the `SideNavPanel/End` origin: the SideNavPanel's default content plus an end
// section (a divider and a second SideNav holding one item — Hub: "end section is separated by a
// divider"). The `app-shell-end` preset's `nav` slot is an instance of this origin; it is a separate
// origin (not a section the command adds) so the applied-preset signature (slot name · definition id)
// tells app-shell and app-shell-end apart.
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

export const SIDE_NAV_PANEL_END_DEFINITION_ID =
  "lib:definition:origin-component-sidenavpanel--end" as const;

const ROOT = "lib:template:component-sidenavpanel--end";

export const SIDE_NAV_PANEL_END_DEFINITIONS: readonly LibraryDefinition[] = [
  {
    id: SIDE_NAV_PANEL_END_DEFINITION_ID,
    name: "SideNavPanel/End",
    mode: "composite",
    accepts: {},
    defaults: {},
    visual: {},
    stateRules: {},
    templateRootId: ROOT,
  },
];

const item = (
  n: number,
  textValue: string,
  href: string,
  iconName: string,
): LibraryTemplateNode => ({
  id: `${ROOT}__item-${n}`,
  definitionId: "lib:definition:origin-component-sidenavitem",
  children: [],
  props: { id: `item-${n}`, textValue, href },
  visual: {},
  descendantPatches: [
    {
      templatePath: [
        "lib:template:component-sidenavitem",
        "lib:template:component-sidenavitem__content",
        "lib:template:component-sidenavitem__link",
        "lib:template:component-sidenavitem__icon",
      ],
      props: { iconName },
    },
    {
      templatePath: [
        "lib:template:component-sidenavitem",
        "lib:template:component-sidenavitem__content",
        "lib:template:component-sidenavitem__link",
        "lib:template:component-sidenavitem__label",
      ],
      props: { children: textValue },
    },
  ],
});

export const SIDE_NAV_PANEL_END_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: ROOT,
    definitionId: "lib:definition:type-SideNavPanel",
    children: [`${ROOT}__content`, `${ROOT}__footer`],
    props: { "aria-label": "Side navigation" },
    visual: { width: "240px" },
  },
  {
    id: `${ROOT}__content`,
    definitionId: "lib:definition:type-frame",
    // (ADR-337 — S2 SideNavPanel's content is the author's children (its SideNav takes `items`): a
    //  slot, so a placed panel owns its SideNav and the SideNav can be connected to data.)
    slot: { name: "Content", required: false },
    children: [`${ROOT}__nav`, `${ROOT}__end`],
    props: {},
    visual: { minHeight: 0 },
    layout: {
      display: "flex",
      flexDirection: "column",
      flexGrow: "1",
      flexShrink: "1",
    },
  },
  {
    id: `${ROOT}__nav`,
    definitionId: "lib:definition:origin-component-sidenav",
    children: [`${ROOT}__item-1`, `${ROOT}__item-2`],
    props: {},
    visual: {},
    slotFills: [
      {
        templatePath: ["lib:template:component-sidenav"],
        childIds: [`${ROOT}__item-1`, `${ROOT}__item-2`],
      },
    ],
  },
  item(1, "Home", "/", "house"),
  item(2, "Settings", "/settings", "settings"),
  {
    id: `${ROOT}__end`,
    definitionId: "lib:definition:type-frame",
    children: [`${ROOT}__separator`, `${ROOT}__end-nav`],
    props: {},
    visual: {},
    layout: {
      display: "flex",
      flexDirection: "column",
      flexGrow: "0",
      flexShrink: "0",
      marginTop: "auto",
    },
  },
  {
    id: `${ROOT}__separator`,
    definitionId: "lib:definition:type-Separator",
    children: [],
    props: { orientation: "horizontal" },
    visual: {},
  },
  {
    id: `${ROOT}__end-nav`,
    definitionId: "lib:definition:origin-component-sidenav",
    children: [`${ROOT}__item-3`],
    props: {},
    visual: {},
    slotFills: [
      {
        templatePath: ["lib:template:component-sidenav"],
        childIds: [`${ROOT}__item-3`],
      },
    ],
  },
  item(3, "Help", "/help", "circle-help"),
  {
    id: `${ROOT}__footer`,
    definitionId: "lib:definition:type-frame",
    children: [`${ROOT}__collapse`],
    props: {},
    visual: {},
    layout: {
      display: "flex",
      flexGrow: "0",
      flexShrink: "0",
      marginTop: "4px",
      marginBottom: "4px",
      marginLeft: "4px",
    },
  },
  {
    id: `${ROOT}__collapse`,
    definitionId: "lib:definition:origin-component-actionbutton",
    children: [],
    props: { slot: "collapse", isQuiet: true, icon: "panel-left", label: "" },
    visual: {},
  },
];
