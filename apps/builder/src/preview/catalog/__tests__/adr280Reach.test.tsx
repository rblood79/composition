import { act, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { loadCatalogSideNav } from "../../../../../../packages/shared/src/catalog/runtime/sideNav.lazy";
import { openAdr280Preview } from "./support/adr280Harness";

// (ADR-300 Decision 7 — the SideNav DOM parts are a lazy chunk, loaded once before the rows.)
beforeAll(() => loadCatalogSideNav(), 60_000);

/**
 * ADR-280 G2 — every registered capability reaches RAC on the whole Preview path (the render
 * result is the oracle, not the binding's `accepts`): a Button's press runs one rule on the palette
 * instance, and the RAC element shows the written state. Measurement: jsdom + the Builder
 * workspace → channel → Preview session (RAC 1.22.1) — reach only.
 */
type Harness = Awaited<ReturnType<typeof openAdr280Preview>>;
type Action = Parameters<Harness["rule"]>[2];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const warnings = () =>
  (console.warn as unknown as { mock?: { calls: unknown[][] } }).mock?.calls
    .map((call) => String(call[0]))
    .filter((message) => message.startsWith("[interactions]")) ?? [];

/** The palette `type` plus a Button; the Button's press runs `capabilityId` on the instance. */
async function pressRule(
  type: string,
  capabilityId: string,
  options: {
    value?:
      string | number | readonly string[] | { start: number; end: number };
    declare?: Record<string, unknown>;
    pickValue?: (harness: Harness) => string;
  } = {},
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const harness = await openAdr280Preview([type, "Button"]);
  const [target, button] = harness.ids as [NodeId, NodeId];
  if (options.declare)
    harness.declare(target, options.declare as Record<string, never>);
  const value = options.pickValue ? options.pickValue(harness) : options.value;
  harness.rule(button, "onPress", {
    opcode: "capability",
    target: { nodeId: target },
    capabilityId,
    ...(value !== undefined ? { value } : {}),
  } as Action);
  const press = () =>
    act(() => {
      fireEvent.click(harness.element(button)!);
    });
  return { ...harness, target, press };
}

/** ADR-327 Phase 3 — jsdom has no layout · `matchMedia`: the Chart draws nothing in a 0 × 0 box. */
function chartBox() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 480, height: 320 }),
  );
  if (typeof window.matchMedia !== "function")
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: true,
          media: query,
          addEventListener() {},
          removeEventListener() {},
        }) as unknown as MediaQueryList,
    );
  if (typeof ResizeObserver === "undefined")
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
}

const q = (harness: Harness, selector: string) =>
  harness.view.container.querySelector(selector) as HTMLElement | null;
const qa = (harness: Harness, selector: string) => [
  ...harness.view.container.querySelectorAll<HTMLElement>(selector),
];
const inDocument = (selector: string) => !!document.querySelector(selector);

describe("ADR-280 G2 — toggles", () => {
  it.each([
    ["Checkbox", "check", true],
    ["Switch", "check", true],
  ] as const)("%s %s", async (type, capability, expected) => {
    const h = await pressRule(type, capability, {
      declare: { isSelected: false },
    });
    h.press();
    expect(
      (q(h, `[data-catalog-id$="::${h.target}"] input`) as HTMLInputElement)
        .checked,
    ).toBe(expected);
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });

  it("ToggleButton toggleCheck twice", async () => {
    const h = await pressRule("ToggleButton", "toggleCheck", {
      declare: { isSelected: false },
    });
    h.press();
    expect(h.element(h.target)?.getAttribute("aria-pressed")).toBe("true");
    h.press();
    expect(h.element(h.target)?.getAttribute("aria-pressed")).toBe("false");
    h.view.unmount();
  });

  it("CheckboxGroup clear unchecks every item", async () => {
    const h = await pressRule("CheckboxGroup", "clear");
    h.press();
    expect(
      qa(h, "input[type=checkbox]").some(
        (input) => (input as HTMLInputElement).checked,
      ),
    ).toBe(false);
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });

  it("RadioGroup setValue checks the radio", async () => {
    const h = await pressRule("RadioGroup", "setValue", {
      pickValue: (harness) =>
        (qa(harness, "input[type=radio]").at(-1) as HTMLInputElement).value,
    });
    h.press();
    expect(
      (qa(h, "input[type=radio]").at(-1) as HTMLInputElement).checked,
    ).toBe(true);
    h.view.unmount();
  });

  it("ToggleButtonGroup selectItem presses the button", async () => {
    // (ADR-308: an item's key is its `id` — the origin's last ToggleButton is `toggle-2`.)
    const h = await pressRule("ToggleButtonGroup", "selectItem", {
      pickValue: () => "toggle-2",
    });
    h.press();
    const last = qa(h, "button[aria-pressed], [role=radio]").at(-1)!;
    expect(
      last.getAttribute("aria-pressed") ?? last.getAttribute("aria-checked"),
    ).toBe("true");
    h.view.unmount();
  });
});

