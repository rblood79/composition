/**
 * ADR-344 Phase 4 — 새 프로젝트의 생성 기본값. Dashboard 가 부르는 `createCatalogProject` 는
 * `adaptive-v1` Default 테마 하나를 가진 문서를 만든다 (revision 0 · History 편집이 아니다). 테마가 없는
 * 옛 문서는 그대로 ADR-302 이다 — 이 테스트는 옛 표본을 새 생성 함수로 다시 만들지 않고 손으로 만든다.
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogDocument,
  EntryId,
  ProjectEntry,
  ThemeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { validateCatalogEntry } from "../../../../../../packages/shared/src/catalog/document/validation";
import {
  duplicateTheme,
  removeTheme,
  setActiveTheme,
  setThemeToken,
  updateTheme,
} from "../../../../../../packages/shared/src/catalog/commands";
import { ADAPTIVE_ACCENT_V1 } from "../../../../../../packages/shared/src/catalog/runtime/accentPresets";
import {
  loadThemeLadders,
  themeLadderModule,
} from "../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { withoutThemes } from "./support/olderProject";
import { exportCatalogJson, importCatalogJson } from "../exchange";
import {
  createCatalogProject,
  newCatalogProjectDocument,
  NEW_PROJECT_THEME_PRESET,
} from "../project";
import { CatalogStorage } from "../storage";
import { CATALOG_DEFAULT_THEME_PRESET, catalogThemeState } from "../theme";

const PROJECT = "project:project:adr344-new" as EntryId<"project">;
const THEME = "project:theme:adr344-default" as EntryId<"theme">;

const projectOf = (document: CatalogDocument) =>
  document.entries[document.projectId] as ProjectEntry;
const themeOf = (graph: CatalogGraph, id: string) =>
  graph.getEntry(id as EntryId<"theme">) as ThemeEntry;

/** 테마가 없는 옛 프로젝트 — 생성 함수가 더 이상 만들지 않는 모양이라 손으로 만든다. */
const olderProjectDocument = () =>
  withoutThemes(
    newCatalogProjectDocument({ projectId: PROJECT, name: "Older" }),
  );

const accentFillLight = (graph: CatalogGraph) =>
  catalogThemeState(graph).snapshot().colors.light["accent-fill"];

describe("ADR-344 Phase 4 — 새 프로젝트 문서", () => {
  it("Default 테마 하나 · 올바른 참조 · revision 0 · 빈 tokenIds · adaptive-v1", () => {
    const document = newCatalogProjectDocument({
      projectId: PROJECT,
      name: "New",
      themeId: THEME,
    });
    const project = projectOf(document);
    expect(document.revision).toBe(0);
    expect(project.themeIds).toEqual([THEME]);
    expect(project.activeThemeId).toBe(THEME);
    expect(project.tokenIds).toEqual([]);
    expect(
      Object.values(document.entries).filter((e) => e.kind === "theme"),
    ).toHaveLength(1);
    expect(document.entries[THEME]).toEqual({
      kind: "theme",
      id: THEME,
      name: "Default",
      tokenIds: [],
      preset: { ...CATALOG_DEFAULT_THEME_PRESET, colorModel: "adaptive-v1" },
    });
    expect(() => validateCatalogEntry(document.entries[THEME]!)).not.toThrow();
  });

  it("프리셋 상수는 패널의 기본 프리셋에 모델만 더한 것이다 — 따로 적은 값이 갈라지지 않는다", () => {
    expect(NEW_PROJECT_THEME_PRESET).toEqual({
      ...CATALOG_DEFAULT_THEME_PRESET,
      colorModel: "adaptive-v1",
    });
  });

  it("프로젝트마다 테마 id 가 다르다 (설치 키 · 참조 충돌 없음)", () => {
    const a = newCatalogProjectDocument({ projectId: PROJECT, name: "A" });
    const b = newCatalogProjectDocument({ projectId: PROJECT, name: "B" });
    const [idA] = projectOf(a).themeIds;
    const [idB] = projectOf(b).themeIds;
    expect(idA).toMatch(/^project:theme:/);
    expect(idA).not.toBe(idB);
  });

  it("Dashboard 생성 경로 (createCatalogProject) 가 저장하고 다시 읽은 문서에도 모델이 남는다", async () => {
    const library = await buildCodeCatalogLibrary();
    const storage = new CatalogStorage(indexedDB, `adr344-p4-${Math.random()}`);
    const graph = await createCatalogProject(storage, library, {
      projectId: PROJECT,
      name: "Stored",
    });
    const [id] = projectOf(graph.exportDocument()).themeIds;
    expect(themeOf(graph, id!).preset.colorModel).toBe("adaptive-v1");
    const loaded = new CatalogGraph(
      await storage.load(PROJECT, library),
      library,
    );
    expect(loaded.exportDocument()).toEqual(graph.exportDocument());
    // 프로젝트 파일 내보내기 · 가져오기도 모델을 지킨다
    const imported = importCatalogJson(exportCatalogJson(loaded), library);
    expect(imported).toEqual(loaded.exportDocument());
    expect(imported.entries[id!]).toMatchObject({
      preset: { colorModel: "adaptive-v1" },
    });
  });
});

