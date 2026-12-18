import { describe, expect, it, vi } from "vitest";
import type { CatalogConsumerNode } from "../compositionRoot";
import {
  catalogNavigationMenuLayout,
  catalogNavigationMenuItemExpanded,
} from "../navigationMenuLayout";

function fixture(
  menuProps: Record<string, unknown> = {},
  optIn = true,
  nested = false,
) {
  const node = (
    id: string,
    type: string,
    parentId: string,
    children: string[],
    props: Record<string, unknown>,
  ) =>
    ({
      id,
      type,
      bindingId: type.toLowerCase(),
      parentId,
      children,
      props,
    }) as unknown as CatalogConsumerNode;
  const root = node(
    "nav",
    "Nav",
    nested ? "outerPanel" : "",
    ["first", "second"],
    {
      catalogNavigationMenu: optIn,
      ...menuProps,
    },
  );
  const first = node("first", "Disclosure", root.id, ["panel"], {
    id: "explore",
    isExpanded: true,
  });
  const second = node("second", "Disclosure", root.id, [], {
    id: "resources",
    isExpanded: true,
  });
  const panel = node("panel", "DisclosurePanel", first.id, [], {});
  const records = new Map(
    [root, first, second, panel].map((item) => [item.id, item]),
  );
  if (nested) {
    records.set(
      "outer",
      node("outer", "Nav", "", ["outerItem"], {
        catalogNavigationMenu: true,
      }),
    );
    records.set(
      "outerItem",
      node("outerItem", "Disclosure", "outer", ["outerPanel"], {}),
    );
    records.set(
      "outerPanel",
      node("outerPanel", "DisclosurePanel", "outerItem", ["nav"], {}),
    );
  }
  const get = (id: string) => records.get(id);
  const typeOf = (item: CatalogConsumerNode) =>
    (item as CatalogConsumerNode & { type: string }).type;
  return {
    layout: (
      item: CatalogConsumerNode,
      locale?: string | (() => string | undefined),
    ) =>
      catalogNavigationMenuLayout(
        item,
        get,
        typeof locale === "function" ? locale : () => locale,
      ),
    expanded: (item: CatalogConsumerNode) =>
      catalogNavigationMenuItemExpanded(item, get, typeOf),
    root,
    first,
    second,
    panel,
  };
}

describe("catalog Navigation Menu", () => {
  it("keeps the default panel below its trigger and outside the row flow", () => {
    const h = fixture();
    expect(h.layout(h.root)).toEqual({ flexDirection: "row" });
    expect(h.layout(h.first)).toEqual({ position: "relative" });
    expect(h.layout(h.panel)).toMatchObject({
      position: "absolute",
      insetLeft: "0px",
      insetTop: "100%",
    });
    expect(h.expanded(h.first)).toBe(true);
    expect(h.expanded(h.second)).toBe(false);
  });

  it("places a vertical menu's panel beside the trigger at the RTL inline end", () => {
    const h = fixture({
      orientation: "vertical",
      defaultValue: "resources",
      panelOffset: 8,
    });
    expect(h.layout(h.root)).toEqual({ flexDirection: "column" });
    expect(h.layout(h.panel, "ar")).toMatchObject({
      position: "absolute",
      insetRight: "100%",
      insetTop: "0px",
      marginRight: "8px",
    });
    expect(h.expanded(h.first)).toBe(false);
    expect(h.expanded(h.second)).toBe(true);
  });

  it("uses sideways placement in a nested menu without changing the trigger axis", () => {
    const h = fixture({}, true, true);
    expect(h.layout(h.root)).toEqual({ flexDirection: "row" });
    expect(h.layout(h.panel)).toMatchObject({
      position: "absolute",
      insetLeft: "100%",
      insetTop: "0px",
    });
  });

  it("lets placement override the orientation and leaves plain Nav alone", () => {
    const h = fixture({ orientation: "vertical", panelPlacement: "below" });
    expect(h.layout(h.panel)?.insetTop).toBe("100%");
    const plain = fixture({}, false);
    const localeOf = vi.fn(() => "ar");
    expect(plain.layout(plain.root, localeOf)).toBeUndefined();
    expect(plain.layout(plain.panel, localeOf)).toBeUndefined();
    expect(localeOf).not.toHaveBeenCalled();
    expect(plain.expanded(plain.first)).toBeUndefined();
  });
});
