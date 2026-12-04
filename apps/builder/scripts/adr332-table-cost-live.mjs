// 실제 Builder 프로젝트에서 같은 5,000행·20열의 열 이름을 편집한다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { openFixture } from "./adr332-fixture.mjs";

const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const auth = JSON.parse(
  readFileSync("apps/builder/scripts/.auth-session.json", "utf8"),
);
auth.origins = auth.origins.map((o) => ({ ...o, origin: url }));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ locale: "en-US", storageState: auth });
  await page.addInitScript(() =>
    performance.setResourceTimingBufferSize(20000),
  );
  await openFixture(page, url);
  const metrics = await page.evaluate(async (repo) => {
    const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
    const { insertTableColumns } = await import(
      repo + "/packages/shared/src/catalog/commands/collections.ts"
    );
    const records = () => [...ws.root.domInputs.values()];
    const status = () =>
      records().find((n) => n.ruleId === "Column" && n.props.key === "status");
    const header = ws.root.domInputs.get(status().parentId);
    const keys = [
      "id",
      "name",
      "type",
      "status",
      ...Array.from({ length: 16 }, (_, i) => "field" + i),
    ];
    ws.execute(
      c.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:users",
            name: "Users",
            schema: keys.map((key) => ({
              id: "f-" + key,
              key,
              type: key === "status" ? "number" : "string",
            })),
            useMockData: false,
            mockData: [],
          },
        ],
      }),
    );
    const resource = (suffix) =>
      performance
        .getEntriesByType("resource")
        .map((e) => new URL(e.name))
        .filter((u) => u.pathname.endsWith(suffix))
        .at(-1)?.href;
    const { useDataStore } = await import(
      resource("/builder/stores/data.ts") ?? "/src/builder/stores/data.ts"
    );
    const { catalogCollectionTables } = await import(
      resource("/catalogRuntime/catalogDataRead.ts") ??
        "/src/builder/catalogRuntime/catalogDataRead.ts"
    );
    const owner = ws.root.domInputs.get(header.parentId);
    ws.execute(
      window.__COMPOSITION_CATALOG__.rowDisplay.setRowDisplay(owner.sourceId, {
        mode: "virtual",
      }),
    );
    const { setRuntimeRows } =
      await import("/src/builder/stores/utils/dataActions.ts");
    const rows = Array.from({ length: 5000 }, (_, i) =>
      Object.fromEntries(
        keys.map((key) => [
          key,
          key === "id"
            ? "p" + i
            : key === "status"
              ? i
              : key === "type"
                ? "A"
                : key + i,
        ]),
      ),
    );
    setRuntimeRows(useDataStore.setState, useDataStore.getState, "users", rows);
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    const build = (def) => {
      const rootId = ws.newId("node");
      return {
        rootId,
        entries: [
          {
            kind: "node",
            id: rootId,
            definitionId: "lib:definition:" + def,
            props: {},
            visual: {},
            children: [],
            sizing: {},
            descendantOverrides: [],
          },
        ],
      };
    };
    ws.execute(
      insertTableColumns({
        header: ws.positionOfRecord(header.id).target,
        replace: true,
        columns: keys.map((key) => ({ key, label: key })),
        buildColumn: () => build("origin-component-table-column"),
        buildCell: () => build("type-Cell"),
        newId: ws.newId,
      }),
    );
    const edit = (props) =>
      ws.execute(
        c.setFields({
          targets: [ws.positionOfRecord(status().id).target],
          props,
        }),
      );
    const snapshotEngineCounters =
      window.__composition_ENGINE_COUNTERS__.snapshot;
    // 두 경우 모두 열 머리글 메뉴를 유지해 필터 본문이 더하는 비용만 비교한다.
    edit({ allowsResizing: { kind: "set", value: true } });
    const modes = [];
    for (const enabled of [false, true]) {
      edit({ allowsFiltering: { kind: "set", value: enabled } });
      const trials = [];
      for (let n = 0; n < 4; n++) {
        const beforeSolve = snapshotEngineCounters().solveVisits;
        const begin = performance.now();
        edit({
          children: { kind: "set", value: (enabled ? "after" : "before") + n },
        });
        const ms = performance.now() - begin;
        const { resolverVisits, layoutInputVisits, affectedInstanceCount } =
          ws.root.metrics;
        trials.push({
          ms,
          solveVisits: snapshotEngineCounters().solveVisits - beforeSolve,
          resolverVisits,
          layoutInputVisits,
          affectedInstanceCount,
        });
      }
      modes.push({ enabled, records: ws.root.domInputs.size, trials });
    }
    return {
      rows:
        catalogCollectionTables(ws.runtime.graph).find((t) => t.id === "users")
          ?.runtimeData?.length ?? 0,
      columns: ws.root.domInputs
        .get(header.id)
        .children.map((id) => ws.root.domInputs.get(id))
        .filter((n) => keys.includes(n?.props.key)).length,
      modes,
    };
  }, "/@fs" + process.cwd());
  console.log(JSON.stringify(metrics, null, 2));
  assert.equal(metrics.rows, 5000);
  assert.equal(metrics.columns, 20);
  assert.equal(metrics.modes[1].records - metrics.modes[0].records, 1);
  assert.deepEqual(
    metrics.modes[1].trials.map((t) => t.solveVisits),
    metrics.modes[0].trials.map((t) => t.solveVisits),
  );
  assert.ok(metrics.modes[0].trials.every((t) => t.solveVisits > 0));
} finally {
  await browser.close();
}
