import "fake-indexeddb/auto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "../domBinding";
import { componentCatalog } from "../../../../../../packages/shared/src/catalog/componentCatalog";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { setActiveDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/active";
import { FORMULA_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/formula";
import { hydrateDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/hydrate";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "@composition/shared";
import { resolveThemeSnapshot } from "../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../fonts/customFonts";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-345 — the fixed spacing that is left under the X set, as two closed lists. A spacing the set computes is a
 * device length; a px written by a template or by drawing code masks the rule and does not grow on touch. A new
 * entry here is a length that skipped the formula: state it in a rule (`px(n)` · `scaledLengthRef`), or add it
 * with the reason it stays.
 *
 *  1. every palette item's DOM inline `margin · padding · gap` written as bare px;
 *  2. every reusable origin template node's own px spacing where the set replaces that node's rule or its
 *     parent's (`formulaTemplateSpacing`).
 */
const BODY = "project:node:home-body" as NodeId;
const SPACING_PROPERTY = /^(margin|padding|gap|row-?gap|column-?gap)/i;
/** `0` · `auto` · the 1px pull of a visually hidden element: not a distance. */
const NOTHING = /^(0(px)?|auto|-1px|inherit)( (0(px)?|auto))*$/;

beforeAll(() => {
  const result = hydrateDesignSystem(
    JSON.parse(JSON.stringify(FORMULA_DESIGN_SYSTEM)),
  );
  if (!result.ok) throw new Error("design system invalid");
  setActiveDesignSystem(result.set);
  installThemeMaps(
    resolveThemeSnapshot(
      createThemeDefinition("t", "T", DEFAULT_THEME_PRESET),
      { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY, designSystem: result.set },
    ),
  );
});
afterAll(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

/** `palette type → "class property:value"` of every bare-px spacing its DOM writes inline. */
async function sweep(): Promise<Record<string, string[]>> {
  const library = await buildCodeCatalogLibrary();
  const engine = await nodeLayoutEngine();
  const out: Record<string, string[]> = {};
  for (const type of new Set(componentCatalog.map((entry) => entry.type))) {
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:sweep" as EntryId<"project">,
          name: "sweep",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `sweep-${Math.random()}`),
      {
        engine,
        viewport: { width: 1200, height: 900 },
        autosaveSchedule: () => {},
      },
    );
    const before = new Set(workspace.root.domInputs.keys());
    const command = catalogPaletteInsertCommand(
      {
        graph: workspace.runtime.graph,
        get records() {
          return workspace.root.domInputs;
        },
        selection: () => [],
        itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
        pageContent: () => ({ kind: "node" as const, id: BODY }),
        newId: workspace.newId,
      },
      type,
    );
    if (!command) continue;
    workspace.execute(command);
    const found = new Set<string>();
    // (parents first — a record its owner's markup already drew is not drawn again on its own: an owner
    //  writes less inline than the part drawn alone. What no owner's static markup holds — an overlay's
    //  content, a virtualized row, a part placed on its own — is drawn alone, with its whole box inline.)
    const drawn = new Set<string>();
    const records = [...workspace.root.domInputs.values()]
      .filter((record) => !before.has(record.id))
      .sort((a, b) => a.id.split("/").length - b.id.split("/").length);
    for (const record of records) {
      if (drawn.has(record.id)) continue;
      // (a collapsed item's child is not in its owner's markup — drawn alone it would be a lone row)
      const parent = workspace.root.domInputs.get(record.parentId);
      if (parent && parent.definitionId === record.definitionId) continue;
      let markup: string;
      try {
        markup = renderToStaticMarkup(
          renderCatalogDom(workspace.root, record.id),
        );
      } catch {
        // (a part that needs its owner's context — the owner's render covers it)
        continue;
      }
      for (const [, id] of markup.matchAll(/data-catalog-id="([^"]*)"/g))
        drawn.add(id!);
      for (const [tag, style] of markup.matchAll(
        /<[^>]*?\sstyle="([^"]*)"[^>]*>/g,
      )) {
        const name =
          /\sclass="([^" ]*)/.exec(tag)?.[1] ?? tag.slice(1, tag.indexOf(" "));
        for (const declaration of style!.split(";")) {
          const [property = "", value = ""] = declaration.split(":");
          if (!SPACING_PROPERTY.test(property) || !value) continue;
          if (/var\(|calc\(|%/.test(value) || NOTHING.test(value.trim()))
            continue;
          found.add(`${name} ${property}:${value}`);
        }
      }
    }
    if (found.size) out[type] = [...found].sort();
  }
  return out;
}

