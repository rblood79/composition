import { act, render } from "@testing-library/react";
import { createElement, type ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { Collection } from "react-aria/Collection";
import {
  CollectionBuilder,
  createLeafComponent,
} from "react-aria/CollectionBuilder";
import { ItemNode } from "react-aria/private/collections/BaseCollection";

/**
 * `patches/react-aria` — an unchanged index copies no node. A windowed Table's row coming into the
 * window is another element in RAC's collection (`windowRowElement`): without the patch RAC copied
 * every row after it, 10,000 rows a window move.
 */
const Item = createLeafComponent(ItemNode, () => null);
const Other = createLeafComponent(ItemNode, () => null);

describe("RAC's collection when one item is another element", () => {
  it("copies the item and its neighbours, not every item after it", () => {
    const keys = Array.from({ length: 50 }, (_, index) => `k${index}`);
    // (The same elements each render, as a memoised chunk gives them: only k10 is another.)
    const items = keys.map((key) =>
      createElement(Item, { key, id: key } as never),
    );
    const swapped = items.with(
      10,
      createElement(Other, { key: "k10", id: "k10" } as never),
    );
    let shown: { getItem(key: string): { index: number } | null };
    const list = (children: readonly ReactElement[]) =>
      createElement(CollectionBuilder, {
        content: createElement(Collection, { children } as never),
        children: (collection: unknown) => {
          shown = collection as typeof shown;
          return null;
        },
      } as never);
    const view = render(list(items));
    const before = keys.map((key) => shown.getItem(key));
    act(() => view.rerender(list(swapped)));
    const after = keys.map((key) => shown.getItem(key));
    expect(after.map((node) => node!.index)).toEqual(keys.map((_, i) => i));
    const copied = keys.filter((_, i) => after[i] !== before[i]);
    expect(copied).toEqual(["k9", "k10", "k11"]);
  });
});
