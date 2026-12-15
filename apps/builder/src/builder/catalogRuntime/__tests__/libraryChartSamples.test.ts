/**
 * ADR-306 Phase 3 (Phase 2 열린 항목) — 새 프로젝트의 Library 를 chart family 가 받아지기 전에 열면,
 * 저장을 family 로드 뒤로 미룬다: 그 사이는 view 로만 그리고, 받아진 뒤 처음 저장하는 Types 카드에
 * family 종류의 표본 행 · 역할 이름이 들어 있다 (전에는 행 없는 카드가 저장돼 남았다).
 */
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { __setChartFamilyLoaderForTest } from "../../../../../../packages/rendering/src/chart/families/registry";
import type { ChartFamily } from "@composition/rendering";
import { catalogComponentPageId } from "../componentsPage";
import { COMPONENTS_VIEW, ORIGIN_VIEW_NODE } from "../originView";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const restores: (() => void)[] = [];
afterEach(() => {
  for (const restore of restores.splice(0)) restore();
});

/** 로더를 손으로 풀 때까지 기다리게 바꾼다 (진짜 family 모듈을 돌려준다). */
function deferLoader(
  id: "kpi" | "category",
  real: () => Promise<ChartFamily>,
): () => void {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  restores.push(__setChartFamilyLoaderForTest(id, () => gate.then(real)));
  return release;
}

describe("ADR-306 — Library 는 chart family 로드 뒤에 저장한다 (Chart 카드는 원본 하나)", () => {
  it("로드 전엔 저장하지 않고, 로드 뒤 저장한 Chart 카드에는 종류 · 프리셋 표본이 없다", async () => {
    const releaseKpi = deferLoader("kpi", () =>
      import("../../../../../../packages/rendering/src/chart/families/kpi").then(
        (m) => m.kpiFamily,
      ),
    );
    const releaseCategory = deferLoader("category", () =>
      import("../../../../../../packages/rendering/src/chart/families/category").then(
        (m) => m.categoryFamily,
      ),
    );
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:library-charts" as const,
          name: "Library charts",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `library-charts-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    const graph = workspace.runtime.graph;
    const page = catalogComponentPageId(COMPONENTS_VIEW);
    workspace.showDefinition(COMPONENTS_VIEW);
    // 아직 family 가 없다 — 저장하지 않고 view 로만.
    expect(graph.storedEntry(page)).toBeUndefined();
    releaseKpi();
    releaseCategory();
    await vi.waitFor(() => expect(graph.storedEntry(page)).toBeDefined(), {
      timeout: 5000,
    });
    // 2026-12-15 「차트도 library 에서는 1개만」 — 저장한 Chart 카드에는 차트 종류 · 레이어 프리셋 표본이
    // 없다: 원본 하나뿐이다 (종류와 프리셋은 팔레트에서 만들 때 고른다).
    const chartInstances: string[] = [];
    const walk = (id: string) => {
      const entry = graph.storedEntry(id);
      if (entry?.kind !== "node") return;
      if (typeof entry.name === "string" && /^Chart \/ /.test(entry.name))
        chartInstances.push(entry.name);
      entry.children.forEach(walk);
    };
    walk(ORIGIN_VIEW_NODE);
    expect(chartInstances).toEqual([]);
    workspace.dispose();
  });
});
