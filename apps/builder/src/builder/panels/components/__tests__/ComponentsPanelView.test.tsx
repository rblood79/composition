import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../../../../i18n";
import { ComponentsPanelView } from "../ComponentsPanelView";

afterEach(cleanup);

function renderPanel() {
  const add = vi.fn();
  const view = render(
    <I18nProvider initialLocale="en-US">
      <ComponentsPanelView handleAddElement={add} />
    </I18nProvider>,
  );
  return { add, ...view };
}

it("has the Components and Blocks tabs, Components first", () => {
  renderPanel();
  const tabs = screen.getAllByRole("tab");
  expect(tabs.map((tab) => tab.getAttribute("aria-label"))).toEqual([
    "Components",
    "Blocks",
  ]);
  expect(tabs[0].getAttribute("aria-selected")).toBe("true");
  // The palette is the Components tab's body.
  expect(screen.getByText("Button")).toBeDefined();
});

it("keeps blocks apart from components: the Blocks tab lists no palette item", () => {
  renderPanel();
  fireEvent.click(screen.getByRole("tab", { name: "Blocks" }));
  expect(screen.queryByText("Button")).toBeNull();
  expect(screen.getByText("No blocks yet")).toBeDefined();
  // The section toggle acts on the palette categories only.
  expect(
    screen
      .getByRole("button", { name: /all sections/ })
      .hasAttribute("disabled"),
  ).toBe(true);
});

it("shares one search across the tabs and marks the tab that has matches", async () => {
  const { container, add } = renderPanel();
  const input = container.querySelector("input")!;
  fireEvent.click(screen.getByRole("tab", { name: "Blocks" }));
  fireEvent.change(input, { target: { value: "asset card" } });
  const components = screen.getByRole("tab", { name: "Components" });
  expect(components.querySelector(".panel-icon-tab-dot")).not.toBeNull();

  fireEvent.click(components);
  // The query survived the tab change: the palette is already filtered.
  expect(input.value).toBe("asset card");
  expect(screen.queryByText("Button")).toBeNull();
  fireEvent.click(await screen.findByText("Asset card"));
  expect(add).toHaveBeenCalledWith("AssetCard", undefined, undefined);

  fireEvent.click(screen.getByRole("tab", { name: "Blocks" }));
  fireEvent.change(input, { target: { value: "zzzzxyz" } });
  expect(
    screen
      .getByRole("tab", { name: "Components" })
      .querySelector(".panel-icon-tab-dot"),
  ).toBeNull();
});
