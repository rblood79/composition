import { render, fireEvent, cleanup } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Select, SelectValue } from "react-aria-components/Select";
import { Popover } from "react-aria-components/Popover";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { Button } from "../../../../../../packages/shared/src/components/Button";

afterEach(cleanup);

/**
 * A Select's trigger (`PickerTriggerButton`) is drawn twice: in RAC's hidden collection tree, where
 * the RAC Button renders nothing, and for real. A `PressResponder` around it warned "rendered
 * without a pressable child" from the hidden copy at every Preview mount (사용자 보고 2026-12-04 —
 * Gantt toolbar's scale Select). The mouse press keeps its pressed state until pointerup.
 */
describe("Select trigger — no PressResponder warning", () => {
  const select = () =>
    createElement(
      Select,
      { "aria-label": "Scale", defaultSelectedKey: "week" },
      // The catalog marks the trigger (`data-picker`) — so the hidden copy, outside the Select's
      // state context, is a picker trigger too.
      createElement(
        Button,
        { "data-picker": "true" } as never,
        createElement(SelectValue),
      ),
      createElement(
        Popover,
        null,
        createElement(
          ListBox,
          null,
          createElement(ListBoxItem, { id: "week" }, "Week"),
          createElement(ListBoxItem, { id: "month" }, "Month"),
        ),
      ),
    );

  it("mounts without the warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(select());
    const messages = warn.mock.calls.map((call) => String(call[0]));
    warn.mockRestore();
    expect(messages.filter((m) => m.includes("PressResponder"))).toEqual([]);
  });

  it("a mouse press shows pressed until pointerup", () => {
    const { getByRole } = render(select());
    const button = getByRole("button");
    fireEvent.pointerDown(button, {
      pointerType: "mouse",
      button: 0,
      pointerId: 1,
    });
    expect(button.hasAttribute("data-pressed")).toBe(true);
    fireEvent.pointerUp(document, {
      pointerType: "mouse",
      button: 0,
      pointerId: 1,
    });
    expect(button.hasAttribute("data-pressed")).toBe(false);
  });
});
