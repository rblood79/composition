// ADR-340 — the App frame header origins. `AppHeader/Navigation` (the app-header preset: brand + Nav)
// and `AppHeader/Search` (the app shells: brand + search — their page links are the side nav's, so
// the header has none). The root is a `header` frame 56 px high; the layout preset's `header` slot is an
// instance of one of the two, and its definition id tells the presets apart (the applied signature).
// `Start` · `End` are slots: a placed header owns what is in them and takes more.
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

export const APP_HEADER_NAVIGATION_DEFINITION_ID =
  "lib:definition:origin-component-appheader--navigation" as const;
export const APP_HEADER_SEARCH_DEFINITION_ID =
  "lib:definition:origin-component-appheader--search" as const;

const NAVIGATION_ROOT = "lib:template:component-appheader--navigation";
const SEARCH_ROOT = "lib:template:component-appheader--search";

const definition = (
  id: LibraryDefinition["id"],
  name: string,
  templateRootId: LibraryTemplateNode["id"],
): LibraryDefinition => ({
  id,
  name,
  mode: "composite",
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
  templateRootId,
});

export const APP_HEADER_DEFINITIONS: readonly LibraryDefinition[] = [
  definition(
    APP_HEADER_NAVIGATION_DEFINITION_ID,
    "AppHeader/Navigation",
    NAVIGATION_ROOT,
  ),
  definition(APP_HEADER_SEARCH_DEFINITION_ID, "AppHeader/Search", SEARCH_ROOT),
];

const row = {
  display: "flex",
  flexDirection: "row",
  alignItems: "center",
  columnGap: "8px",
  rowGap: "8px",
} as const;

type Id = LibraryTemplateNode["id"];
type Node = Omit<LibraryTemplateNode, "children" | "visual" | "props"> & {
  children?: readonly Id[];
  visual?: LibraryTemplateNode["visual"];
  props?: LibraryTemplateNode["props"];
};
const node = (value: Node): LibraryTemplateNode => ({
  children: [],
  props: {},
  visual: {},
  ...value,
});
const PHONE_HIDDEN = {
  mobile: { layout: { display: "none" } },
} as const;
/** Only on a phone (R9 — the node is there, its box is not above the breakpoint). */
const PHONE_ONLY = {
  layout: { display: "none" },
  responsive: { mobile: { layout: { display: "flex" } } },
} as const;

const iconButton = (
  id: Id,
  icon: string,
  name: string,
  ko: string,
  extra: Partial<Node> = {},
) =>
  node({
    id,
    definitionId: "lib:definition:origin-component-actionbutton",
    props: { label: "", icon, isQuiet: true, "aria-label": name },
    localizedProps: { "aria-label": { ko } },
    ...extra,
  });

/** A menu · list item holding its label (RAC `slot="label"`). */
const item = (
  id: Id,
  kind: "MenuItem" | "ListBoxItem",
  key: string,
  label: string,
  ko: string,
): LibraryTemplateNode[] => [
  node({
    id,
    definitionId: `lib:definition:type-${kind}`,
    children: [`${id}__label`],
    props: { id: key },
  }),
  node({
    id: `${id}__label`,
    definitionId: "lib:definition:text",
    props: { slot: "label", children: label },
    localizedProps: { children: { ko } },
  }),
];

/** `MenuTrigger > ActionButton + Popover > Menu`. */
function menuTrigger(
  id: Id,
  icon: string,
  name: string,
  ko: string,
  slot: string,
  items: readonly (readonly [string, string, string])[],
): LibraryTemplateNode[] {
  const children = items.map(([key]) => `${id}__${key}` as Id);
  return [
    node({
      id,
      definitionId: "lib:definition:type-MenuTrigger",
      children: [`${id}__trigger`, `${id}__popover`],
    }),
    iconButton(`${id}__trigger`, icon, name, ko),
    node({
      id: `${id}__popover`,
      definitionId: "lib:definition:type-Popover",
      children: [`${id}__menu`],
    }),
    node({
      id: `${id}__menu`,
      definitionId: "lib:definition:type-Menu",
      children,
      // (A slot: a placed header owns the items — they are the author's to fill in, and the Code
      // view writes them as the instance's own.)
      slot: { name: slot, required: false },
    }),
    ...items.flatMap(([key, label, itemKo]) =>
      item(`${id}__${key}`, "MenuItem", key, label, itemKo),
    ),
  ];
}

