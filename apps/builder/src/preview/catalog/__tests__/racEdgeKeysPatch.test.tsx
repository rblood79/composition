import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ComboBox } from "react-aria-components/ComboBox";
import { Input } from "react-aria-components/Input";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { Popover } from "react-aria-components/Popover";
import {
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
} from "react-aria-components/Table";

/**
 * `patches/react-aria` — Home · End · PageUp · PageDown that moved the focus are handled: the
 * browser does not scroll as well. Without the patch End on a cell also scrolled a windowed Table
 * to its bottom, the focused row left the window and its cell's focus was lost.
 */
const press = (key: string, init: KeyboardEventInit = {}) => {
  let kept = true;
  act(() => {
    kept = fireEvent.keyDown(document.activeElement!, { key, ...init });
  });
  // (False: something called preventDefault.)
  return kept;
};

/** `empty`: a row without its cells — one outside a windowed Table's window. */
const tableOf = (empty?: string) => (
  <Table aria-label="T" selectionMode="multiple">
    <TableHeader>
      <Column isRowHeader>A</Column>
      <Column>B</Column>
      <Column>C</Column>
    </TableHeader>
    <TableBody>
      {["1", "2", "3"].map((row) => (
        <Row key={row} id={row}>
          {row !== empty &&
            ["a", "b", "c"].map((cell) => (
              <Cell key={cell}>{`${cell}${row}`}</Cell>
            ))}
        </Row>
      ))}
    </TableBody>
  </Table>
);
const table = (empty?: string) => render(tableOf(empty));

