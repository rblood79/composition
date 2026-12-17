// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CatalogWaterfallGrid } from "../waterfall.components";

it("retains subscriptions across renders and coalesces resize notifications", async () => {
  const observe = vi.fn();
  const unobserve = vi.fn();
  const disconnect = vi.fn();
  let notify = () => {};
  const construct = vi.fn();
  class Observer {
    constructor(callback: () => void) {
      notify = callback;
      construct();
    }
    observe = observe;
    unobserve = unobserve;
    disconnect = disconnect;
  }
  vi.stubGlobal("ResizeObserver", Observer);
  const raf = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  const cancel = vi
    .spyOn(window, "cancelAnimationFrame")
    .mockImplementation(() => {});
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const render = (count: number) =>
    root.render(
      <CatalogWaterfallGrid
        as="div"
        style={{ display: "grid", gridTemplateColumns: "100px 100px" }}
      >
        {Array.from({ length: count }, (_, i) => (
          <div key={i} />
        ))}
      </CatalogWaterfallGrid>,
    );
  try {
    await act(() => render(2));
    await act(() => render(3));
    notify();
    notify();
    expect(construct).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledTimes(4);
    expect(raf).toHaveBeenCalledTimes(1);
    await act(() => render(1));
    expect(unobserve).toHaveBeenCalledTimes(2);
  } finally {
    await act(() => root.unmount());
    expect(disconnect).toHaveBeenCalledTimes(1);
    host.remove();
    raf.mockRestore();
    cancel.mockRestore();
    vi.unstubAllGlobals();
  }
});

it("re-lays out on render even without ResizeObserver", async () => {
  vi.stubGlobal("ResizeObserver", undefined);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() => root.render(<CatalogWaterfallGrid as="div" />));
    const grid = host.firstElementChild as HTMLElement;
    grid.style.gridTemplateRows = "123px";
    await act(() =>
      root.render(<CatalogWaterfallGrid as="div" title="updated" />),
    );
    expect(grid.style.gridTemplateRows).toBe("0px");
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
