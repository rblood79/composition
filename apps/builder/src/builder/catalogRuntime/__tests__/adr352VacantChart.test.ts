import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { subscribeChartFamilies } from "@composition/rendering";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { CatalogCanvasScene } from "../canvasScene";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-352 Phase 7 — 데이터가 없는 Chart 의 자리 모양은 따로 받는 chunk 다. 막대 · 선은 종류의 chunk 가 없어도 그것이 도착하면 다시
 * 그려야 한다 (독립 확인 2026-12-28: 새로고침 뒤 빈 상자로 남았다).
 */
const BAR = "project:node:bar" as NodeId;
const LINE = "project:node:line" as NodeId;

const chart = (id: NodeId, chartType: string) => ({
  kind: "node" as const,
  id,
  definitionId: "lib:definition:type-Chart" as never,
  children: [],
  props: {
    chartType: { kind: "set" as const, value: chartType },
    data: { kind: "set" as const, value: [] },
  },
  visual: {},
  sizing: {
    width: { kind: "set" as const, value: 400 },
    height: { kind: "set" as const, value: 240 },
  },
  descendantOverrides: [],
});

describe("ADR-352 Phase 7 — 빈 차트의 Canvas", () => {
  it("자리 모양의 chunk 가 도착하면 종류와 상관없이 다시 그린다", async () => {
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:vacant" as EntryId<"project">,
          name: "Vacant",
        }),
        await buildCodeCatalogLibrary(),
      ),
      new CatalogStorage(indexedDB, `adr352-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1920, height: 1080 },
        autosaveSchedule: () => {},
      },
    );
    let next = 0;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" as NodeId },
        entries: [chart(BAR, "bar"), chart(LINE, "line")] as never,
        rootIds: [BAR, LINE],
        newId: <K extends EntryKind>(kind: K) =>
          `project:${kind}:v${++next}` as EntryId<K>,
      }),
    );
    const scene = new CatalogCanvasScene(workspace.root);
    const drawn = (id: NodeId) =>
      JSON.stringify(
        getSkiaNode(workspace.root.recordsOfSource(id)[0]!) ?? null,
      );
    const arrived = new Promise<void>((done) => {
      const stop = subscribeChartFamilies(() => {
        stop();
        done();
      });
    });
    scene.sync();
    for (const id of [BAR, LINE])
      expect(drawn(id)).not.toContain("No data connected");
    await arrived;
    scene.chartFamilyLoaded();
    scene.sync();
    for (const id of [BAR, LINE])
      expect(drawn(id)).toContain("No data connected");
  });
});
