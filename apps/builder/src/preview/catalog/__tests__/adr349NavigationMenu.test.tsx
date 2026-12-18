import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { catalogPaletteInsertPlan } from "../../../builder/catalogRuntime/paletteInsert";
import { openAdr280Preview } from "./support/adr280Harness";

it("opens a navigation panel from the keyboard and restores its trigger on Escape", async () => {
  const user = userEvent.setup();
  const harness = await openAdr280Preview(["NavigationMenu"]);
  try {
    const nav = screen.getByRole("navigation");
    const trigger = within(nav).getByRole("button", { name: "Explore" });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const link = within(nav).getByRole("link", { name: "About" });
    await waitFor(() => expect(document.activeElement).toBe(link));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(
      within(nav).getByRole("link", { name: "Contact" }),
    );
    await user.keyboard("{Escape}");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});

it("keeps click-only opt-out separate from panel dismissal", async () => {
  const user = userEvent.setup();
  const harness = await openAdr280Preview(["NavigationMenu", "Button"]);
  try {
    harness.declare(harness.ids[0]!, { openOnHover: false });
    const nav = screen.getByRole("navigation");
    const trigger = within(nav).getByRole("button", { name: "Explore" });
    await user.hover(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await user.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const outside = screen
      .getAllByRole("button")
      .find((button) => !nav.contains(button))!;
    await user.click(outside);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});

it("switches mutually exclusive hover panels and uses vertical arrow keys", async () => {
  const user = userEvent.setup();
  const harness = await openAdr280Preview(["NavigationMenu"]);
  try {
    harness.declare(harness.ids[0]!, { orientation: "vertical", delay: 0 });
    const nav = screen.getByRole("navigation");
    const viewport = nav.querySelector(
      ":scope > [data-catalog-navigation-viewport]",
    );
    expect(viewport?.getAttribute("aria-hidden")).toBe("true");
    const explore = within(nav).getByRole("button", { name: "Explore" });
    const resources = within(nav).getByRole("button", { name: "Resources" });
    await user.hover(explore);
    await waitFor(() =>
      expect(explore.getAttribute("aria-expanded")).toBe("true"),
    );
    await user.hover(resources);
    expect(explore.getAttribute("aria-expanded")).toBe("false");
    expect(resources.getAttribute("aria-expanded")).toBe("true");
    expect(
      nav.querySelector(":scope > [data-catalog-navigation-viewport]"),
    ).toBe(viewport);
    expect(within(nav).queryByRole("link", { name: "About" })).toBeNull();
    explore.focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(resources);
    await user.keyboard("{ArrowRight}");
    expect(
      nav.querySelector(".react-aria-DisclosurePanel :focus"),
    ).toBeTruthy();
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});

it("closes the inner navigation panel before its parent navigation", async () => {
  const user = userEvent.setup();
  const harness = await openAdr280Preview(["NavigationMenu"]);
  try {
    const workspace = harness.workspace;
    const panel = [...workspace.root.domInputs.values()].find(
      (node) => workspace.root.typeOf(node) === "DisclosurePanel",
    )!;
    const parent = workspace.positionOfRecord(panel.id)!.target;
    const plan = catalogPaletteInsertPlan(
      {
        graph: workspace.runtime.graph,
        records: workspace.root.domInputs,
        selection: () => [],
        pageContent: () => parent,
        itemOfRecord: (id) => workspace.itemOfRecord(id),
        newId: workspace.newId,
      },
      "NavigationMenu",
    );
    if (!plan.command) throw new Error(JSON.stringify(plan.refusal));
    workspace.execute(plan.command);
    harness.flush();

    const nav = screen.getByRole("navigation");
    const outer = within(nav).getByRole("button", { name: "Explore" });
    await user.click(outer);
    const scope = nav.querySelector<HTMLElement>('[data-nested="true"]')!;
    const inner = within(scope).getByRole("button", { name: "Explore" });
    await user.click(inner);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    within(scope).getByRole("link", { name: "About" }).focus();
    await user.keyboard("{Escape}");
    expect(inner.getAttribute("aria-expanded")).toBe("false");
    expect(outer.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(inner);
    await user.keyboard("{Escape}");
    expect(outer.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(outer);

    await user.click(outer);
    await user.click(inner);
    within(scope).getByRole("link", { name: "About" }).focus();
    const sibling = within(nav)
      .getAllByRole("button", { name: "Resources" })
      .find((button) => !scope.contains(button))!;
    await user.hover(sibling);
    expect(outer.getAttribute("aria-expanded")).toBe("false");
    expect(sibling.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(sibling);
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});

it("keeps authored Disclosure page actions connected to the active menu item", async () => {
  const harness = await openAdr280Preview(["NavigationMenu"]);
  try {
    const [exploreItem, resourcesItem] = [
      ...harness.workspace.root.domInputs.values(),
    ].filter((node) => harness.workspace.root.typeOf(node) === "Disclosure");
    const nav = screen.getByRole("navigation");
    const explore = within(nav).getByRole("button", { name: "Explore" });
    const resources = within(nav).getByRole("button", { name: "Resources" });
    act(() =>
      harness.runtime.setRuntimeProps(exploreItem!.id, { isExpanded: true }),
    );
    expect(explore.getAttribute("aria-expanded")).toBe("true");
    act(() =>
      harness.runtime.setRuntimeProps(resourcesItem!.id, { isExpanded: true }),
    );
    expect(resources.getAttribute("aria-expanded")).toBe("true");
    expect(explore.getAttribute("aria-expanded")).toBe("false");
    expect(harness.runtime.overrideOf(exploreItem!.id)?.isExpanded).toBe(false);
    act(() =>
      harness.runtime.setRuntimeProps(resourcesItem!.id, { isExpanded: false }),
    );
    expect(resources.getAttribute("aria-expanded")).toBe("false");
  } finally {
    harness.view.unmount();
    harness.workspace.dispose();
  }
});
