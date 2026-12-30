import { afterAll, beforeAll, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";

/**
 * A virtual Table's cell fills its row, and its header has its row's height — as the Canvas draws them.
 * RAC's `Virtualizer` puts a sized wrapper around each (`[role=presentation]`); the box inside it kept its
 * own height, so a short cell's background ended above its row's edge and the header's was not drawn.
 */
const css = document.createElement("style");
const box = document.createElement("div");
const wrap = (style: string, inside: string) =>
  `<div role="presentation" style="position:absolute;contain:size layout style;width:100px;${style}">${inside}</div>`;
beforeAll(() => {
  css.textContent = bundleCss;
  document.head.append(css);
  const cell = (id: string, lines: number) =>
    wrap(
      `left:0;top:0;height:94px`,
      `<div class="react-aria-Cell" role="gridcell" id="${id}" style="min-height:40px;box-sizing:border-box"><div style="height:${lines * 18}px"></div></div>`,
    );
  box.innerHTML = `<div class="react-aria-Table" data-node-table role="grid">${wrap(
    "top:0;height:32px",
    `<div class="react-aria-TableHeader" id="head" style="display:flex"><div role="row">${wrap("top:0;height:32px", "Name")}</div></div>`,
  )}<div class="react-aria-Row" role="row" style="position:relative">${cell("short", 1)}${cell("tall", 4)}</div></div>`;
  document.body.append(box);
});
afterAll(() => {
  css.remove();
  box.remove();
});
const at = (id: string) => document.getElementById(id)!;

it("fills the row with every cell and the header with its row", () => {
  expect(at("short").offsetHeight).toBe(94);
  expect(at("tall").offsetHeight).toBe(94);
  expect(at("head").offsetHeight).toBe(32);
});

it("gives RAC the cell's own height when it measures the wrapper at height auto", () => {
  const wrapper = at("short").parentElement!;
  wrapper.style.height = "";
  expect(wrapper.scrollHeight).toBe(40);
  wrapper.style.height = "94px";
});
