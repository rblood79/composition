/**
 * ADR-344 Phase 1 (G1) — 저장 경계. 테마 프리셋의 선택 필드 `colorModel` (`adaptive-v1`) 는 검증 · 복제 ·
 * 수정 · 투영을 지나도 남고, 일반 patch 로 바꾸거나 지울 수 없으며, 마지막 `adaptive-v1` 테마는 삭제 명령이
 * 거절한다. 필드가 없는 기존 테마는 어떤 경로로도 필드를 얻지 않는다 (마이그레이션 없음).
 */
import { describe, expect, it } from "vitest";
import {
  createTheme,
  duplicateTheme,
  removeTheme,
  updateTheme,
} from "../commands/project";
import {
  allocator,
  code,
  graphOf,
  node,
  PROJECT,
  run,
} from "../commands/__tests__/fixture";
import { validateCatalogEntry } from "../document/validation";
import type { EntryId, ProjectEntry, ThemeEntry } from "../document/types";
import { catalogThemeDefinition, catalogThemeState } from "../runtime/theme";
import {
  createThemeDefinition,
  isThemeDefinition,
  setThemePreset,
  createThemesCollection,
} from "../../theme/themesCollection";

const PRESET = {
  tint: "blue",
  neutral: "neutral",
  radius: "md",
  darkMode: "light",
} as const;
const theme = (id: string, adaptive: boolean): ThemeEntry => ({
  kind: "theme",
  id: `project:theme:${id}` as EntryId<"theme">,
  name: id,
  tokenIds: [],
  preset: adaptive ? { ...PRESET, colorModel: "adaptive-v1" } : { ...PRESET },
});
const graph = () => graphOf([node("a", "lib:definition:section")], ["a"]);
const project = (g: ReturnType<typeof graph>) =>
  g.getEntry(PROJECT) as ProjectEntry;
const themeOf = (g: ReturnType<typeof graph>, id: string) =>
  g.getEntry(id as EntryId<"theme">) as ThemeEntry;

describe("ADR-344 G1 — colorModel 검증", () => {
  it("adaptive-v1 만 받고 null · 오타 · 미지원 값은 거절한다", () => {
    expect(() => validateCatalogEntry(theme("a", true))).not.toThrow();
    expect(() => validateCatalogEntry(theme("a", false))).not.toThrow();
    for (const bad of [null, "", "adaptive-v2", "ADAPTIVE-V1", 1, true]) {
      const t = theme("a", false);
      (t.preset as Record<string, unknown>).colorModel = bad;
      expect(code(() => validateCatalogEntry(t))).toBe("INVALID_THEME_PRESET");
    }
  });
});