/** `DialogTrigger > ActionButton + Popover > Dialog > …`. */
function popoverTrigger(
  id: Id,
  icon: string,
  name: string,
  ko: string,
  content: readonly LibraryTemplateNode[],
  parts: readonly LibraryTemplateNode[] = [],
): LibraryTemplateNode[] {
  return [
    node({
      id,
      definitionId: "lib:definition:type-DialogTrigger",
      children: [`${id}__trigger`, `${id}__popover`],
    }),
    iconButton(`${id}__trigger`, icon, name, ko),
    node({
      id: `${id}__popover`,
      definitionId: "lib:definition:type-Popover",
      children: [`${id}__content`],
    }),
    node({
      id: `${id}__content`,
      definitionId: "lib:definition:type-frame",
      children: content.map((part) => part.id),
      visual: { width: "260px" },
      layout: { display: "flex", flexDirection: "column", rowGap: "8px" },
    }),
    ...content,
    ...parts,
  ];
}

/** The right side: product actions · separator · common actions (ADR-340 Decision 3). */
function actions(
  root: Id,
  search: Partial<Node>,
): { ids: Id[]; nodes: LibraryTemplateNode[] } {
  const info = `${root}__info` as Id;
  const notifications = `${root}__notifications` as Id;
  const list = `${notifications}__list` as Id;
  const notices = [
    ["n1", "A new comment on your page", "페이지에 새 댓글"],
    ["n2", "Publish finished", "게시 완료"],
    ["n3", "A member joined", "새 구성원 참여"],
  ] as const;
  const groups = [
    [iconButton(`${root}__search-button`, "search", "Search", "검색", search)],
    [
      node({
        id: `${root}__primary`,
        definitionId: "lib:definition:origin-component-button",
        props: { label: "New", variant: "secondary", fillStyle: "outline" },
        localizedProps: { label: { ko: "새로 만들기" } },
        responsive: PHONE_HIDDEN,
      }),
    ],
    // (The primary action is in the menu at every width — a hidden item stops arrow movement.)
    menuTrigger(
      `${root}__more`,
      "ellipsis",
      "More actions",
      "추가 작업",
      "Actions",
      [
        ["new", "New", "새로 만들기"],
        ["share", "Share", "공유"],
        ["export", "Export", "내보내기"],
        ["settings", "Settings", "설정"],
      ],
    ),
    [
      node({
        id: `${root}__divider`,
        definitionId: "lib:definition:type-Separator",
        props: { orientation: "vertical" },
        visual: { height: 24 },
        responsive: PHONE_HIDDEN,
      }),
    ],
    popoverTrigger(info, "circle-help", "Help", "도움말", [
      node({
        id: `${info}__title`,
        definitionId: "lib:definition:origin-component-heading",
        props: { children: "Help", size: "S" },
        localizedProps: { children: { ko: "도움말" } },
      }),
      node({
        id: `${info}__text`,
        definitionId: "lib:definition:origin-component-description",
        props: { children: "Guides and answers for this product." },
        localizedProps: { children: { ko: "이 제품의 안내와 답변." } },
      }),
      node({
        id: `${info}__link`,
        definitionId: "lib:definition:origin-component-link",
        props: { children: "Open help center", href: "/help" },
        localizedProps: { children: { ko: "도움말 센터 열기" } },
      }),
    ]),
    popoverTrigger(
      notifications,
      "bell",
      "Notifications",
      "알림",
      [
        node({
          id: `${notifications}__items`,
          definitionId: "lib:definition:type-frame",
          slot: { name: "Notifications", required: false },
          children: [list],
        }),
      ],
      [
        node({
          id: list,
          definitionId: "lib:definition:type-ListBox",
          children: notices.map(([key]) => `${list}__${key}` as Id),
        }),
        ...notices.flatMap(([key, label, ko]) =>
          item(`${list}__${key}`, "ListBoxItem", key, label, ko),
        ),
      ],
    ),
    menuTrigger(
      `${root}__account`,
      "circle-user",
      "Account",
      "계정",
      "Account",
      [
        ["profile", "Profile", "프로필"],
        ["account", "Account settings", "계정 설정"],
        ["sign-out", "Sign out", "로그아웃"],
      ],
    ),
  ];
  return {
    ids: groups.map((group) => group[0]!.id),
    nodes: groups.flat(),
  };
}

