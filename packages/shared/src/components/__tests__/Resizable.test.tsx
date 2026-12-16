// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "react-aria-components/I18nProvider";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelContext,
  ResizablePanelGroup,
  type ResizablePanelGroupProps,
  type ResizablePanelProps,
} from "../Resizable";

/**
 * ADR-335 Phase 1 — the public Resizable family (Code view's `@composition/components/Resizable`)
 * used without the catalog runtime: the Group reads its Panels from its children, keeps their sizes ·
 * collapses itself, its Handles load their separator (`useResizableHandle` — a lazy chunk) and tell
 * a Panel's handlers what moved it.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const split = (
  group: Partial<ResizablePanelGroupProps> = {},
  first: Partial<ResizablePanelProps> = {},
  second: Partial<ResizablePanelProps> = {},
) =>
  createElement(
    ResizablePanelGroup,
    group,
    createElement(ResizablePanel, { defaultSize: 30, ...first }, "One"),
    createElement(ResizableHandle, null),
    createElement(ResizablePanel, second, "Two"),
  );

async function mount(element: ReactNode, locale = "en-US") {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(createElement(I18nProvider, { locale, children: element }));
  });
  // (The separator is a lazy chunk.)
  for (let i = 0; i < 20 && !host.querySelector('[role="separator"]'); i++)
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  const panels = () => [
    ...host.querySelectorAll<HTMLElement>(".react-aria-ResizablePanel"),
  ];
  return {
    host,
    panels,
    separator: () => host.querySelector<HTMLElement>('[role="separator"]')!,
    grows: () => panels().map((panel) => Number(panel.style.flexGrow)),
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
}

const key = (target: HTMLElement, name: string) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key: name, bubbles: true }),
    );
    target.dispatchEvent(
      new KeyboardEvent("keyup", { key: name, bubbles: true }),
    );
  });

describe("ADR-335 — Resizable without the catalog runtime", () => {
  it("Group · Panels · the Handle's separator: classes, layout from the shares, the value and its Panel (en · ko)", async () => {
    const en = await mount(split());
    expect(en.separator().getAttribute("data-variant")).toBe("pill");
    const group = en.host.querySelector<HTMLElement>(
      ".react-aria-ResizablePanelGroup",
    )!;
    expect(group.getAttribute("data-orientation")).toBe("horizontal");
    expect(group.style.flexDirection).toBe("row");
    expect(en.grows()).toEqual([30, 70]);
    const separator = en.separator();
    expect(separator.className).toBe("react-aria-ResizableHandle");
    expect(separator.getAttribute("aria-valuenow")).toBe("30");
    expect(separator.getAttribute("aria-orientation")).toBe("vertical");
    expect(separator.getAttribute("aria-label")).toBe("Resize panels");
    expect(separator.getAttribute("aria-controls")).toBe(en.panels()[0]!.id);
    expect(separator.tabIndex).toBe(0);
    en.unmount();
    const ko = await mount(
      split({ orientation: "vertical", handleVariant: "line" }),
      "ko-KR",
    );
    expect(ko.separator().getAttribute("data-variant")).toBe("line");
    expect(ko.separator().getAttribute("aria-label")).toBe("패널 크기 조절");
    expect(ko.separator().getAttribute("aria-orientation")).toBe("horizontal");
    ko.unmount();
  });

  it("uncontrolled: an axis key moves the two Panels and tells the Panel; the other axis goes on", async () => {
    const onSizeChange = vi.fn();
    const view = await mount(split({}, { onSizeChange }));
    key(view.separator(), "ArrowRight");
    expect(view.grows()).toEqual([35, 65]);
    expect(onSizeChange).toHaveBeenLastCalledWith(35);
    expect(view.separator().getAttribute("aria-valuenow")).toBe("35");
    key(view.separator(), "ArrowDown");
    expect(view.grows()).toEqual([35, 65]);
    key(view.separator(), "Home");
    expect(view.grows()[0]).toBe(0);
    view.unmount();
  });

  it("collapse: Enter collapses a collapsible front Panel and tells it; again expands to its share", async () => {
    const onCollapsedChange = vi.fn();
    const view = await mount(
      split({}, { collapsible: true, collapsedSize: "10%", onCollapsedChange }),
    );
    key(view.separator(), "Enter");
    expect(view.panels()[0]!.hasAttribute("data-collapsed")).toBe(true);
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
    expect(view.grows()).toEqual([10, 90]);
    key(view.separator(), "Enter");
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
    expect(view.grows()).toEqual([30, 70]);
    view.unmount();
  });

  it("disabled — the Group's, a Panel's: the separator takes no key", async () => {
    for (const element of [
      split({ isDisabled: true }),
      split({}, {}, { isDisabled: true }),
    ]) {
      const view = await mount(element);
      expect(view.separator().tabIndex).toBe(-1);
      expect(view.separator().getAttribute("aria-disabled")).toBe("true");
      key(view.separator(), "ArrowRight");
      expect(view.grows()).toEqual([30, 70]);
      view.unmount();
    }
  });

  it("the look · the Context: the Group's pill, a grip, Context props", async () => {
    const view = await mount(
      createElement(
        ResizablePanelContext.Provider,
        { value: { className: "from-context" } },
        createElement(
          ResizablePanelGroup,
          { handleVariant: "pill" },
          createElement(ResizablePanel, null, "One"),
          createElement(ResizableHandle, { withHandle: true }),
          createElement(ResizablePanel, null, "Two"),
        ),
      ),
    );
    expect(view.separator().getAttribute("data-variant")).toBe("pill");
    expect(view.separator().querySelector(".resizable-grip")).not.toBeNull();
    expect(view.host.querySelectorAll(".from-context")).toHaveLength(2);
    view.unmount();
  });

  it("prefers-reduced-motion changed while open reaches the Handle (the pill's transition off)", async () => {
    // (ADR-335 Phase 1 live — read once per render, the Handle kept its transition after the
    //  setting changed: it subscribes now.)
    let reduce = false;
    const listeners = new Set<() => void>();
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      get matches() {
        return /prefers-reduced-motion: reduce/.test(query) && reduce;
      },
      media: query,
      addEventListener: (_: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) =>
        listeners.delete(listener),
    })) as never;
    try {
      const view = await mount(split({ handleVariant: "pill" }));
      expect(view.separator().hasAttribute("data-reduced-motion")).toBe(false);
      reduce = true;
      act(() => listeners.forEach((listener) => listener()));
      expect(view.separator().hasAttribute("data-reduced-motion")).toBe(true);
      view.unmount();
    } finally {
      window.matchMedia = original;
    }
  });

  it("own className: the Group stays a flex split (the Code view's className replaces the default class)", async () => {
    const view = await mount(split({ className: "resizable-panel-group" }));
    const group = view.host.querySelector<HTMLElement>(
      ".resizable-panel-group",
    )!;
    expect(group.className).toBe("resizable-panel-group");
    expect(group.style.display).toBe("flex");
    expect(group.style.flexDirection).toBe("row");
    view.unmount();
  });

  it("rememberSizes: another Group id reads its own kept sizes, not the last one's", async () => {
    localStorage.clear();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const draw = (id: string) =>
      act(async () => {
        root.render(split({ id, rememberSizes: true }));
      });
    await draw("split-a");
    for (let i = 0; i < 20 && !host.querySelector('[role="separator"]'); i++)
      await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    key(host.querySelector<HTMLElement>('[role="separator"]')!, "ArrowRight");
    const grows = () =>
      [...host.querySelectorAll<HTMLElement>(".react-aria-ResizablePanel")].map(
        (panel) => Number(panel.style.flexGrow),
      );
    expect(grows()).toEqual([35, 65]);
    await draw("split-b");
    expect(grows()).toEqual([30, 70]);
    await draw("split-a");
    expect(grows()).toEqual([35, 65]);
    act(() => root.unmount());
    host.remove();
    localStorage.clear();
  });

  it("the Group's children may be a function of its render values", async () => {
    const view = await mount(
      createElement(ResizablePanelGroup, {
        orientation: "vertical",
        children: ({ orientation }: { orientation: string }) => [
          createElement(
            ResizablePanel,
            { key: "a", defaultSize: 25 },
            orientation,
          ),
          createElement(ResizableHandle, { key: "h" }),
          createElement(ResizablePanel, { key: "b" }),
        ],
      }),
    );
    expect(view.panels()[0]!.textContent).toBe("vertical");
    expect(view.grows()).toEqual([25, 75]);
    expect(view.separator().getAttribute("aria-orientation")).toBe(
      "horizontal",
    );
    view.unmount();
  });

  it("a static render (server) draws the Panels' layout and the Handle", () => {
    const html = renderToStaticMarkup(split());
    expect(html).toContain('class="react-aria-ResizableHandle"');
    expect(html).toContain("flex-grow:30;flex-shrink:1;flex-basis:0px");
    expect(html).toContain("flex-grow:70");
  });
  it("the Code view's JSX for placed Groups compiles and draws (type-checked file)", () => {
    // (The Code view's output, verbatim — live 2026-12-07 (`CODE=1`): the palette Group with every
    //  Design-panel prop written on it, its first Panel and its Handle, and a vertical one with Pill
    //  handles. `pnpm type-check` reads this file.)
    const html = renderToStaticMarkup(
      <>
        <ResizablePanelGroup
          rememberSizes={true}
          isDisabled={true}
          className="resizable-panel-group"
        >
          <ResizablePanel
            collapsible={true}
            collapsedSize="10%"
            isCollapsed={true}
            isDisabled={true}
            defaultSize={40}
            minSize="20%"
            maxSize="300px"
            defaultCollapsed={true}
          />
          <ResizableHandle
            isDisabled={true}
            aria-label="Split"
            withHandle={true}
            variant="pill"
          />
          <ResizablePanel />
        </ResizablePanelGroup>
        <ResizablePanelGroup
          orientation="vertical"
          handleVariant="pill"
          className="resizable-panel-group-2"
        >
          <ResizablePanel />
          <ResizableHandle />
          <ResizablePanel />
        </ResizablePanelGroup>
      </>,
    );
    expect(html.match(/class="resizable-panel-group(-2)?"/g)).toHaveLength(2);
    // (The collapsed first Panel draws its 10 %, the other the rest; the vertical Group halves.)
    expect(html).toContain("flex-grow:10");
    expect(html).toContain("flex-grow:90");
    expect(html.match(/flex-grow:50/g)).toHaveLength(2);
    expect(html).toContain("max-width:300px");
    expect(html.match(/data-variant="pill"/g)).toHaveLength(2);
    expect(html).toContain('class="resizable-grip"');
    expect(html).toContain("flex-direction:column");
  });

  it("rememberSizes keeps the sizes in this browser under the Group's id", async () => {
    localStorage.clear();
    const remembered = () => split({ id: "kept-split", rememberSizes: true });
    const first = await mount(remembered());
    key(first.separator(), "ArrowRight");
    expect(first.grows()).toEqual([35, 65]);
    first.unmount();
    const again = await mount(remembered());
    expect(again.grows()).toEqual([35, 65]);
    again.unmount();
    // (Without it — or without an id — the next visit starts from the default sizes.)
    for (const element of [
      split({ id: "kept-split" }),
      split({ rememberSizes: true }),
    ]) {
      const view = await mount(element);
      expect(view.grows()).toEqual([30, 70]);
      view.unmount();
    }
    localStorage.clear();
  });
});
