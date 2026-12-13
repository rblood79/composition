import { describe, expect, it, vi } from "vitest";
import { ViewportController, type ViewportState } from "./ViewportController";
import {
  finishActiveViewportInteraction,
  getViewportInteractionSession,
  isViewportInteractionActiveFor,
  resetViewportInteractionSession,
  ViewportInteractionSession,
  type ViewportFrameScheduler,
} from "./ViewportInteractionSession";

it("하니스 관측은 소유controller만 읽고 구session의종료가 새session값을덮지 않는다", () => {
  resetViewportInteractionSession();
  const a = new ViewportController(),
    b = new ViewportController();
  const options = (controller: ViewportController) => ({
    controller,
    commitMirror() {},
    readMirror: () => ({ x: 0, y: 0, scale: 1 }),
  });
  const first = getViewportInteractionSession(options(a));
  first.begin("wheel-pan");
  expect(isViewportInteractionActiveFor(a)).toBe(true);
  const next = getViewportInteractionSession(options(b));
  next.begin("wheel-zoom");
  expect(isViewportInteractionActiveFor(a)).toBe(false);
  expect(isViewportInteractionActiveFor(b)).toBe(true);
  first.finish("interrupted");
  expect(isViewportInteractionActiveFor(b)).toBe(true);
  resetViewportInteractionSession();
  expect(isViewportInteractionActiveFor(b)).toBe(false);
});

function createFrameScheduler(): ViewportFrameScheduler & {
  flush(): void;
  pendingCount(): number;
} {
  let nextId = 0;
  const callbacks = new Map<number, FrameRequestCallback>();

  return {
    request(callback) {
      nextId += 1;
      callbacks.set(nextId, callback);
      return nextId;
    },
    cancel(id) {
      callbacks.delete(id);
    },
    flush() {
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const callback of pending) {
        callback(0);
      }
    },
    pendingCount() {
      return callbacks.size;
    },
  };
}

function createSession(initial: ViewportState = { x: 0, y: 0, scale: 1 }) {
  const controller = new ViewportController();
  controller.setPosition(initial.x, initial.y, initial.scale);
  const scheduler = createFrameScheduler();
  let mirror = initial;
  const commitMirror = vi.fn((next: ViewportState) => {
    mirror = next;
  });
  const session = new ViewportInteractionSession({
    controller,
    scheduler,
    readMirror: () => mirror,
    commitMirror,
  });

  return { commitMirror, controller, scheduler, session };
}