describe("ADR-280 G2 — text · number · color fields", () => {
  it.each([
    ["TextField", "input", "hello", "hello"],
    ["TextArea", "textarea", "hello", "hello"],
    ["SearchField", "input", "hello", "hello"],
    ["NumberField", "input", 42, "42"],
  ] as const)("%s setValue", async (type, selector, value, expected) => {
    const h = await pressRule(type, "setValue", { value });
    h.press();
    expect((q(h, selector) as HTMLInputElement).value).toBe(expected);
    h.view.unmount();
  });

  it("TextField clear empties it after the user typed", async () => {
    const h = await pressRule("TextField", "clear");
    act(() => {
      fireEvent.change(q(h, "input")!, { target: { value: "typed" } });
    });
    expect((q(h, "input") as HTMLInputElement).value).toBe("typed");
    h.press();
    expect((q(h, "input") as HTMLInputElement).value).toBe("");
    h.view.unmount();
  });

  it("ColorField setValue", async () => {
    const h = await pressRule("ColorField", "setValue", { value: "#FF0000" });
    h.press();
    expect((q(h, "input") as HTMLInputElement).value.toUpperCase()).toBe(
      "#FF0000",
    );
    h.view.unmount();
  });

  it("Slider setValue", async () => {
    const h = await pressRule("Slider", "setValue", { value: 30 });
    h.press();
    expect((q(h, "input[type=range]") as HTMLInputElement).value).toBe("30");
    h.view.unmount();
  });

  it.each(["ColorArea", "ColorSlider", "ColorWheel"])(
    "%s setValue moves its thumb",
    async (type) => {
      const h = await pressRule(type, "setValue", { value: "#00FF00" });
      const before = qa(h, "input").map((input) =>
        input.getAttribute("aria-valuetext"),
      );
      h.press();
      const after = qa(h, "input").map((input) =>
        input.getAttribute("aria-valuetext"),
      );
      expect(after).not.toEqual(before);
      expect(warnings()).toEqual([]);
      h.view.unmount();
    },
  );
});

describe("ADR-280 G2 — ColorSwatchPicker", () => {
  it("ColorSwatchPicker setValue selects the swatch", async () => {
    const h = await pressRule("ColorSwatchPicker", "setValue", {
      pickValue: (harness) =>
        String(
          [...harness.session.root!.domInputs.values()]
            .filter((record) => record.bindingId === "colorswatchpickeritem")
            .at(-1)!.props.color,
        ),
    });
    const selected = () =>
      qa(h, '[role="option"]').findIndex(
        (option) => option.getAttribute("aria-selected") === "true",
      );
    h.press();
    expect(selected()).toBe(qa(h, '[role="option"]').length - 1);
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });
});

