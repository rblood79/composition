// @vitest-environment jsdom
// ADR-352 Phase 1-A 적용 경계 — 자동 크기의 Chart 는 좁은 부모에 맞고 (320px 카드 안 288px),
// 폭을 정할 것이 없는 부모 안에서는 320px 로 선다. 넓은 부모의 320px 바닥은 그대로다.
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const HOST = "project:node:host" as NodeId;
const PLACED = "project:node:placed" as NodeId;

async function chartIn(
  host: Record<string, unknown>,
  sizing: Record<string, unknown> = {},
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:narrow" as EntryId<"project">,
        name: "Narrow",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `narrow-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const node = (id: string, definitionId: string, own = {}) =>
    ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props: {},
      visual: {},
      sizing: own,
      descendantOverrides: [],
    }) as unknown as NodeEntry;
  const breakpoint = workspace.session.getSnapshot().breakpoint;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [node(HOST, "lib:definition:type-frame")],
      rootIds: [HOST],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: HOST }],
      breakpoint,
      layout: Object.fromEntries(
        Object.entries(host.layout ?? {}).map(([k, v]) => [
          k,
          { kind: "set", value: v },
        ]),
      ),
      sizing: (host.sizing ?? {}) as never,
      visual: Object.fromEntries(
        Object.entries(host.visual ?? {}).map(([k, v]) => [
          k,
          { kind: "set", value: v },
        ]),
      ) as never,
    }),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: HOST },
      entries: [node(PLACED, "lib:definition:origin-component-chart", sizing)],
      rootIds: [PLACED],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const box = (sourceId: string) => {
    const record = [...root.canvasInputs.values()].find(
      (candidate) => candidate.sourceId === sourceId,
    )!;
    return root.getGeometry([record.id]).get(record.id)!;
  };
  return { chart: box(PLACED), host: box(HOST) };
}

const column = { display: "flex", flexDirection: "column" };

describe("Chart 의 자동 폭", () => {
  it("288px 부모 안에서 288px 로 줄고 16:9 를 지킨다", async () => {
    const { chart } = await chartIn({
      layout: column,
      sizing: { width: { kind: "set", value: 288 } },
    });
    expect(chart.width).toBeCloseTo(288, 0);
    expect(chart.height).toBeCloseTo((288 * 9) / 16, 0);
  });

  it("폭을 정할 것이 없는 부모 (fit-content) 안에서는 320px 로 선다", async () => {
    const { chart, host } = await chartIn({
      layout: { ...column, alignItems: "flex-start" },
      visual: { width: "fit-content" },
    });
    expect(chart.width).toBeCloseTo(320, 0);
    expect(host.width).toBeCloseTo(320, 0);
  });

  // 320px 바닥은 그대로다 — 넓은 부모 안의 지정 폭 200 은 320 (Min W 0 이 푼다, phase4eSizing).
  it("넓은 부모 안에서는 320px 바닥이 그대로다", async () => {
    const { chart } = await chartIn(
      { layout: column },
      { width: { kind: "set", value: 200 } },
    );
    expect(chart.width).toBeCloseTo(320, 0);
  });
});
