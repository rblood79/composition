// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CanvasGestureSession } from "../canvas/interaction/canvasGestureSession";
import {
  publishViewportPresentation,
  resetViewportPresentation,
} from "../canvas/viewport/viewportPresentation";
import { DotBackground } from "./DotBackground";

afterEach(() => {
  cleanup();
  resetViewportPresentation();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each(["element", "resize", "spacing", "pan"] as const)(
  "restores static tiles immediately on %s and waits for a new move",
  async (mode) => {
    const gestures = new CanvasGestureSession();
    const pending = new Map<number, FrameRequestCallback>();
    let id = 0;
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => {
      pending.set(++id, f);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (key: number) => pending.delete(key));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("matchMedia", () =>
      Object.assign(new EventTarget(), { matches: false }),
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 800, 600),
    );
    const ctx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      vi.fn().mockReturnValue(ctx),
    );
    const { container } = render(<DotBackground gestureSession={gestures} />);
    await vi.dynamicImportSettled();
    const move = () =>
      fireEvent.pointerMove(container, {
        pointerId: 1,
        pointerType: "mouse",
        clientX: 180,
        clientY: 220,
      });
    move();
    expect(pending.size).toBe(1);
    const frame = pending.get(id)!;
    pending.clear();
    frame(16);
    expect(ctx.arc).toHaveBeenCalled();
    gestures.beginPointer(1, mode === "pan" ? 1 : 0);
    if (mode === "resize" || mode === "spacing")
      gestures.promoteElement(1, mode);
    expect(ctx.clearRect).toHaveBeenCalled();
    move();
    expect(pending.size).toBe(0);
    gestures.endPointer(1);
    expect(pending.size).toBe(0);
    move();
    expect(pending.size).toBe(1);
    publishViewportPresentation({ x: -17, y: 23, scale: 0.5 });
    expect(pending.size).toBe(0);
    expect(
      container
        .querySelector<HTMLElement>(".dot-background")!
        .style.getPropertyValue("--dot-gap"),
    ).toBe("8px");
    move();
    fireEvent.wheel(container);
    expect(pending.size).toBe(0);
  },
);