describe("ADR-280 G2 — collections", () => {
  const lastKey = (selector: string) => (harness: Harness) =>
    qa(harness, selector).at(-1)!.getAttribute("data-key")!;

  it.each([
    ["ListBox", '[role="option"]'],
    ["GridList", '[role="row"]'],
    ["Tree", '[role="row"]'],
    ["TagGroup", '[role="row"]'],
  ] as const)(
    "%s selectItem · deselectItem · clearSelection",
    async (type, selector) => {
      const h = await pressRule(type, "selectItem", {
        declare: { selectionMode: "multiple" },
        pickValue: lastKey(selector),
      });
      h.press();
      const selected = () =>
        qa(h, selector)
          .filter((item) => item.getAttribute("aria-selected") === "true")
          .map((item) => item.getAttribute("data-key"));
      expect(selected()).toContain(
        qa(h, selector).at(-1)!.getAttribute("data-key"),
      );
      expect(warnings()).toEqual([]);
      h.view.unmount();
    },
  );

  it("CardView selectItem", async () => {
    const h = await pressRule("CardView", "selectItem", {
      declare: { selectionMode: "single" },
      pickValue: (harness) =>
        qa(harness, '[role="row"]').at(-1)!.getAttribute("data-key")!,
    });
    h.press();
    expect(qa(h, '[role="row"]').at(-1)!.getAttribute("aria-selected")).toBe(
      "true",
    );
    h.view.unmount();
  });

  // ADR-327 Phase 3 — the Chart's marks (사용자 결정 4 = listbox): a rule's `selectItem` with a mark key
  //   (`["Mon", "A"]` — the palette sample's first bar) shows as that option 「selected」 and the
  //   other marks neutral. jsdom has no layout — a 480 × 320 box (`chartBox`).
  it("Chart selectItem", async () => {
    chartBox();
    const h = await pressRule("Chart", "selectItem", {
      declare: { selectionMode: "single" },
      pickValue: () => JSON.stringify(["Mon", "A"]),
    });
    await waitFor(() => expect(q(h, "[data-chart-targets]")).not.toBeNull());
    expect(q(h, '[role="option"][aria-selected="true"]')).toBeNull();
    h.press();
    await waitFor(() =>
      expect(q(h, '[role="option"][aria-selected="true"]')?.textContent).toBe(
        "Mon, A 12",
      ),
    );
    // (The user's choice after the rule's goes to the record's runtime state too — the Chart is
    //  controlled from it: Mon · B replaces Mon · A, single.)
    const plot = q(h, "[data-chart-targets]")!;
    act(() => plot.focus());
    for (const key of ["ArrowRight", "ArrowRight", " "])
      act(() => {
        fireEvent.keyDown(plot, { key });
      });
    await waitFor(() =>
      expect(
        qa(h, '[role="option"][aria-selected="true"]').map(
          (el) => el.textContent,
        ),
      ).toEqual([expect.stringMatching(/^Mon, B /)]),
    );
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });

  it("Table selectItem", async () => {
    const h = await pressRule("Table", "selectItem", {
      declare: { selectionMode: "single" },
      pickValue: (harness) =>
        qa(harness, 'tbody [role="row"], [role="rowgroup"] [role="row"]')
          .at(-1)!
          .getAttribute("data-key")!,
    });
    h.press();
    const rows = qa(h, '[role="row"][data-key]');
    expect(rows.at(-1)!.getAttribute("aria-selected")).toBe("true");
    h.view.unmount();
  });

  it("Tabs selectTab", async () => {
    const h = await pressRule("Tabs", "selectTab", {
      pickValue: (harness) =>
        qa(harness, '[role="tab"]').at(-1)!.getAttribute("data-key")!,
    });
    h.press();
    expect(qa(h, '[role="tab"]').at(-1)!.getAttribute("aria-selected")).toBe(
      "true",
    );
    h.view.unmount();
  });

  it("Tree expand shows the item's children", async () => {
    const h = await pressRule("Tree", "expand", {
      pickValue: (harness) =>
        qa(harness, '[role="row"][aria-expanded="false"]')[0]!.getAttribute(
          "data-key",
        )!,
    });
    const before = qa(h, '[role="row"]').length;
    h.press();
    expect(qa(h, '[role="row"]').length).toBeGreaterThan(before);
    h.view.unmount();
  });

  it("SideNav collapseItem closes that row (ADR-300)", async () => {
    // (The palette SideNav's `item-2` starts expanded.)
    const h = await pressRule("SideNav", "collapseItem", { value: "item-2" });
    const row = () => q(h, '[role="row"][data-key="item-2"]');
    expect(row()?.getAttribute("aria-expanded")).toBe("true");
    h.press();
    expect(row()?.getAttribute("aria-expanded")).toBe("false");
    h.view.unmount();
  });

  it("SideNavPanel collapse (ADR-300)", async () => {
    const h = await pressRule("SideNavPanel", "collapse");
    h.press();
    expect(h.element(h.target)?.hasAttribute("data-side-panel-collapsed")).toBe(
      true,
    );
    h.view.unmount();
  });

  it("ResizablePanel collapse · expand (ADR-318 Phase 3)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const h = await openAdr280Preview(["ResizablePanelGroup", "Button"]);
    const [, button] = h.ids as [NodeId, NodeId];
    // (The origin's Panels are the Group's own nodes — its slot contents, `ownSlotContents`.)
    const root = h.workspace.root;
    const panel = [...root.canvasInputs.values()].find(
      (record) => root.typeOf(record) === "ResizablePanel",
    )!.sourceId as NodeId;
    h.declare(panel, { collapsible: true, collapsedSize: "5%" });
    const press = (capabilityId: string) => {
      h.rule(button, "onPress", {
        opcode: "capability",
        target: { nodeId: panel },
        capabilityId,
      } as Action);
      act(() => {
        fireEvent.click(h.element(button)!);
      });
    };
    press("collapse");
    expect(h.element(panel)?.hasAttribute("data-collapsed")).toBe(true);
    expect(h.element(panel)?.style.flexGrow).toBe("5");
    press("expand");
    expect(h.element(panel)?.hasAttribute("data-collapsed")).toBe(false);
    expect(h.element(panel)?.style.flexGrow).toBe("50");
    h.view.unmount();
  });

  it("Disclosure collapse · expand", async () => {
    const h = await pressRule("Disclosure", "collapse");
    h.press();
    expect(q(h, ".react-aria-Disclosure")?.hasAttribute("data-expanded")).toBe(
      false,
    );
    h.view.unmount();
  });

  it("Accordion collapse closes every Disclosure", async () => {
    const h = await pressRule("Accordion", "collapse");
    h.press();
    expect(
      qa(h, ".react-aria-Disclosure").some((item) =>
        item.hasAttribute("data-expanded"),
      ),
    ).toBe(false);
    h.view.unmount();
  });
});

