// @vitest-environment jsdom
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InteractiveGrid } from "./InteractiveGrid";
import { useUiStore } from "../stores/uiStore";

const frames = new Map<number, FrameRequestCallback>();
const motion = Object.assign(new EventTarget(), { matches: false });
const context = {
  setTransform: vi.fn(),
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  beginPath: vi.fn(),
  arc: vi.fn(),
  createRadialGradient: () => ({ addColorStop: vi.fn() }),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  fill: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  clip: vi.fn(),
  rect: vi.fn(),
  fillStyle: "",
  globalAlpha: 1,
};
let resize: () => void;
let intersect: (entries: { isIntersecting: boolean }[]) => void;
const disconnect = vi.fn();
let time = 0;
function tick() {
  time += 16;
  const pending = Array.from(frames.values());
  frames.clear();
  pending.forEach((f) => f(time));
}
function move(host: Element, x = 50, type = "mouse") {
  fireEvent.pointerMove(host, { clientX: x, clientY: 60, pointerType: type });
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  motion.matches = false;
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => {
    frames.set(++id, f);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("matchMedia", () => motion);
  vi.stubGlobal("devicePixelRatio", 1);
  // 경로 조립은 context 목으로 모아 꼭짓점 좌표를 같은 방식으로 읽는다.
  vi.stubGlobal(
    "Path2D",
    class {
      moveTo = context.moveTo;
      lineTo = context.lineTo;
    },
  );
  useUiStore.setState({ gridMode: "dots", gridStrength: 100 });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(fn: () => void) {
        resize = fn;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(fn: typeof intersect) {
        intersect = fn;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    vi.fn().mockReturnValue(context),
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 800, 500),
  );
});
afterEach(() => {
  cleanup();
  frames.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("coalesces moves to the latest point, stops on idle, leave and remount", async () => {
  const { container, unmount } = render(
    <StrictMode>
      <InteractiveGrid variant="dashboard" />
    </StrictMode>,
  );
  await vi.dynamicImportSettled();
  expect(frames.size).toBe(0);
  move(container, 50, "touch");
  expect(frames.size).toBe(0);
  fireEvent.pointerEnter(container, {
    pointerType: "mouse",
    clientX: 30,
    clientY: 60,
  });
  move(container);
  move(container, 550);
  expect(frames.size).toBe(1);
  tick();
  expect(context.arc).toHaveBeenCalled();
  expect(Math.min(...context.arc.mock.calls.map((c) => c[0]))).toBeGreaterThan(
    250,
  );
  vi.advanceTimersByTime(1100);
  for (let i = 0; i < 50; i++) tick();
  expect(frames.size).toBe(0);
  move(container);
  tick();
  fireEvent.pointerLeave(container);
  for (let i = 0; i < 50; i++) tick();
  expect(frames.size).toBe(0);
  move(container);
  unmount();
  move(container);
  expect(frames.size).toBe(0);
  expect(disconnect).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});
it("halts ambient motion offscreen, on blur, when hidden or reduced", async () => {
  render(<InteractiveGrid variant="hero" />);
  await vi.dynamicImportSettled();
  expect(frames.size).toBe(1);
  intersect([{ isIntersecting: false }]);
  expect(frames.size).toBe(0);
  intersect([{ isIntersecting: true }]);
  expect(frames.size).toBe(1);
  fireEvent.blur(window);
  expect(frames.size).toBe(0);
  fireEvent.focus(window);
  expect(frames.size).toBe(1);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(frames.size).toBe(0);
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  expect(frames.size).toBe(0);
});
it("resizes at capped DPR and refreshes theme colors", async () => {
  const { container } = render(<InteractiveGrid variant="hero" />);
  await vi.dynamicImportSettled();
  const canvas = container.querySelector("canvas")!;
  vi.stubGlobal("devicePixelRatio", 3);
  resize();
  tick();
  expect(canvas.width).toBe(1600);
  canvas.style.color = "red";
  document.documentElement.dataset.builderTheme = "dark";
  await Promise.resolve();
  tick();
  expect(context.fillStyle).toBe("rgb(255, 0, 0)");
  delete document.documentElement.dataset.builderTheme;
});
it("keeps the CSS layer on context failure", async () => {
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
  const { container } = render(<InteractiveGrid variant="hero" />);
  expect(container.querySelector(".dot-background--base")).toBeTruthy();
  expect(frames.size).toBe(0);
});

it("matches CSS tile edge coverage at 25% zoom on DPR 1", async () => {
  const { container } = render(
    <InteractiveGrid
      variant="builder"
      connect={(_, { setMetrics }) => {
        setMetrics({ gap: 4, dotSize: 0.25, left: 0, top: 0 });
        return { blocked: () => false, dispose: () => undefined };
      }}
    />,
  );
  await vi.dynamicImportSettled();
  move(container, 300);
  tick();
  // 패치 모서리는 영향 반경 밖이다. 중앙 네 픽셀은 같은 투명도로 채운다.
  const [, , width, height] = context.fillRect.mock.calls.at(-1)!;
  expect([width, height]).toEqual([2, 2]);
  expect(context.globalAlpha).toBeCloseTo((0.4 * (0.75 - Math.SQRT1_2)) / 0.5);
});

it("projects the same vertices into dots, horizontal lines and a connected mesh without remounting", async () => {
  const { container } = render(<InteractiveGrid variant="hero" />);
  await vi.dynamicImportSettled();
  move(container, 650);
  tick();
  const [x, y] = context.arc.mock.calls[0];
  const disconnects = disconnect.mock.calls.length;
  context.arc.mockClear();
  act(() => useUiStore.setState({ gridMode: "lines" }));
  tick();
  expect(context.arc).not.toHaveBeenCalled();
  expect(context.lineTo).toHaveBeenCalled();
  const lineCount = context.lineTo.mock.calls.length;
  expect(context.lineTo.mock.calls[0][0]).toBeCloseTo(x, 0);
  expect(context.lineTo.mock.calls[0][1]).toBeCloseTo(y, 0);
  context.lineTo.mockClear();
  act(() => useUiStore.setState({ gridMode: "mesh" }));
  tick();
  expect(context.lineTo.mock.calls.length).toBeGreaterThan(lineCount);
  expect(disconnect).toHaveBeenCalledTimes(disconnects);
  act(() => useUiStore.setState({ gridStrength: 0 }));
  move(container);
  tick();
  expect(container.querySelector('[data-grid-mode="mesh"]')).toBeTruthy();
  expect(frames.size).toBe(0);
  act(() => useUiStore.setState({ gridMode: "dots", gridStrength: 100 }));
  tick();
  expect(context.arc).toHaveBeenCalled();
});

it("keeps a stale renderer from starting after unmount", async () => {
  const { unmount } = render(<InteractiveGrid variant="hero" />);
  unmount();
  await vi.dynamicImportSettled();
  expect(frames.size).toBe(0);
  expect(context.setTransform).not.toHaveBeenCalled();
});

it.each(["hero", "dashboard", "builder"] as const)(
  "ignores held presses in %s, including runtime changes",
  async (variant) => {
    const { container } = render(<InteractiveGrid variant={variant} />);
    await vi.dynamicImportSettled();
    move(container);
    tick();
    context.clearRect.mockClear();
    fireEvent.pointerDown(container, { pointerType: "mouse", buttons: 1 });
    expect(frames.size).toBe(0);
    fireEvent.pointerMove(container, {
      pointerType: "mouse",
      buttons: 1,
      clientX: 140,
      clientY: 160,
    });
    expect(context.clearRect).not.toHaveBeenCalled();
    act(() => useUiStore.setState({ gridStrength: 50 }));
    expect(frames.size).toBe(0);
    fireEvent.pointerUp(window, { pointerType: "mouse", buttons: 0 });
    expect(frames.size).toBe(0);
    move(container);
    expect(frames.size).toBe(1);
  },
);
