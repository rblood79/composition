import { describe, expect, it } from "vitest";
import { LIBRARY_CARD_AREA, placeCards } from "../componentsPage";

/** Library cards take an area of the 12-column grid (user 2026-12-16). */
describe("placeCards", () => {
  const areaOf = (item: { area: readonly [number, number?] }) => item.area;
  const card = (name: string, area: readonly [number, number?]) => ({
    name,
    area,
  });
  const at = (placed: ReturnType<typeof run>, name: string) => {
    const found = placed.find((place) => place.item.name === name)!;
    return [found.column, found.row, found.columns, found.rows];
  };
  const run = (items: ReturnType<typeof card>[]) =>
    placeCards(items, areaOf, 12);

  it("fills a row left to right, then starts the next one", () => {
    const placed = run([
      card("a", [4, 1]),
      card("b", [4, 1]),
      card("c", [4, 1]),
      card("d", [6, 1]),
    ]);
    expect([at(placed, "a"), at(placed, "b"), at(placed, "c")]).toEqual([
      [0, 0, 4, 1],
      [4, 0, 4, 1],
      [8, 0, 4, 1],
    ]);
    expect(at(placed, "d")).toEqual([0, 1, 6, 1]);
  });

  it("puts the next cards beside a tall one, not below it", () => {
    const placed = run([
      card("tall", [4, 3]),
      card("a", [4, 1]),
      card("b", [4, 1]),
      card("c", [8, 1]),
    ]);
    expect(at(placed, "a")).toEqual([4, 0, 4, 1]);
    expect(at(placed, "b")).toEqual([8, 0, 4, 1]);
    // `c` is eight wide: the first row is full, so it sits right of the tall card on the next
    expect(at(placed, "c")).toEqual([4, 1, 8, 1]);
  });

  it("never overlaps and never leaves the grid", () => {
    const items = Array.from({ length: 60 }, (_, index) =>
      card(`c${index}`, [[1, 2, 3, 4, 6, 12][index % 6]!, (index % 3) + 1]),
    );
    const placed = run(items);
    const cells = new Set<string>();
    for (const place of placed) {
      expect(place.column + place.columns).toBeLessThanOrEqual(12);
      for (let y = place.row; y < place.row + place.rows; y += 1)
        for (let x = place.column; x < place.column + place.columns; x += 1) {
          expect(cells.has(`${x},${y}`)).toBe(false);
          cells.add(`${x},${y}`);
        }
    }
    expect(placed.map((place) => place.item.name)).toEqual(
      items.map((item) => item.name),
    );
  });

  it("fills the hole a wide card left with a later small card", () => {
    const placed = run([
      card("wide", [10, 1]),
      card("next", [4, 1]),
      card("small", [2, 1]),
    ]);
    expect(at(placed, "next")).toEqual([0, 1, 4, 1]);
    expect(at(placed, "small")).toEqual([10, 0, 2, 1]);
  });

  it("keeps the palette order readable: a card goes at most ten rows above the lowest one", () => {
    const items = Array.from({ length: 80 }, (_, index) =>
      card(`c${index}`, [[2, 3, 4, 6][index % 4]!, (index % 2) + 1]),
    );
    const rows = run(items).map((place) => place.row);
    let lowest = 0;
    for (const row of rows) {
      expect(row).toBeGreaterThanOrEqual(lowest - 10);
      lowest = Math.max(lowest, row);
    }
  });

  it("a card with no rows counts as one", () => {
    expect(at(run([card("a", [3])]), "a")).toEqual([0, 0, 3, 1]);
  });
});

describe("LIBRARY_CARD_AREA", () => {
  it("every area is columns 1 – 12 and rows 1 – 6", () => {
    for (const [columns, rows] of Object.values(LIBRARY_CARD_AREA)) {
      expect(columns).toBeGreaterThanOrEqual(1);
      expect(columns).toBeLessThanOrEqual(12);
      expect(rows).toBeGreaterThanOrEqual(1);
      expect(rows).toBeLessThanOrEqual(6);
    }
  });

  it("the sizes vary: small controls to a full-width table", () => {
    const areas = new Set(
      Object.values(LIBRARY_CARD_AREA).map((area) => area.join("×")),
    );
    for (const size of ["1×1", "2×1", "4×1", "3×2", "6×2", "6×4", "12×4"])
      expect(areas).toContain(size);
  });
});