/** `"template key=value"` of every px spacing a template states where the set writes the node's or parent's rule. */
async function templateSpacing(): Promise<string[]> {
  const library = await buildCodeCatalogLibrary();
  const replaced = new Set(Object.keys(FORMULA_DESIGN_SYSTEM.rules));
  type Template = {
    definitionId: string;
    children: readonly string[];
    layout?: Record<string, unknown>;
    visual?: Record<string, unknown>;
  };
  const templates = library.templates as unknown as ReadonlyMap<
    string,
    Template
  >;
  const typeOf = (definitionId: string): string => {
    if (definitionId.startsWith("lib:definition:type-"))
      return definitionId.slice("lib:definition:type-".length);
    const root = (
      library.definitions.get(definitionId as never) as unknown as
        { templateRootId?: string } | undefined
    )?.templateRootId;
    const node = root ? templates.get(root) : undefined;
    return node ? typeOf(node.definitionId) : definitionId;
  };
  const parentType = new Map<string, string>();
  for (const node of templates.values())
    for (const child of node.children)
      parentType.set(child, typeOf(node.definitionId));
  const out: string[] = [];
  for (const [id, node] of templates) {
    if (
      !replaced.has(typeOf(node.definitionId)) &&
      !replaced.has(parentType.get(id) ?? "")
    )
      continue;
    for (const [key, value] of Object.entries({
      ...node.layout,
      ...node.visual,
    }))
      if (SPACING_PROPERTY.test(key) && !NOTHING.test(String(value)))
        out.push(`${id.replace("lib:template:", "")} ${key}=${String(value)}`);
  }
  return out.sort();
}

/**
 * What stays fixed under X for reasons of its own: a rule the set does not rewrite states the px (Menu ·
 * Disclosure · Calendar · ContextualHelp · a heading's margin — S2's values both sets share), a mark's own place
 * (a card preview's image, an overlap), or a box the template writes on the node (a popover's · dialog's padding).
 */
