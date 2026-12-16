import { I18nProvider, useI18n } from "../../../../i18n";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Tree, TreeItem, TreeItemContent } from "react-aria-components/Tree";
import type { CatalogLayerNode } from "../../../catalogRuntime/layerTree";
import { CatalogLayerItem } from "./CatalogLayerItem";

afterEach(cleanup);
const selectItem =
  '.layer-tree--rac-virtualized .react-aria-TreeItem[data-selected] > [role="gridcell"] > .elementItem';
const nodes = Object.fromEntries(
  ["parent", "child", "other", "disabled"].map(
    (id): [string, CatalogLayerNode] => [
      id,
      {
        id,
        parentId: id === "child" ? "parent" : null,
        depth: id === "child" ? 1 : 0,
        hasChildren: id === "parent",
        name: id,
        typeName: "Text",
        body: false,
        position: {
          target: { kind: "node", id: `project:node:${id}` },
          sourceId: `project:node:${id}`,
          instancePath: [],
          definitionId: "lib:definition:text",
          identity: id,
        },
      },
    ],
  ),
);
const rendered = new Map<string, boolean>();
function Item({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <TreeItem id={id} textValue={id} hasChildItems={id === "parent"}>
      <TreeItemContent>
        {({ isSelected, isExpanded, isFocusVisible }) => {
          rendered.set(id, isSelected);
          return (
            <CatalogLayerItem
              t={t}
              node={nodes[id]}
              isExpanded={isExpanded}
              isFocusVisible={isFocusVisible}
              onDelete={vi.fn()}
              onZoomToNode={vi.fn()}
            />
          );
        }}
      </TreeItemContent>
      {id === "parent" ? <Item id="child" /> : null}
    </TreeItem>
  );
}
function Layers({ keys }: { keys: readonly string[] }) {
  return (
    <Tree
      aria-label="Layers"
      className="layer-tree layer-tree--rac-virtualized"
      selectionMode="multiple"
      selectedKeys={new Set(keys)}
      disabledKeys={new Set(["disabled"])}
      expandedKeys={new Set(["parent"])}
    >
      <Item id="parent" />
      <Item id="other" />
      <Item id="disabled" />
    </Tree>
  );
}

describe("Catalog Layers selection uses RAC's own row state", () => {
  it("adds no duplicate child class mutations for 30 controlled selection changes", async () => {
    const view = render(<Layers keys={["parent"]} />, {
      wrapper: I18nProvider,
    });
    const changes: MutationRecord[] = [];
    const observer = new MutationObserver((mutations) =>
      changes.push(
        ...mutations.filter((m) =>
          (m.target as Element).classList.contains("elementItem"),
        ),
      ),
    );
    observer.observe(view.container, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    for (let i = 0; i < 30; i++)
      view.rerender(<Layers keys={[i % 2 ? "parent" : "other"]} />);
    await act(async () => {});
    observer.disconnect();
    expect(changes).toHaveLength(0);
  });

  it("uses the same selected state for multi/disabled rows and never selects an expanded descendant by ancestry", () => {
    const view = render(<Layers keys={["parent", "other", "disabled"]} />, {
      wrapper: I18nProvider,
    });
    for (const [id, selected] of rendered) {
      const row = view.container.querySelector(
        `[role="row"][data-key="${id}"]`,
      )!;
      expect(row.hasAttribute("data-selected")).toBe(selected);
      const item = row.querySelector(".elementItem")!;
      expect(item.parentElement?.getAttribute("role")).toBe("gridcell");
      expect(item.parentElement?.parentElement).toBe(row);
      expect(item.matches(selectItem)).toBe(selected);
    }
    const child = view.container.querySelector(
      '[data-key="child"] .elementItem',
    )!;
    expect(child.matches(selectItem)).toBe(false);
    expect(
      view.container
        .querySelector('[data-key="disabled"]')
        ?.hasAttribute("data-disabled"),
    ).toBe(true);
  });
});
