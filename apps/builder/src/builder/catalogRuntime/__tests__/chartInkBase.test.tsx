// @vitest-environment jsdom
/**
 * 2026-11-30 판독 — Chart 칸 안 이름표 (treemap · sunburst) 의 글자색은 칸 칠을 그 아래 **화면 바탕** 위에 합성한
 * 색으로 고른다 (`chart/ink.ts`). DOM 은 브라우저가 계산한 조상 바탕 사슬을 읽고, Canvas 는 composition root 가
 * Chart record 에 싣는 `_inkBase` 를 읽는다 — Chart 의 작성 칠 (없으면 rule 바탕) 을 조상의 칠 · 레이어 · 페이지
 * 바탕 위에 합성한 불투명 색. 투명한 Chart 를 검은 부모 위에 놓으면 Canvas 만 흰 바탕을 가정해 대비가 1 : 1 이었다.
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
  setWholeField,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CatalogFillLayer,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const FRAME = "project:node:backdrop" as NodeId;
const CHART = "project:node:chart" as NodeId;
const fill = (color: string): CatalogFillLayer => ({
  id: `fill-${color}`,
  kind: "color",
  color,
  enabled: true,
  opacity: 1,
  blendMode: "normal",
});
const node = (
  id: string,
  definitionId: string,
  children: string[] = [],
  patch: Partial<NodeEntry> = {},
): NodeEntry =>
  ({
    kind: "node",
    id,
    definitionId,
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
    ...patch,
  }) as NodeEntry;

async function open(
  frameFill: string | undefined,
  chartFill?: string,
  chartPatch: Partial<NodeEntry> = {},
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:chart-ink" as const,
        name: "chart ink",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `chart-ink-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        node(
          FRAME,
          catalogPaletteDefinitionId(library, "frame"),
          [CHART],
          frameFill ? { fills: [fill(frameFill)] } : {},
        ),
        node(CHART, catalogPaletteDefinitionId(library, "Chart"), [], {
          ...(chartFill ? { fills: [fill(chartFill)] } : {}),
          ...chartPatch,
        }),
      ],
      rootIds: [FRAME],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const recordOf = (id: string) =>
    [...root.canvasInputs.values()].find(
      (each) => each.sourceId === id || each.id === id,
    )!;
  const inkBase = () => recordOf(CHART).derivedProps?._inkBase;
  const setFill = (id: string, color: string) =>
    workspace.execute(
      setWholeField({
        targets: [workspace.itemOfRecord(recordOf(id).id)!.target],
        field: "fills",
        value: [fill(color)],
      }),
    );
  const setBackground = (id: string, color: string) =>
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(recordOf(id).id)!.target],
        visual: { backgroundColor: { kind: "set", value: color } } as never,
      }),
    );
  return { workspace, inkBase, setFill, setBackground };
}

describe("Chart `_inkBase` — 칸 아래 화면 바탕 (Canvas 이름표 글자색의 바탕)", () => {
  it("작성 칠 없는 Chart = rule 바탕 (불투명) — 부모 색과 무관", async () => {
    const { workspace, inkBase } = await open("#000000ff");
    try {
      // (Chart rule 바탕 = `{color.layer-1}` — light gray-50)
      expect(inkBase()).toBe("#f8f8f8");
    } finally {
      workspace.dispose();
    }
  });

  it("투명한 Chart 는 부모의 칠, 반투명 칠은 부모 위에 합성", async () => {
    const clear = await open("#000000ff", "#00000000");
    try {
      expect(clear.inkBase()).toBe("#000000");
    } finally {
      clear.workspace.dispose();
    }
    const tint = await open("#000000ff", "#ffffff33");
    try {
      expect(tint.inkBase()).toBe("#333333");
    } finally {
      tint.workspace.dispose();
    }
  });

  it("부모 칠을 바꾸면 Chart 가 다시 파생된다 (증분 갱신)", async () => {
    const { workspace, inkBase, setFill } = await open(
      "#000000ff",
      "#00000000",
    );
    try {
      expect(inkBase()).toBe("#000000");
      setFill(FRAME, "#ffffffff");
      expect(inkBase()).toBe("#ffffff");
    } finally {
      workspace.dispose();
    }
  });

  // 2026-11-30 판독 — Styles 로 쓴 배경 (`visual.backgroundColor`) 도 Chart 가 그리는 바탕이다.
  it("Styles 배경 (`visual.backgroundColor`) 을 읽고, 부모의 Styles 배경이 바뀌면 다시 파생된다", async () => {
    const own = await open("#ffffffff", undefined, {
      visual: { backgroundColor: { kind: "set", value: "#000000ff" } },
    } as Partial<NodeEntry>);
    try {
      expect(own.inkBase()).toBe("#000000");
    } finally {
      own.workspace.dispose();
    }
    // (부모는 칠 층 없이 — 칠 층이 있으면 그것이 Styles 배경을 대신한다, 두 consumer 모두)
    const parent = await open(undefined, "#00000000");
    try {
      parent.setBackground(FRAME, "#000000ff");
      expect(parent.inkBase()).toBe("#000000");
      parent.setBackground(FRAME, "#ffffffff");
      expect(parent.inkBase()).toBe("#ffffff");
    } finally {
      parent.workspace.dispose();
    }
  });

  // 2026-11-30 판독 — 그라데이션 바탕은 stop 위치로 가중한 평균 색 (검정 0 ~ 95 % · 흰색 96 ~ 100 % = 거의 검정).
  it("그라데이션 칠은 stop 위치로 가중한 평균", async () => {
    const { workspace, inkBase } = await open(undefined, undefined, {
      fills: [
        {
          id: "fill-gradient",
          kind: "linear-gradient",
          rotation: 90,
          stops: [
            { color: "#000000ff", position: 0 },
            { color: "#000000ff", position: 0.95 },
            { color: "#ffffffff", position: 0.96 },
            { color: "#ffffffff", position: 1 },
          ],
          enabled: true,
          opacity: 1,
          blendMode: "normal",
        },
      ],
    } as Partial<NodeEntry>);
    try {
      // 흰색 몫 = 0.01 × ½ + 0.04 = 0.045 → 11.475 / 255
      expect(inkBase()).toBe("#0b0b0b");
    } finally {
      workspace.dispose();
    }
  });
});
