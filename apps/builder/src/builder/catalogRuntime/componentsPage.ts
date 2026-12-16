import { tokenToCSSVar, type TokenRef } from "@composition/rendering";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import { libraryTokenId } from "../../../../../packages/shared/src/catalog/document/libraryTokenScale";
import { originForksOf } from "../../../../../packages/shared/src/catalog/document/originFork";
import {
  componentPageMembers,
  LIBRARY_COMPONENT_PAGE,
  LOCAL_COMPONENT_PAGE,
} from "../../../../../packages/shared/src/catalog/document/componentPages";
import {
  stageOver,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import { removeTargets } from "../../../../../packages/shared/src/catalog/commands/structure";
import type { CatalogOperation } from "../../../../../packages/shared/src/catalog/transactions/transaction";
import type {
  CatalogReader,
  DefinitionId,
  EntryId,
  InstanceAddress,
  LibraryDefinitionId,
  LibraryTemplateId,
  NodeEntry,
  NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  childPositions,
  type CatalogPosition,
} from "../../../../../packages/shared/src/catalog/resolution/positions";
import { resolveCatalogRuleCanvasBox } from "../../../../../packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox";
import { OVERLAY_BODY_TYPES } from "../../../../../packages/shared/src/catalog/runtime/overlayState";
import { catalogChildKind } from "../../../../../packages/shared/src/catalog/nesting/nestingRules";
import { CATALOG_S2_PROP_MIGRATIONS } from "../../../../../packages/shared/src/catalog/document/s2PropAlignment";
import { catalogBuiltinOrigins } from "./layouts";
import {
  libraryCardOwner,
  libraryItemSample,
  librarySample,
  libraryViewNodes,
  nestedLibraryOrigin,
} from "./nestedLibraryOrigins";
import type { CatalogComponentsViewId } from "./originViewNode";
import {
  catalogDefinitionTitle,
  catalogOriginOverride,
  COMPONENTS_VIEW,
  componentsViewRoot,
  isComponentsViewRoot,
  isLibraryOrigin,
  isPageCard,
  isProjectComponentsView,
  PROJECT_COMPONENTS_VIEW,
  PROJECT_ORIGIN_VIEW_NODE,
  projectComponentCardId,
  projectComponentOriginCellId,
  isThemeSample,
  ORIGIN_VIEW_NODE,
  originCardId,
  originInstanceId,
  originOfEditableSample,
  originOfPageInstance,
  originOfSample,
  originSampleId,
  componentPageNodeId,
  isComponentPageNode,
  themeSampleId,
  catalogSlotDrawsOwnContent,
} from "./originView";
import { completeChartCreationPropsSync } from "@composition/rendering";
import {
  catalogCreationProps,
  catalogCreationStyle,
  catalogPaletteDefinitionId,
  catalogPaletteItemDefinition,
} from "./paletteInsert";
import { newCatalogPageBody } from "./pageBody";
import { BODY_DEFINITION } from "../../../../../packages/shared/src/domain/predicates";

/**
 * Library and Local are the two stored pages of the Components canvas. Library
 * groups built-in origins and their examples after the theme colors. Local
 * draws project-owned templates. The origins are projected on their cards
 * only while the canvas is open (ADR-282).
 */
/**
 * Library grid columns on smaller screens. Local used the same overrides before it adopted Body defaults.
 */
const BODY_COLUMNS = { tablet: 2, mobile: 1 } as const;
/**
 * The Library page's desktop columns (user 2026-12-16 「12 column 으로 변경」 — 2 · 3 · 4 · 6 divide it,
 * so a card is a quarter, a third, a half or the whole row wide; before: 4 columns, 2026-10-25).
 */
const LIBRARY_DESKTOP_COLUMNS = 12;
/**
 * The body's columns: equal shares of its width (user 2026-10-25 「2 행일 때 5:5, 3:3:3」) that no
 * card widens (an unlocked origin's copy keeps its own width — a Dialog's 400 widened the mobile
 * column). The Layout panel's own count preset (`gridTracks.ts`).
 */
const equalTracks = (count: number) => `repeat(${count}, minmax(0, 1fr))`;
/**
 * A Library row on the desktop page: about one column's width (the page is 1920 wide: a column is
 * 142.7px), so a `1 × 1` card is nearly square. The body's rows are this high at least; a card
 * is `100%` of its area, so its `rows` decide its height (1 row 144px, 2 rows 304px).
 */
const LIBRARY_ROW_UNIT = 144;
/**
 * The area a Library card takes on the desktop page — `[columns, rows]` of its 12-column grid (user
 * 2026-12-16 「각 컴퍼넌트 마다 영역을 다시 잡아 … 1*1, 2*1, 2*2, 1*2, 4*1, 6*1, 4*4」), each as large
 * as what it draws (`libraryCardFit.test.ts` measures that every card's contents stay inside it). A
 * card with no entry takes `DEFAULT_CARD_AREA`: its height is its contents'. The tablet page spans a
 * half of its two columns (a card wider than six columns takes both), the mobile page's one holds
 * every card whole — at their contents' height.
 */
export type LibraryCardArea = readonly [columns: number, rows?: number];
// Each group starts a fresh row. Its key order is also the Layers and narrow-screen order.
const LIBRARY_GROUPS: readonly Readonly<Record<string, LibraryCardArea>>[] = [
  // 색상과 상태 표시
  {
    Colors: [6, 2],
    ColorArea: [3, 2],
    ColorWheel: [3, 2],
    ColorField: [3, 1],
    ColorSlider: [3, 1],
    ColorSwatchPicker: [3, 1],
    ColorSwatch: [1, 1],
    Badge: [1, 1],
    StatusLight: [1, 1],
    Avatar: [1, 1],
    AvatarGroup: [2, 1],
    ImageCoordinator: [2, 1],
    Skeleton: [2, 1],
    LabeledValue: [1, 1],
    ProgressCircle: [2, 1],
    Tooltip: [2, 1],
    IllustratedMessage: [2, 2],
    InlineAlert: [4, 2],
    Toast: [3, 2],
    ProgressBar: [3, 1],
    Meter: [3, 1],
  },
  // 버튼과 도구 모음
  {
    Button: [3, 2],
    LinkButton: [2, 1],
    ActionButton: [1, 1],
    ActionButtonGroup: [4, 1],
    ToggleButton: [2, 1],
    ToggleButtonGroup: [2, 1],
    SegmentedControl: [2, 1],
    ButtonGroup: [3, 1],
    Toolbar: [3, 1],
    ActionBar: [3, 1],
    Stepper: [3, 1],
  },
  // 탐색과 레이아웃
  {
    Nav: [4, 1],
    Link: [1, 1],
    Breadcrumbs: [2, 1],
    Tabs: [2, 1],
    Pagination: [3, 1],
    SideNavPanel: [2, 4],
    SideNav: [2, 2],
    Menu: [2, 2],
    ActionMenu: [3, 2],
    Accordion: [3, 2],
    ResizablePanelGroup: [6, 2],
    Form: [4, 2],
    StepList: [2, 1],
    Disclosure: [3, 2],
  },
  // 카드와 목록, 파일 업로드
  {
    Card: [3, 3],
    UserCard: [3, 3],
    ProductCard: [3, 3],
    AssetCard: [3, 3],
    CardView: [4, 5],
    GridList: [4, 2],
    CollectionCard: [3, 3],
    ListBox: [4, 2],
    TagGroup: [4, 1],
    Autocomplete: [4, 2],
    Tree: [4, 2],
    FileUpload: [4, 3],
    DropZone: [4, 2],
    PreviewTrigger: [2, 2],
    FileTrigger: [2, 1],
  },
  // 입력과 선택
  {
    TextField: [3, 1],
    NumberField: [3, 1],
    SearchField: [3, 1],
    TokenField: [3, 1],
    TextArea: [3, 2],
    Select: [3, 1],
    ComboBox: [3, 1],
    Cascader: [3, 1],
    Slider: [3, 1],
    RangeSlider: [3, 1],
    SelectBox: [3, 2],
    SelectBoxGroup: [4, 2],
    CheckboxGroup: [2, 2],
    RadioGroup: [2, 2],
    Checkbox: [1, 1],
    Switch: [1, 1],
  },
  // 다이얼로그와 팝오버
  {
    Dialog: [6, 3],
    AlertDialog: [6, 3],
    FullscreenDialog: [6, 3],
    Sheet: [6, 3],
    CustomDialog: [4, 2],
    Popover: [4, 2],
    ContextualHelp: [4, 2],
  },
  // 날짜와 일정
  {
    EventCalendar: [6, 6],
    Calendar: [2, 3],
    RangeCalendar: [2, 3],
    Timeline: [2, 2],
    DateField: [3, 1],
    TimeField: [3, 1],
    DatePicker: [3, 1],
    DateRangePicker: [3, 1],
  },
  // 데이터 표시와 기본 부품
  {
    Gantt: [12, 4],
    Table: [6, 4],
    Chart: [6, 4],
    FilterBar: [6, 1],
    Heading: [1, 1],
    Label: [1, 1],
    Input: [3, 1],
    DateInput: [3, 1],
    FieldButton: [2, 1],
    Description: [2, 1],
    FieldError: [2, 1],
  },
];
export const LIBRARY_CARD_AREA: Readonly<Record<string, LibraryCardArea>> =
  Object.fromEntries(LIBRARY_GROUPS.flatMap((group) => Object.entries(group)));
const LIBRARY_ORDER = new Map(
  LIBRARY_GROUPS.flatMap((group, index) =>
    Object.keys(group).map((name, rank) => [name, { index, rank }] as const),
  ),
);
// Standalone binary controls share one card with their selected instance.
const TOGGLE_EXAMPLES = new Set(["Checkbox", "Switch", "ToggleButton"]);
const DEFAULT_CARD_AREA: LibraryCardArea = [3, 2];

/** How many rows above the lowest card placed so far a later card may still fill a hole. */
const PLACE_LOOKBACK = 10;

/**
 * Where each card goes within its group, in the given order: the first free place within
 * `PLACE_LOOKBACK` rows of the lowest card placed — a tall card leaves its neighbours beside it and
 * a small card fills the hole a wide one left, while the group order stays readable. A card with
 * no height of its own counts as one row.
 */
export function placeCards<T>(
  items: readonly T[],
  areaOf: (item: T) => LibraryCardArea,
  columns: number,
): { item: T; column: number; row: number; columns: number; rows: number }[] {
  const taken: boolean[][] = [];
  const free = (row: number, column: number, width: number, height: number) => {
    for (let y = row; y < row + height; y += 1)
      for (let x = column; x < column + width; x += 1)
        if (taken[y]?.[x]) return false;
    return true;
  };
  let lowest = 0;
  return items.map((item) => {
    const [wanted, high = 1] = areaOf(item);
    const width = Math.max(1, Math.min(wanted, columns));
    const height = Math.max(1, high);
    for (let row = Math.max(0, lowest - PLACE_LOOKBACK); ; row += 1)
      for (let column = 0; column + width <= columns; column += 1) {
        if (!free(row, column, width, height)) continue;
        for (let y = row; y < row + height; y += 1) {
          taken[y] ??= [];
          for (let x = column; x < column + width; x += 1) taken[y]![x] = true;
        }
        lowest = Math.max(lowest, row);
        return { item, column, row, columns: width, rows: height };
      }
  });
}
/** A small control can fill an earlier gap only in its own group. New origins
 * without a group still appear in their palette order after the known cards. */
export function placeLibraryCards(
  cards: ReadonlyMap<NodeId, string>,
  areas = LIBRARY_CARD_AREA,
) {
  const groups = Array.from(
    { length: LIBRARY_GROUPS.length + 1 },
    () => new Array<NodeId>(),
  );
  const orderOf = (id: NodeId) => LIBRARY_ORDER.get(cards.get(id)!);
  for (const id of cards.keys())
    groups[orderOf(id)?.index ?? LIBRARY_GROUPS.length]!.push(id);
  const areaOf = (id: NodeId) => areas[cards.get(id)!] ?? DEFAULT_CARD_AREA;
  let start = 0;
  return groups.flatMap((ids) => {
    ids.sort((a, b) => (orderOf(a)?.rank ?? 0) - (orderOf(b)?.rank ?? 0));
    const offset = start;
    return placeCards(ids, areaOf, LIBRARY_DESKTOP_COLUMNS).map((place) => {
      const row = offset + place.row;
      start = Math.max(start, row + place.rows);
      return { ...place, row };
    });
  });
}
const GAP = 16;
const PAGE_PADDING = 16;
const CARD_PADDING = 24;
/** The width a card's line fills before it breaks onto the next line. */
const LINE_WIDTH = 512;
const CELL_GAP = 16;
/** Narrow cells a line holds. */
const PER_LINE = 5;
/** A composed origin's cell (a field, a list): wide enough to lay its parts out. */
const COMPOSED_CELL_WIDTH = 240;
/**
 * Origins whose largest size is wider than the composed cell (a date range's two inputs do not
 * shrink): their cell's width.
 */
const WIDER_CELL: Readonly<Record<string, number>> = { DateRangePicker: 360 };
// (A field's control Group — ADR-256 Phase 6b: a field, not a collection.)
const CONTROL_GROUP = "lib:definition:type-Group";
/**
 * ADR-278: the overlay origins whose card draws the body (Modal · Popover · Tooltip · Sheet) open beside
 * the trigger (user decision 2, 2026-10-21 — the Origin line, right of ◆). A picker's Popover
 * (a Select's list, a DatePicker's calendar) stays closed: its body is a part, not a slot.
 */
const OPEN_BODY_ORIGINS: ReadonlySet<string> = new Set([
  "Dialog",
  "AlertDialog",
  "CustomDialog",
  "FullscreenDialog",
  "PreviewTrigger",
  "Sheet",
  "Popover",
  "Tooltip",
  "ContextualHelp",
  "Menu",
  "ActionMenu",
]);
/**
 * Origins whose card draws no Item line (user 2026-10-25 「Nav - Item(text), instance(자식들포함)도
 * 제거」 · 「checkboxgroup, radiogroup - item(text), item(자식들모두) 제거」) — the item origin's ◆
 * is not drawn there either (a Nav's Link and a Checkbox have a card of their own; a Radio has none
 * — the page draws no Radio origin).
 */
const NO_ITEMS_LINE: ReadonlySet<string> = new Set([
  "Nav",
  "CheckboxGroup",
  "RadioGroup",
  // (User 2026-10-25 「pagination · Accordion · ToggleButtonGroup · toolbar · buttongroup -
  // item(text), item(instance) 자식들 모두 삭제」.)
  "Pagination",
  "Accordion",
  "ToggleButtonGroup",
  "Toolbar",
  "ButtonGroup",
  "EventCalendar",
  "FullscreenDialog",
  "AlertDialog",
  // (S2 체크리스트 §9.3: an ActionMenu's items are the Menu's — the MenuItem origin draws in the
  //  Menu card.)
  "ActionMenu",
]);
/**
 * Variant lines a card leaves out (user 2026-10-25 「checkbox · switch - Emphasized,
 * Emphasized(instance) 자식들 모두 삭제」).
 */
const SKIPPED_VARIANT_LINES: Readonly<Record<string, ReadonlySet<string>>> = {
  Checkbox: new Set(["emphasized"]),
  Switch: new Set(["emphasized"]),
};
/**
 * Origins whose card draws no Types line — the origin alone (a Chart's chart types and layer presets
 * are palette creations, not what the Library shows: user 2026-12-15 「차트도 library 에서는 1개만」).
 */
const NO_TYPES_LINE: ReadonlySet<string> = new Set(["Chart"]);
const RETIRED_VARIANT_LINES = ["Toast", "LinkButton"] as const;
/** Origins whose card draws no Variants line (user 2026-10-25 「… - Variants 제거」). */
const NO_VARIANTS_LINE: ReadonlySet<string> = new Set([
  ...RETIRED_VARIANT_LINES,
  "CardView",
  "Badge",
  "Meter",
  "StatusLight",
  "InlineAlert",
  "Link",
  "Card",
  "AssetCard",
  "UserCard",
  "ProductCard",
  "CollectionCard",
]);
/**
 * The ◆ sample's own size on the page — the origin and its instances keep the rule's (user
 * 2026-10-25: a Chart's 320px widened the mobile page's one column · 「colorSlider - width: 100%,
 * maxWidth: auto」 · 「dropZone - width: 100%, height: auto」). Chart's rule floor (min-width 320, its
 * 16:9 box — 2026-11-13) would widen the card the same way: the sample drops it.
 */
const SAMPLE_VISUAL: Readonly<
  Record<string, Readonly<Record<string, string | number>>>
> = {
  Chart: { width: "100%", minWidth: 0 },
  ColorSlider: { width: "100%", maxWidth: "none" },
  DropZone: { width: "100%", height: "auto" },
};
/** A page size as node fields: a max size other than px is a `layout` field, the rest `visual`. */
const sampleFields = (
  values: Readonly<Record<string, string | number>> = {},
) => {
  const visual: Record<string, ReturnType<typeof set<string | number>>> = {};
  const layout: Record<string, ReturnType<typeof set<string | number>>> = {};
  for (const [key, value] of Object.entries(values))
    (key === "maxWidth" || key === "maxHeight" ? layout : visual)[key] =
      set(value);
  return {
    visual,
    ...(Object.keys(layout).length > 0 ? { layout } : {}),
  };
};
const sampleLayout = (values?: Readonly<Record<string, string | number>>) => {
  const { layout } = sampleFields(values);
  return layout ? { layout } : {};
};
/** The overlay bodies (`OVERLAY_BODY_TYPES`) by type definition id: closed unless their card opens them. */
const CLOSED_OVERLAY_TYPES: ReadonlySet<string> = new Set(
  [...OVERLAY_BODY_TYPES].map((type) => `lib:definition:type-${type}`),
);
const node = (
  id: NodeId,
  definitionId: NodeEntry["definitionId"],
  fields: Partial<NodeEntry> = {},
): NodeEntry => ({
  kind: "node",
  id,
  definitionId,
  children: [],
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
  ...fields,
});
const part = (...path: string[]) =>
  `${ORIGIN_VIEW_NODE}/${path.join("/")}` as NodeId;
const SWATCH_GRID = part("theme", "colors", "line", "swatches");
const SEMANTIC_COLORS = [
  "neutral",
  "notice",
  "informative",
  "positive",
  "negative",
] as const;
// The foreground swatch already owns the neutral token's original node ids.
const semanticKey = (token: string) => `semantic-${token}`;
const FRAME = "lib:definition:type-frame";
const titleCase = (value: string) =>
  value.replace(
    /(^|-)([a-z])/g,
    (_, dash: string, letter: string) =>
      `${dash ? " " : ""}${letter.toUpperCase()}`,
  );

const set = <T>(value: T) => ({ kind: "set" as const, value });
/** The marks of an origin and of an instance (the Layers rows' dots, in a caption). */

/** What a card shows of one origin: its variants and state variants. */
interface OriginFacets {
  variants: string[];
  defaultVariant: string | undefined;
  /** State variant definitions (`<origin>--<state>`), library order. */
  states: { id: LibraryDefinitionId; name: string }[];
  /** The origin's template has children (a composed component: drawn larger). */
  composed: boolean;
  /** The origin fills its container's width (a field, a list): its cell is a fixed width. */
  fills: boolean;
}
function originFacets(
  graph: CatalogGraph,
  originId: LibraryDefinitionId,
  stateIds: readonly LibraryDefinitionId[],
): OriginFacets {
  // (The card's layout reads the library template — an unlocked origin's copy keeps its card.)
  const library = graph.codeLibrary;
  const origin = library.definitions.get(originId);
  const root =
    origin && "templateRootId" in origin && origin.templateRootId
      ? library.templates.get(origin.templateRootId as LibraryTemplateId)
      : undefined;
  const type = root
    ? (library.definitions.get(root.definitionId as LibraryDefinitionId) as
        | {
            propChoices?: Readonly<Record<string, readonly unknown[]>>;
            defaults?: Readonly<Record<string, unknown>>;
          }
        | undefined)
    : undefined;
  const choices = (prop: string) =>
    (type?.propChoices?.[prop] ?? []).map(String);
  const variant = root?.props.variant ?? type?.defaults?.variant;
  return {
    variants: choices("variant"),
    defaultVariant: variant === undefined ? undefined : String(variant),
    states: stateIds.map((id) => ({
      id,
      name: titleCase(id.slice(id.indexOf("--") + 2)),
    })),
    composed: (root?.children.length ?? 0) > 0,
    fills:
      (root?.visual?.width ??
        resolveCatalogRuleCanvasBox(
          String(root?.definitionId ?? "").replace("lib:definition:type-", ""),
          undefined,
        ).width) === "100%",
  };
}

/** One placeholder part of an item origin's template (its path from the item root). */
type ItemPart = { path: LibraryTemplateId[]; label: boolean };

/**
 * A collection origin's item origin: the origin with state variants its template holds — under
 * the root or one container down (a TabList's tabs) — **in a declared slot, or more than once**
 * (a Pagination's buttons) — and that item's parts to fill in when it is drawn alone (`label`:
 * its text; the others hold a `{placeholder}` and are switched off). `undefined` = not a
 * collection (or a picker: its items are drawn in a popup). One such origin outside any slot is
 * a part, not an item — a Menu's, Select's, SearchField's or an overlay's trigger Button. **Why
 * (2026-10-21)**: 7 Library cards drew the Button's 5 states as their "Item" (the trigger, held
 * once under the root, was found before — or instead of — the MenuItem in the popup).
 */
function originItems(
  graph: CatalogGraph,
  originId: LibraryDefinitionId,
  stateIds: ReadonlyMap<string, readonly LibraryDefinitionId[]>,
  cardOrigins: ReadonlySet<string>,
) {
  const library = graph.codeLibrary;
  const templateOf = (definitionId: string | undefined) => {
    const definition = definitionId
      ? library.definitions.get(definitionId as LibraryDefinitionId)
      : undefined;
    const rootId =
      definition && "templateRootId" in definition
        ? (definition.templateRootId as LibraryTemplateId | undefined)
        : undefined;
    const root = rootId ? library.templates.get(rootId) : undefined;
    return rootId && root ? { rootId, root } : undefined;
  };
  const own = templateOf(originId);
  if (!own) return undefined;
  const children = own.root.children.map((id) =>
    library.templates.get(id as LibraryTemplateId),
  );
  if (children.some((child) => child?.definitionId === CONTROL_GROUP))
    return undefined;
  // The state-holding origins the template holds at any depth, with whether their holder is a
  // slot — level by level (the root's own children first). ADR-278: a closed overlay (a
  // picker's Popover) is not entered — its items are drawn in a popup the card does not open;
  // an overlay origin's own body (drawn open on its card) is.
  const opensBody = OPEN_BODY_ORIGINS.has(
    library.definitions.get(originId)?.name ?? "",
  );
  const held: {
    definitionId: string;
    holder: LibraryTemplateId;
    /** The holder is a collection's slot (a ListBox's · Menu's · TabList's items). */
    collectionSlot: boolean;
  }[] = [];
  const holderTypeName = (holder: (typeof own)["root"]) =>
    holder.definitionId.startsWith("lib:definition:type-")
      ? holder.definitionId.slice("lib:definition:type-".length)
      : (library.definitions.get(holder.definitionId as LibraryDefinitionId)
          ?.name ?? "");
  let level = [own.root];
  while (level.length > 0) {
    const next: typeof level = [];
    for (const holder of level)
      for (const id of holder.children) {
        const node = library.templates.get(id as LibraryTemplateId);
        if (!node) continue;
        if (stateIds.has(node.definitionId))
          held.push({
            definitionId: node.definitionId,
            holder: holder.id,
            collectionSlot:
              Boolean(holder.slot) &&
              catalogChildKind(holderTypeName(holder)).kind === "items",
          });
        // (Not below another card's origin — its items are that card's Item line, a sample stands
        //  in one place: a SideNavPanel's nav is the SideNav card's; ADR-300.)
        if (cardOrigins.has(node.definitionId)) continue;
        if (opensBody || !CLOSED_OVERLAY_TYPES.has(node.definitionId))
          next.push(node);
      }
    level = next;
  }
  // An item: held in a collection's slot, or held more than once by one holder (a Pagination's
  // buttons, a Toolbar's). One held once — a trigger Button, a Dialog's Close, a ContextualHelp
  // footer's Link — is a part.
  const origin = held.find(
    (candidate) =>
      candidate.collectionSlot ||
      held.filter(
        (other) =>
          other.definitionId === candidate.definitionId &&
          other.holder === candidate.holder,
      ).length > 1,
  )?.definitionId as LibraryDefinitionId | undefined;
  const item = templateOf(origin);
  if (!origin || !item) return undefined;
  // (A crumb Link's `{href}` is the item's address, not a content place — ADR-256 Phase 5a.)
  const placeholder = (props: Readonly<Record<string, unknown>> | undefined) =>
    Object.entries(props ?? {}).some(
      ([key, value]) =>
        key !== "href" && typeof value === "string" && /^\{.+\}$/.test(value),
    );
  let labelled = false;
  // (Down through a box with no placeholder of its own — a TreeItem's · SideNavItem's row content
  //  and link hold the label Text; ADR-300 Phase 4.)
  const partsUnder = (
    node: (typeof item)["root"],
    path: LibraryTemplateId[],
  ): ItemPart[] =>
    node.children.flatMap((id) => {
      const child = library.templates.get(id as LibraryTemplateId);
      if (!child) return [];
      const at = [...path, id as LibraryTemplateId];
      if (!placeholder(child.props)) return partsUnder(child, at);
      // The item's name: its first part that reads the owner's label, title or children (a
      // ListBoxItem's label Text, a Disclosure's header).
      const label =
        !labelled &&
        typeof child.props?.children === "string" &&
        /^\{(label|title|children)\}$/.test(child.props.children);
      labelled ||= label;
      return [{ path: at, label }];
    });
  const parts = partsUnder(item.root, [item.rootId]);
  return { origin, parts };
}

/** Only empty slots need a placeholder. Keep all template children, including repeats. */
function emptySlotPaths(graph: CatalogGraph, originId: LibraryDefinitionId) {
  const library = graph.codeLibrary;
  const rootId = library.definitions.get(originId)?.templateRootId as
    LibraryTemplateId | undefined;
  const paths: LibraryTemplateId[][] = [];
  const visit = (path: LibraryTemplateId[]) => {
    const node = library.templates.get(path[path.length - 1]!);
    if (!node) return;
    if (
      node.slot &&
      path.length > 1 &&
      !node.children.length &&
      !catalogSlotDrawsOwnContent(node.props)
    )
      paths.push(path);
    for (const child of node.children) visit([...path, child]);
  };
  if (rootId) visit([rootId]);
  return paths;
}

/**
 * The Layers rows read so far, by the page's root entry (a new one each time the page is laid out)
 * and the document revision they were read at: a step (Delete component removes the ◆ root) runs
 * the Layers rebuild before the page is laid out again, and rows read before it would still name
 * the removed root (user 2026-10-21 — DANGLING_CHILD on the dissolve step).
 */
const pageRows = new WeakMap<
  object,
  Map<string, { revision: number; rows: CatalogPosition[] }>
>();
/**
 * The Layers rows of a Components page node, where they differ from its drawn children: the page
 * lists its cards (a group per component, numbered order) and a card what it holds — the origin,
 * the origin's parts and its instances, side by side; the column, line and cell frames are
 * layout only. `undefined` = the node's own children (an origin's own template).
 */
export function catalogComponentsPageRows(
  reader: CatalogReader,
  position: CatalogPosition,
): CatalogPosition[] | undefined {
  // The derived card ids carry their page prefix. Cache against that page's root.
  const page = reader.getEntry(
    position.sourceId.startsWith(PROJECT_ORIGIN_VIEW_NODE)
      ? PROJECT_ORIGIN_VIEW_NODE
      : ORIGIN_VIEW_NODE,
  );
  if (!page) return undefined;
  let rows = pageRows.get(page);
  if (!rows) pageRows.set(page, (rows = new Map()));
  const known = rows.get(position.identity);
  if (known && known.revision === reader.revision) return known.rows;
  const read = readPageRows(reader, position);
  if (!read) return undefined;
  rows.set(position.identity, { revision: reader.revision, rows: read });
  return read;
}
function readPageRows(
  reader: CatalogReader,
  position: CatalogPosition,
): CatalogPosition[] | undefined {
  if (position.target.kind !== "node") return undefined;
  const id = position.target.id;
  const isPageRoot = isComponentsViewRoot(id);
  if (!isPageRoot && !isPageCard(id)) return undefined;
  // A row's identity carries its drawn ancestry: rows are found by walking the page's frames.
  const found: CatalogPosition[] = [];
  const walk = (from: CatalogPosition, wanted: (id: string) => boolean) => {
    for (const child of childPositions(reader, from)) {
      if (wanted(child.sourceId)) found.push(child);
      else if (child.definitionId === FRAME) walk(child, wanted);
    }
  };
  // A project component's origin (the Local page's ◆ — ADR-279, the definition's template root).
  const isProjectOrigin = (nodeId: string) =>
    nodeId.startsWith("project:node:") &&
    !nodeId.startsWith(ORIGIN_VIEW_NODE) &&
    reader.definitionOfTemplateRoot(nodeId as NodeId) !== undefined;
  // The project components page lists its cards as the Library page does — a group row per
  // component (the Canvas selects the card the same way), in the project's order — and a card
  // its origin (2026-10-22 user 「Library 와 동일한 통일된 패턴」; before, the origins stood
  // directly under the page body and a selected card had no row).
  if (id === PROJECT_ORIGIN_VIEW_NODE) {
    walk(position, isPageCard);
    const order = new Map<string, number>(
      catalogProjectComponents(reader).map((component, index) => [
        projectComponentCardId(component.id),
        index,
      ]),
    );
    return found
      .filter((card) => order.has(card.sourceId))
      .sort((a, b) => order.get(a.sourceId)! - order.get(b.sourceId)!);
  }
  if (isPageRoot) {
    // Follow the same order as the Library grid and the mobile layout.
    walk(position, isPageCard);
    return found;
  }
  // A card: the origin and its instances (a theme card: its values; a Local card: its ◆), side
  // by side.
  walk(
    position,
    (nodeId) =>
      originOfEditableSample(nodeId) !== undefined ||
      originOfPageInstance(nodeId) !== undefined ||
      isThemeSample(nodeId) ||
      isProjectOrigin(nodeId),
  );
  return found;
}

/** A sample in a line and the caption lines under it. */
interface PageCell {
  sample: NodeId;
  captions: readonly NodeId[];
}

/**
 * The drawing kit of a components page: its entries (each computed on read), the theme colors,
 * and what a page is made of — cards of named lines on a grid body.
 */
function pageKit(
  graph: CatalogGraph,
  mode: "light" | "dark",
  /** The cards' width: their grid column's (Library) or their contents' (Local). */
  cardWidth: "100%" | "fit-content" = "fit-content",
) {
  const library = graph.library;
  // The page's own colors are the theme's, kept as token refs — the page is stored in the document
  // the first time it opens, so a resolved hex would freeze the theme it was made under (user
  // 2026-12-15 「accent 를 바꿔도 Colors 에 반영이 안된다」).
  // The value is the token's CSS variable (`tokenToCSSVar` — the panel's form, which
  // `catalogStyleWrites` stores as the `{color.*}` token; hand-written `{color.x}` text is a literal).
  const color = (name: string) => tokenToCSSVar(`{color.${name}}` as TokenRef);
  const MUTED_COLOR = color("neutral-subdued");
  const entries = new Map<NodeId, () => NodeEntry>();
  const fixed = (entry: NodeEntry) => {
    entries.set(entry.id, () => entry);
    return entry.id;
  };
  const textId = catalogPaletteDefinitionId(library, "Text");
  const text = (
    id: NodeId,
    value: string,
    style: Record<string, unknown>,
    name = value,
  ) =>
    fixed(
      node(id, textId, {
        name,
        props: catalogCreationProps(graph, textId, "Text", {
          children: value,
        }),
        ...catalogCreationStyle({ style }),
      }),
    );
  const frame = (
    id: NodeId,
    name: string,
    children: NodeId[],
    style: Record<string, unknown>,
    extra: Partial<NodeEntry> = {},
  ) =>
    fixed(
      node(id, FRAME, {
        name,
        children,
        ...catalogCreationStyle({ style: { display: "flex", ...style } }),
        ...extra,
      }),
    );
  /** A cell's caption (`at` > 0: a muted second line). */
  const caption = (id: NodeId, value: string, at = 0) =>
    text(id, value, {
      fontSize: at === 0 ? 11 : 10,
      color: MUTED_COLOR,
    });
  /**
   * A named line of cells (user 2026-10-25 — no frame per line or per cell): its name, then its
   * cells on a grid of `perLine` columns. Captioned cells (a theme card's) go in grids of one row
   * of samples each, their captions on the rows under it, so each sample stands over its caption;
   * a component card's cells have none (Layers marks them ◆ · ◇) and wrap on one grid. Captions sit on one baseline (`end`);
   * the Origin line's samples on top (`start`: the origin's empty slot is shorter than the filled
   * instance beside it — 2026-10-21). `track`: a fixed column width (a sample that fills its
   * cell). The grids are `<id>/1`, `<id>/2` … (the first holds a card's ◆).
   */
  const line = (
    id: string,
    name: string | undefined,
    cells: readonly PageCell[],
    options: {
      alignItems?: "end" | "start";
      track?: number;
      perLine?: number;
      /** Equal `1fr` columns across the card's width (a Chart's types — user 2026-10-25). */
      fill?: boolean;
    } = {},
  ): NodeId[] => {
    const perLine = Math.max(
      1,
      options.perLine ??
        (options.track
          ? Math.floor((LINE_WIDTH + CELL_GAP) / (options.track + CELL_GAP))
          : PER_LINE),
    );
    const ids: NodeId[] =
      name === undefined
        ? []
        : [
            text(`${id}/label` as NodeId, name, {
              fontSize: 12,
              fontWeight: 600,
            }),
          ];
    // Uncaptioned cells (a component card's — user 2026-10-25 「origin, instance 표시 텍스트 제거」)
    // wrap in one flex row (user 2026-10-25 「줄 grid 를 flex-wrap 으로」: five `auto` columns of
    // states widened the mobile page's one column): no caption row to keep under its sample.
    const captioned = cells.some((cell) => cell.captions.length > 0);
    const step = captioned ? perLine : cells.length;
    const wrap = !captioned && !options.fill;
    for (let at = 0; at < cells.length; at += step) {
      const chunk = cells.slice(at, at + step);
      const rows = Math.max(0, ...chunk.map((cell) => cell.captions.length));
      ids.push(
        frame(
          `${id}/${at / step + 1}` as NodeId,
          name ?? "Samples",
          [
            ...chunk.map((cell) => cell.sample),
            ...Array.from({ length: rows }, (_, row) =>
              chunk.flatMap((cell) =>
                cell.captions[row] ? [cell.captions[row]] : [],
              ),
            ).flat(),
          ],
          wrap
            ? {
                flexDirection: "row",
                flexWrap: "wrap",
                // (The card's width — a line as wide as its cells never wraps.)
                width: "100%",
                alignItems:
                  (options.alignItems ?? "end") === "end"
                    ? "flex-end"
                    : "flex-start",
                columnGap: `${CELL_GAP}px`,
                rowGap: `${CELL_GAP}px`,
              }
            : {
                display: "grid",
                gridTemplateColumns: chunk
                  .slice(0, perLine)
                  .map(() =>
                    options.fill
                      ? "1fr"
                      : options.track
                        ? `${options.track}px`
                        : "auto",
                  )
                  .join(" "),
                ...(options.fill ? { width: "100%" } : {}),
                alignItems: options.alignItems ?? "end",
                columnGap: `${CELL_GAP}px`,
                rowGap: "6px",
              },
        ),
      );
    }
    return ids;
  };

  /**
   * A Library card's place on the tablet page (both its columns when it is wider than six of the
   * desktop's twelve, else one) and the mobile page (its one): the desktop's lines and fixed height
   * go — the grid places the card and it is as tall as its contents.
   */
  const placementLayers = (
    columns: number,
    fixedHeight: boolean,
  ): Partial<NodeEntry> => {
    const layer = (end: string) => {
      const written = catalogCreationStyle({
        style: {
          gridColumnStart: "auto",
          gridColumnEnd: end,
          gridRowStart: "auto",
          gridRowEnd: "auto",
          ...(fixedHeight ? { height: "auto" } : {}),
        },
      });
      return {
        layout: written.layout!,
        ...(fixedHeight ? { sizing: written.sizing } : {}),
      };
    };
    return {
      responsive: {
        tablet: layer(columns > 6 ? "span 2" : "auto"),
        mobile: layer("auto"),
      },
    };
  };
  const cards: NodeId[] = [];
  const cardNames = new Map<NodeId, string>();
  /** A card (in the order the cards are made): its title, then its lines. */
  const card = (
    cardId: NodeId,
    titleId: NodeId,
    name: string,
    lines: NodeId[],
    caption: string = name,
    /** The width its contents fill (a field's ◆ — a `%` width of an auto track is nothing). */
    contentWidth?: number,
  ) => {
    const title = text(
      titleId,
      // (No number before it — user 2026-10-25 「num. 제거」.)
      caption.toUpperCase(),
      { fontSize: 12, fontWeight: 700 },
    );
    cards.push(
      // (A Library card is its grid area's width, its min · max sizes auto — user 2026-10-25
      // 「Library page 에 body 아래 자식의 width 는 100%」 · 「minWidth, maxWidth, minHeight,
      // maxHeight 는 auto」; a Local card as wide as its contents — 「fit-content 로」 — at least
      // its wide origin's. Its place on the grid is set when the body is finished.)
      frame(cardId, name, [title, ...lines], {
        width: cardWidth,
        ...(contentWidth && cardWidth === "fit-content"
          ? { minWidth: contentWidth + 2 * CARD_PADDING }
          : {}),
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 12,
        padding: CARD_PADDING,
        backgroundColor: color("base"),
        borderRadius: 12,
      }),
    );
    if (cardWidth === "100%") cardNames.set(cardId, name);
  };

  /** Only Library authors a grid. Local uses the same Body as a new page. */
  const finish = (rootId: NodeId) => {
    if (rootId === PROJECT_ORIGIN_VIEW_NODE) {
      fixed(newCatalogPageBody(rootId, cards));
      return entries;
    }
    const columns = (breakpoint: "tablet" | "mobile") => ({
      layout: catalogCreationStyle({
        style: {
          gridTemplateColumns: equalTracks(BODY_COLUMNS[breakpoint]),
          // (The desktop's implicit rows go: a card is as tall as its contents.)
          gridAutoRows: "auto",
        },
      }).layout!,
    });
    const placed = placeLibraryCards(cardNames);
    cards.splice(0, cards.length, ...placed.map(({ item }) => item));
    for (const place of placed) {
      const id = place.item;
      const entry = entries.get(id)!();
      const [, rows] =
        LIBRARY_CARD_AREA[cardNames.get(id)!] ?? DEFAULT_CARD_AREA;
      const written = catalogCreationStyle({
        style: {
          gridColumnStart: String(place.column + 1),
          gridColumnEnd: `span ${place.columns}`,
          gridRowStart: String(place.row + 1),
          gridRowEnd: `span ${place.rows}`,
          // (A card with rows fills its grid area — 100%, the spans decide the size: one row 144px,
          // two 304px. One with none is as tall as its contents, not stretched to its row.)
          ...(rows ? { height: "100%" } : { alignSelf: "flex-start" }),
        },
      });
      entries.set(id, () => ({
        ...entry,
        layout: { ...entry.layout, ...written.layout },
        sizing: { ...entry.sizing, ...written.sizing },
        ...placementLayers(place.columns, rows !== undefined),
      }));
    }
    fixed(
      node(rootId, BODY_DEFINITION, {
        children: cards,
        responsive: { tablet: columns("tablet"), mobile: columns("mobile") },
        ...catalogCreationStyle({
          style: {
            display: "grid",
            gridTemplateColumns: equalTracks(LIBRARY_DESKTOP_COLUMNS),
            // (Rows 「Auto」 — no row template, so no row count: every row is one unit high, so a
            // card's rows add up to its area. `1fr` rows all grew to the tallest card's need, and
            // rows of their contents' height left the holes and the cards out of step.)
            gridAutoRows: `${LIBRARY_ROW_UNIT}px`,
            gap: GAP,
            padding: PAGE_PADDING,
            backgroundColor: color("pasteboard"),
          },
        }),
      }),
    );
    return entries;
  };
  return {
    library,
    color,
    entries,
    fixed,
    text,
    frame,
    caption,
    line,
    card,
    finish,
  };
}

export function catalogComponentsPageEntries(
  graph: CatalogGraph,
  mode: "light" | "dark" = "light",
  /** Filled with the origins' display text (`CatalogGraph.setOriginDisplayBindings`). */
  display = new Map<string, Readonly<Record<string, string>>>(),
): Map<NodeId, () => NodeEntry> {
  const {
    library,
    color,
    entries,
    fixed,
    text,
    frame,
    caption,
    line,
    card,
    finish,
  } = pageKit(graph, mode, "100%");
  // ADR-282: the card's structure is the library template's (stable ids); an unlocked origin's
  // instances project its copy, so every address the page writes goes through the copies.
  const code = graph.codeLibrary;
  const forks = originForksOf((id) => graph.getEntry(id), graph.projectId);
  const copyOf = new Map<string, string>();
  for (const fork of forks.values())
    for (const [templateId, nodeId] of Object.entries(fork.templateMap))
      copyOf.set(templateId, nodeId);
  const throughCopies = <T extends string>(ids: readonly T[]): T[] =>
    ids.map((id) => (copyOf.get(id) ?? id) as T);
  const address = (
    instances: readonly string[],
    templatePath: readonly string[],
  ) =>
    ({
      instances: throughCopies(instances),
      templatePath: throughCopies(templatePath),
    }) as InstanceAddress;
  const stateIds = new Map<string, LibraryDefinitionId[]>();
  for (const id of library.definitions.keys()) {
    const at = id.indexOf("--");
    if (at < 0) continue;
    const base = id.slice(0, at);
    stateIds.set(base, [...(stateIds.get(base) ?? []), id]);
  }

  // The theme first: its colors (no Icons card — user 2026-10-25 「03.icon 카드 전체 제거」) —
  // the values every component below is drawn with.
  const theme = (...path: string[]) => part("theme", ...path);
  // Each theme card follows the component cards: a color a theme axis sets as an origin (◆), the
  // values derived from it as instances (◇) — a grouping for reading, not a document relation.
  {
    // The first two rows of colors follow the order of shadcn
    // `/create`'s preview (background · foreground · primary · secondary · muted · accent · border ·
    // chart 1 – 5), named by that role and set by the theme's accent and tone (user 2026-12-15).
    // The full table reads in the Design panel and the Themes panel.
    const SWATCHES: readonly (readonly [token: string, role: string])[] = [
      ["base", "background"],
      ["neutral", "foreground"],
      ["accent", "primary"],
      ["neutral-subtle", "secondary"],
      ["layer-1", "muted"],
      ["accent-subtle", "accent"],
      ["border", "border"],
      ["chart-accent-1", "chart-1"],
      ["chart-accent-2", "chart-2"],
      ["chart-accent-3", "chart-3"],
      ["chart-accent-4", "chart-4"],
      ["chart-accent-5", "chart-5"],
    ];
    // A 24 × 24 swatch over its name — no hex line (user 2026-11-27 「견본 격자, hex 빼기, 크기도
    // 24*24」: 44px swatches over two caption lines made the card 1440px tall). The value reads in
    // the Design panel when the swatch is selected.
    const swatch = (token: string, role: string, key = token) =>
      frame(
        theme("colors", "cell", key),
        role,
        [
          frame(themeSampleId("colors", key), token, [], {
            width: 24,
            height: 24,
            flexShrink: 0,
            backgroundColor: color(token),
            borderRadius: 4,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: color("border"),
          }),
          caption(theme("colors", key, "caption", "0"), role),
        ],
        { flexDirection: "column", alignItems: "flex-start", gap: 6 },
      );
    // Six columns, three rows — three columns on the mobile page, where the role
    // names (`background`) would not fit six.
    const grid = frame(
      SWATCH_GRID,
      "Swatches",
      [
        ...SWATCHES.map(([token, role]) => swatch(token, role)),
        ...SEMANTIC_COLORS.map((token) =>
          swatch(token, token, semanticKey(token)),
        ),
      ],
      {
        display: "grid",
        gridTemplateColumns: equalTracks(6),
        width: "100%",
        columnGap: 8,
        rowGap: 14,
      },
      {
        responsive: {
          mobile: {
            layout: catalogCreationStyle({
              style: { gridTemplateColumns: equalTracks(3) },
            }).layout!,
          },
        },
      },
    );
    card(theme("colors", "card"), theme("colors", "title"), "Colors", [grid]);
  }
  // (No Typography · Spacing cards — user 2026-11-27 「typo, spacing 은 빼도 되지 않을까」: they
  //  took a card row; the type scale is edited in the Themes panel.)

  /**
   * ADR-282 Decision 3: an unlocked origin's ◆ is its copy's root itself (an owned node — every
   * edit command works on it, as on a Local page card's); the holder draws it in place of the
   * sample while the copy is there (read on each read).
   */
  const drawCopy = (holder: NodeId, sampleId: NodeId, copyRoot: NodeId) => {
    const laidOut = entries.get(holder)!();
    entries.set(holder, () => ({
      ...laidOut,
      children: laidOut.children.map((child) =>
        child === sampleId && graph.getEntry(copyRoot) ? copyRoot : child,
      ),
    }));
  };
  const origins = catalogBuiltinOrigins(library);
  const cardOrigins = new Set<string>(origins.map((origin) => origin.id));
  origins.forEach((origin) => {
    const nested = nestedLibraryOrigin(graph, origin.id);
    const inside = libraryCardOwner(origin.id) !== origin.id;
    const facets = originFacets(
      graph,
      origin.id,
      stateIds.get(origin.id) ?? [],
    );
    const base = (...path: string[]) => part("origin", origin.id, ...path);
    // A composed origin without states (a field, a list) fills a fixed cell; a stateful one
    // (Button, Checkbox) is as small as a leaf. A base part that fills its container (the
    // Input — ADR-253) takes the same cell: a `%` width of a fit-content cell is nothing.
    const wide =
      (facets.composed || origin.category === "parts") &&
      facets.states.length === 0 &&
      facets.fills;
    const cellWidth = wide
      ? (WIDER_CELL[origin.name] ?? COMPOSED_CELL_WIDTH)
      : undefined;
    const sampleId = originSampleId(origin.id);
    // Both modes draw the whole template. Only an empty slot needs a hatched box.
    const slotPatches = emptySlotPaths(graph, origin.id).map((path) => ({
      kind: "patch" as const,
      address: address([sampleId], path),
      visual: { width: set(wide ? "100%" : 160), minHeight: set(40) },
    }));
    // ADR-278: an overlay origin's body (its root's Modal · Popover · Tooltip child) is drawn
    // open beside the trigger — a display state at that position; the page's instances and the
    // page canvas keep it closed.
    const originRootId = (
      code.definitions.get(origin.id) as
        { templateRootId?: LibraryTemplateId } | undefined
    )?.templateRootId;
    const overlayId = OPEN_BODY_ORIGINS.has(origin.name)
      ? code.templates
          .get(originRootId!)
          ?.children.find((id) =>
            CLOSED_OVERLAY_TYPES.has(
              code.templates.get(id as LibraryTemplateId)?.definitionId ?? "",
            ),
          )
      : undefined;
    // (ADR-282: an unlocked origin's ◆ is its copy's root — `drawCopy`; its instances follow.)
    const forkRoot = forks.get(origin.id)?.templateRootId;
    // A Dialog's body (its Modal and the Dialog in it) fills the card's width, under the trigger
    // (user 2026-10-25 「dialog 아래 body line, Modal, Dialog 3개 모두 width:100%」).
    const fullBody = origin.name === "Dialog";
    const bodyPath = overlayId
      ? [originRootId!, overlayId as LibraryTemplateId]
      : undefined;
    const FULL_WIDTH = { width: set("100%") };
    const toggleRoot = TOGGLE_EXAMPLES.has(origin.name) && originRootId;
    const samplePatches = [
      ...(toggleRoot
        ? [
            {
              kind: "patch" as const,
              address: address([sampleId], [toggleRoot]),
              displayState: "unselected" as const,
            },
          ]
        : []),
      ...slotPatches,
      ...(nested?.holderSelection
        ? [
            {
              kind: "patch" as const,
              address: address([sampleId], nested.path.slice(0, -1)),
              props: nested.holderSelection,
            },
          ]
        : []),
      ...(nested
        ? [
            {
              kind: "replace" as const,
              address: address([sampleId], nested.path),
              replacementId: librarySample(graph, nested.partId),
            },
          ]
        : []),
      ...(bodyPath
        ? [
            {
              kind: "patch" as const,
              address: address([sampleId], bodyPath),
              displayState: "open" as const,
              ...(fullBody ? { visual: FULL_WIDTH } : {}),
            },
            ...(fullBody
              ? (code.templates.get(bodyPath[1]!)?.children ?? []).map(
                  (child) => ({
                    kind: "patch" as const,
                    address: address(
                      [sampleId],
                      [...bodyPath, child as LibraryTemplateId],
                    ),
                    visual: FULL_WIDTH,
                  }),
                )
              : []),
          ]
        : []),
    ];
    entries.set(sampleId, () => {
      const override = catalogOriginOverride(graph, origin.id);
      return node(sampleId, origin.id, {
        name: catalogDefinitionTitle(graph, origin.id),
        props: override?.defaults ?? {},
        visual: {
          ...sampleFields(SAMPLE_VISUAL[origin.name]).visual,
          ...override?.visual,
        },
        ...sampleLayout(SAMPLE_VISUAL[origin.name]),
        ...(samplePatches.length > 0
          ? { descendantOverrides: samplePatches }
          : {}),
      });
    });
    if (inside) return;
    /** An instance of the origin (or of one of its state variants) over its caption. */
    const instance = (
      key: string,
      label: string,
      definitionId: LibraryDefinitionId,
      props: NodeEntry["props"],
    ): PageCell => ({
      sample: fixed(
        node(originInstanceId(origin.id, key), definitionId, {
          name: `${origin.name} / ${key.split("/").map(titleCase).join(" / ")}`,
          props,
        }),
      ),
      captions: [],
    });
    /**
     * A variant cell's props in their S2 form — a rule variant the load migrates (a Checkbox's
     * `default` · `emphasized`) is written as the load would read it, so the stored card is what
     * reopens (a transaction refuses the old form — invariants F3).
     */
    const variantProps = (variant: string): NodeEntry["props"] => {
      const migrate = CATALOG_S2_PROP_MIGRATIONS[origin.name]?.variant;
      return Object.fromEntries(
        Object.entries(migrate ? migrate(variant) : { variant }).map(
          ([key, value]) => [key, set(value)],
        ),
      );
    };
    // ADR-278 (user decision 2): the open body stands right of the trigger (a Dialog's · a Popover's under it) — a line of its own
    // (the trigger node draws no box of its own, `display: contents`). The frame is layout only
    // (not a Layers row on a derived page).
    // (A Dialog's and a Popover's body stand under their trigger — user 2026-10-25 「dialog -
    // body line 의 row → column」 · 「popover 아래 body line - column」; a Dialog's line fills the
    // card — 「width:100%」.)
    // Every card is a frame: its title, then a stage frame (content centered both ways — user
    // 2026-12-15 「Frame - title - frame: alignment center center - component」) holding the
    // origin's sample, then its other lines. An overlay's stage is its body line (its id stays).
    const stageChildren = [sampleId];
    if (toggleRoot) {
      const id = originInstanceId(origin.id, "selected");
      stageChildren.push(
        fixed(
          node(id, origin.id, {
            name: `${origin.name} / Selected`,
            descendantOverrides: [
              {
                kind: "patch",
                address: address([id], [toggleRoot]),
                props: { isSelected: set(true) },
              },
            ],
          }),
        ),
      );
    }
    const stage = frame(
      overlayId ? base("origin", "body-line") : base("origin", "stage"),
      overlayId ? "Body line" : "Stage",
      stageChildren,
      {
        flexDirection:
          (toggleRoot && origin.name !== "ToggleButton") ||
          origin.name === "Dialog" ||
          origin.name === "Popover" ||
          origin.name === "Sheet"
            ? "column"
            : "row",
        width: "100%",
        // (A card with a height of its own: the stage takes what its title and lines leave.)
        flexGrow: 1,
        gap: origin.name === "ToggleButton" ? 8 : 12,
        alignItems: "center",
        justifyContent: "center",
      },
    );
    // Selection examples share the stage, without adding an Item or States line.
    const originCells: PageCell[] = [
      {
        sample: stage,
        captions: [],
      },
    ];
    // Collections that host an editable item keep all their siblings on the stage.
    const lines: NodeId[] = [];
    let linesName = "Types";
    const items = nested?.pair.item
      ? undefined
      : originItems(graph, origin.id, stateIds, cardOrigins);
    if (nested?.pair.item) {
      const { first, partId } = nested;
      const id = originSampleId(partId);
      entries.set(id, () => {
        const sample = libraryItemSample(graph, id, first);
        const override = catalogOriginOverride(graph, partId);
        return {
          ...sample,
          name: catalogDefinitionTitle(graph, partId).split("/")[0],
          props: { ...sample.props, ...override?.defaults },
          visual: override?.visual ?? {},
        };
      });
    } else if (items && NO_ITEMS_LINE.has(origin.name)) {
      // (Its origin alone.)
    } else if (items) {
      // A collection: the states are its item origin's (the collection's own variant only tints
      // its hover) — the item at rest and in each state, drawn on its own so its display state
      // shows (inside the collection the collection's selection decides).
      const states = [items.origin];
      linesName = "Item";
      // The item origin itself first (◆ — its editable sample, as a card's origin: its props and
      // styles are the project's override of the item origin; user 2026-10-13 「Item 줄 맨 앞에 ◆
      // 원본 칸」), its parts filled in as the instances beside it — unless it has a card of its
      // own (a ButtonGroup's Button, a Breadcrumbs' Link): a sample stands in one place.
      const itemSampleId = originSampleId(items.origin);
      const itemTitle = catalogDefinitionTitle(graph, items.origin);
      const itemOriginCell = !cardOrigins.has(items.origin);
      // (An unlocked item origin's ◆ is its copy's root, as a card's origin — ADR-282.)
      const itemFork = forks.get(items.origin)?.templateRootId;
      // (Its parts read its holder's props: the copy root shows the sample's 「Item」 and leaves
      // the other placeholders empty — their `presentWhen` drops them, as the sample's patches.)
      if (itemOriginCell) {
        const shown: Record<string, string> = {};
        for (const part of items.parts)
          for (const [key, value] of Object.entries(
            code.templates.get(part.path.at(-1)!)?.props ?? {},
          )) {
            const bound =
              key !== "href" && typeof value === "string"
                ? /^\{(\w+)\}$/.exec(value)?.[1]
                : undefined;
            if (bound)
              shown[bound] = part.label && key === "children" ? "Item" : "";
          }
        display.set(items.origin, shown);
      }
      if (itemOriginCell)
        entries.set(itemSampleId, () => {
          const override = catalogOriginOverride(graph, items.origin);
          return node(itemSampleId, items.origin, {
            name: itemTitle,
            props: override?.defaults ?? {},
            visual: override?.visual ?? {},
            descendantOverrides: items.parts.map((item) => ({
              kind: "patch" as const,
              address: address([itemSampleId], item.path),
              ...(item.label
                ? { props: { children: set("Item") } }
                : { enabled: false }),
            })),
          });
        });
      lines.push(
        ...line(base("line", "items"), "Item", [
          ...(itemOriginCell
            ? [
                {
                  sample: itemSampleId,
                  captions: [],
                },
              ]
            : []),
          ...states.map((stateId): PageCell => {
            const title = catalogDefinitionTitle(graph, stateId);
            const label = title
              .slice(title.indexOf("/") + 1)
              .replace(/\//g, " / ");
            const id = originInstanceId(origin.id, `item/${label}`);
            const stateRoot = code.definitions.get(stateId);
            // A state variant's template root is the nested instance the patch goes through.
            const instances = [
              id,
              ...(stateId !== items.origin &&
              stateRoot &&
              "templateRootId" in stateRoot &&
              stateRoot.templateRootId
                ? [stateRoot.templateRootId]
                : []),
            ];
            return {
              sample: fixed(
                node(id, stateId, {
                  name: `${origin.name} / Item / ${label}`,
                  descendantOverrides: items.parts.map((item) => ({
                    kind: "patch" as const,
                    address: address(instances, item.path),
                    ...(item.label
                      ? { props: { children: set("Item") } }
                      : { enabled: false }),
                  })),
                }),
              ),
              captions: [],
            };
          }),
        ]),
      );
      // (Read on each read, as the card's Origin line — ADR-282.)
      if (itemOriginCell && itemFork)
        drawCopy(base("line", "items", "1"), itemSampleId, itemFork);
    } else {
      // The variants side by side, each at rest — no state instances (Disabled · Hover · Pressed ·
      // Focus Visible; user 2026-12-15 「library 에 불필요한 instance 는 제거」 — the states are the
      // rule's paint, read in the Design panel). A single variant is the origin itself: no line.
      const variants = facets.variants.filter(
        (variant) => !SKIPPED_VARIANT_LINES[origin.name]?.has(variant),
      );
      if (variants.length > 1 && !NO_VARIANTS_LINE.has(origin.name)) {
        linesName = "Variants";
        lines.push(
          ...line(
            base("line", "variants"),
            "Variants",
            variants.map((variant) =>
              instance(
                variant,
                titleCase(variant),
                origin.id,
                variantProps(variant),
              ),
            ),
            { track: cellWidth },
          ),
        );
      }
    }
    // The palette's creation variants of the origin (a Chart's chart types — user 2026-10-06):
    // an instance of each, with the props the palette creates it with, two to a line — two `1fr`
    // columns, each instance its column's width (user 2026-10-25: fixed 248px columns widened
    // the mobile page's one column to 512) — the ◆ sample's page size (`SAMPLE_VISUAL`).
    if (
      origin.kinds &&
      origin.kinds.length > 1 &&
      !NO_TYPES_LINE.has(origin.name)
    ) {
      lines.push(
        ...line(
          base("line", "types"),
          "Types",
          origin.kinds.map((kind) => {
            // The definition the palette item places — a Table card's Gantt is the Gantt group
            // origin, not a Table (`catalogPaletteItemDefinition`).
            const placed = catalogPaletteItemDefinition(
              graph.library,
              origin.name,
              kind.initialProps,
            );
            return {
              sample: fixed(
                node(
                  originInstanceId(origin.id, `type/${kind.key}`),
                  placed.definitionId,
                  {
                    name: `${origin.name} / ${kind.label}`,
                    props: catalogCreationProps(
                      graph,
                      placed.definitionId,
                      origin.name,
                      // ADR-306 — a Chart family type's sample rows come from its chunk: filled
                      //   when the family is loaded; a page laid out before that holds no rows
                      //   (open item — breakdown §10 Phase 2).
                      placed.initialProps &&
                        completeChartCreationPropsSync(placed.initialProps),
                    ),
                    ...sampleFields(
                      SAMPLE_VISUAL[origin.name] ?? { width: "100%" },
                    ),
                  },
                ),
              ),
              captions: [],
            };
          }),
          { perLine: 2, fill: true },
        ),
      );
    }
    // The card's stage frame holds the origin's cells, right under its title (user 2026-10-25 「원본 자식은 타이틀
    // 아래 바로」): the stage draws the ◆ (`registerDrawnOrigins`), its other lines follow.
    const holder = stage;
    // (A base part's card is titled as one: the Parts section closes the page — 2026-10-21.)
    card(
      base("card"),
      base("title"),
      origin.name,
      [
        ...originCells.map((cell) => cell.sample),
        // The card's third frame: its Variants or Item line (user 2026-12-15 「Frame - title - frame
        // (center) - frame (Variants or Item)」).
        ...(lines.length > 0
          ? [
              frame(base("lines"), linesName, lines, {
                flexDirection: "column",
                alignItems: "flex-start",
                width: "100%",
                gap: 12,
              }),
            ]
          : []),
      ],
      // (An unlocked origin's card says so — its template is the project's copy, ADR-282 R6.)
      `${origin.category === "parts" ? `${origin.name} · part` : origin.name}${forkRoot ? " · unlocked" : ""}`,
      cellWidth,
    );
    // (Read on each read: a reset — or an undo of the unlock — removes the copy before the page
    // is laid out again; the holder draws the sample until then, as a Local card's cell does.)
    if (forkRoot) drawCopy(holder, sampleId, forkRoot);
  });

  // The Library grid groups the cards independently of the insertion palette.
  return finish(ORIGIN_VIEW_NODE);
}

/**
 * The project components page (user 2026-10-14): a numbered card per component made with Create
 * component, in the project's order — its origin node itself (◆ — ADR-260: the node stands on a
 * page; the card draws that very node, so selecting, editing and deleting it there is doing so to
 * the origin; no instance beside it — user 2026-10-14 「origin 만 있으면 된다」). An origin inside
 * another listed origin is drawn in that one's card only (a node is drawn once on a page — its
 * record identity is its node id).
 */
export function catalogProjectComponentsPageEntries(
  graph: CatalogGraph,
  mode: "light" | "dark" = "light",
): Map<NodeId, () => NodeEntry> {
  const { entries, card, finish } = pageKit(graph, mode);
  const components = catalogProjectComponents(graph);
  for (const component of components) {
    const base = (...path: string[]) =>
      `${projectComponentCardId(component.id).slice(0, -"/card".length)}/${path.join("/")}` as NodeId;
    // The origin's cell: the template root itself (ADR-279 — the definition owns it; edited
    // here), under the card's title only (user 2026-10-14 — no "Origin" line label, no
    // caption). Read on each read: a dissolved component leaves the cell empty until the page
    // is laid out again.
    const originCell = projectComponentOriginCellId(component.id);
    entries.set(originCell, () =>
      node(originCell, FRAME, {
        name: component.name,
        children: graph.getEntry(component.rootId) ? [component.rootId] : [],
        ...catalogCreationStyle({
          style: {
            display: "flex",
            flexDirection: "column",
            width: LINE_WIDTH,
            flexShrink: 0,
          },
        }),
      }),
    );
    card(projectComponentCardId(component.id), base("title"), component.name, [
      originCell,
    ]);
  }
  return finish(PROJECT_ORIGIN_VIEW_NODE);
}

/**
 * The project's components the project components page lists (project order): every component —
 * its origin on a page, or deleted (its definition keeps it, hidden — Restore origin on an
 * instance brings it back): the page is where a deleted origin is found (user 2026-10-14).
 */
export function catalogProjectComponents(
  graph: CatalogReader,
): { id: EntryId<"definition">; name: string; rootId: NodeId }[] {
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") return [];
  return project.definitionIds.flatMap((id) => {
    const definition = graph.getEntry(id);
    return definition?.kind === "definition" &&
      definition.usage !== "layout" &&
      definition.templateRootId &&
      graph.getEntry(definition.templateRootId)
      ? [
          {
            id: definition.id,
            name: definition.name,
            rootId: definition.templateRootId,
          },
        ]
      : [];
  });
}

/**
 * ADR-279 Decision 3 · 6: the Local page cards' scene boxes for the Canvas header layer — each
 * card gets a header (the component's name: double-click renames, × deletes the component) as a
 * page frame does. Empty unless the Local page is drawn.
 */
export function catalogProjectComponentCardFrames(
  graph: CatalogReader,
  root: {
    recordsOfSource(id: string): readonly string[];
    domInputs: ReadonlyMap<string, { parentId?: string }>;
    getGeometry(
      ids: Iterable<string>,
    ): ReadonlyMap<
      string,
      { x: number; y: number; width: number; height: number }
    >;
  },
): {
  id: EntryId<"definition">;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
}[] {
  if (!graph.getEntry(PROJECT_ORIGIN_VIEW_NODE)) return [];
  const frames: ReturnType<typeof catalogProjectComponentCardFrames> = [];
  for (const component of catalogProjectComponents(graph)) {
    const cardId = projectComponentCardId(component.id);
    const stored = componentPageNodeId(cardId);
    const [record] = root.recordsOfSource(
      graph.getEntry(stored) ? stored : cardId,
    );
    if (!record) continue;
    // Geometry is parent-relative: the card's scene box sums its ancestors' (column · page root).
    const chain: string[] = [];
    for (
      let at: string | undefined = record;
      at && at !== "catalog:root";
      at = root.domInputs.get(at)?.parentId
    )
      chain.push(at);
    const boxes = root.getGeometry(chain);
    const box = boxes.get(record);
    if (!box) continue;
    let x = 0;
    let y = 0;
    for (const id of chain) {
      const ancestor = boxes.get(id);
      if (!ancestor) continue;
      x += ancestor.x;
      y += ancestor.y;
    }
    frames.push({
      id: component.id,
      title: component.name,
      x,
      y,
      width: box.width,
      height: box.height,
    });
  }
  return frames;
}

/** The page's card ids (the body's children), in drawn order. */
export function catalogComponentsPageCards(
  graph: CatalogGraph,
  view: CatalogComponentsViewId = COMPONENTS_VIEW,
): NodeId[] {
  const root = graph.getEntry(componentsViewRoot(view));
  return root?.kind === "node"
    ? [...(graph.viewNodes?.get(root.id)?.(root) ?? root).children]
    : [];
}

/** ADR-282 Phase 3: the document page a Components tab page is stored as. */
export const catalogComponentPageId = (
  view: CatalogComponentsViewId,
): EntryId<"page"> =>
  isProjectComponentsView(view) ? LOCAL_COMPONENT_PAGE : LIBRARY_COMPONENT_PAGE;

/** The frame also needs a title while the Library is still being created. */
export const catalogComponentPageTitle = (view: CatalogComponentsViewId) =>
  isProjectComponentsView(view) ? "Local" : "Library";

/** Whether the project stores this Components tab page (made the first time it opened). */
export function catalogComponentPageStored(
  graph: CatalogReader,
  view: CatalogComponentsViewId,
): boolean {
  const project = graph.getEntry(graph.projectId);
  const pageId = catalogComponentPageId(view);
  return (
    project?.kind === "project" &&
    !!project.componentPageIds?.includes(pageId) &&
    graph.getEntry(pageId)?.kind === "page"
  );
}

/** Per graph: the stored page nodes as the page makes them (one revision · color mode). */
const pageBaselines = new WeakMap<
  CatalogGraph,
  { revision: number; mode?: "light" | "dark"; nodes: Map<string, NodeEntry> }
>();
/**
 * A stored Library · Local page node as the page makes it (its body, a card, a line) — the
 * defaults its Styles reset returns to and its "modified" marks compare with (user 2026-10-25:
 * the body's grid · gap · padding are the page's, not the user's edits — as a page body's are its
 * rule's). `undefined` for any other node, or a node the page no longer makes.
 */
export function catalogComponentPageBaseline(
  graph: CatalogGraph,
  id: string,
  mode?: "light" | "dark",
): NodeEntry | undefined {
  if (
    !(isComponentPageNode(id) || isComponentsViewRoot(id)) ||
    !graph.storedEntry(id)
  )
    return undefined;
  let cached = pageBaselines.get(graph);
  if (!cached || cached.revision !== graph.revision || cached.mode !== mode) {
    const nodes = new Map<string, NodeEntry>();
    for (const entries of [
      catalogComponentsPageEntries(graph, mode),
      catalogProjectComponentsPageEntries(graph, mode),
    ])
      for (const entry of storedPageNodes(graph.commandReader, entries))
        nodes.set(entry.id, entry);
    cached = { revision: graph.revision, mode, nodes };
    pageBaselines.set(graph, cached);
  }
  return cached.nodes.get(id);
}

const libraryCardOrigins = (graph: CatalogGraph) =>
  catalogBuiltinOrigins(graph.library)
    .map(({ id }) => id)
    .filter((id) => libraryCardOwner(id) === id);

/**
 * ADR-282 Phase 3 (user 2026-10-25 「library-body = home-body」): the page as document entries,
 * made the first time the tab opens it — its derived entries stored under short document ids
 * (`componentPageNodeId`), the ◆ cells holding a reference to their origin
 * (`NodeEntry.originOf` — the origin's sample or template root is the view's, drawn first), the
 * samples left to the view. One step, no history entry (the caller runs it on open).
 */
export function catalogComponentPageCreation(
  graph: CatalogGraph,
  view: CatalogComponentsViewId,
  mode?: "light" | "dark",
): CatalogCommand {
  return (reader) => {
    const project = reader.getEntry(reader.projectId);
    if (project?.kind !== "project") throw new Error("PROJECT_ROOT_REQUIRED");
    const pageId = catalogComponentPageId(view);
    const entries = isProjectComponentsView(view)
      ? catalogProjectComponentsPageEntries(graph, mode)
      : catalogComponentsPageEntries(graph, mode);
    const ops: CatalogOperation[] = storedPageNodes(reader, entries).map(
      (entry) => ({ kind: "put", entry }),
    );
    ops.push(
      {
        kind: "put",
        entry: {
          kind: "page",
          id: pageId,
          route: isProjectComponentsView(view) ? "/local" : "/library",
          name: catalogComponentPageTitle(view),
          children: [componentsViewRoot(view)],
          // (The Library's cards — a card deleted later is not given again.)
          ...(isProjectComponentsView(view)
            ? {}
            : {
                originIds: libraryCardOrigins(graph),
              }),
        },
      },
      {
        kind: "put",
        entry: {
          ...project,
          // Chart loading can defer Library creation until after Local.
          componentPageIds: isProjectComponentsView(view)
            ? [...(project.componentPageIds ?? []), pageId]
            : [pageId, ...(project.componentPageIds ?? [])],
        },
      },
    );
    return { label: "Create components page", ops };
  };
}

/**
 * A page's derived entries as document nodes (`include`: the view ids to take — all but the
 * samples by default): ids under `componentPageNodeId`, each ◆ cell's first child — a library
 * origin's sample, or a template root a definition · override owns — kept as `originOf`.
 */
function storedPageNodes(
  reader: CatalogReader,
  entries: ReadonlyMap<NodeId, () => NodeEntry>,
  include: (viewId: NodeId) => boolean = () => true,
): NodeEntry[] {
  const stored = (id: string) => componentPageNodeId(id);
  const address = (value: InstanceAddress): InstanceAddress => ({
    instances: value.instances.map(stored) as InstanceAddress["instances"],
    templatePath: value.templatePath,
  });
  const nodes: NodeEntry[] = [];
  const taken = new Map<string, string>();
  for (const [id, compute] of entries) {
    if (originOfSample(id) || !include(id)) continue;
    // (Two view ids under one hash would make one node of two.)
    const other = taken.get(stored(id));
    if (other !== undefined && other !== id)
      throw new Error(`COMPONENT_PAGE_ID_COLLISION:${other}:${id}`);
    taken.set(stored(id), id);
    const entry = compute();
    let originOf: DefinitionId | undefined;
    const children = entry.children.filter((child) => {
      const origin =
        originOfSample(child) ??
        (child.startsWith(ORIGIN_VIEW_NODE)
          ? undefined
          : reader.definitionOfTemplateRoot(child));
      if (!origin) return true;
      originOf = origin;
      return false;
    });
    nodes.push({
      ...entry,
      id: stored(entry.id),
      children: children.map(stored),
      descendantOverrides: entry.descendantOverrides.map((override) =>
        override.kind === "patch"
          ? { ...override, address: address(override.address) }
          : override.kind === "fillSlot"
            ? {
                ...override,
                address: address(override.address),
                childIds: override.childIds.map(stored),
              }
            : {
                ...override,
                address: address(override.address),
                replacementId: stored(override.replacementId),
              },
      ),
      ...(originOf ? { originOf } : {}),
    } as NodeEntry);
  }
  return nodes;
}

/** Old Local bodies were unnamed grids. Strip only the former generated values once. */
function migrateLocalBody(root: NodeEntry): NodeEntry {
  if (root.name !== undefined) return root;
  const body = { ...root, name: newCatalogPageBody(root.id).name };
  const legacy = catalogCreationStyle({
    style: {
      display: "grid",
      gridTemplateColumns: equalTracks(3),
      gridAutoRows: "max-content",
      padding: 16,
      gap: 16,
      backgroundColor: tokenToCSSVar("{color.neutral-subtle}"),
    },
  });
  const withoutDefaults = <T extends object>(fields: T, defaults: T) => {
    const kept = { ...fields };
    for (const key in defaults)
      if (JSON.stringify(kept[key]) === JSON.stringify(defaults[key]))
        delete kept[key];
    return kept;
  };
  body.visual = withoutDefaults(root.visual, legacy.visual);
  if (root.layout) {
    body.layout = withoutDefaults(root.layout, legacy.layout!);
    if (!Object.keys(body.layout).length) delete body.layout;
  }
  if (root.responsive) {
    body.responsive = { ...root.responsive };
    for (const tier of ["tablet", "mobile"] as const) {
      const layer = body.responsive[tier];
      if (!layer?.layout) continue;
      const { gridTemplateColumns: columns, ...layout } = layer.layout;
      if (
        columns?.kind !== "set" ||
        columns.value !== equalTracks(BODY_COLUMNS[tier])
      )
        continue;
      const next = { ...layer };
      if (Object.keys(layout).length) next.layout = layout;
      else delete next.layout;
      if (Object.keys(next).length) body.responsive[tier] = next;
      else delete body.responsive[tier];
    }
    if (!Object.keys(body.responsive).length) delete body.responsive;
  }
  return body;
}

/**
 * ADR-282 Phase 3 — the stored Local page follows the project's components: a card for each
 * component it has none for (after the body's last card), none for a component that is gone (its
 * ◆ cell drew nothing). Its other content — moved cards, edited frames — stays the user's.
 * `undefined` = nothing to do. The caller runs it as a step the project takes (no history).
 */
export function catalogLocalPageSync(
  graph: CatalogGraph,
  mode?: "light" | "dark",
): CatalogCommand | undefined {
  const root = graph.storedEntry(PROJECT_ORIGIN_VIEW_NODE);
  if (root?.kind !== "node") return undefined;
  const subtree = (id: string): string[] => {
    const entry = graph.storedEntry(id);
    return entry?.kind === "node"
      ? [id, ...entry.children.flatMap(subtree)]
      : [id];
  };
  // The components the page has a card for: its ◆ cells' origins.
  const cells = new Map<string, NodeId>();
  for (const id of subtree(PROJECT_ORIGIN_VIEW_NODE)) {
    const entry = graph.storedEntry(id);
    if (entry?.kind === "node" && entry.originOf)
      cells.set(entry.originOf, entry.id);
  }
  const wanted = new Set(
    catalogProjectComponents(graph).map((item) => item.id),
  );
  const gone = [...cells].filter(([origin]) => !wanted.has(origin as never));
  const added = [...wanted].filter((id) => !cells.has(id));
  const empty = componentPageNodeId(`${PROJECT_ORIGIN_VIEW_NODE}/empty/card`);
  const placeholder = graph.storedEntry(empty);
  const emptyGone =
    placeholder?.kind === "node" &&
    placeholder.name === "No components" &&
    root.children.includes(empty) &&
    placeholder.children.every(
      (id) =>
        id === componentPageNodeId(`${PROJECT_ORIGIN_VIEW_NODE}/empty/title`) ||
        id === componentPageNodeId(`${PROJECT_ORIGIN_VIEW_NODE}/empty/text`),
    );
  const entries = catalogProjectComponentsPageEntries(graph, mode);
  // A card's title follows its component's name (a rename) while it is still the page's own —
  // its text still the node's name, as the page wrote both — a title the user wrote stays.
  const titles: NodeEntry[] = [];
  for (const [origin] of cells) {
    if (!wanted.has(origin as never)) continue;
    const viewId =
      `${projectComponentCardId(origin).slice(0, -"/card".length)}/title` as NodeId;
    const stored = graph.storedEntry(componentPageNodeId(viewId));
    const fresh = entries.get(viewId)?.();
    if (stored?.kind !== "node" || !fresh) continue;
    const text = (entry: NodeEntry) => {
      const value = entry.props.children;
      return value && typeof value === "object" && "value" in value
        ? String(value.value)
        : undefined;
    };
    const was = text(stored);
    if (was && was === stored.name && was !== text(fresh))
      titles.push({
        ...stored,
        name: text(fresh),
        props: { ...stored.props, children: fresh.props.children! },
      });
  }
  const migrated = migrateLocalBody(root);
  if (
    !gone.length &&
    !added.length &&
    !emptyGone &&
    !titles.length &&
    migrated === root
  )
    return undefined;
  return (reader) => {
    const ops: CatalogOperation[] = [];
    const parents = new Map<string, NodeEntry>();
    if (migrated !== root) parents.set(root.id, migrated);
    const parentOf = (id: string) => {
      const owner = reader.ownerOf(id);
      const entry = owner
        ? (parents.get(owner) ?? reader.getEntry(owner))
        : undefined;
      return entry?.kind === "node" ? entry : undefined;
    };
    const removeCard = (cardId: string) => {
      const parent = parentOf(cardId);
      if (parent)
        parents.set(parent.id, {
          ...parent,
          children: parent.children.filter((child) => child !== cardId),
        });
      for (const id of subtree(cardId))
        ops.push({ kind: "remove", id: id as NodeId });
    };
    for (const [, cell] of gone) {
      const card = reader.ownerOf(cell);
      if (card) removeCard(card);
    }
    if (emptyGone) removeCard(empty);
    for (const title of titles) ops.push({ kind: "put", entry: title });
    if (added.length) {
      const cardIds = new Set(
        added.map((id) => projectComponentCardId(id) as string),
      );
      const inCard = (id: NodeId) =>
        [...cardIds].some(
          (card) => id === card || id.startsWith(card.slice(0, -"card".length)),
        );
      for (const entry of storedPageNodes(reader, entries, inCard))
        ops.push({ kind: "put", entry });
      // After the body's last card.
      const body = parents.get(root.id) ?? root;
      parents.set(root.id, {
        ...body,
        children: [
          ...body.children,
          ...added.map((id) => componentPageNodeId(projectComponentCardId(id))),
        ],
      });
    }
    for (const entry of parents.values()) ops.push({ kind: "put", entry });
    return { label: "Sync components page", ops };
  };
}

/** Regroup an automatic Library grid only while all its cards are still at
 * their generated positions. A custom order, moved frame or resized area owns
 * the whole arrangement, since moving its neighbours could cause overlaps. */
function regroupAutomaticGrid(
  graph: CatalogGraph,
  root: NodeEntry,
  origins: readonly LibraryDefinitionId[],
): CatalogOperation[] {
  if (
    root.layout?.gridTemplateColumns?.kind !== "set" ||
    root.layout.gridTemplateColumns.value !==
      equalTracks(LIBRARY_DESKTOP_COLUMNS) ||
    root.children.length !== origins.length + 1 ||
    root.children[0] !== componentPageNodeId(part("theme", "colors", "card"))
  )
    return [];
  const paletteOrder = origins.every(
    (id, index) =>
      root.children[index + 1] === componentPageNodeId(originCardId(id)),
  );
  // Identify the previous grid by its changed spans. The full layout check below
  // still rejects every custom position, order or size before moving any card.
  const storedColumnEnd = (name: string) => {
    const origin = catalogPaletteDefinitionId(graph.library, name);
    if (!isLibraryOrigin(origin)) return;
    const frame = graph.storedEntry(componentPageNodeId(originCardId(origin)));
    const end =
      frame?.kind === "node" ? frame.layout?.gridColumnEnd : undefined;
    return end?.kind === "set" ? end.value : undefined;
  };
  const oldVariants = storedColumnEnd("Toast") === "span 6";
  const oldToggles = storedColumnEnd("ToggleButton") === "span 1";
  if (!paletteOrder && !oldVariants && !oldToggles) return [];
  const areas: typeof LIBRARY_CARD_AREA = {
    ...LIBRARY_CARD_AREA,
    ...(oldVariants && { Toast: [6, 3], LinkButton: [3, 2] }),
    ...(oldToggles && {
      ToggleButton: [1, 1],
      ToggleButtonGroup: [4, 1],
      DateRangePicker: [4, 1],
    }),
  };
  const cards = new Map<NodeId, string>();
  for (const id of root.children) {
    const frame = graph.storedEntry(id);
    if (frame?.kind !== "node" || !frame.name || !LIBRARY_ORDER.has(frame.name))
      return [];
    cards.set(id, frame.name);
  }
  const auto = paletteOrder
    ? placeCards(
        root.children,
        (id) => areas[cards.get(id)!]!,
        LIBRARY_DESKTOP_COLUMNS,
      )
    : placeLibraryCards(cards, areas);
  for (const [index, { item, column, row, columns, rows }] of auto.entries()) {
    if (root.children[index] !== item) return [];
    const frame = graph.storedEntry(item) as NodeEntry;
    const value = (
      key: "gridColumnStart" | "gridRowStart" | "gridColumnEnd" | "gridRowEnd",
    ) => {
      const field = frame.layout?.[key];
      return field?.kind === "set" ? field.value : undefined;
    };
    if (
      value("gridColumnStart") !== String(column + 1) ||
      value("gridRowStart") !== String(row + 1) ||
      value("gridColumnEnd") !== `span ${columns}` ||
      value("gridRowEnd") !== `span ${rows}`
    )
      return [];
  }
  const placed = placeLibraryCards(cards);
  const ops: CatalogOperation[] = [];
  for (const { item, column, row, columns, rows } of placed) {
    const frame = graph.storedEntry(item) as NodeEntry;
    ops.push({
      kind: "put",
      entry: {
        ...frame,
        layout: {
          ...frame.layout,
          gridColumnStart: set(String(column + 1)),
          gridColumnEnd: set(`span ${columns}`),
          gridRowStart: set(String(row + 1)),
          gridRowEnd: set(`span ${rows}`),
        },
      },
    });
  }
  ops.push({
    kind: "put",
    entry: { ...root, children: placed.map(({ item }) => item) },
  });
  return ops;
}

/**
 * The stored Library page follows the built-in origins (user 2026-10-31 「toast 원본이 library 에
 * 없다」 — a page stored before an origin joined the palette never drew its card): a card for each
 * origin the page has not given one yet (`PageEntry.originIds`), placed after the card of the
 * origin before it in Library order (the derived page's order — else before the next one's, else
 * last). A card the user deleted is not given again (user 2026-10-31 「Library 에서 지운 카드는
 * 다시 넣지 마라」); a page stored before the list gives every missing card once, then keeps it.
 * Its other content — moved cards, edited frames — stays the user's. `undefined` = nothing to do.
 * The caller runs it as a step the project takes (no history), as the Local page's.
 */
export function catalogLibraryPageSync(
  graph: CatalogGraph,
  mode?: "light" | "dark",
): CatalogCommand | undefined {
  const root = graph.storedEntry(ORIGIN_VIEW_NODE);
  const page = graph.storedEntry(catalogComponentPageId(COMPONENTS_VIEW));
  if (root?.kind !== "node" || page?.kind !== "page") return undefined;
  // A stored Library keeps its own Body. Migrate the previous token, never a matching hex.
  const background = root.visual.backgroundColor;
  const updateBackground =
    background?.kind === "set" &&
    typeof background.value === "object" &&
    background.value !== null &&
    "kind" in background.value &&
    background.value.kind === "token" &&
    background.value.tokenId === libraryTokenId("{color.neutral-subtle}");
  const origins = libraryCardOrigins(graph);
  const given = page.originIds ? new Set<string>(page.originIds) : undefined;
  const fresh = given ? origins.filter((id) => !given.has(id)) : origins;
  const grid = graph.storedEntry(componentPageNodeId(SWATCH_GRID));
  const cells = SEMANTIC_COLORS.map((token) =>
    part("theme", "colors", "cell", semanticKey(token)),
  );
  // Append the semantic row once to a stored twelve-swatch grid. Keep authored
  // frames, order and colors, including any edits to an existing semantic row.
  const extendGrid =
    grid?.kind === "node" &&
    grid.children.length === 12 &&
    cells.every((id) => !graph.storedEntry(componentPageNodeId(id)));
  const cardUpdates = !fresh.length
    ? regroupAutomaticGrid(graph, root, origins)
    : [];
  // Only remove the generated Variants frame still attached to its original card.
  // Plan after regrouping so both edits to a stored card survive the same load.
  const retired = RETIRED_VARIANT_LINES.flatMap((name) => {
    const origin = catalogPaletteDefinitionId(graph.library, name);
    if (!isLibraryOrigin(origin)) return [];
    const card = graph.storedEntry(componentPageNodeId(originCardId(origin)));
    const id = componentPageNodeId(part("origin", origin, "lines"));
    const frame = graph.storedEntry(id);
    return card?.kind === "node" &&
      card.children.includes(id) &&
      frame?.kind === "node" &&
      frame.definitionId === FRAME &&
      frame.name === "Variants"
      ? [{ kind: "node" as const, id }]
      : [];
  });
  if (retired.length) {
    const stage = stageOver(graph.commandReader);
    stage.apply(cardUpdates);
    cardUpdates.push(...removeTargets({ targets: retired })(stage).ops);
  }
  // Older single-control rows used gap 12. A ToggleButton pair now uses a row
  // with gap 8, so opening the page after deleting its example must not restore it.
  const toggleRows = [...TOGGLE_EXAMPLES].flatMap((name) => {
    const origin = catalogPaletteDefinitionId(graph.library, name);
    if (!isLibraryOrigin(origin)) return [];
    const stageId = part("origin", origin, "origin", "stage");
    const stage = graph.storedEntry(componentPageNodeId(stageId));
    if (stage?.kind !== "node" || stage.originOf !== origin) return [];
    const selected = originInstanceId(origin, "selected");
    const selectedId = componentPageNodeId(selected);
    const direction = stage.layout?.flexDirection;
    const gap = stage.visual.gap;
    if (direction?.kind !== "set" || gap?.kind !== "set") return [];
    const single =
      direction.value === "row" &&
      gap.value === 12 &&
      !stage.children.length &&
      !graph.storedEntry(selectedId);
    const oldPair =
      name === "ToggleButton" &&
      direction.value === "column" &&
      gap.value === 2 &&
      stage.children.length === 1 &&
      stage.children[0] === selectedId;
    return single || oldPair ? [{ stageId, stage, selected, single }] : [];
  });
  if (
    given &&
    !fresh.length &&
    !extendGrid &&
    !toggleRows.length &&
    !updateBackground
  )
    return cardUpdates.length
      ? () => ({ label: "Sync components page", ops: cardUpdates })
      : undefined;
  const added = fresh
    .map((id) => originCardId(id))
    .filter((card) => !graph.storedEntry(componentPageNodeId(card)));
  return (reader) => {
    const entries = catalogComponentsPageEntries(graph, mode);
    // A card's nodes: what the derived page holds under it (its instances' ids are not under the
    // card's own path — `originInstanceId`).
    const taken = new Set<string>();
    const take = (id: NodeId) => {
      const compute = entries.get(id);
      if (!compute || taken.has(id)) return;
      taken.add(id);
      compute().children.forEach(take);
    };
    added.forEach(take);
    for (const { selected, single } of toggleRows) if (single) take(selected);
    if (extendGrid) cells.forEach(take);
    const ops: CatalogOperation[] = storedPageNodes(reader, entries, (id) =>
      taken.has(id),
    ).map((entry) => ({ kind: "put", entry }));
    ops.push(...cardUpdates);
    for (const { stageId, stage, selected, single } of toggleRows) {
      const defaults = entries.get(stageId)!();
      ops.push({
        kind: "put",
        entry: {
          ...stage,
          children: single ? [componentPageNodeId(selected)] : stage.children,
          layout: {
            ...stage.layout,
            flexDirection: defaults.layout!.flexDirection,
          },
          visual: { ...stage.visual, gap: defaults.visual.gap },
        },
      });
    }
    if (extendGrid)
      ops.push({
        kind: "put",
        entry: {
          ...grid,
          children: [...grid.children, ...cells.map(componentPageNodeId)],
        },
      });
    // The derived body's order (Library groups).
    const defaults = entries.get(ORIGIN_VIEW_NODE)!();
    const order = defaults.children;
    const body = reader.getEntry(ORIGIN_VIEW_NODE);
    if ((added.length || updateBackground) && body?.kind === "node") {
      const children = [...body.children];
      for (const card of added) {
        const at = order.indexOf(card);
        const stored = componentPageNodeId(card);
        const before = order
          .slice(0, Math.max(at, 0))
          .reverse()
          .map(componentPageNodeId)
          .find((id) => children.includes(id));
        const after = order
          .slice(at + 1)
          .map(componentPageNodeId)
          .find((id) => children.includes(id));
        if (at >= 0 && before)
          children.splice(children.indexOf(before) + 1, 0, stored);
        else if (at >= 0 && after)
          children.splice(children.indexOf(after), 0, stored);
        else children.push(stored);
      }
      const visual = updateBackground
        ? { ...body.visual, backgroundColor: defaults.visual.backgroundColor }
        : body.visual;
      ops.push({ kind: "put", entry: { ...body, children, visual } });
    }
    const current = reader.getEntry(page.id);
    if (current?.kind === "page")
      ops.push({ kind: "put", entry: { ...current, originIds: origins } });
    return { label: "Sync components page", ops };
  };
}

/** The ◆ cells whose drawn origin the view registers (per graph — cleared with the view). */
const drawnCells = new WeakMap<CatalogGraph, Set<NodeId>>();
/**
 * ADR-282 Phase 3: a stored page's ◆ cells draw their origin first — an unlocked or project
 * origin's template root (its owner's), else a library origin's sample (a view entry).
 */
function registerDrawnOrigins(graph: CatalogGraph) {
  const cells = new Set<NodeId>();
  drawnCells.set(graph, cells);
  for (const id of componentPageMembers(
    (entryId) => graph.storedEntry(entryId),
    graph.projectId,
  )) {
    const entry = graph.storedEntry(id);
    if (entry?.kind !== "node" || !entry.originOf) continue;
    const origin = entry.originOf;
    cells.add(entry.id);
    // (A card that holds its ◆ draws it after its title — user 2026-10-25.)
    graph.setViewChildren(entry.id, isPageCard(entry.id) ? 1 : 0, () => {
      const owner = origin.startsWith("lib:")
        ? catalogOriginOverride(graph, origin as LibraryDefinitionId)
        : graph.getEntry(origin);
      const root =
        owner?.kind === "definition" || owner?.kind === "definitionOverride"
          ? owner.templateRootId
          : undefined;
      if (root && graph.storedEntry(root)) return [root];
      const sample = originSampleId(origin as LibraryDefinitionId);
      return origin.startsWith("lib:") && graph.isViewEntry(sample)
        ? [sample]
        : [];
    });
  }
}

/**
 * Both component pages share one scene. Stored pages only need their drawn origins;
 * before first storage (e.g. while charts load), the page itself is a view too.
 * Leaving Components clears both pages' temporary entries and children.
 */
export function setCatalogComponentsView(
  graph: CatalogGraph,
  view: CatalogComponentsViewId | undefined,
  mode?: "light" | "dark",
): void {
  for (const id of graph.viewEntryIds())
    if (id.startsWith(ORIGIN_VIEW_NODE))
      graph.setViewEntry(id as NodeId, undefined);
  for (const id of drawnCells.get(graph) ?? []) graph.setViewChildren(id, 0);
  drawnCells.delete(graph);
  const display = new Map<string, Readonly<Record<string, string>>>();
  graph.setOriginDisplayBindings(display);
  const views = view ? libraryViewNodes(graph, NO_ITEMS_LINE) : undefined;
  graph.viewNodes = views;
  if (!views) return;
  if (!catalogComponentPageStored(graph, PROJECT_COMPONENTS_VIEW))
    for (const [id, compute] of catalogProjectComponentsPageEntries(
      graph,
      mode,
    ))
      graph.setViewEntry(id, compute);

  const stored = catalogComponentPageStored(graph, COMPONENTS_VIEW);
  for (const [id, compute] of catalogComponentsPageEntries(
    graph,
    mode,
    display,
  )) {
    const origin = originOfSample(id);
    if (!stored || origin) graph.setViewEntry(id, compute);
    if (!origin) continue;
    const fork = graph.getDefinitionOverride(origin);
    if (!fork?.templateRootId) continue;
    // Keep the card's presentation on the editable copy. Authored values win
    // and the display defaults never become part of the saved template.
    const sample = compute();
    const decorate = (
      target: NodeId,
      defaults: Pick<NodeEntry, "visual" | "layout" | "name">,
    ) => {
      const prior = views.get(target);
      views.set(target, (entry) => {
        const node = prior?.(entry) ?? entry;
        return {
          ...node,
          name: node.name ?? defaults.name,
          visual: { ...defaults.visual, ...node.visual },
          ...(defaults.layout && {
            layout: { ...defaults.layout, ...node.layout },
          }),
        };
      });
    };
    decorate(fork.templateRootId, sample);
    for (const patch of sample.descendantOverrides) {
      if (patch.kind !== "patch" || !patch.visual) continue;
      const target = patch.address.templatePath.at(-1);
      if (target?.startsWith("project:node:"))
        decorate(target as NodeId, { visual: patch.visual });
    }
  }
  registerDrawnOrigins(graph);
}