const LEFT_INLINE: Record<string, string[]> = {
  FileUpload: ["react-aria-Heading margin-bottom:4px"],
  SkeletonCollection: [
    "react-aria-Content column-gap:8px",
    "react-aria-Content row-gap:8px",
  ],
  Pagination: [
    "div column-gap:8px",
    "react-aria-Icon margin-right:4px",
    "react-aria-ListBoxItem row-gap:1px",
    "react-aria-Pagination column-gap:16px",
  ],
  Disclosure: [
    "div padding-bottom:16px",
    "div padding-left:9px",
    "div padding-right:9px",
    "div padding-top:8px",
    "react-aria-DisclosureHeader column-gap:4px",
    "react-aria-DisclosureHeader row-gap:4px",
  ],
  Carousel: ["react-aria-Group column-gap:8px", "react-aria-Group row-gap:8px"],
  Accordion: [
    "div padding-bottom:16px",
    "div padding-left:9px",
    "div padding-right:9px",
    "div padding-top:8px",
    "react-aria-DisclosureHeader column-gap:4px",
    "react-aria-DisclosureHeader row-gap:4px",
  ],
  IllustratedMessage: ["react-aria-Heading margin-bottom:4px"],
  Card: ["react-aria-Content column-gap:8px", "react-aria-Content row-gap:8px"],
  AvatarGroup: [
    "div margin-left:-6px",
    "div padding-left:6px",
    "react-aria-Text margin-left:8px",
  ],
  CardView: [
    "react-aria-CardView column-gap:16px",
    "react-aria-CardView row-gap:16px",
    "react-aria-Content column-gap:8px",
    "react-aria-Content row-gap:8px",
    "react-aria-Heading margin-bottom:4px",
  ],
  Autocomplete: [
    "react-aria-Heading margin-bottom:4px",
    "react-aria-ListBox margin-top:8px",
  ],
  RangeSlider: ["react-aria-Slider column-gap:16px"],
  SegmentedControl: ["div column-gap:6px", "div row-gap:6px"],
  Slider: ["react-aria-Slider column-gap:16px"],
  SelectBoxGroup: [
    "react-aria-SelectBox padding-bottom:24px",
    "react-aria-SelectBox padding-left:24px",
    "react-aria-SelectBox padding-right:24px",
    "react-aria-SelectBox padding-top:24px",
  ],
  ListBox: ["react-aria-Heading margin-bottom:4px"],
  Select: [
    "react-aria-Icon margin-right:4px",
    "react-aria-ListBoxItem row-gap:1px",
  ],
  ComboBox: [
    "react-aria-Icon margin-right:4px",
    "react-aria-ListBoxItem row-gap:1px",
  ],
  Cascader: ["div column-gap:4px", "react-aria-Text margin-left:8px"],
  TagGroup: [
    "div column-gap:4px",
    "div row-gap:4px",
    "react-aria-Heading margin-bottom:4px",
    "react-aria-Tag column-gap:4px",
    "react-aria-Tag row-gap:4px",
    "react-aria-TagGroup column-gap:4px",
    "react-aria-TagGroup row-gap:4px",
  ],
  GridList: ["react-aria-Heading margin-bottom:4px"],
  EventCalendar: [
    "div column-gap:24px",
    "div row-gap:24px",
    "header column-gap:24px",
    "header row-gap:24px",
    "month column-gap:4px",
    "month row-gap:4px",
    "react-aria-Dialog padding-bottom:24px",
    "react-aria-Dialog padding-left:16px",
    "react-aria-Dialog padding-right:16px",
    "react-aria-Dialog padding-top:24px",
  ],
  Gantt: [
    "catalog-column-menu-button padding-left:16px",
    "catalog-column-menu-button padding-right:16px",
    "div column-gap:24px",
    "div row-gap:24px",
    "header column-gap:24px",
    "header row-gap:24px",
    "month column-gap:4px",
    "month row-gap:4px",
    "react-aria-Dialog padding-bottom:24px",
    "react-aria-Dialog padding-left:16px",
    "react-aria-Dialog padding-right:16px",
    "react-aria-Dialog padding-top:24px",
    "react-aria-Heading margin-bottom:4px",
    "react-aria-Icon margin-left:6px",
    "react-aria-Icon margin-right:4px",
    "react-aria-IllustratedMessage margin-bottom:40px",
    "react-aria-IllustratedMessage margin-top:40px",
    "react-aria-ListBox column-gap:4px",
    "react-aria-ListBox row-gap:4px",
    "react-aria-ListBoxItem padding-bottom:4px",
    "react-aria-ListBoxItem padding-top:4px",
    "react-aria-ListBoxItem row-gap:1px",
  ],
  Timeline: ["react-aria-Heading margin-bottom:4px"],
  Menu: [
    "react-aria-Menu padding-bottom:8px",
    "react-aria-Menu padding-left:8px",
    "react-aria-Menu padding-right:8px",
    "react-aria-Menu padding-top:8px",
    "react-aria-Text padding-left:12px",
    "react-aria-Text padding-right:12px",
  ],
  FilterBar: [
    "div column-gap:4px",
    "div column-gap:8px",
    "div row-gap:4px",
    "div row-gap:8px",
    "react-aria-Dialog padding-bottom:12px",
    "react-aria-Dialog padding-bottom:16px",
    "react-aria-Dialog padding-left:12px",
    "react-aria-Dialog padding-left:16px",
    "react-aria-Dialog padding-right:12px",
    "react-aria-Dialog padding-right:16px",
    "react-aria-Dialog padding-top:12px",
    "react-aria-Dialog padding-top:16px",
    "react-aria-Form column-gap:12px",
    "react-aria-Form row-gap:12px",
    "react-aria-Icon margin-right:4px",
    "react-aria-ListBoxItem row-gap:1px",
    "react-aria-Text padding-left:6px",
    "react-aria-Text padding-right:2px",
    "react-aria-Tree padding-bottom:4px",
    "react-aria-Tree padding-left:4px",
    "react-aria-Tree padding-right:4px",
    "react-aria-Tree padding-top:4px",
  ],
  Tree: [
    "react-aria-Heading margin-bottom:4px",
    "react-aria-Tree padding-bottom:4px",
    "react-aria-Tree padding-left:4px",
    "react-aria-Tree padding-right:4px",
    "react-aria-Tree padding-top:4px",
  ],
  SideNavPanel: [
    "div margin-bottom:4px",
    "div margin-left:4px",
    "div margin-top:4px",
  ],
  Table: [
    "react-aria-Heading margin-bottom:4px",
    "react-aria-IllustratedMessage margin-bottom:40px",
    "react-aria-IllustratedMessage margin-top:40px",
  ],
  PreviewTrigger: ["div row-gap:12px"],
  Dialog: ["div column-gap:8px"],
  Popover: ["div row-gap:12px"],
  ContextualHelp: [
    "div padding-bottom:24px",
    "div padding-left:24px",
    "div padding-right:24px",
    "div padding-top:24px",
    "react-aria-Footer margin-top:16px",
    "react-aria-Heading margin-bottom:8px",
  ],
  DropZone: ["react-aria-Heading margin-bottom:4px"],
  Toast: ["div column-gap:24px", "div column-gap:8px", "div row-gap:8px"],
  Calendar: [
    "div column-gap:24px",
    "div row-gap:24px",
    "header column-gap:24px",
    "header row-gap:24px",
    "month column-gap:4px",
    "month row-gap:4px",
  ],
  RangeCalendar: [
    "div column-gap:24px",
    "div row-gap:24px",
    "header column-gap:24px",
    "header row-gap:24px",
    "month column-gap:4px",
    "month row-gap:4px",
  ],
  DatePicker: [
    "div column-gap:24px",
    "div row-gap:24px",
    "header column-gap:24px",
    "header row-gap:24px",
    "month column-gap:4px",
    "month row-gap:4px",
    "react-aria-Dialog padding-bottom:24px",
    "react-aria-Dialog padding-left:16px",
    "react-aria-Dialog padding-right:16px",
    "react-aria-Dialog padding-top:24px",
  ],
  DateRangePicker: [
    "div column-gap:24px",
    "div row-gap:24px",
    "header column-gap:24px",
    "header row-gap:24px",
    "month column-gap:4px",
    "month row-gap:4px",
    "react-aria-Dialog padding-bottom:24px",
    "react-aria-Dialog padding-left:16px",
    "react-aria-Dialog padding-right:16px",
    "react-aria-Dialog padding-top:24px",
    "react-aria-Text padding-left:2px",
    "react-aria-Text padding-right:2px",
  ],
  Menubar: [
    "react-aria-Keyboard margin-left:8px",
    "react-aria-Menu padding-bottom:8px",
    "react-aria-Menu padding-left:8px",
    "react-aria-Menu padding-right:8px",
    "react-aria-Menu padding-top:8px",
    "react-aria-Text padding-left:12px",
    "react-aria-Text padding-right:12px",
  ],
  Command: [
    "react-aria-Text padding-left:12px",
    "react-aria-Text padding-right:12px",
  ],
  NavigationMenu: [
    "div column-gap:12px",
    "div padding-bottom:16px",
    "div padding-left:9px",
    "div padding-right:9px",
    "div padding-top:8px",
    "div row-gap:8px",
    "react-aria-DisclosureHeader column-gap:4px",
    "react-aria-DisclosureHeader row-gap:4px",
    "react-aria-Nav column-gap:4px",
  ],
  AssetCard: [
    "react-aria-ActionButton margin-bottom:-12px",
    "react-aria-ActionButton margin-top:-12px",
    "react-aria-Content column-gap:8px",
    "react-aria-Content row-gap:8px",
    "react-aria-Keyboard margin-left:8px",
    "react-aria-Menu padding-bottom:8px",
    "react-aria-Menu padding-left:8px",
    "react-aria-Menu padding-right:8px",
    "react-aria-Menu padding-top:8px",
    "react-aria-Text padding-left:12px",
    "react-aria-Text padding-right:12px",
  ],
  UserCard: [
    "div margin-top:48px",
    "react-aria-Content column-gap:8px",
    "react-aria-Content margin-top:32px",
    "react-aria-Content row-gap:8px",
  ],
  ProductCard: [
    "react-aria-Content column-gap:8px",
    "react-aria-Content row-gap:8px",
    "react-aria-Image margin-top:28px",
  ],
  CollectionCard: [
    "div column-gap:4px",
    "div column-gap:8px",
    "div row-gap:4px",
    "div row-gap:8px",
    "react-aria-Content column-gap:8px",
    "react-aria-Content row-gap:8px",
  ],
  ActionMenu: [
    "react-aria-Keyboard margin-left:8px",
    "react-aria-Menu padding-bottom:8px",
    "react-aria-Menu padding-left:8px",
    "react-aria-Menu padding-right:8px",
    "react-aria-Menu padding-top:8px",
    "react-aria-Text padding-left:12px",
    "react-aria-Text padding-right:12px",
  ],
  CustomDialog: ["div row-gap:8px"],
  FullscreenDialog: [
    "div column-gap:24px",
    "div row-gap:8px",
    "react-aria-Dialog column-gap:32px",
    "react-aria-Dialog row-gap:32px",
  ],
};