describe("RAC's Home and End in a collection", () => {
  it("moves in the cell's row and leaves the browser nothing to scroll", () => {
    table();
    act(() => screen.getByText("b2").focus());
    expect(press("End")).toBe(false);
    expect(document.activeElement?.textContent).toBe("c2");
    // (The key held down: there is no further to go, and still nothing to scroll.)
    expect(press("End", { repeat: true })).toBe(false);
    expect(document.activeElement?.textContent).toBe("c2");
    expect(press("Home")).toBe(false);
    expect(document.activeElement?.textContent).toBe("a2");
  });

  it("moves a focused row to the last and the first", () => {
    table();
    act(() => screen.getAllByRole("row")[2]!.focus());
    expect(press("End")).toBe(false);
    expect(document.activeElement).toBe(screen.getAllByRole("row")[3]);
    expect(press("Home")).toBe(false);
    expect(document.activeElement).toBe(screen.getAllByRole("row")[1]);
  });

  it("takes Ctrl + End to a last row that has no cells yet", () => {
    // (A windowed Table's rows outside the window: `catalogWindowRowPending`.)
    table("3");
    act(() => screen.getByText("b1").focus());
    expect(press("End", { ctrlKey: true })).toBe(false);
    expect(document.activeElement).toBe(screen.getAllByRole("row")[3]);
  });

  it("handles them on a cell's checkbox too — it is an input that types nothing", () => {
    table();
    act(() => screen.getByText("b2").focus());
    const box = document.createElement("input");
    box.type = "checkbox";
    screen.getByText("b2").append(box);
    act(() => box.focus());
    expect(press("End")).toBe(false);
  });

  it("leaves a text input its own Home and End", () => {
    render(
      <ComboBox aria-label="C" defaultInputValue="a" menuTrigger="focus">
        <Input />
        <Popover>
          <ListBox>
            <ListBoxItem id="a1">a1</ListBoxItem>
            <ListBoxItem id="a2">a2</ListBoxItem>
          </ListBox>
        </Popover>
      </ComboBox>,
    );
    act(() => screen.getByRole("combobox").focus());
    press("ArrowDown");
    expect(press("End")).toBe(true);
    expect(press("Home")).toBe(true);
  });

  describe("what the browser's own scroll had covered", () => {
    afterEach(() => vi.restoreAllMocks());
    const scrolled = () => {
      const seen: Element[] = [];
      const own = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (this: Element) {
        seen.push(this);
      };
      return { seen, end: () => (Element.prototype.scrollIntoView = own) };
    };
    const frame = () =>
      act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

    it("scrolls to the row Ctrl + End goes to after a click", async () => {
      // (RAC counts no Ctrl key as the keyboard: after a pointer it scrolled to nothing.)
      table("3");
      act(() => screen.getByText("b1").focus());
      fireEvent.mouseDown(screen.getByText("b1"));
      fireEvent.pointerDown(screen.getByText("b1"));
      const { seen, end } = scrolled();
      press("End", { ctrlKey: true });
      await frame();
      end();
      expect(seen).toContain(screen.getAllByRole("row")[3]);
    });

    it("brings back an item focused already that was scrolled away", () => {
      table();
      act(() => screen.getAllByRole("row")[3]!.focus());
      const { seen, end } = scrolled();
      press("End");
      end();
      expect(seen).toContain(screen.getAllByRole("row")[3]);
    });
  });

  it("stays where it is scrolled when the focused cell's row lost its cells", async () => {
    // (A windowed table scrolled away from the focus: RAC moves it to the row — and scrolled to it.)
    const frames = () =>
      act(() => new Promise<void>((r) => setTimeout(() => r(), 60)));
    const { rerender } = table();
    act(() => screen.getByText("b1").focus());
    press("ArrowDown");
    await frames();
    expect(document.activeElement?.textContent).toBe("b2");
    const seen: Element[] = [];
    const own = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      seen.push(this);
    };
    rerender(tableOf("2"));
    await frames();
    const away = [...seen];
    expect(document.activeElement).toBe(screen.getAllByRole("row")[2]);
    // (The next key goes on from there, and is scrolled to.)
    press("ArrowDown");
    await frames();
    Element.prototype.scrollIntoView = own;
    expect(away).toEqual([]);
    expect(seen).toContain(screen.getAllByRole("row")[3]);
  });

  describe("beside a row that has no cells yet", () => {
    afterEach(() => vi.restoreAllMocks());

    it("does not take ArrowUp or PageUp for the header", () => {
      // (Row n stands at 40 n in a view of three rows: a page up from row 3 is row 1.)
      vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(120);
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
        function (this: Element) {
          const row = this.closest("[role=row]");
          const at = row ? screen.getAllByRole("row").indexOf(row as never) : 0;
          return new DOMRect(0, at * 40, 100, 40);
        },
      );
      table("1");
      act(() => screen.getByText("b3").focus());
      // (The row itself — `tablePendingCell` goes on to its cell.)
      press("PageUp");
      expect(document.activeElement).toBe(screen.getAllByRole("row")[1]);
      act(() => screen.getByText("b2").focus());
      press("ArrowUp");
      expect(document.activeElement).toBe(screen.getAllByRole("row")[1]);
    });

    it("goes down to the row itself", () => {
      table("3");
      act(() => screen.getByText("b2").focus());
      press("ArrowDown");
      expect(document.activeElement).toBe(screen.getAllByRole("row")[3]);
    });

    it("goes down from the header to the row itself", () => {
      table("1");
      act(() => screen.getAllByRole("columnheader")[1]!.focus());
      press("ArrowDown");
      expect(document.activeElement).toBe(screen.getAllByRole("row")[1]);
    });
  });

  it("pages by what shows of a table that scrolls in a box around it", () => {
    // (A resizable table's container: the table itself is as tall as its rows — PageDown went to the
    //  last one and PageUp nowhere.)
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const row = this.closest("[role=row]");
        const at = row ? screen.getAllByRole("row").indexOf(row as never) : 0;
        return new DOMRect(0, at * 40, 100, 40);
      },
    );
    const height = (box: number, whole: number) =>
      function (this: Element) {
        return this.classList.contains("box") ? box : whole;
      };
    vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(
      height(80, 160),
    );
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(160);
    render(<div className="box" style={{ overflow: "auto" }} />);
    const { container } = table();
    document.querySelector(".box")!.append(container);
    const rows = screen.getAllByRole("row");
    act(() => rows[1]!.focus());
    press("PageDown");
    expect(document.activeElement).toBe(rows[2]);
    act(() => rows[3]!.focus());
    press("PageUp");
    expect(document.activeElement).toBe(rows[2]);
    vi.restoreAllMocks();
  });
});
