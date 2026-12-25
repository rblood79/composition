import { describe, expect, it } from "vitest";
import type { PanelId } from "../panels/core/types";
import { solvePanelWorkspaceLayoutV4 } from "./panelWorkspaceLayoutV4";
import {
  alone,
  arrange,
  fittedToRooms,
  REGISTERED_PANEL_SIZES,
  registeredPanels,
} from "./panelWorkspaceClusterRooms.testFixtures";
import { PANEL_WORKSPACE_SNAP_ZONES } from "./panelWorkspaceLayoutV4";

/**
 * ADR-354 HC7 — the cost of one fit of 8 clusters · 11 panels (Node, 2,000 warm-up runs, then
 * 5,000 timed over 300 window heights). A measurement, so it runs only when asked for:
 * `ADR354_COST=1 pnpm -F @composition/builder exec vitest run src/builder/layout/panelWorkspaceClusterRooms.cost.test.ts`.
 */
describe.runIf(process.env.ADR354_COST)("ADR-354 HC7 — 맞춤 1회 비용", () => {
  const surface = { width: 1824, height: 1028 };
  const ids = REGISTERED_PANEL_SIZES.map(({ id }) => id);
  const layout = arrange(
    surface,
    PANEL_WORKSPACE_SNAP_ZONES.map((zone, index) => ({
      zone,
      columns: [
        {
          width: 228,
          rows: ids
            .filter((_id, at) => at % 8 === index)
            .map((panelId: PanelId) => ({ panelId, height: 520 })),
        },
      ],
    })),
  );
  const pair = arrange(surface, [
    alone("top-left", "components"),
    alone("top-right", "properties"),
  ]);

  const measure = (run: (height: number) => void) => {
    for (let index = 0; index < 2000; index += 1)
      run(surface.height - (index % 50));
    const times: number[] = [];
    for (let index = 0; index < 5000; index += 1) {
      const start = performance.now();
      run(surface.height - (index % 300));
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    return {
      p50: times[2500]!,
      p95: times[4750]!,
      p99: times[4950]!,
    };
  };

  it("묶음 8 · 패널 11: p95 ≤ 0.1 ms", () => {
    const registry = registeredPanels(surface);
    const rooms = measure((height) =>
      fittedToRooms(layout, { ...surface, height }, registry),
    );
    const product = measure((height) => {
      solvePanelWorkspaceLayoutV4(layout, registry, { ...surface, height });
    });
    const two = measure((height) =>
      fittedToRooms(pair, { ...surface, height }, registry),
    );
    // (The test setup keeps the console quiet.)
    process.stdout.write(
      `ADR-354 cost (ms) ${JSON.stringify(
        { rooms, product, two },
        (_key, value) =>
          typeof value === "number" ? Number(value.toFixed(4)) : value,
      )}\n`,
    );
    expect(rooms.p95).toBeLessThanOrEqual(0.1);
  });
});
