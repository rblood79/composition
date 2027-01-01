import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeTargets } from "../../../../../../packages/shared/src/catalog/commands";
import { sampleUsesOf } from "../../panels/datatable/presets/world/uses";
import { openConnect } from "./support/sampleConnect";
import { tables } from "./support/sampleWorldHarness";

/** ADR-355 §9 — the document edited while a connection waits for the formula engine. */
const engine = vi.hoisted(() => ({ cold: true, open: () => {} }));
vi.mock(
  "../../../../../../packages/shared/src/collections/formula/engine",
  async (original) => {
    const actual =
      await original<
        typeof import("../../../../../../packages/shared/src/collections/formula/engine")
      >();
    return {
      ...actual,
      formulaRuntimeSync: () =>
        engine.cold ? undefined : actual.formulaRuntimeSync(),
      loadFormulaEngine: async () => {
        const loaded = await actual.loadFormulaEngine();
        if (engine.cold)
          await new Promise<void>((resolve) => {
            engine.open = resolve;
          });
        engine.cold = false;
        return loaded;
      },
    };
  },
);
beforeEach(() => {
  engine.cold = true;
  engine.open = () => {};
});
const use = sampleUsesOf("defense", "Table").find(
  (one) => one.table === "§purchaseOrders",
)!;
const start = async () => {
  const site = await openConnect("connect-wait");
  const [id, other] = [site.add("Table"), site.add("Button")];
  const run = site.connect(id, use, "defense");
  run.catch(() => {});
  expect(tables()).toHaveLength(0);
  const go = () =>
    vi.waitFor(() => {
      engine.open();
      expect(engine.cold).toBe(false);
    });
  return { ...site, id, other, run, go };
};

describe("ADR-355 — a connection that waited", () => {
  it("is made again from the document as it is, with the connection", async () => {
    const { workspace, host, id, other, run, go } = await start();
    workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: other }] }),
    );
    await go();
    const table = await run;
    expect(host.readBack(id, table.id)).toBe(true);
    expect(tables().length).toBeGreaterThan(14);
  });

  it("writes nothing when its component is gone", async () => {
    const { workspace, id, run, go } = await start();
    workspace.execute(removeTargets({ targets: [{ kind: "node", id: id }] }));
    await go();
    await expect(run).rejects.toThrow("QUICK_CONNECT_missing");
    expect(tables()).toHaveLength(0);
  });
});