/** Phone only: a menu button opening the side navigation in a Sheet (RAC closes it, Esc). */
function phoneMenu(root: Id): LibraryTemplateNode[] {
  const id = `${root}__phone-menu` as Id;
  return [
    node({
      id,
      definitionId: "lib:definition:type-SheetTrigger",
      children: [`${id}__trigger`, `${id}__overlay`],
    }),
    iconButton(`${id}__trigger`, "menu", "Menu", "메뉴", PHONE_ONLY),
    node({
      id: `${id}__overlay`,
      definitionId: "lib:definition:type-SheetOverlay",
      children: [`${id}__backdrop`, `${id}__sheet`],
      props: { position: "start" },
    }),
    node({
      id: `${id}__backdrop`,
      definitionId: "lib:definition:type-SheetBackdrop",
    }),
    node({
      id: `${id}__sheet`,
      definitionId: "lib:definition:type-Sheet",
      children: [`${id}__content`],
      // (A side panel: the screen's height, not the bottom sheet's 90 %.)
      visual: { width: "240px", height: "100%", radius: 0 },
      layout: { maxHeight: "100%" },
    }),
    node({
      id: `${id}__content`,
      definitionId: "lib:definition:type-SheetContent",
      children: [`${id}__menu`],
      visual: {
        paddingTop: 16,
        paddingRight: 8,
        paddingBottom: 16,
        paddingLeft: 8,
      },
      props: { "aria-label": "Menu" },
      localizedProps: { "aria-label": { ko: "메뉴" } },
    }),
    // (A slot: the placed header owns the SideNav, which is connected to Pages.)
    node({
      id: `${id}__menu`,
      definitionId: "lib:definition:type-frame",
      slot: { name: "Menu", required: false },
      children: [`${id}__nav`],
      layout: { display: "flex", flexDirection: "column" },
    }),
    node({
      id: `${id}__nav`,
      definitionId: "lib:definition:origin-component-sidenav",
    }),
  ];
}

/** An empty slot: where the author puts more. Nothing of the origin is in it, so nothing is copied. */
const addSlot = (
  id: LibraryTemplateNode["id"],
  name: string,
): LibraryTemplateNode => ({
  id,
  definitionId: "lib:definition:type-frame",
  slot: { name, required: false },
  children: [],
  props: {},
  visual: {},
  layout: row,
});

/**
 * The origin's own parts are not slots — an edit of the origin reaches every placed header. Slots
 * are only where a placed header owns nodes: the empty `Start` · `End` and what `start` brings
 * (the Navigation header's Nav, which is connected to Pages as the header's own node).
 */