/**
 * NOT fine — the set's own ladder values that the DOM still writes as bare px, so they do not grow on touch
 * (found by this sweep, 2026-12-20): a Gantt's header and cells (its own renderer writes them in a real render),
 * a TreeItem placed on its own, and a FilterBar's tree rows as drawn alone here (their owner is an overlay; a
 * Tree's own render writes only the row minimum). Fixing one removes it from this list.
 */
const X_VALUES_IN_PX: Record<string, string[]> = {
  Gantt: [
    "react-aria-Cell padding-bottom:7px",
    "react-aria-Cell padding-left:11px",
    "react-aria-Cell padding-right:11px",
    "react-aria-Cell padding-top:7px",
    "react-aria-Column padding-bottom:7px",
    "react-aria-Column padding-top:7px",
  ],
  FilterBar: [
    "react-aria-TreeItem column-gap:7px",
    "react-aria-TreeItem padding-bottom:7px",
    "react-aria-TreeItem padding-left:11px",
    "react-aria-TreeItem padding-right:11px",
    "react-aria-TreeItem padding-top:7px",
    "react-aria-TreeItem row-gap:7px",
  ],
  TreeItem: [
    "react-aria-TreeItem column-gap:7px",
    "react-aria-TreeItem padding-bottom:7px",
    "react-aria-TreeItem padding-left:11px",
    "react-aria-TreeItem padding-right:11px",
    "react-aria-TreeItem padding-top:7px",
    "react-aria-TreeItem row-gap:7px",
  ],
};

