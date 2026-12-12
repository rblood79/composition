/**
 * ADR-344 Phase 5 (G5) — 새 모델의 계산 횟수. 기본 조합은 생성 seed 로 완결하므로 첫 표시에 후보 탐색이 없고,
 * 설치 키가 그대로인 편집 (테마와 무관한 문서 쓰기 · Undo · Redo) 은 resolver 를 다시 부르지 않는다. 테마를 바꾼 한 step 은
 * 같은 입력에 대해 생성기를 한 번만 돌린다. 횟수는 모듈을 감싼 카운터로 센다 (시간이 아니라 결정적 횟수).
 */
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const counts = vi.hoisted(() => ({ resolve: 0, build: 0 }));

vi.mock(
  "../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot")
      >();
    return {
      ...original,
      resolveThemeSnapshot: (
        ...args: Parameters<typeof original.resolveThemeSnapshot>
      ) => {
        counts.resolve += 1;
        return original.resolveThemeSnapshot(...args);
      },
    };
  },
);
vi.mock(
  "../../../../../../packages/shared/src/catalog/runtime/ladderGenerate",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("../../../../../../packages/shared/src/catalog/runtime/ladderGenerate")
      >();
    return {
      ...original,
      buildThemeColors: (
        ...args: Parameters<typeof original.buildThemeColors>
      ) => {
        counts.build += 1;
        return original.buildThemeColors(...args);
      },
    };
  },
);

import {
  insertNodes,
  setActiveTheme,
  updateTheme,
  duplicateTheme,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  loadThemeLadders,
  themeLadderModule,
} from "../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { catalogThemeState } from "../theme";

const THEME = "project:theme:adr344-g5" as EntryId<"theme">;

const frame = (id: string): NodeEntry => ({
  kind: "node",
  id: id as NodeId,
  definitionId: "lib:definition:type-frame" as NodeEntry["definitionId"],
  children: [],
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
});

async function open() {
  const document = newCatalogProjectDocument({
    projectId: "project:project:adr344-g5" as EntryId<"project">,
    name: "G5",
    themeId: THEME,
  });
  const graph = new CatalogGraph(document, await buildCodeCatalogLibrary());
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `adr344-g5-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
    },
  );
  return { graph, workspace };
}

const insertFrame = (workspace: CatalogWorkspace, id: string) =>
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [frame(id)],
      rootIds: [id as NodeId],
      newId: workspace.newId,
    }),
  );

describe("ADR-344 G5 — 계산 횟수", () => {
  beforeEach(() => {
    counts.resolve = 0;
    counts.build = 0;
  });

  it("기본 조합의 첫 표시 — 생성기 호출 0, 사다리 모듈 요청 없음", async () => {
    const { graph } = await open();
    // 생성 모듈을 요청하지 않았고 (이 파일의 첫 테스트라 아직 로드 전) 대기 상태도 없다.
    expect(themeLadderModule()).toBeUndefined();
    expect(catalogThemeState(graph).key).not.toContain("ladders-pending");
    // 설치용 snapshot 한 번 (seed 에서 읽음) — 후보 탐색 (`buildThemeColors`) 은 0.
    expect(counts.build).toBe(0);
    expect(counts.resolve).toBe(1);
  });

  it("테마와 무관한 편집 · Undo · Redo 는 resolver 도 생성기도 다시 부르지 않는다", async () => {
    const { workspace } = await open();
    const before = { ...counts };
    for (let i = 0; i < 12; i++) insertFrame(workspace, `project:node:g5-${i}`);
    for (let i = 0; i < 4; i++) workspace.undo();
    for (let i = 0; i < 4; i++) workspace.redo();
    expect(counts).toEqual(before);
  });

  it("테마를 바꾼 step 은 생성기를 한 번만 돌리고, 같은 입력의 되돌림 · 재전환은 다시 돌리지 않는다", async () => {
    await loadThemeLadders();
    const { workspace } = await open();
    const base = { ...counts };
    workspace.execute(updateTheme({ id: THEME, preset: { tint: "yellow" } }));
    const afterYellow = counts.build - base.build;
    expect(afterYellow).toBe(1);
    // 무관한 편집 20회 — 늘지 않는다.
    for (let i = 0; i < 20; i++)
      insertFrame(workspace, `project:node:g5-y${i}`);
    expect(counts.build - base.build).toBe(afterYellow);
    // Undo 로 기본 조합으로 돌아오면 seed 로 완결 — 생성기 0.
    const beforeUndo = counts.build;
    for (let i = 0; i < 20; i++) workspace.undo();
    workspace.undo();
    expect(counts.build).toBe(beforeUndo);
  });

  it("복제 · 활성 전환은 활성 테마 입력이 바뀔 때만 생성기를 돌린다", async () => {
    await loadThemeLadders();
    const { graph, workspace } = await open();
    const newId = (kind: string) =>
      `project:${kind}:${crypto.randomUUID()}` as never;
    // 복제 (활성) — 같은 입력의 사본이라 기본 조합 = seed, 생성기 0.
    workspace.execute(
      duplicateTheme({ id: THEME, name: "Copy", newId, activate: true }),
    );
    const project = graph.getEntry(
      graph.projectId as EntryId<"project">,
    ) as ProjectEntry;
    const copyId = project.activeThemeId!;
    expect(copyId).not.toBe(THEME);
    expect(counts.build).toBe(0);
    workspace.execute(
      updateTheme({ id: copyId, preset: { tint: "orange", neutral: "stone" } }),
    );
    expect(counts.build).toBe(1);
    workspace.execute(setActiveTheme({ id: THEME }));
    expect(counts.build).toBe(1); // 기본 조합 = seed
    workspace.execute(setActiveTheme({ id: copyId }));
    expect(counts.build).toBe(2);
  });
});
