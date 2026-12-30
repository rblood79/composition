// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { watchCatalogTablePendingCell } from "../tablePendingCell";

const cells = (row: string) =>
  [1, 2, 3]
    .map(
      (at) =>
        `<div role="gridcell" tabindex="-1" aria-colindex="${at}">${row}${at}</div>`,
    )
    .join("");
const mount = () => {
  document.body.innerHTML = `<div role="grid">
    <div role="row" tabindex="-1" id="a" data-key="a">${cells("a")}</div>
    <div role="row" tabindex="-1" id="b" data-key="b"></div>
    <div role="row" tabindex="-1" id="c" data-key="c"></div>
  </div>`;
  const table = document.querySelector<HTMLElement>("[role=grid]")!;
  const release = watchCatalogTablePendingCell(table);
  const row = (id: string) => document.getElementById(id)!;
  const go = (to: HTMLElement) => {
    for (const each of table.querySelectorAll<HTMLElement>("[role=row]"))
      each.tabIndex = each === to ? 0 : -1;
    to.focus();
  };
  return {
    row,
    go,
    release,
    // (RAC's part: the key moves the focus. An arrow on a cell comes from the cell's parent — RAC
    //  stops it above the Table and sends it again from there, `useGridCell`.)
    press: (key: string, to?: HTMLElement) => {
      const at = document.activeElement!;
      const again = key.startsWith("Arrow") && at.matches("[role=gridcell]");
      (again ? at.parentElement! : at).dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true }),
      );
      // (`tabindex` 0: the one RAC's state has the focus on.)
      if (to) go(to);
    },
    fill: async (id: string) => {
      row(id).innerHTML = cells(id);
      await Promise.resolve();
    },
    at: () => document.activeElement?.id || document.activeElement?.textContent,
  };
};
const from = (id: string, at: number) =>
  document.querySelectorAll<HTMLElement>(`#${id} [role=gridcell]`)[at]!.focus();

describe("a key to a row that has no cells yet", () => {
  afterEach(() => (document.body.innerHTML = ""));

  it("goes on to the cell of its column once the row has them", async () => {
    const h = mount();
    from("a", 1);
    h.press("ArrowDown", h.row("b"));
    expect(h.at()).toBe("b");
    await h.fill("b");
    expect(h.at()).toBe("b2");
    h.release();
  });

  it("keeps the column over rows passed before they had cells", async () => {
    const h = mount();
    from("a", 2);
    h.press("ArrowDown", h.row("b"));
    h.press("ArrowDown", h.row("c"));
    await h.fill("b");
    expect(h.at()).toBe("c");
    await h.fill("c");
    expect(h.at()).toBe("c3");
    h.release();
  });

  it("leaves a row gone to as a row, and a wait another key ended", async () => {
    const h = mount();
    h.go(h.row("a"));
    h.press("ArrowDown", h.row("b"));
    await h.fill("b");
    expect(h.at()).toBe("b");
    from("a", 1);
    h.press("End", h.row("c"));
    await h.fill("c");
    expect(h.at()).toBe("c");
    h.release();
  });

  it("does not take the focus back from elsewhere", async () => {
    const h = mount();
    from("a", 1);
    h.press("ArrowDown", h.row("b"));
    from("a", 0);
    await h.fill("b");
    expect(h.at()).toBe("a1");
    h.release();
  });

  it("keeps the column when the last cell's focus comes after the next key", async () => {
    // (Keys faster than the frames: RAC focuses a cell again a frame after it got the focus.)
    const h = mount();
    from("a", 1);
    h.press("ArrowDown", h.row("b"));
    await h.fill("b");
    h.press("ArrowDown");
    document.activeElement!.dispatchEvent(
      new FocusEvent("focusin", { bubbles: true }),
    );
    h.go(h.row("c"));
    await h.fill("c");
    expect(h.at()).toBe("c2");
    h.release();
  });

  it("goes on in a row whose element became the next row's", async () => {
    // (The `Virtualizer` draws another row in the same element: no focus event comes.)
    const h = mount();
    from("a", 1);
    h.press("ArrowDown", h.row("b"));
    h.press("ArrowDown");
    await h.fill("b");
    expect(h.at()).toBe("b2");
    h.release();
  });

  it("does not go on in a row RAC has left already", async () => {
    const h = mount();
    from("a", 1);
    h.press("ArrowDown", h.row("b"));
    h.press("ArrowDown");
    h.row("b").tabIndex = -1;
    await h.fill("b");
    expect(h.at()).toBe("b");
    h.go(h.row("c"));
    await h.fill("c");
    expect(h.at()).toBe("c2");
    h.release();
  });

  it("keeps the column of a cell the window left, for the next key only", async () => {
    // (Scrolled away: the row lost its cells and RAC moved the focus to the row.)
    const h = mount();
    from("a", 1);
    h.row("a").innerHTML = "";
    h.go(h.row("a"));
    // (Drawn anew it takes the focus again.)
    h.row("a").blur();
    h.go(h.row("a"));
    // (Scrolled back: the focus — a scroll to it — is not taken.)
    await h.fill("a");
    expect(h.at()).toBe("a");
    h.press("ArrowDown", h.row("b"));
    await h.fill("b");
    expect(h.at()).toBe("b2");
    h.release();
  });

  it("stays on rows after a key took the focus from a cell to its row", async () => {
    const h = mount();
    from("a", 0);
    h.press("ArrowLeft", h.row("a"));
    h.press("ArrowDown", h.row("b"));
    await h.fill("b");
    expect(h.at()).toBe("b");
    h.release();
  });

  it("goes on after a cell the window left, in the same element", async () => {
    // (The next row is drawn in the element that has the focus: no focus event.)
    const h = mount();
    from("a", 1);
    h.row("a").innerHTML = "";
    h.go(h.row("a"));
    h.press("ArrowDown");
    await h.fill("a");
    expect(h.at()).toBe("a2");
    h.release();
  });

  it("leaves the row's focus event to end before it goes on", async () => {
    // (RAC takes the focused key from the event, further up: a focus moved inside it was undone —
    //  the state stayed on the row, and the focus was lost when the window left the cell.)
    const h = mount();
    await h.fill("b");
    let state = "";
    const take = (event: Event) =>
      (state = (event.target as HTMLElement).textContent!.slice(0, 2));
    document.addEventListener("focusin", take);
    from("a", 1);
    h.press("ArrowDown", h.row("b"));
    await Promise.resolve();
    expect(h.at()).toBe("b2");
    expect(state).toBe("b2");
    document.removeEventListener("focusin", take);
    h.release();
  });

  it("forgets the column at a press", async () => {
    const h = mount();
    from("a", 1);
    h.press("ArrowDown", h.row("b"));
    h.row("c").dispatchEvent(new Event("pointerdown", { bubbles: true }));
    h.go(h.row("c"));
    await h.fill("c");
    expect(h.at()).toBe("c");
    h.release();
  });
});