const LEFT_TEMPLATE: string[] = [
  "column-filter__dialog paddingX=16",
  "column-filter__dialog paddingY=16",
  "column-filter__form gap=12",
  "column-filter__range-fields gap=8",
  "component-appheader--navigation__info__content rowGap=8px",
  "component-appheader--navigation__notifications__content rowGap=8px",
  "component-appheader--navigation__phone-menu__content paddingBottom=16",
  "component-appheader--navigation__phone-menu__content paddingLeft=8",
  "component-appheader--navigation__phone-menu__content paddingRight=8",
  "component-appheader--navigation__phone-menu__content paddingTop=16",
  "component-appheader--search__info__content rowGap=8px",
  "component-appheader--search__notifications__content rowGap=8px",
  "component-appheader--search__phone-menu__content paddingBottom=16",
  "component-appheader--search__phone-menu__content paddingLeft=8",
  "component-appheader--search__phone-menu__content paddingRight=8",
  "component-appheader--search__phone-menu__content paddingTop=16",
  "component-assetcard__content columnGap=8px",
  "component-assetcard__selection paddingX=4",
  "component-assetcard__selection paddingY=4",
  "component-calendar__months gap=24",
  "component-card__selection paddingX=4",
  "component-card__selection paddingY=4",
  "component-cascader__head columnGap=4px",
  "component-collectioncard__selection paddingX=4",
  "component-collectioncard__selection paddingY=4",
  "component-combobox__item-1 rowGap=1px",
  "component-combobox__item-2 rowGap=1px",
  "component-combobox__item-3 rowGap=1px",
  "component-combobox__item-4 rowGap=1px",
  "component-contextualhelp__body paddingBottom=24",
  "component-contextualhelp__body paddingLeft=24",
  "component-contextualhelp__body paddingRight=24",
  "component-contextualhelp__body paddingTop=24",
  "component-customdialog__body rowGap=8px",
  "component-datepicker__dialog paddingBottom=24",
  "component-datepicker__dialog paddingLeft=16",
  "component-datepicker__dialog paddingRight=16",
  "component-datepicker__dialog paddingTop=24",
  "component-datepicker__time gap=16",
  "component-daterangepicker__dialog paddingBottom=24",
  "component-daterangepicker__dialog paddingLeft=16",
  "component-daterangepicker__dialog paddingRight=16",
  "component-daterangepicker__dialog paddingTop=24",
  "component-daterangepicker__time gap=16",
  "component-daterangepicker__time marginTop=24px",
  "component-dialog__actions-region columnGap=8px",
  "component-filterbar__builderdialog__body gap=8",
  "component-filterbar__builderdialog__dialog padding=12",
  "component-filterchip__field paddingLeft=6",
  "component-filterchip__field paddingRight=2",
  "component-fullscreendialog__dialog gap=32",
  "component-fullscreendialog__header columnGap=24px",
  "component-fullscreendialog__header rowGap=8px",
  "component-gantt__cell-editor__body gap=16",
  "component-gantt__cell-editor__body padding=8",
  "component-navigation-menu columnGap=4px",
  "component-navigation-menu__disclosure__panel columnGap=12px",
  "component-navigation-menu__disclosure__panel rowGap=8px",
  "component-navigation-menu__resources__panel columnGap=12px",
  "component-navigation-menu__resources__panel rowGap=8px",
  "component-popover__content-region rowGap=12px",
  "component-previewtrigger__content-region rowGap=12px",
  "component-productcard__selection paddingX=4",
  "component-productcard__selection paddingY=4",
  "component-rangecalendar__months gap=24",
  "component-segmentedcontrolitem__content gap=6",
  "component-select__item-1 rowGap=1px",
  "component-select__item-2 rowGap=1px",
  "component-select__item-3 rowGap=1px",
  "component-select__item-4 rowGap=1px",
  "component-table__cell-editor__body gap=16",
  "component-table__cell-editor__body padding=8",
  "component-tag-item-default gap=4",
  "component-tag-item-default__content gap=4",
  "component-toast__body columnGap=24px",
  "component-toast__body rowGap=8px",
  "component-usercard__selection paddingX=4",
  "component-usercard__selection paddingY=4",
  "gantt-nav__create__modal__choice paddingY=4",
  "gantt-nav__create__modal__color columnGap=4px",
  "gantt-nav__create__modal__color rowGap=4px",
  "gantt-task-editor__choice paddingY=4",
  "gantt-task-editor__color columnGap=4px",
  "gantt-task-editor__color rowGap=4px",
];

describe("the fixed spacing left under the X set", () => {
  it("palette items: bare-px inline spacing is the closed list", async () => {
    const expected = { ...LEFT_INLINE };
    for (const [type, values] of Object.entries(X_VALUES_IN_PX))
      expected[type] = [...(expected[type] ?? []), ...values].sort();
    expect(await sweep()).toEqual(expected);
  }, 60_000);

  it("templates: px spacing masking a replaced rule is the closed list", async () => {
    expect(await templateSpacing()).toEqual(LEFT_TEMPLATE);
  });
});
