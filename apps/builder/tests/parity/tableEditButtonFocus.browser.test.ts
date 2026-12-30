import { afterAll, beforeAll, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import bundleCss from "@composition/shared/components/styles/index.css?inline";

/**
 * S2 `EditableCell`'s edit button is not drawn at rest — S2 with `visibility: hidden`, which takes no
 * focus: a press on the cell focuses the button with no ring, and as the pointer left the row the
 * browser dropped its focus; a closed editor could not give the focus back to it. Not drawn, it still
 * takes the focus here.
 */
const css = document.createElement("style");
const box = document.createElement("div");
beforeAll(() => {
  css.textContent = bundleCss;
  document.head.append(css);
  const row = (name: string) =>
    `<div class="react-aria-Row" role="row"><div class="react-aria-Cell" role="gridcell" tabindex="-1">${name}<button slot="edit" id="${name}">Edit</button></div></div>`;
  box.innerHTML = `<div class="react-aria-Table" role="grid">${row("one")}${row("two")}</div><p id="away">away</p>`;
  document.body.append(box);
});
afterAll(() => {
  css.remove();
  box.remove();
});

it("keeps a cell's edit button drawn, and its focus, while the row holds the focus", async () => {
  const at = (id: string) => document.getElementById(id)!;
  const drawn = (id: string) => getComputedStyle(at(id)).opacity !== "0";
  await userEvent.hover(at("away"));
  expect(drawn("one")).toBe(false);
  await userEvent.hover(at("one").closest("[role=row]")!);
  expect(drawn("one")).toBe(true);
  at("one").focus();
  await userEvent.hover(at("away"));
  await new Promise((done) => setTimeout(done, 100));
  expect(drawn("one")).toBe(true);
  expect(document.activeElement).toBe(at("one"));
  // (Another row's stays hidden, and this one's is again once the focus is gone.)
  expect(drawn("two")).toBe(false);
  at("one").blur();
  expect(drawn("one")).toBe(false);
});

it("takes the focus while it is not drawn, and is drawn then", async () => {
  const button = document.getElementById("two")!;
  await userEvent.hover(document.getElementById("away")!);
  expect(getComputedStyle(button).opacity).toBe("0");
  button.focus();
  expect(document.activeElement).toBe(button);
  expect(getComputedStyle(button).opacity).toBe("1");
  button.blur();
});

it("takes no press while it is not drawn", async () => {
  // (A tap has no hover before it: one on the empty spot opened the editor.)
  const button = document.getElementById("two")!;
  await userEvent.hover(document.getElementById("away")!);
  const { left, top, width, height } = button.getBoundingClientRect();
  const hit = () =>
    document.elementFromPoint(left + width / 2, top + height / 2);
  expect(hit()).toBe(button.parentElement);
  button.focus();
  expect(hit()).toBe(button);
  button.blur();
});