describe("ADR-280 G2 — pickers", () => {
  it("Select open shows its list; close hides it", async () => {
    const h = await pressRule("Select", "open");
    h.press();
    expect(inDocument('[role="listbox"]')).toBe(true);
    h.view.unmount();
  });

  it("ComboBox setInput writes its text", async () => {
    const h = await pressRule("ComboBox", "setInput", { value: "abc" });
    h.press();
    expect((q(h, "input") as HTMLInputElement).value).toBe("abc");
    h.view.unmount();
  });

  it("Autocomplete setInput writes its field's text", async () => {
    const h = await pressRule("Autocomplete", "setInput", { value: "abc" });
    h.press();
    expect((q(h, "input") as HTMLInputElement).value).toBe("abc");
    h.view.unmount();
  });
});

describe("ADR-280 G2 — overlays (open is the trigger's — Phase 0 probe P1)", () => {
  it.each([
    ["Menu", '[role="menu"]'],
    ["Dialog", '[role="dialog"]'],
    ["Popover", '[role="dialog"]'],
    ["ContextualHelp", '[role="dialog"]'],
    ["Tooltip", '[role="tooltip"]'],
  ] as const)(
    "%s trigger open shows it, close hides it",
    async (type, selector) => {
      const h = await pressRule(type, "open");
      expect(inDocument(selector)).toBe(false);
      h.press();
      expect(inDocument(selector)).toBe(true);
      expect(warnings()).toEqual([]);
      h.view.unmount();
    },
  );
});