function header(
  root: LibraryTemplateNode["id"],
  start: readonly LibraryTemplateNode[],
  startRows: readonly LibraryTemplateNode[],
  center: Omit<LibraryTemplateNode, "id" | "children">,
  centerChildren: readonly LibraryTemplateNode[],
  search: Partial<Node> = {},
): LibraryTemplateNode[] {
  const menu = phoneMenu(root);
  const end = actions(root, search);
  return [
    {
      id: root,
      definitionId: "lib:definition:type-frame",
      children: [`${root}__start`, `${root}__center`, `${root}__end`],
      props: { elementType: "header" },
      // (The header stays on top of the scrolling content: it has the frame's own surface.)
      visual: {
        backgroundColor: { kind: "token", tokenId: "lib:token:color_layer-1" },
        paddingLeft: 16,
        paddingRight: 16,
        height: 56,
      },
      layout: {
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr",
        alignItems: "center",
        columnGap: "16px",
      },
    },
    {
      id: `${root}__start`,
      definitionId: "lib:definition:type-frame",
      children: [
        menu[0]!.id,
        ...start.map((part) => part.id),
        `${root}__start-slot`,
      ],
      props: {},
      visual: { minWidth: 0 },
      layout: row,
    },
    ...menu,
    ...start,
    ...startRows,
    addSlot(`${root}__start-slot`, "Start"),
    {
      ...center,
      id: `${root}__center`,
      children: centerChildren.map((node) => node.id),
    },
    ...centerChildren,
    {
      id: `${root}__end`,
      definitionId: "lib:definition:type-frame",
      children: [`${root}__end-slot`, ...end.ids],
      props: {},
      visual: { minWidth: 0 },
      layout: { ...row, justifyContent: "flex-end" },
    },
    addSlot(`${root}__end-slot`, "End"),
    ...end.nodes,
  ];
}

const brand = (root: LibraryTemplateNode["id"]): LibraryTemplateNode[] => [
  {
    id: `${root}__logo`,
    definitionId: "lib:definition:type-Icon",
    children: [],
    props: { iconName: "hexagon" },
    visual: {},
  },
  {
    id: `${root}__name`,
    definitionId: "lib:definition:origin-component-link",
    children: [],
    // (A product name, not a link in running text: no underline, the text color.)
    props: {
      children: "Product",
      href: "/",
      variant: "secondary",
      isStandalone: true,
      isQuiet: true,
    },
    localizedProps: { children: { ko: "제품 이름" } },
    visual: {},
    // (The name gives its place to the actions on a phone; the logo stays.)
    responsive: { mobile: { layout: { display: "none" } } },
  },
];

export const APP_HEADER_TEMPLATES: readonly LibraryTemplateNode[] = [
  ...header(
    NAVIGATION_ROOT,
    [
      ...brand(NAVIGATION_ROOT),
      {
        id: `${NAVIGATION_ROOT}__navigation`,
        definitionId: "lib:definition:type-frame",
        slot: { name: "Navigation", required: false },
        children: [`${NAVIGATION_ROOT}__nav`],
        props: {},
        visual: {},
        layout: row,
        responsive: { mobile: { layout: { display: "none" } } },
      },
    ],
    [
      {
        id: `${NAVIGATION_ROOT}__nav`,
        definitionId: "lib:definition:origin-component-nav",
        children: [],
        props: {},
        visual: {},
      },
    ],
    {
      definitionId: "lib:definition:type-frame",
      props: {},
      visual: {},
    },
    [],
  ),
  ...header(
    SEARCH_ROOT,
    brand(SEARCH_ROOT),
    [],
    {
      definitionId: "lib:definition:type-frame",
      props: {},
      visual: {},
      layout: { display: "flex" },
    },
    [
      {
        id: `${SEARCH_ROOT}__search`,
        definitionId: "lib:definition:origin-component-searchfield",
        children: [],
        props: { label: "", "aria-label": "Search", placeholder: "Search" },
        localizedProps: {
          "aria-label": { ko: "검색" },
          placeholder: { ko: "검색" },
        },
        visual: { width: "440px" },
        // (The field hides on a phone, not the center frame: that frame keeps the grid's middle
        // column, or the actions move into it.)
        responsive: {
          tablet: { visual: { width: "240px" } },
          mobile: { layout: { display: "none" } },
        },
      },
    ],
    PHONE_ONLY,
  ),
];
