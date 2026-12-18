import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { catalogStateValue } from "../../../../../../packages/shared/src/catalog/runtime/presence";
import { catalogComponentState } from "../componentActions";
import { catalogItemSelected } from "../../../../../../packages/shared/src/catalog/runtime/groupSelection";
import { resolveCatalogClickRecord } from "../canvasPick";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogComponentsPageCards,
  LIBRARY_CARD_AREA,
} from "../componentsPage";
import { catalogBuiltinOrigins } from "../layouts";
import { COMPONENTS_VIEW, componentPageNodeId } from "../originView";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { proportionalTextMeasure } from "./support/proportionalTextMeasure";

/**
 * The Library page's 12-column grid (user 2026-12-16 「12 column · 각 컴퍼넌트 마다 영역」): every
 * card has an area of its own, is exactly that area's size, and what it draws stays inside it.
 */
const ROW_UNIT = 144;
const GAP = 16;

describe("Library card areas", () => {
  beforeAll(preloadChartFamilies);

  it("each card is its area's size and holds what it draws", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:card-fit" as EntryId<"project">,
          name: "Card fit",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `library-card-fit-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1920, height: 1080 },
        autosaveSchedule: () => {},
        textMeasure: proportionalTextMeasure,
      },
    );
    workspace.showDefinition(COMPONENTS_VIEW);
    const graph = workspace.runtime.graph;
    // Each Library card shows its full sample in both modes, including repeated instances.
    const visibleContents = () => {
      const root = workspace.root;
      const inputs = root.canvasInputs;
      const bounds = root.getGeometry([...inputs.keys()]);
      const visit = (id: string): string[] => {
        const row = inputs.get(id)!;
        const box = bounds.get(id);
        if (row.hidden || !box?.width || !box.height) return [];
        const rect = [box.x, box.y, box.width, box.height].map(Math.round);
        return [
          `${root.typeOf(row)} ${rect.join(",")}`,
          ...row.children.flatMap(visit),
        ];
      };
      return new Map(
        catalogComponentsPageCards(graph).map((id) => {
          const node = graph.getEntry(componentPageNodeId(id)) as NodeEntry;
          return [node.name, visit(root.recordsOfSource(node.id)[0]!)];
        }),
      );
    };
    const locked = visibleContents();
    const names = [...locked.keys()];
    expect(names.slice(0, 7)).toEqual([
      "Colors",
      "ColorArea",
      "ColorWheel",
      "ColorField",
      "ColorSlider",
      "ColorSwatchPicker",
      "ColorSwatch",
    ]);
    const top = (name: string) => {
      const id = catalogComponentsPageCards(graph)[names.indexOf(name)]!;
      const [record] = workspace.root.recordsOfSource(id);
      return workspace.root.getGeometry([record!]).get(record!)!.y;
    };
    for (const family of [
      ["Card", "UserCard", "ProductCard", "AssetCard"],
      ["TextField", "NumberField", "SearchField", "TokenField"],
      ["Menu", "ActionMenu", "SideNav", "SideNavPanel"],
      ["Calendar", "RangeCalendar", "EventCalendar"],
      ["Dialog", "AlertDialog"],
      ["Table", "Chart"],
    ]) {
      expect(new Set(family.map(top)).size, family.join(", ")).toBe(1);
    }
    expect(names.indexOf("CardView")).toBe(names.indexOf("AssetCard") + 1);
    expect(names.indexOf("ColorWheel")).toBeLessThan(names.indexOf("Button"));
    expect(top("CardView")).toBeLessThan(top("TextField"));
    expect(top("TextField")).toBeLessThan(top("Dialog"));
    const origins = catalogBuiltinOrigins(library).map((origin) => origin.name);
    // No origin relies on the default area.
    expect(origins.filter((name) => !LIBRARY_CARD_AREA[name])).toEqual([]);
    const column = (1920 - 2 * 16 - 11 * GAP) / 12;
    const problems: string[] = [];
    for (const id of catalogComponentsPageCards(graph)) {
      const stored = componentPageNodeId(id);
      const nodeId = graph.storedEntry(stored) ? stored : id;
      const entry = graph.getEntry(nodeId) as NodeEntry;
      const area = LIBRARY_CARD_AREA[entry.name!];
      if (!area) continue;
      const [columns, rows = 1] = area;
      const [record] = workspace.root.recordsOfSource(nodeId);
      const box = workspace.root.getGeometry([record!]).get(record!)!;
      const wantWidth = columns * column + (columns - 1) * GAP;
      const wantHeight = rows * ROW_UNIT + (rows - 1) * GAP;
      if (
        Math.abs(box.width - wantWidth) > 1 ||
        Math.abs(box.height - wantHeight) > 1
      )
        problems.push(
          `${entry.name}: ${Math.round(box.width)}×${Math.round(box.height)} (want ${Math.round(wantWidth)}×${wantHeight})`,
        );
      // Every drawn node of the card stays within its box (a child's place is its parent's: add them up).
      const inside = (
        parent: string,
        left: number,
        top: number,
        width = box.width,
      ): boolean => {
        const children =
          workspace.root.canvasInputs.get(parent)?.children ?? [];
        const geometry = workspace.root.getGeometry([...children]);
        for (const child of children) {
          const place = geometry.get(child)!;
          const x = left + place.x;
          const y = top + place.y;
          // A Carousel's later slides sit past its viewport (ADR-349 — scrolled out, not drawn).
          if (
            workspace.root.typeOf(workspace.root.canvasInputs.get(child)!) ===
              "CarouselSlide" &&
            x >= left + width - 1
          )
            continue;
          if (
            x < -1 ||
            y < -1 ||
            x + place.width > box.width + 1 ||
            y + place.height > box.height + 1
          )
            return false;
          if (!inside(child, x, y, place.width)) return false;
        }
        return true;
      };
      if (!inside(record!, 0, 0))
        problems.push(`${entry.name}: leaves the card`);
    }
    expect(problems).toEqual([]);
    expect(LIBRARY_CARD_AREA).toMatchObject({
      Toast: [3, 2],
      LinkButton: [2, 1],
      ToggleButton: [2, 1],
      ToggleButtonGroup: [2, 1],
      DateRangePicker: [3, 1],
      Tabs: [2, 1],
      Breadcrumbs: [2, 1],
      SideNav: [2, 2],
      Tree: [4, 2],
      ListBox: [4, 2],
      GridList: [4, 2],
      Menu: [2, 2],
      TagGroup: [4, 1],
    });
    // LabeledValue's intrinsic value width (208px at M) is wider than its one-column stage.
    // Both the locked sample and the editable template must follow that stage.
    for (const unlocked of [false, true]) {
      if (unlocked) workspace.setLibraryUnlocked(true);
      const { root } = workspace;
      const get = (id: string) => root.canvasInputs.get(id);
      const typeOf = (node: Parameters<typeof root.typeOf>[0]) =>
        root.typeOf(node);
      const stageItems = (name: string) => {
        const card = catalogComponentsPageCards(graph).find(
          (id) => (graph.getEntry(id) as NodeEntry).name === name,
        )!;
        const frame = get(root.recordsOfSource(card)[0]!)!;
        return get(frame.children[1]!)!.children.map((id) => get(id)!);
      };
      for (const type of ["Checkbox", "Switch", "ToggleButton"]) {
        const pair = stageItems(type);
        expect(pair.map(typeOf), type).toEqual([type, type]);
        if (type === "ToggleButton") {
          const geometry = root.getGeometry(pair.map((item) => item.id));
          const first = geometry.get(pair[0]!.id)!;
          const second = geometry.get(pair[1]!.id)!;
          expect(second.y).toBeCloseTo(first.y);
          expect(second.x - first.x - first.width).toBeCloseTo(8);
        }
        const [origin, instance] = pair.map((n) =>
          catalogComponentState(
            graph,
            workspace.itemOfRecord(n.id)!.target,
            COMPONENTS_VIEW,
          ),
        );
        expect(origin!.originOf?.definitionId).toBe(
          `lib:definition:origin-component-${type.toLowerCase()}`,
        );
        expect(instance!.instanceOf?.definitionId).toBe(
          origin!.originOf!.definitionId,
        );
        expect(
          pair.map((n) => catalogStateValue(n, "isSelected", get, typeOf)),
          type,
        ).toEqual([false, true]);
        expect(
          pair.every((n) => !n.props.isDisabled && !n.hidden),
          type,
        ).toBe(true);
        expect(
          resolveCatalogClickRecord(root.domInputs, pair[1]!.id, undefined),
        ).toBe(pair[1]!.id);
      }
      for (const [host, part] of [
        ["ToggleButtonGroup", "ToggleButton"],
        ["CheckboxGroup", "Checkbox"],
        ["RadioGroup", "Radio"],
        ["CardView", "Card"],
      ] as const) {
        const group = stageItems(host)[0]!;
        const items = group.children
          .flatMap((id) => {
            const node = get(id)!;
            return typeOf(node).endsWith("Items")
              ? node.children.map((child) => get(child)!)
              : [node];
          })
          .filter((n) => typeOf(n) === part);
        expect(items.length, host).toBeGreaterThan(1);
        expect(
          items.map((n) => catalogItemSelected(n, get, typeOf)),
          host,
        ).toEqual(items.map((_, i) => i === 1));
      }
      const swatches = stageItems("ColorSwatchPicker")[0]!.children.map((id) =>
        get(get(id)!.children[0]!)!,
      );
      expect(
        swatches
          .filter((n) => n.derivedProps?._swatchSelected === 1)
          .map((n) => n.id),
      ).toEqual([swatches[1]!.id]);
      for (const [host, part, selected] of [
        ["Tabs", "Tab", "tab-2"],
        ["ListBox", "ListBoxItem", "starred"],
        ["Tree", "TreeItem", "item-2"],
        ["GridList", "GridListItem", "images"],
        ["TagGroup", "Tag", "mint"],
        ["Breadcrumbs", "Breadcrumb", ""],
        ["SideNav", "SideNavItem", ""],
      ] as const) {
        const group = [...root.canvasInputs.values()].find(
          (n) =>
            typeOf(n) === host &&
            (n.sourceId.includes("/sample/") ||
              graph.definitionOfTemplateRoot(n.sourceId)?.startsWith("lib:")),
        )!;
        const children = group.children.map((id) => get(id)!);
        const holder =
          children.find((n) => ["TabList", "TagList"].includes(typeOf(n))) ??
          group;
        const items = holder.children
          .map((id) => get(id)!)
          .filter((n) => typeOf(n) === part);
        expect(items.length, host).toBeGreaterThan(1);
        const first = items[0]!;
        expect(
          resolveCatalogClickRecord(root.domInputs, first.id, undefined),
          host,
        ).toBe(first.id);
        if (selected)
          expect(
            items
              .filter((n) => catalogItemSelected(n, get, typeOf))
              .map((n) => n.props.id),
            host,
          ).toEqual([selected]);
        if (host === "Tabs")
          expect(
            children
              .filter((n) => typeOf(n) === "TabPanel" && !n.hidden)
              .map((n) => n.props.itemId),
          ).toEqual(["tab-2"]);
        if (host === "Tree")
          expect(
            first.children.some((id) => get(id)?.props.id === "item-1-1"),
          ).toBe(true);
        if (host === "SideNav")
          expect(
            items.some((n) =>
              n.children.some((id) => get(id)?.derivedProps?._sideNavCurrent),
            ),
          ).toBe(true);
      }
      const value = [...root.canvasInputs.values()].find(
        (node) => root.typeOf(node) === "LabeledValue",
      )!;
      const boxes = root.getGeometry([value.id, value.parentId]);
      const stageWidth = boxes.get(value.parentId)!.width;
      expect(stageWidth).toBeGreaterThan(0);
      expect(stageWidth).toBeLessThan(208);
      expect(
        boxes.get(value.id)!.width,
        unlocked ? "unlocked" : "locked",
      ).toBeCloseTo(stageWidth);
      expect(value.visual.width).toBe("100%");
    }
    const unlocked = visibleContents();
    expect(unlocked.size).toBe(locked.size);
    for (const [name, sample] of locked)
      expect(unlocked.get(name), name).toEqual(sample);
    workspace.dispose();
  }, 120000);
});
