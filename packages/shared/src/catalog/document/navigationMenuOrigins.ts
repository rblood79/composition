import type { LibraryDefinition, LibraryTemplateNode } from "./types";

const ROOT = "lib:template:component-navigation-menu";

export const NAVIGATION_MENU_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-navigation-menu",
  name: "NavigationMenu",
  mode: "composite",
  accepts: {
    closeDelay: "number",
    closeOnSelect: "boolean",
    defaultValue: "string",
    delay: "number",
    openOnHover: "boolean",
    orientation: "string",
    panelAlign: "string",
    panelAlignOffset: "number",
    panelOffset: "number",
    panelPlacement: "string",
    collisionPadding: "number",
  },
  defaults: {
    closeDelay: 150,
    closeOnSelect: true,
    defaultValue: "",
    delay: 150,
    openOnHover: true,
    orientation: "horizontal",
    panelAlign: "start",
    panelAlignOffset: 0,
    panelOffset: 0,
    panelPlacement: "auto",
    collisionPadding: 8,
  },
  visual: {},
  stateRules: {},
  templateRootId: ROOT,
};

type NavigationLink = readonly [
  key: string,
  href: string,
  label: string,
  ko: string,
];

function navLink(
  id: LibraryTemplateNode["id"],
  href: string,
  label: string,
  ko: string,
): LibraryTemplateNode {
  return {
    id,
    definitionId: "lib:definition:origin-component-link",
    children: [],
    props: {
      href,
      children: label,
      isStandalone: true,
      isQuiet: true,
      variant: "secondary",
    },
    localizedProps: { children: { ko } },
    visual: {},
  };
}

function navItem(
  item: LibraryTemplateNode["id"],
  value: string,
  label: string,
  ko: string,
  links: readonly NavigationLink[],
): LibraryTemplateNode[] {
  const header = `${item}__header` as const;
  const heading = `${header}__heading` as const;
  const trigger = `${heading}__trigger` as const;
  const panel = `${item}__panel` as const;
  return [
    {
      id: item,
      definitionId: "lib:definition:type-Disclosure",
      children: [header, panel],
      props: { id: value, isExpanded: false, isQuiet: true },
      visual: { width: "fit-content" },
    },
    {
      id: header,
      definitionId: "lib:definition:type-DisclosureHeader",
      children: [heading],
      props: {},
      visual: {},
    },
    {
      id: heading,
      definitionId: "lib:definition:heading",
      children: [trigger],
      props: {},
      visual: {},
    },
    {
      id: trigger,
      definitionId: "lib:definition:type-Button",
      children: [`${trigger}__icon`, `${trigger}__label`],
      props: { slot: "trigger", children: "" },
      visual: {},
    },
    {
      id: `${trigger}__icon`,
      definitionId: "lib:definition:type-Icon",
      children: [],
      props: { iconName: "chevron-right", size: "S" },
      visual: {},
    },
    {
      id: `${trigger}__label`,
      definitionId: "lib:definition:text",
      children: [],
      props: { children: label },
      localizedProps: { children: { ko } },
      visual: {},
    },
    {
      id: panel,
      definitionId: "lib:definition:type-DisclosurePanel",
      children: links.map(([key]) => `${panel}__${key}` as const),
      props: {},
      visual: {
        fill: { kind: "token", tokenId: "lib:token:color_base" },
        borderColor: { kind: "token", tokenId: "lib:token:color_gray-1000" },
        borderStyle: "solid",
        borderWidth: 1,
        radius: { kind: "token", tokenId: "lib:token:radius_md" },
        minWidth: 192,
        zIndex: 1,
      },
      layout: {
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        columnGap: "12px",
        rowGap: "8px",
      },
      slot: { name: "Menu Links", required: false },
    },
    ...links.map(([key, href, text, translation]) =>
      navLink(`${panel}__${key}`, href, text, translation),
    ),
  ];
}

const EXPLORE = `${ROOT}__disclosure` as const;
const RESOURCES = `${ROOT}__resources` as const;

export const NAVIGATION_MENU_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: ROOT,
    definitionId: "lib:definition:type-Nav",
    children: [EXPLORE, RESOURCES, `${ROOT}__home`],
    props: {
      catalogNavigationMenu: true,
      closeDelay: "{closeDelay}",
      closeOnSelect: "{closeOnSelect}",
      defaultValue: "{defaultValue}",
      delay: "{delay}",
      openOnHover: "{openOnHover}",
      orientation: "{orientation}",
      panelAlign: "{panelAlign}",
      panelAlignOffset: "{panelAlignOffset}",
      panelOffset: "{panelOffset}",
      panelPlacement: "{panelPlacement}",
      collisionPadding: "{collisionPadding}",
    },
    visual: { width: "100%" },
    layout: {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "flex-start",
      columnGap: "4px",
    },
    slot: { name: "Links", required: false },
  },
  // The first item and its links retain their original template addresses.
  ...navItem(EXPLORE, "explore", "Explore", "둘러보기", [
    ["about", "/about", "About", "소개"],
    ["contact", "/contact", "Contact", "문의"],
  ]),
  ...navItem(RESOURCES, "resources", "Resources", "자료", [
    ["guides", "/guides", "Guides", "가이드"],
    ["help", "/help", "Help", "도움말"],
    ["news", "/news", "News", "소식"],
    ["updates", "/updates", "Updates", "업데이트"],
  ]),
  navLink(`${ROOT}__home`, "/", "Home", "홈"),
];
