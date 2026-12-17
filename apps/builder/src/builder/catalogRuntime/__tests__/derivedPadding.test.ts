import { describe, expect, it } from "vitest";
import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";

const node = (
  derivedProps: NonNullable<CatalogConsumerNode["derivedProps"]>,
): CatalogConsumerNode => ({
  id: "padding",
  sourceId: "padding",
  definitionId: "padding",
  bindingId: "group",
  parentId: "parent",
  children: [],
  instancePath: [],
  slot: undefined,
  name: undefined,
  regions: undefined,
  placeholder: undefined,
  layout: {},
  sizing: {},
  visual: { padding: 2 },
  props: {},
  derivedProps,
});

describe("derived padding", () => {
  it("reads the shared card fallback only once for all edges", () => {
    let reads = 0;
    const record = node({
      get _cardPadding() {
        reads += 1;
        return 12;
      },
    });
    expect(catalogBoxModel(record).padding).toEqual({
      top: 12,
      right: 12,
      bottom: 12,
      left: 12,
    });
    expect(reads).toBe(1);
  });
  it("preserves step, timeline, card edge and common fallback precedence", () => {
    const record = node({
      _stepPadTop: 0,
      _timelinePadTop: 9,
      _timelinePadRight: "1rem",
      _cardPaddingRight: 20,
      _cardPaddingBottom: 7,
      _cardPaddingLeft: false,
      _cardPadding: 12,
    });
    expect(catalogBoxModel(record).padding).toEqual({
      top: 0,
      right: "1rem",
      bottom: 7,
      left: 12,
    });
    expect(
      catalogBoxModel({ ...record, visual: { padding: 3 } }, { padding: 3 })
        .padding,
    ).toEqual({
      top: 3,
      right: 3,
      bottom: 3,
      left: 3,
    });
  });
  it("falls through invalid candidates and absent card padding to the visual axis", () => {
    expect(
      catalogBoxModel(
        node({
          _stepPadTop: false,
          _timelinePadTop: false,
          _cardPaddingTop: false,
          _cardPadding: false,
        }),
      ).padding,
    ).toEqual({ top: 2, right: 2, bottom: 2, left: 2 });
  });
});
