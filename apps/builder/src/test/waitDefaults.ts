import { vi } from "vitest";

/**
 * `vi.waitFor` waits 1 s by default (`expect.poll` too — its default is set in `vitest.config.ts`).
 * Browser and jsdom tests that render whole trees (charts, tables, overlays) need longer than that on a
 * loaded machine — the full run, a dev server beside it — so the wait ends before the tree has the
 * element and the test fails though it passes alone. A wait that succeeds returns at once; only a test
 * that really fails waits longer, and `testTimeout` still bounds it. A call that names its own timeout
 * keeps it.
 */
export const WAIT_TIMEOUT_MS = 10_000;

type WaitOptions = number | { timeout?: number; interval?: number };

const waitFor = vi.waitFor.bind(vi) as (
  callback: () => unknown,
  options?: WaitOptions,
) => Promise<unknown>;

vi.waitFor = ((callback: () => unknown, options?: WaitOptions) =>
  waitFor(callback, {
    timeout: WAIT_TIMEOUT_MS,
    ...(typeof options === "number" ? { timeout: options } : options),
  })) as typeof vi.waitFor;
