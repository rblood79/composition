import { describe, expect, it } from "vitest";
import { sameLayerItemProps } from "./CatalogLayerItem";

type Props = Parameters<typeof sameLayerItemProps>[0];

const node = { id: "n" } as unknown as Props["node"];
const onDelete = () => {};
const onZoomToNode = () => {};
const base = (activeGuides: readonly boolean[]): Props => ({
  node,
  isSelected: false,
  isExpanded: false,
  isFocusVisible: false,
  activeGuides,
  selectionRegion: undefined,
  onDelete,
  onZoomToNode,
});

describe("CatalogLayerItem memo comparison", () => {
  it("treats a new guides array with the same values as the same props", () => {
    // The row builds `activeGuides` anew on every render — by identity each selection
    // re-rendered every visible row.
    expect(sameLayerItemProps(base([true, false]), base([true, false]))).toBe(
      true,
    );
  });

  it("re-renders when a guide, its count or any other prop changes", () => {
    expect(sameLayerItemProps(base([true, false]), base([false, false]))).toBe(
      false,
    );
    expect(sameLayerItemProps(base([true]), base([true, false]))).toBe(false);
    expect(
      sameLayerItemProps(base([]), { ...base([]), isSelected: true }),
    ).toBe(false);
    expect(
      sameLayerItemProps(base([]), { ...base([]), selectionRegion: "head" }),
    ).toBe(false);
    expect(
      sameLayerItemProps(base([]), {
        ...base([]),
        node: { id: "n" } as Props["node"],
      }),
    ).toBe(false);
  });
});
