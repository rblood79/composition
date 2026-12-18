import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { openAdr280Preview } from "./support/adr280Harness";

it("runs a Command item's authored page action once per keyboard or pointer activation and closes", async () => {
  const user = userEvent.setup();
  const h = await openAdr280Preview(["Command"]);
  const root = h.workspace.root;
  const item = [...root.domInputs.values()].find(
    (record) =>
      root.typeOf(record) === "MenuItem" && record.props.id === "first",
  )!;
  expect(item).toBeDefined();
  h.rule(item.sourceId as NodeId, "onAction", {
    opcode: "toast",
    message: "Command ran",
  });

  const trigger = screen.getByRole("button", { name: "Open commands" });
  await user.click(trigger);
  const search = screen.getByRole("searchbox", { name: "Search commands" });
  expect(document.activeElement).toBe(search);
  await user.type(search, "missing");
  expect(screen.getByText("No results")).toBeTruthy();
  await user.keyboard("{Escape}");
  expect((search as HTMLInputElement).value).toBe("");
  expect(screen.queryByRole("dialog")).toBeTruthy();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(trigger));

  await user.keyboard("{Enter}");
  await user.type(screen.getByRole("searchbox"), "First");
  await user.keyboard("{ArrowDown}{Enter}");
  await waitFor(() => expect(h.toasts).toEqual(["Command ran"]));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(trigger));

  await user.click(trigger);
  await user.click(screen.getByRole("menuitem", { name: "First command" }));
  await waitFor(() => expect(h.toasts).toEqual(["Command ran", "Command ran"]));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});

it("uses authored query and filter mode and can leave the dialog open after a command runs", async () => {
  const user = userEvent.setup();
  const h = await openAdr280Preview(["Command"]);
  try {
    const item = [...h.workspace.root.domInputs.values()].find(
      (record) =>
        h.workspace.root.typeOf(record) === "MenuItem" &&
        record.props.id === "first",
    )!;
    h.declare(h.ids[0]!, {
      commandDefaultQuery: "frst",
      commandFilter: "fuzzy",
      commandCloseOnAction: false,
    });
    h.rule(item.sourceId as NodeId, "onAction", {
      opcode: "toast",
      message: "Ran first command",
    });
    await user.click(screen.getByRole("button", { name: "Open commands" }));
    const search = screen.getByRole("searchbox") as HTMLInputElement;
    expect(search.value).toBe("frst");
    expect(
      screen.getByRole("menuitem", { name: "First command" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("menuitem", { name: "Second command" }),
    ).toBeNull();
    await user.click(screen.getByRole("menuitem", { name: "First command" }));
    await waitFor(() => expect(h.toasts).toEqual(["Ran first command"]));
    expect(screen.getByRole("dialog")).toBeTruthy();
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("matches saved keywords without changing the accessible action name", async () => {
  const user = userEvent.setup();
  const h = await openAdr280Preview(["Command"]);
  try {
    const item = [...h.workspace.root.domInputs.values()].find(
      (record) =>
        h.workspace.root.typeOf(record) === "MenuItem" &&
        record.props.id === "first",
    )!;
    h.declare(item.sourceId as NodeId, { commandKeywords: ["alias"] });
    h.declare(h.ids[0]!, {
      commandFilter: "startsWith",
      commandAutoHighlight: false,
    });
    await user.click(screen.getByRole("button", { name: "Open commands" }));
    const search = screen.getByRole("searchbox");
    await user.type(search, "ali");
    expect(
      screen.getByRole("menuitem", { name: "First command" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("menuitem", { name: "Second command" }),
    ).toBeNull();
    expect(search.getAttribute("aria-activedescendant")).toBeNull();
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("can show all commands and stop arrow navigation at the end", async () => {
  const user = userEvent.setup();
  const h = await openAdr280Preview(["Command"]);
  try {
    h.declare(h.ids[0]!, {
      commandFilter: "none",
      commandDefaultQuery: "does not match",
      commandAutoHighlight: false,
      commandLoop: false,
    });
    await user.click(screen.getByRole("button", { name: "Open commands" }));
    const search = screen.getByRole("searchbox");
    const first = screen.getByRole("menuitem", { name: "First command" });
    const last = screen.getByRole("menuitem", { name: "Second command" });
    await user.keyboard("{ArrowDown}");
    expect(search.getAttribute("aria-activedescendant")).toBe(first.id);
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(search.getAttribute("aria-activedescendant")).toBe(last.id);
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});
