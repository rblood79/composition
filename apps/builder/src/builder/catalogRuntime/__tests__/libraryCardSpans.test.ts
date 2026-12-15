import { describe, expect, it } from "vitest";
import { LIBRARY_CARD_SPAN, packCards } from "../componentsPage";

/** Library cards span the columns their contents want; the rows are filled (user 2026-12-15). */
describe("packCards", () => {
  const spanOf = (item: { span: number }) => item.span;
  const card = (name: string, span: number) => ({ name, span });

  it("fills a row's free columns with a later card that fits — no hole behind a wide card", () => {
    const packed = packCards(
      [card("a", 2), card("b", 4), card("c", 1), card("d", 1), card("e", 1)],
      spanOf,
      4,
    );
    // a(2) leaves two free columns: b(4) does not fit, c and d do — b opens the next row
    expect(packed.map((item) => item.name)).toEqual(["a", "c", "d", "b", "e"]);
  });

  it("keeps the order when every card is one column", () => {
    const items = ["a", "b", "c", "d", "e", "f"].map((name) => card(name, 1));
    expect(packCards(items, spanOf, 4)).toEqual(items);
  });

  it("looks only a few cards ahead (the palette order stays readable)", () => {
    const items = [
      card("wide", 3),
      ...Array.from({ length: 10 }, (_, at) => card(`big${at}`, 4)),
      card("far", 1),
    ];
    const names = packCards(items, spanOf, 4).map((item) => item.name);
    // the one-column card 11 places away is beyond the look-ahead: it is not pulled up beside `wide`
    expect(names[1]).toBe("big0");
    expect(names).toContain("far");
    expect(names).toHaveLength(items.length);
  });

  it("never loses or repeats a card", () => {
    const items = Array.from({ length: 40 }, (_, at) =>
      card(`c${at}`, (at % 4) + 1),
    );
    const names = packCards(items, spanOf, 4).map((item) => item.name);
    expect([...names].sort()).toEqual(items.map((item) => item.name).sort());
  });
});

describe("LIBRARY_CARD_SPAN", () => {
  it("every span is within the desktop's four columns", () => {
    for (const span of Object.values(LIBRARY_CARD_SPAN))
      expect([2, 3, 4]).toContain(span);
  });
});