describe("ADR-344 G1 — 명령", () => {
  it("duplicateTheme 은 모델을 복사하고, 기존 테마의 복제는 필드를 만들지 않는다", () => {
    const g = graph();
    const newId = allocator();
    run(g, createTheme({ theme: theme("n", true), activate: true }));
    run(g, createTheme({ theme: theme("o", false) }));
    run(g, duplicateTheme({ id: theme("n", true).id, name: "N2", newId }));
    run(g, duplicateTheme({ id: theme("o", false).id, name: "O2", newId }));
    const [, , nCopy, oCopy] = project(g).themeIds;
    expect(themeOf(g, nCopy!).preset.colorModel).toBe("adaptive-v1");
    expect("colorModel" in themeOf(g, oCopy!).preset).toBe(false);
  });

  it("updateTheme 은 프리셋 수정 뒤에도 모델을 남기고, 기존 테마에 필드를 만들지 않는다", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("n", true) }));
    run(g, createTheme({ theme: theme("o", false) }));
    run(g, updateTheme({ id: theme("n", true).id, preset: { tint: "red" } }));
    run(g, updateTheme({ id: theme("o", false).id, preset: { tint: "red" } }));
    expect(themeOf(g, theme("n", true).id).preset.colorModel).toBe(
      "adaptive-v1",
    );
    expect("colorModel" in themeOf(g, theme("o", false).id).preset).toBe(false);
  });

  it("updateTheme 의 일반 patch 로 모델을 바꾸거나 지우거나 붙일 수 없다", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("n", true) }));
    run(g, createTheme({ theme: theme("o", false) }));
    const patch = (id: string, value: unknown) =>
      code(() =>
        run(
          g,
          updateTheme({
            id: id as EntryId<"theme">,
            preset: { colorModel: value } as never,
          }),
        ),
      );
    expect(patch(theme("n", true).id, undefined)).toBe(
      "THEME_COLOR_MODEL_FIXED",
    );
    expect(patch(theme("n", true).id, "adaptive-v1")).toBe(
      "THEME_COLOR_MODEL_FIXED",
    );
    expect(patch(theme("o", false).id, "adaptive-v1")).toBe(
      "THEME_COLOR_MODEL_FIXED",
    );
    expect(themeOf(g, theme("n", true).id).preset.colorModel).toBe(
      "adaptive-v1",
    );
    expect("colorModel" in themeOf(g, theme("o", false).id).preset).toBe(false);
  });

  it("마지막 adaptive-v1 테마의 삭제는 거절하고, 둘일 때와 기존 테마만 있을 때는 허용한다", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("n", true) }));
    run(g, createTheme({ theme: theme("m", true) }));
    run(g, removeTheme({ id: theme("n", true).id }));
    expect(code(() => run(g, removeTheme({ id: theme("m", true).id })))).toBe(
      "LAST_ADAPTIVE_THEME",
    );
    expect(project(g).themeIds).toEqual([theme("m", true).id]);
    // 기존 테마만 있는 프로젝트는 지금처럼 0개 (가상 테마) 로 돌아갈 수 있다.
    const legacy = graph();
    run(legacy, createTheme({ theme: theme("o", false) }));
    run(legacy, removeTheme({ id: theme("o", false).id }));
    expect(project(legacy).themeIds).toEqual([]);
  });

  it("마지막이 기존 테마이고 adaptive-v1 이 함께 있으면 adaptive 를 지울 수 있다", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("n", true) }));
    run(g, createTheme({ theme: theme("o", false) }));
    run(g, removeTheme({ id: theme("n", true).id }));
    expect(project(g).themeIds).toEqual([theme("o", false).id]);
  });
});

describe("ADR-344 G1 — 읽기 모델", () => {
  it("catalogThemeDefinition 이 모델을 싣고, 기존 테마에는 키가 없다", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("n", true) }));
    run(g, createTheme({ theme: theme("o", false) }));
    expect(
      catalogThemeDefinition(g, themeOf(g, theme("n", true).id)).preset
        .colorModel,
    ).toBe("adaptive-v1");
    expect(
      "colorModel" in
        catalogThemeDefinition(g, themeOf(g, theme("o", false).id)).preset,
    ).toBe(false);
  });

  it("설치 키: 같은 tint · Tone 의 기존 테마와 adaptive-v1 테마는 키가 다르다 (G1)", () => {
    const keyOf = (adaptive: boolean) => {
      const g = graph();
      run(g, createTheme({ theme: theme("x", adaptive), activate: true }));
      return catalogThemeState(g).key;
    };
    expect(keyOf(true)).not.toBe(keyOf(false));
  });

  it("컬렉션: 잘못된 모델은 테마를 거절하고, setThemePreset 은 모델을 지키며 patch 로 바꾸지 않는다", () => {
    const base = createThemeDefinition("t", "T", {
      tint: "blue",
      darkMode: "light",
      neutral: "neutral",
      radiusScale: "md",
      colorModel: "adaptive-v1",
    });
    expect(isThemeDefinition(base)).toBe(true);
    expect(
      isThemeDefinition({
        ...base,
        preset: { ...base.preset, colorModel: "adaptive-v9" },
      }),
    ).toBe(false);
    const collection = createThemesCollection(base.preset);
    const next = setThemePreset(collection, "theme-default", {
      tint: "red",
      colorModel: undefined,
    });
    expect(next.items["theme-default"]!.preset).toMatchObject({
      tint: "red",
      colorModel: "adaptive-v1",
    });
    const other = setThemePreset(createThemesCollection(), "theme-default", {
      colorModel: "adaptive-v1",
    } as never);
    expect("colorModel" in other.items["theme-default"]!.preset).toBe(false);
  });
});
