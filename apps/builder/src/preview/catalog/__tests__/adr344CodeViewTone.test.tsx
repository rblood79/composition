import { afterEach, describe, expect, it, vi } from "vitest";
import { createTheme } from "../../../../../../packages/shared/src/catalog/commands";
import {
  NEUTRAL_PRESETS,
  type ProjectEntry,
  type ThemeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { loadThemeLadders } from "../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { codeViewFileTree } from "../../../../../../packages/shared/src/codeView/files/tree";
import {
  catalogCodeViewFileBaseline,
  catalogCodeViewProjectApply,
  catalogCodeViewProjectSession,
} from "../../../builder/catalogRuntime/codeViewApply";
import { editorChanges, openAdr296 } from "./support/adr296Harness";

/**
 * ADR-344 m2 (기존 문서에서도 재현되는 버그) — Code 보기 `theme.css` 파서의 Tone 목록이 문서의 9종이 아니라
 * 5종이어서, Mist · Mauve · Olive · Taupe 테마가 하나라도 있으면 그 파일의 어떤 편집도 `outsideVocabulary`
 * 로 거절됐다. 목록은 문서 정본 `NEUTRAL_PRESETS` 에서 파생한다.
 */
afterEach(() => vi.restoreAllMocks());

const THEME = "src/theme.css";

describe("ADR-344 — Code 보기 theme.css 의 Tone 9종", () => {
  it.each(NEUTRAL_PRESETS)(
    "%s 테마의 블록 이름을 바꾸는 편집이 저장된다",
    async (neutral) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      // (비기본 Tone 은 생성 사다리 모듈을 요청한다 — 테스트가 끝나기 전에 로드를 마친다.)
      await loadThemeLadders();
      const h = await openAdr296();
      const id = h.workspace.newId("theme") as ThemeEntry["id"];
      h.run(
        createTheme({
          theme: {
            kind: "theme",
            id,
            name: "Brand",
            tokenIds: [],
            preset: { tint: "blue", neutral, radius: "md", darkMode: "light" },
          },
          activate: true,
        }),
      );
      const s = catalogCodeViewProjectSession(h.graph());
      for (const file of codeViewFileTree(h.graph()))
        catalogCodeViewFileBaseline(s, h.graph(), file.path);
      const before = s.baselines.get(THEME)!.result.code;
      expect(before).toContain(`--theme-neutral: ${neutral};`);
      const edited = before.replace('"Brand"', '"Renamed"');
      expect(edited).not.toBe(before);
      const result = catalogCodeViewProjectApply(h.workspace, s, [
        { path: THEME, edited, changes: editorChanges(before, edited) },
      ]);
      expect(result.rejected).toEqual([]);
      expect((h.graph().getEntry(id) as ThemeEntry).name).toBe("Renamed");
      expect((h.graph().getEntry(id) as ThemeEntry).preset.neutral).toBe(
        neutral,
      );
    },
  );
});

/**
 * ADR-344 G1 — Code 보기 `theme.css` 는 모델을 쓰지 않는다 (출력 무변경). 새 블록은 활성 테마의 모델을 잇고,
 * 모델이 있는 마지막 테마를 지우는 편집은 거절된다. 기존 프로젝트의 동작은 그대로다.
 */