describe("ViewportInteractionSession", () => {
  it("coalesces raw pan input into one listener dispatch and one final mirror commit", () => {
    const { commitMirror, controller, scheduler, session } = createSession();
    const listener = vi.fn();
    controller.addUpdateListener(listener);

    session.begin("wheel-pan");
    session.queuePan({ x: 2, y: 3 });
    session.queuePan({ x: 5, y: -1 });
    session.queuePan({ x: -4, y: 7 });

    expect(listener).not.toHaveBeenCalled();
    expect(scheduler.pendingCount()).toBe(1);

    scheduler.flush();

    expect(controller.getState()).toEqual({ x: 3, y: 9, scale: 1 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(commitMirror).not.toHaveBeenCalled();

    session.finish("idle");

    expect(commitMirror).toHaveBeenCalledTimes(1);
    expect(commitMirror).toHaveBeenLastCalledWith({ x: 3, y: 9, scale: 1 });
  });

  it("preserves pan and zoom arrival order for a moving anchor", () => {
    const { controller, scheduler, session } = createSession();

    session.begin("wheel-zoom");
    session.queuePan({ x: 10, y: 0 });
    session.queueZoomAt({ delta: 1, anchor: { x: 100, y: 0 } });
    scheduler.flush();

    expect(controller.getState()).toEqual({ x: -80, y: 0, scale: 2 });
  });

  it("flushes pending work once and skips an equal mirror during finish", () => {
    const { commitMirror, controller, scheduler, session } = createSession();

    session.begin("wheel-pan");
    session.queuePan({ x: 12, y: 0 });

    session.finish("interrupted");

    expect(scheduler.pendingCount()).toBe(0);
    expect(controller.getState()).toEqual({ x: 12, y: 0, scale: 1 });
    expect(commitMirror).toHaveBeenCalledTimes(1);

    session.finish("interrupted");

    expect(commitMirror).toHaveBeenCalledTimes(1);
  });

  it("reports one transient apply per scheduled frame", () => {
    const controller = new ViewportController();
    const scheduler = createFrameScheduler();
    const onControllerApply = vi.fn();
    const onFrame = vi.fn();
    const session = new ViewportInteractionSession({
      controller,
      scheduler,
      commitMirror: vi.fn(),
      onControllerApply,
      onFrame,
      readMirror: () => ({ x: 0, y: 0, scale: 1 }),
    });

    session.begin("wheel-pan");
    session.queuePan({ x: 2, y: 0 });
    session.queuePan({ x: 3, y: 0 });
    scheduler.flush();

    expect(onFrame).toHaveBeenCalledTimes(1);
    expect(onControllerApply).toHaveBeenCalledTimes(1);
    expect(onControllerApply).toHaveBeenLastCalledWith({
      x: 5,
      y: 0,
      scale: 1,
    });
  });

  it("단발 명령이 정한 줌에만 최종 품질을 요청하고 다음 연속 입력에서 해제한다", () => {
    const { controller, session } = createSession();
    session.runCommand(() => ({ x: 12, y: 8, scale: 2 }));
    expect(controller.isDiscreteZoomAt(12, 8, 2)).toBe(true);
    expect(controller.isDiscreteZoomAt(11, 8, 2)).toBe(false);
    session.runCommand(() => ({ x: 13, y: 8, scale: 2 }));
    expect(controller.isDiscreteZoomAt(13, 8, 2)).toBe(false);
    session.runCommand(() => ({ x: 12, y: 8, scale: 3 }));
    session.begin("wheel-pan");
    session.queuePan({ x: 4, y: 0 });
    session.flushFrame();
    expect(controller.isDiscreteZoomAt(16, 8, 3)).toBe(false);
  });

  it("commits an interrupted session before applying an external command", () => {
    const { commitMirror, controller, session } = createSession();

    session.begin("wheel-pan");
    session.queuePan({ x: 20, y: 0 });

    session.runCommand((state) => ({ ...state, scale: 2 }));

    expect(controller.getState()).toEqual({ x: 20, y: 0, scale: 2 });
    expect(commitMirror).toHaveBeenCalledTimes(2);
    expect(commitMirror.mock.calls).toEqual([
      [{ x: 20, y: 0, scale: 1 }],
      [{ x: 20, y: 0, scale: 2 }],
    ]);
  });

  it("commits a programmatic session before a new input kind takes ownership", () => {
    const { commitMirror, controller, session } = createSession();

    session.begin("programmatic");
    session.queuePan({ x: 18, y: 6 });

    session.begin("wheel-pan");

    expect(session.isActiveKind("wheel-pan")).toBe(true);
    expect(controller.getState()).toEqual({ x: 18, y: 6, scale: 1 });
    expect(commitMirror).toHaveBeenCalledTimes(1);
    expect(commitMirror).toHaveBeenLastCalledWith({ x: 18, y: 6, scale: 1 });
  });

  it("flushes an active singleton session before a persistence boundary", () => {
    resetViewportInteractionSession();
    const controller = new ViewportController();
    const scheduler = createFrameScheduler();
    const commitMirror = vi.fn();
    const session = getViewportInteractionSession({
      controller,
      scheduler,
      commitMirror,
      readMirror: () => ({ x: 0, y: 0, scale: 1 }),
    });

    session.begin("wheel-pan");
    session.queuePan({ x: 32, y: 16 });
    finishActiveViewportInteraction();

    expect(controller.getState()).toEqual({ x: 32, y: 16, scale: 1 });
    expect(commitMirror).toHaveBeenLastCalledWith({ x: 32, y: 16, scale: 1 });
    resetViewportInteractionSession();
  });

  it("does not notify listeners when an external mirror repeats controller state", () => {
    const controller = new ViewportController();
    const listener = vi.fn();
    controller.addUpdateListener(listener);

    controller.setPosition(24, 48, 1.5);
    controller.setPosition(24, 48, 1.5);

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
