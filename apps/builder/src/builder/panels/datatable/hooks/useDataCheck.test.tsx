// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { DataCheckResult } from "../utils/dataCheck";

const { state, steps, synchronous, result } = vi.hoisted(() => {
  const result: DataCheckResult = {
    items: [],
    counts: new Map(),
    valid: 1,
    violation: 0,
    unknown: 0,
  };
  return {
    state: {
      collections: new Map(),
      runtimeReads: new Map(),
      isLoading: false,
    },
    steps: vi.fn(function* () {
      yield;
      return result;
    }),
    synchronous: vi.fn(() => result),
    result,
  };
});

vi.mock("../../../stores/data", () => ({
  useDataStore: (selector: (value: typeof state) => unknown) => selector(state),
}));
vi.mock("../utils/dataCheck", () => ({
  dataCheckSteps: steps,
  dataCheck: synchronous,
  withWholeRows: (tables: unknown[]) => tables,
}));

import { useDataCheck } from "./useDataCheck";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("checks only while requested and only exposes a result for the current snapshot", async () => {
  vi.useFakeTimers();
  const hook = renderHook(({ open }) => useDataCheck(open, "p1"), {
    initialProps: { open: false },
  });
  await act(() => vi.runAllTimersAsync());
  expect(synchronous).not.toHaveBeenCalled();
  expect(steps).not.toHaveBeenCalled();

  hook.rerender({ open: true });
  expect(hook.result.current.status).toBe("pending");
  await act(() => vi.runAllTimersAsync());
  expect(hook.result.current).toEqual({ status: "ready", result });
  expect(steps).toHaveBeenCalledTimes(1);

  hook.rerender({ open: false });
  expect(hook.result.current).toEqual({ status: "ready", result });
  state.collections = new Map();
  hook.rerender({ open: false });
  expect(hook.result.current.status).toBe("pending");
  await act(() => vi.runAllTimersAsync());
  expect(steps).toHaveBeenCalledTimes(1);
});

it("cancels obsolete work before publishing it", async () => {
  vi.useFakeTimers();
  const hook = renderHook(({ open }) => useDataCheck(open, "p1"), {
    initialProps: { open: true },
  });
  hook.rerender({ open: false });
  await act(() => vi.runAllTimersAsync());
  expect(synchronous).not.toHaveBeenCalled();
  expect(steps).not.toHaveBeenCalled();
  expect(hook.result.current.status).toBe("pending");
});