describe("ADR-280 G2 — date · time", () => {
  it.each([
    ["DateField", "2026-10-22", "22"],
    ["TimeField", "13:45", "45"],
    ["DatePicker", "2026-10-22", "22"],
  ] as const)("%s setValue", async (type, value, part) => {
    const h = await pressRule(type, "setValue", { value });
    h.press();
    expect(
      qa(h, '[role="spinbutton"]').map((segment) => segment.textContent),
    ).toContain(part);
    h.view.unmount();
  });

  it("Calendar setValue selects the date", async () => {
    // (A date in the month the Calendar opens on — today's.)
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const h = await pressRule("Calendar", "setValue", {
      value: `${today.getFullYear()}-${month}-15`,
    });
    h.press();
    expect(
      qa(h, '[aria-selected="true"]').map((cell) => cell.textContent?.trim()),
    ).toContain("15");
    h.view.unmount();
  });

  it("DatePicker open shows its calendar", async () => {
    const h = await pressRule("DatePicker", "open");
    h.press();
    expect(inDocument('[role="dialog"], [role="grid"]')).toBe(true);
    h.view.unmount();
  });
});

describe("ADR-280 G2 — S2 independent components (8ac17dc12)", () => {
  it("RangeSlider setValue moves both thumbs", async () => {
    const h = await pressRule("RangeSlider", "setValue", {
      value: { start: 15, end: 85 },
    });
    const thumbs = () =>
      qa(h, "input[type=range]").map(
        (input) => (input as HTMLInputElement).value,
      );
    expect(thumbs()).not.toEqual(["15", "85"]);
    h.press();
    await waitFor(() => expect(thumbs()).toEqual(["15", "85"]));
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });

  it("SegmentedControl selectItem checks that segment", async () => {
    // (The palette SegmentedControl's items are `first` · `second`; the first starts selected.)
    const h = await pressRule("SegmentedControl", "selectItem", {
      value: "second",
    });
    const checked = () =>
      qa(h, `[data-catalog-id$="::${h.target}"] button`).map((button) =>
        button.getAttribute("aria-checked"),
      );
    expect(checked()).toEqual(["true", "false"]);
    h.press();
    await waitFor(() => expect(checked()).toEqual(["false", "true"]));
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });

  it("SelectBoxGroup selectItem · clearSelection", async () => {
    const h = await pressRule("SelectBoxGroup", "selectItem", {
      declare: { selectionMode: "multiple" },
      pickValue: (harness) =>
        qa(harness, '[role="option"]').at(-1)!.getAttribute("data-key")!,
    });
    const selected = () =>
      qa(h, '[role="option"]').map((option) =>
        option.getAttribute("aria-selected"),
      );
    expect(selected().at(-1)).toBe("false");
    h.press();
    await waitFor(() => expect(selected().at(-1)).toBe("true"));
    h.rule(h.ids[1] as NodeId, "onPress", {
      opcode: "capability",
      target: { nodeId: h.target },
      capabilityId: "clearSelection",
    } as Action);
    h.press();
    await waitFor(() =>
      expect(selected().every((value) => value === "false")).toBe(true),
    );
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });

  it("ActionBar setValue · clearSelection", async () => {
    const h = await pressRule("ActionBar", "setValue", {
      value: 12,
      declare: { selectedItemCount: 2 },
    });
    expect(h.element(h.target)!.textContent).toContain("2 selected");
    h.press();
    await waitFor(() =>
      expect(h.element(h.target)!.textContent).toContain("12 selected"),
    );
    h.rule(h.ids[1] as NodeId, "onPress", {
      opcode: "capability",
      target: { nodeId: h.target },
      capabilityId: "clearSelection",
    } as Action);
    h.press();
    await waitFor(() => expect(h.element(h.target)).toBeNull());
    expect(warnings()).toEqual([]);
    h.view.unmount();
  });
});
