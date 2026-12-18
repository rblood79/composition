import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { openAdr280Preview } from "./support/adr280Harness";

it("moves between open root menus and restores focus to the active trigger on Escape", async () => {
  const user = userEvent.setup();
  const harness = await openAdr280Preview(["Menubar", "Button"]);
  try {
    const bar = screen.getByRole("menubar", { name: "Page commands" });
    const content = within(bar).getByRole("menuitem", { name: "Content" });
    const edit = within(bar).getByRole("menuitem", { name: "Edit" });

    expect([content.tabIndex, edit.tabIndex]).toEqual([0, -1]);
    await user.tab();
    expect(document.activeElement).toBe(content);
    await user.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(content.getAttribute("aria-expanded")).toBe("true"),
    );
    await user.keyboard("{ArrowRight}");
    await waitFor(() =>
      expect(edit.getAttribute("aria-expanded")).toBe("true"),
    );
    expect(content.getAttribute("aria-expanded")).not.toBe("true");
    await waitFor(() => {
      expect(
        document.activeElement
          ?.closest('[role="menu"]')
          ?.getAttribute("aria-labelledby"),
      ).toBe(edit.id);
    });

    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement).toBe(edit));
    expect([content.tabIndex, edit.tabIndex]).toEqual([-1, 0]);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button"));
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(edit);
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});

it("accepts vertical navigation and an authored non-looping boundary", async () => {
  const user = userEvent.setup();
  const harness = await openAdr280Preview(["Menubar"]);
  try {
    harness.declare(harness.ids[0]!, {
      orientation: "vertical",
      menubarLoop: false,
    });
    const bar = screen.getByRole("menubar", { name: "Page commands" });
    const content = within(bar).getByRole("menuitem", { name: "Content" });
    const edit = within(bar).getByRole("menuitem", { name: "Edit" });
    await user.tab();
    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(content);
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(edit);
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(edit);
    await user.keyboard("{ArrowRight}");
    await waitFor(() =>
      expect(edit.getAttribute("aria-expanded")).toBe("true"),
    );
    await user.keyboard("{ArrowDown}");
    expect(edit.getAttribute("aria-expanded")).toBe("true");
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(document.activeElement).toBe(edit));
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});

it("honors existing page actions to open and close a named trigger", async () => {
  const harness = await openAdr280Preview(["Menubar"]);
  try {
    const [contentTrigger, editTrigger] = [
      ...harness.workspace.root.domInputs.values(),
    ].filter((node) => node.bindingId === "menutrigger");
    const bar = screen.getByRole("menubar", { name: "Page commands" });
    const content = within(bar).getByRole("menuitem", { name: "Content" });
    const edit = within(bar).getByRole("menuitem", { name: "Edit" });

    act(() =>
      harness.runtime.setRuntimeProps(contentTrigger!.id, { isOpen: true }),
    );
    expect(content.getAttribute("aria-expanded")).toBe("true");
    act(() =>
      harness.runtime.setRuntimeProps(editTrigger!.id, { isOpen: true }),
    );
    expect(edit.getAttribute("aria-expanded")).toBe("true");
    expect(content.getAttribute("aria-expanded")).not.toBe("true");
    expect(harness.runtime.overrideOf(contentTrigger!.id)?.isOpen).toBe(false);
    act(() =>
      harness.runtime.setRuntimeProps(editTrigger!.id, { isOpen: false }),
    );
    expect(edit.getAttribute("aria-expanded")).not.toBe("true");
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});
