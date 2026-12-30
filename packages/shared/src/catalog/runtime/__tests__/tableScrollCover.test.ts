// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { watchCatalogTableCover } from "../tableScrollCover";

const at = (element: Element, rect: [number, number, number, number]) => {
  const [left, top, right, bottom] = rect;
  element.getBoundingClientRect = () =>
    ({
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    }) as DOMRect;
};
const mount = (inner: string) => {
  document.body.innerHTML = `<div id="t" data-node-table>${inner}</div>`;
  const table = document.getElementById("t")!;
  at(table, [10, 100, 510, 600]);
  Object.defineProperties(table, {
    clientTop: { value: 1 },
    clientLeft: { value: 1 },
    clientHeight: { value: 498 },
    clientWidth: { value: 498 },
  });
  return table;
};
const covers = (table: HTMLElement) =>
  ["top", "bottom", "start", "end"].map((side) =>
    table.style.getPropertyValue(`--table-cover-${side}`),
  );

describe("what stands over a Table's rows", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("is the header, measured when a focus comes in", () => {
    const table = mount(
      `<i role="columnheader"></i><b role="row" tabindex="0"></b>`,
    );
    at(table.querySelector("i")!, [11, 101, 200, 133]);
    const release = watchCatalogTableCover(table);
    expect(covers(table)).toEqual(["", "", "", ""]);
    table.querySelector("b")!.focus();
    expect(covers(table)).toEqual(["32px", "0px", "0px", "0px"]);
    release();
  });

  it("is the pinned rows and columns too", () => {
    const table = mount(
      `<i role="columnheader" data-pinned="start"></i><i role="columnheader"></i>
       <i role="columnheader" data-pinned="end"></i>
       <b role="row" data-pinned-row="top"></b><b role="row" tabindex="0"></b>
       <b role="row" data-pinned-row="bottom"></b>`,
    );
    const [start, middle, end] = table.querySelectorAll("i");
    const [top, own, bottom] = table.querySelectorAll("b");
    at(start!, [11, 101, 91, 133]);
    at(middle!, [91, 101, 449, 133]);
    at(end!, [449, 101, 509, 133]);
    at(top!, [11, 133, 509, 174]);
    at(bottom!, [11, 558, 509, 599]);
    watchCatalogTableCover(table);
    own!.focus();
    expect(covers(table)).toEqual(["73px", "41px", "80px", "60px"]);
  });
});
