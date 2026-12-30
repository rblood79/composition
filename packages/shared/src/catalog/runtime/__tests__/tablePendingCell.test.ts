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
    press: (key: string, to?: HTMLElement, init?: KeyboardEventInit) => {
      const at = document.activeElement!;
      const again = key.startsWith("Arrow") && at.matches("[role=gridcell]");
      (again ? at.parentElement! : at).dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
          ...init,
        }),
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

  describe("a key along the row while the row stands for its cell", () => {
    /** The keys RAC gets, and from where. */
    const heard = () => {
      const keys: string[] = [];
      const table = document.querySelector("[role=grid]")!;
      table.addEventListener("keydown", (event) => {
        const { key, ctrlKey } = event as KeyboardEvent;
        const at = event.target as HTMLElement;
        keys.push(`${ctrlKey ? "Ctrl+" : ""}${key}@${at.id || at.textContent}`);
      });
      return keys;
    };
    const leave = (h: ReturnType<typeof mount>) => {
      from("a", 1);
      h.row("a").innerHTML = "";
      h.go(h.row("a"));
    };

    it.each(["Home", "End", "ArrowLeft", "ArrowRight"])(
      "gives RAC %s from the cell the window left, once it is back",
      async (key) => {
        const h = mount();
        const keys = heard();
        leave(h);
        const scrolled: unknown[] = [];
        h.row("a").scrollIntoView = (options) => scrolled.push(options);
        h.press(key);
        expect(keys).toEqual([]);
        expect(scrolled).toEqual([{ block: "nearest", inline: "nearest" }]);
        await h.fill("a");
        expect(keys).toEqual([`${key}@a2`]);
        h.release();
      },
    );

    it("keeps the keys' order, and waits on in a row drawn anew", async () => {
      const h = mount();
      const keys = heard();
      leave(h);
      h.press("End");
      h.press("ArrowDown");
      h.row("a").blur();
      h.go(h.row("a"));
      await h.fill("a");
      expect(keys).toEqual(["End@a2", "ArrowDown@a2"]);
      h.release();
    });

    it("goes from the nearest cell when the column is not drawn", async () => {
      const h = mount();
      const keys = heard();
      leave(h);
      h.press("Home");
      h.row("a").innerHTML =
        '<div role="gridcell" tabindex="-1" aria-colindex="7">a7</div>' +
        '<div role="gridcell" tabindex="-1" aria-colindex="6">a6</div>';
      await Promise.resolve();
      expect(keys).toEqual(["Home@a6"]);
      h.release();
    });

    it("goes from the cell's own control, where RAC puts the cell's focus", async () => {
      // (From the cell itself ArrowRight went to its edit button, not to the next cell.)
      const h = mount();
      const keys = heard();
      leave(h);
      const focused: string[] = [];
      h.row("a").addEventListener("focusin", (event) =>
        focused.push((event.target as HTMLElement).tagName),
      );
      h.press("ArrowRight");
      h.row("a").innerHTML =
        '<div role="gridcell" tabindex="-1" aria-colindex="2"><button>edit</button></div>';
      await Promise.resolve();
      // (The cell first: RAC takes the focused key from it, not from what is in it.)
      expect(focused).toEqual(["DIV", "BUTTON"]);
      expect(keys).toEqual(["ArrowRight@edit"]);
      h.release();
    });

    it("drops the key when another kind of key or a press comes first", async () => {
      const h = mount();
      const keys = heard();
      leave(h);
      h.press("Home");
      h.press("Escape");
      await h.fill("a");
      expect(keys).toEqual(["Escape@a"]);
      leave(h);
      h.press("Home");
      h.row("c").dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await h.fill("a");
      expect(keys).toEqual(["Escape@a"]);
      h.release();
    });

    it("leaves a row gone to as a row to RAC", async () => {
      const h = mount();
      const keys = heard();
      from("a", 0);
      h.press("ArrowLeft", h.row("a"));
      h.press("End");
      expect(keys).toEqual(["ArrowLeft@a", "End@a"]);
      h.release();
    });

    it("sends Ctrl + End at once, and again from the row it went to", async () => {
      const h = mount();
      const keys = heard();
      from("a", 1);
      h.press("End", h.row("c"), { ctrlKey: true });
      expect(keys).toEqual(["Ctrl+End@a2"]);
      await h.fill("c");
      expect(keys).toEqual(["Ctrl+End@a2", "Ctrl+End@c2"]);
      h.release();
    });
  });
});
