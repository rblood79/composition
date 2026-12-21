import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

/**
 * Unmount what each test rendered. Testing Library registers this itself only when vitest
 * globals are on (they are off here); without it the trees stay mounted until the file's
 * environment is torn down, and a pending MutationObserver callback (`useActiveScope`) then runs
 * with `document` gone — an unhandled error that fails the run after every test passed.
 */
afterEach(() => cleanup());

/**
 * `waitFor` · `findBy*` wait 1 s by default. The jsdom integration tests render whole Preview trees
 * (charts, virtual tables, overlays), and under a loaded machine — the full run, a dev server beside
 * it — one render pass alone can take longer, so the wait ends before the tree has the element and the
 * test fails though it passes alone. A wait that succeeds returns at once; only a test that really
 * fails waits longer, and `testTimeout` (30 s) still bounds it.
 */
configure({ asyncUtilTimeout: 10_000 });
