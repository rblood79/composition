// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { catalogWaterfallPlace } from "../waterfall";

it("equal tracks measure each item once and preserve shortest-lane placement", () => {
  const grid = document.createElement("div");
  grid.style.cssText =
    "display:grid;grid-template-columns:100px 100px;row-gap:10px";
  document.body.append(grid);
  const reads = [100, 40, 30, 50].map((height) => {
    const item = document.createElement("div");
    item.style.margin = "0";
    grid.append(item);
    return vi
      .spyOn(item, "getBoundingClientRect")
      .mockReturnValue({ height } as DOMRect);
  });
  catalogWaterfallPlace(grid);
  expect(
    [...grid.children].map((el) => (el as HTMLElement).style.gridColumn),
  ).toEqual(["1 / span 1", "2 / span 1", "2 / span 1", "2 / span 1"]);
  expect(grid.style.gridTemplateRows).toBe("140px");
  expect(reads.map((read) => read.mock.calls.length)).toEqual([1, 1, 1, 1]);
  grid.remove();
});

it("unequal tracks remeasure moved items at their destination width", () => {
  const grid = document.createElement("div");
  grid.style.cssText =
    "display:grid;grid-template-columns:100px 200px;row-gap:10px";
  document.body.append(grid);
  [100, 40, 30, 50].forEach((height, i) => {
    const item = document.createElement("div");
    item.style.margin = "0";
    grid.append(item);
    vi.spyOn(item, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          height:
            i === 2 && item.style.gridColumn === "2 / span 1" ? 20 : height,
        }) as DOMRect,
    );
  });
  catalogWaterfallPlace(grid);
  expect((grid.children[3] as HTMLElement).style.translate).toBe("0px 80px");
  expect(grid.style.gridTemplateRows).toBe("130px");
  grid.remove();
});

it("handles empty, single-item and changed column counts without stale positions", async () => {
  const grid = document.createElement("div");
  grid.style.cssText =
    "display:grid;grid-template-columns:100px 100px;row-gap:10px";
  document.body.append(grid);
  catalogWaterfallPlace(grid);
  expect(grid.style.gridTemplateRows).toBe("0px");
  const item = document.createElement("div");
  item.style.margin = "0";
  grid.append(item);
  vi.spyOn(item, "getBoundingClientRect").mockReturnValue({
    height: 50,
  } as DOMRect);
  catalogWaterfallPlace(grid);
  expect(grid.style.gridTemplateRows).toBe("50px");
  const writes: MutationRecord[] = [];
  const observer = new MutationObserver((records) => writes.push(...records));
  observer.observe(grid, { attributes: true, subtree: true });
  catalogWaterfallPlace(grid);
  await Promise.resolve();
  expect(writes).toHaveLength(0);
  observer.disconnect();
  item.style.gridColumn = "2 / span 1";
  grid.style.gridTemplateColumns = "100px";
  catalogWaterfallPlace(grid);
  expect(item.style.gridColumn).toBe("1 / span 1");
  grid.remove();
});