describe("ADR-344 G1 — Code 보기 theme.css 와 colorModel", () => {
  async function open(models: (undefined | "adaptive-v1")[]) {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await loadThemeLadders();
    // 테마 목록을 직접 정한다 — 새 프로젝트의 Default 테마 없이 시작 (ADR-344 Phase 4)
    const h = await openAdr296({}, { olderProject: true });
    const ids = models.map((model, index) => {
      const id = h.workspace.newId("theme") as ThemeEntry["id"];
      h.run(
        createTheme({
          theme: {
            kind: "theme",
            id,
            name: `T${index}`,
            tokenIds: [],
            preset: {
              tint: "blue",
              neutral: "slate",
              radius: "md",
              darkMode: "light",
              ...(model ? { colorModel: model } : {}),
            },
          },
          activate: index === 0,
        }),
      );
      return id;
    });
    const s = catalogCodeViewProjectSession(h.graph());
    for (const file of codeViewFileTree(h.graph()))
      catalogCodeViewFileBaseline(s, h.graph(), file.path);
    return { h, ids, s, before: s.baselines.get(THEME)!.result.code };
  }
  const applyTheme = (
    h: Awaited<ReturnType<typeof open>>["h"],
    s: Awaited<ReturnType<typeof open>>["s"],
    before: string,
    edited: string,
  ) =>
    catalogCodeViewProjectApply(h.workspace, s, [
      { path: THEME, edited, changes: editorChanges(before, edited) },
    ]);
  const themes = (h: Awaited<ReturnType<typeof open>>["h"]) =>
    (h.graph().getEntry(h.graph().projectId) as ProjectEntry).themeIds.map(
      (id) => h.graph().getEntry(id) as ThemeEntry,
    );

  it("출력에 모델이 나오지 않고, 이름·프리셋 편집 뒤에도 모델이 남는다", async () => {
    const { h, ids, s, before } = await open(["adaptive-v1"]);
    expect(before).not.toContain("adaptive");
    const edited = before
      .replace('"T0"', '"Brand"')
      .replace("--theme-tint: blue;", "--theme-tint: red;");
    const result = applyTheme(h, s, before, edited);
    expect(result.rejected).toEqual([]);
    const theme = h.graph().getEntry(ids[0]!) as ThemeEntry;
    expect(theme.name).toBe("Brand");
    expect(theme.preset).toMatchObject({
      tint: "red",
      colorModel: "adaptive-v1",
    });
  });

  it("새 블록은 활성 테마의 모델을 잇는다 (기존 테마가 활성이면 필드가 없다)", async () => {
    for (const model of ["adaptive-v1", undefined] as const) {
      const { h, s, before } = await open([model]);
      const block = before.slice(before.indexOf('[data-theme="T0"]'));
      const edited = `${before}\n\n${block.replace('"T0"', '"Added"')}`;
      expect(applyTheme(h, s, before, edited).rejected).toEqual([]);
      const added = themes(h).find((t) => t.name === "Added")!;
      expect(added).toBeDefined();
      expect(added.preset.colorModel).toBe(model);
      expect("colorModel" in added.preset).toBe(model !== undefined);
    }
  });

  it("모델이 있는 마지막 테마를 지우는 편집은 거절되고 문서는 그대로다", async () => {
    const { h, s, before } = await open(["adaptive-v1"]);
    const revision = h.graph().revision;
    const result = applyTheme(h, s, before, "");
    expect(result.rejected.map((r) => r.reason)).toEqual(["commandRefused"]);
    // (거절 사유 코드 LAST_ADAPTIVE_THEME 은 명령 계층 테스트가 고정한다 — 여기서는 편집이 막히는 것을 본다.)
    expect(h.graph().revision).toBe(revision);
    expect(themes(h)).toHaveLength(1);
  });

  it("테마가 둘이면 하나는 지울 수 있다 · 기존 프로젝트는 모두 지우면 0개 (가상 테마)", async () => {
    const two = await open(["adaptive-v1", "adaptive-v1"]);
    const keep = two.before.slice(0, two.before.indexOf('[data-theme="T1"]'));
    expect(
      applyTheme(two.h, two.s, two.before, keep.trimEnd() + "\n").rejected,
    ).toEqual([]);
    expect(themes(two.h).map((t) => t.name)).toEqual(["T0"]);
    const legacy = await open([undefined]);
    expect(applyTheme(legacy.h, legacy.s, legacy.before, "").rejected).toEqual(
      [],
    );
    expect(themes(legacy.h)).toHaveLength(0);
  });
});
