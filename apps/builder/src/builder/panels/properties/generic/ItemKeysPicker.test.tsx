/**
 * 2026-12-28 — a bound group's key field over a long list: searched, one key or several. The
 * Virtualizer draws nothing without a layout (jsdom) — the list's rows are the live run's; here the
 * field, and which control `SelectionKeysField` gives.
 */
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../../../i18n";
import { ItemKeysPicker } from "./ItemKeysPicker";
import { SelectionKeysField } from "./SelectionKeysField";

afterEach(cleanup);
const options = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    value: `k${i}`,
    label: `Item ${i}`,
  }));
const draw = (ui: React.ReactElement) =>
  render(<I18nProvider>{ui}</I18nProvider>);

describe("ItemKeysPicker", () => {
  it.each([
    [["k150"], false, "Item 150"],
    [["k1", "k150"], true, "2"],
    [[], true, "—"],
    // (A key no item has is shown as it is — never as nothing chosen.)
    [["gone"], false, "gone"],
  ])("shows %j", (keys, many, text) => {
    const ui = draw(
      <ItemKeysPicker
        label="Value"
        keys={keys}
        many={many}
        options={options(180)}
        onChange={vi.fn()}
      />,
    );
    expect(ui.getByRole("button").textContent).toContain(text);
    // (Closed, it draws no control per item — a 300-item list put 300 in the panel, 2026-11-26.)
    expect(ui.container.querySelectorAll("option, [role=option]")).toHaveLength(
      0,
    );
  });

  it("Escape closes the list, the picked keys stay", () => {
    const onChange = vi.fn();
    const ui = draw(
      <ItemKeysPicker
        label="Value"
        keys={["k1", "k150"]}
        many
        options={options(180)}
        onChange={onChange}
      />,
    );
    fireEvent.click(ui.getByRole("button"));
    const search = ui.getByRole("searchbox");
    fireEvent.keyDown(search, { key: "Escape" });
    fireEvent.keyUp(search, { key: "Escape" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("opens with a search field; SelectionKeysField uses it past 50 items only", () => {
    const ui = draw(
      <SelectionKeysField
        label="Value"
        value={["k1"]}
        options={options(180)}
        onChange={vi.fn()}
      />,
    );
    fireEvent.click(ui.getByRole("button"));
    expect(ui.getByRole("searchbox")).toBeTruthy();
    cleanup();
    const short = draw(
      <SelectionKeysField
        label="Value"
        value={["k1"]}
        options={options(50)}
        onChange={vi.fn()}
      />,
    );
    fireEvent.click(short.getByRole("button"));
    expect(short.queryByRole("searchbox")).toBeNull();
  });
});
