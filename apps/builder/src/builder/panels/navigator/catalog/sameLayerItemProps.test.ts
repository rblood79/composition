import { I18nProvider } from "../../../../i18n";
import { cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogLayerItem } from "./CatalogLayerItem";
import type { CatalogLayerNode } from "../../../catalogRuntime/layerTree";
import { LayerIndent } from "../tree/LayerTree/IndentGuides";

afterEach(cleanup);

describe("Layers 행 들여쓰기", () => {
  it("깊이마다 16px를 확보하고 각 조상에 숨겨진 DOM을 만들지 않는다", () => {
    const view = render(createElement(LayerIndent, { depth: 0 }));
    expect(view.container.childElementCount).toBe(0);
    for (const depth of [1, 8, 2]) {
      view.rerender(createElement(LayerIndent, { depth }));
      const indent =
        view.container.querySelector<HTMLElement>(".elementItemIndent")!;
      expect(indent.style.width).toBe(`${depth * 16}px`);
      expect(indent.getAttribute("aria-hidden")).toBe("true");
      expect(indent.childElementCount).toBe(0);
    }
  });

  it("같은 행은 재사용하고 선택 영역이 바뀐 행은 갱신한다", () => {
    const readName = vi.fn(() => "레이어");
    const id = "project:node:row";
    const node: CatalogLayerNode = {
      id,
      parentId: null,
      depth: 0,
      hasChildren: false,
      body: false,
      get name() {
        return readName();
      },
      typeName: "Text",
      position: {
        target: { kind: "node", id },
        sourceId: id,
        instancePath: [],
        definitionId: "lib:definition:text",
        identity: id,
      },
    };
    const props = {
      node,
      t: (key: string) => key,
      isExpanded: false,
      isFocusVisible: false,
      onDelete: vi.fn(),
      onZoomToNode: vi.fn(),
    };
    const view = render(createElement(CatalogLayerItem, props), {
      wrapper: I18nProvider,
    });
    expect(readName).toHaveBeenCalled();
    readName.mockClear();
    view.rerender(createElement(CatalogLayerItem, { ...props }));
    expect(readName).not.toHaveBeenCalled();
    view.rerender(
      createElement(CatalogLayerItem, { ...props, selectionRegion: "tail" }),
    );
    expect(
      view.container
        .querySelector(".elementItem")
        ?.getAttribute("data-selection-region"),
    ).toBe("tail");
  });
});