describe("ADR-344 Phase 4 — 새 프로젝트의 동작", () => {
  async function open(document: CatalogDocument) {
    const library = await buildCodeCatalogLibrary();
    const storage = new CatalogStorage(indexedDB, `adr344-p4-${Math.random()}`);
    await storage.create(document, library);
    const graph = new CatalogGraph(document, library);
    const workspace = new CatalogWorkspace(graph, storage, {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
    });
    return { graph, runtime: workspace.runtime, workspace };
  }
  const newId = (kind: string) =>
    `project:${kind}:${crypto.randomUUID()}` as never;

  it("초기 History 가 비어 있고 활성 테마는 실제 항목이다 (가상 테마가 아니다)", async () => {
    const { graph, runtime, workspace } = await open(
      newCatalogProjectDocument({
        projectId: PROJECT,
        name: "N",
        themeId: THEME,
      }),
    );
    expect(runtime.historyDepth).toEqual({ undo: 0, redo: 0 });
    expect(graph.revision).toBe(0);
    expect(themeOf(graph, THEME).name).toBe("Default");
  });

  it("초기 Blue 는 원본 HEX 에서 시작한다 — 기존 프로젝트의 Blue 와 다르다", async () => {
    const created = await open(
      newCatalogProjectDocument({
        projectId: PROJECT,
        name: "N",
        themeId: THEME,
      }),
    );
    const older = await open(olderProjectDocument());
    expect(accentFillLight(created.graph)).toBe(
      ADAPTIVE_ACCENT_V1.blue.toLowerCase(),
    );
    expect(accentFillLight(older.graph)).not.toBe(
      accentFillLight(created.graph),
    );
  });

  it("기본 조합은 생성 모듈을 부르지 않고 seed 로 완결한다 — 대기 상태 없음", async () => {
    expect(themeLadderModule()).toBeUndefined();
    const created = await open(
      newCatalogProjectDocument({
        projectId: PROJECT,
        name: "N",
        themeId: THEME,
      }),
    );
    const state = catalogThemeState(created.graph);
    expect(state.key).not.toContain("ladders-pending");
    expect(state.snapshot().warnings).toEqual([]);
    expect(themeLadderModule()).toBeUndefined();
  });

  it("같은 tint 의 기존 · 신규 테마는 설치 키가 다르다", async () => {
    const created = await open(
      newCatalogProjectDocument({
        projectId: PROJECT,
        name: "N",
        themeId: THEME,
      }),
    );
    const older = await open(olderProjectDocument());
    expect(catalogThemeState(created.graph).key).not.toBe(
      catalogThemeState(older.graph).key,
    );
  });

  it("옛 문서는 필드를 얻지 않는다 — 테마 0개 · ADR-302 키", async () => {
    const { graph, runtime, workspace } = await open(olderProjectDocument());
    expect(projectOf(graph.exportDocument()).themeIds).toEqual([]);
    expect(catalogThemeState(graph).key).not.toContain("adaptive-v1");
  });

  it("수정 · 복제는 모델을 남기고, 첫 편집의 Undo 는 Default 를 남긴다", async () => {
    const { graph, runtime, workspace } = await open(
      newCatalogProjectDocument({
        projectId: PROJECT,
        name: "N",
        themeId: THEME,
      }),
    );
    workspace.execute(updateTheme({ id: THEME, preset: { tint: "red" } }));
    await loadThemeLadders(); // 비기본 원색의 사다리 chunk 를 테스트 끝 전에 마친다
    expect(themeOf(graph, THEME).preset).toMatchObject({
      tint: "red",
      colorModel: "adaptive-v1",
    });
    workspace.execute(
      duplicateTheme({ id: THEME, name: "Copy", newId, activate: true }),
    );
    const [, copy] = projectOf(graph.exportDocument()).themeIds;
    expect(themeOf(graph, copy!).preset.colorModel).toBe("adaptive-v1");
    workspace.undo();
    workspace.undo();
    expect(projectOf(graph.exportDocument()).themeIds).toEqual([THEME]);
    expect(themeOf(graph, THEME).preset).toEqual({
      ...CATALOG_DEFAULT_THEME_PRESET,
      colorModel: "adaptive-v1",
    });
  });

  it("토큰 · 이름 변경 · 활성 전환 · Undo/Redo 가 새 프로젝트의 테마에서 모델을 지킨다", async () => {
    const { graph, workspace } = await open(
      newCatalogProjectDocument({
        projectId: PROJECT,
        name: "N",
        themeId: THEME,
      }),
    );
    workspace.execute(
      setThemeToken({
        themeId: THEME,
        name: "color.accent",
        value: { tokenType: "color", value: "#8C8CBB" },
        newId: workspace.newId,
      }),
    );
    expect(themeOf(graph, THEME).tokenIds).toHaveLength(1);
    workspace.execute(updateTheme({ id: THEME, name: "Brand" }));
    workspace.execute(
      duplicateTheme({ id: THEME, name: "Other", newId, activate: true }),
    );
    const [, other] = projectOf(graph.exportDocument()).themeIds;
    workspace.execute(setActiveTheme({ id: THEME }));
    expect(projectOf(graph.exportDocument()).activeThemeId).toBe(THEME);
    expect(themeOf(graph, other!).preset.colorModel).toBe("adaptive-v1");
    // 되돌리기 · 다시 하기 뒤에도 모델이 남는다
    for (let i = 0; i < 4; i++) workspace.undo();
    expect(themeOf(graph, THEME).name).toBe("Default");
    expect(themeOf(graph, THEME).tokenIds).toHaveLength(0);
    for (let i = 0; i < 4; i++) workspace.redo();
    expect(themeOf(graph, THEME)).toMatchObject({
      name: "Brand",
      preset: { colorModel: "adaptive-v1" },
    });
    expect(projectOf(graph.exportDocument()).activeThemeId).toBe(THEME);
    await loadThemeLadders();
  });

  it("마지막 테마의 삭제는 명령이 거절하고 문서 · History 는 그대로다", async () => {
    const { graph, runtime, workspace } = await open(
      newCatalogProjectDocument({
        projectId: PROJECT,
        name: "N",
        themeId: THEME,
      }),
    );
    const before = graph.revision;
    let code = "";
    try {
      workspace.execute(removeTheme({ id: THEME }));
    } catch (error) {
      code = (error as { code?: string }).code ?? "";
    }
    expect(code).toBe("LAST_ADAPTIVE_THEME");
    expect(graph.revision).toBe(before);
    expect(runtime.historyDepth).toEqual({ undo: 0, redo: 0 });
    expect(projectOf(graph.exportDocument()).themeIds).toEqual([THEME]);
  });
});
