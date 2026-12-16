/**
 * ADR-345 Phase 2 (2d) — 테마의 `designSystem` 칸. 검증은 모양만 본다 (비지 않은 글자 · 기본 id 는
 * 쓰지 않는다 — 부재가 기본). 모르는 id · 준비되지 않은 한 벌은 명령이 거절한다 (Preview 는 한 벌을 받기
 * 전에 문서를 검증하고 Publish 는 한 벌을 받지 않으므로 문서 검증이 거절하면 안 된다). 읽는 쪽은 모르는
 * id 를 기본 한 벌로 그리고 그 id 를 표시한다 — 단언하지 않는다.
 */
import { describe, expect, it } from "vitest";
import { createTheme, duplicateTheme, updateTheme } from "../commands/project";
import {
  allocator,
  code,
  graphOf,
  library,
  node,
  PROJECT,
  run,
} from "../commands/__tests__/fixture";
import { CatalogGraph } from "../document/graph";
import { validateCatalogEntry } from "../document/validation";
import { createG1Fixture } from "../document/fixture";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type EntryId,
  type ProjectEntry,
  type ThemeEntry,
} from "../document/types";
import {
  catalogDocumentDesignSystem,
  catalogThemeDefinition,
  catalogThemeDesignSystem,
  catalogThemeState,
} from "../runtime/theme";
import {
  markDesignSystemPrepared,
  markDesignSystemRefused,
  registerHydratedDesignSystem,
} from "../designSystem/registry";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import type { ActiveDesignSystem } from "../designSystem/types";
import { isThemeDefinition } from "../../theme/themesCollection";

const PRESET = {
  tint: "blue",
  neutral: "neutral",
  radius: "md",
  darkMode: "light",
} as const;
const theme = (id: string, designSystem?: unknown): ThemeEntry => ({
  kind: "theme",
  id: `project:theme:${id}` as EntryId<"theme">,
  name: id,
  tokenIds: [],
  preset: {
    ...PRESET,
    ...(designSystem !== undefined && { designSystem: designSystem as never }),
  },
});
const set = (id: string): ActiveDesignSystem => ({
  ...SPECTRUM2_DESIGN_SYSTEM,
  id,
  revision: 0,
});
const graph = () => graphOf([node("a", "lib:definition:section")], ["a"]);
/** A stored document whose active theme is `entry` (load — no command check). */
const loaded = (entry: ThemeEntry) => {
  const document = graph().exportDocument();
  const project = document.entries[PROJECT] as ProjectEntry;
  return new CatalogGraph(
    {
      ...document,
      entries: {
        ...document.entries,
        [entry.id]: entry,
        [PROJECT]: {
          ...project,
          themeIds: [entry.id],
          activeThemeId: entry.id,
        },
      },
    },
    library(),
  );
};
const themeOf = (g: ReturnType<typeof graph>, id: string) =>
  g.getEntry(id as EntryId<"theme">) as ThemeEntry;

const ready = set("adr345-2d-ready");
const waiting = set("adr345-2d-waiting");
const refused = set("adr345-2d-refused");
registerHydratedDesignSystem(ready);
registerHydratedDesignSystem(waiting);
registerHydratedDesignSystem(refused);
markDesignSystemPrepared(ready);
markDesignSystemRefused(refused);

describe("ADR-345 2d — 검증 (모양만)", () => {
  it("비지 않은 글자를 받고 — 모르는 id 도 문서로는 받는다", () => {
    expect(() => validateCatalogEntry(theme("a"))).not.toThrow();
    expect(() =>
      validateCatalogEntry(theme("a", "adr345-2d-ready")),
    ).not.toThrow();
    expect(() =>
      validateCatalogEntry(theme("a", "not-registered-here")),
    ).not.toThrow();
  });

  it("빈 글자 · 글자가 아닌 값 · 기본 id (부재가 기본) 는 거절한다", () => {
    for (const bad of ["", null, 1, true, {}, "spectrum2"])
      expect(code(() => validateCatalogEntry(theme("a", bad)))).toBe(
        "INVALID_THEME_PRESET",
      );
  });
});

describe("ADR-345 2d — 명령", () => {
  it("updateTheme 은 준비된 한 벌을 쓰고, 기본 id · null 은 칸을 지운다", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("t"), activate: true }));
    const id = theme("t").id;
    run(g, updateTheme({ id, preset: { designSystem: ready.id } }));
    expect(themeOf(g, id).preset.designSystem).toBe(ready.id);
    // 다른 칸의 수정은 한 벌을 남긴다.
    run(g, updateTheme({ id, preset: { tint: "red" } }));
    expect(themeOf(g, id).preset.designSystem).toBe(ready.id);
    run(g, updateTheme({ id, preset: { designSystem: "spectrum2" } }));
    expect("designSystem" in themeOf(g, id).preset).toBe(false);
    run(g, updateTheme({ id, preset: { designSystem: ready.id } }));
    run(g, updateTheme({ id, preset: { designSystem: null } }));
    expect("designSystem" in themeOf(g, id).preset).toBe(false);
  });

  it("모르는 id · 준비되지 않은 한 벌 · 판정에 걸린 한 벌은 거절한다 (문서는 그대로)", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("t"), activate: true }));
    const id = theme("t").id;
    const patch = (designSystem: string) =>
      code(() => run(g, updateTheme({ id, preset: { designSystem } })));
    expect(patch("nowhere")).toBe("UNKNOWN_DESIGN_SYSTEM");
    expect(patch(waiting.id)).toBe("DESIGN_SYSTEM_NOT_PREPARED");
    expect(patch(refused.id)).toBe("DESIGN_SYSTEM_NOT_PREPARED");
    expect("designSystem" in themeOf(g, id).preset).toBe(false);
  });

  it("createTheme 도 같은 확인을 거치고, 기본 id 는 쓰지 않는다; 복제는 한 벌을 옮긴다", () => {
    const g = graph();
    expect(
      code(() => run(g, createTheme({ theme: theme("x", "nowhere") }))),
    ).toBe("UNKNOWN_DESIGN_SYSTEM");
    run(g, createTheme({ theme: theme("d", "spectrum2") }));
    expect("designSystem" in themeOf(g, theme("d").id).preset).toBe(false);
    run(g, createTheme({ theme: theme("r", ready.id), activate: true }));
    run(
      g,
      duplicateTheme({ id: theme("r").id, name: "R2", newId: allocator() }),
    );
    const copy = (g.getEntry(PROJECT) as ProjectEntry).themeIds.at(-1)!;
    expect(themeOf(g, copy).preset.designSystem).toBe(ready.id);
  });
});

describe("ADR-345 2d — 복제는 칸을 그대로 옮긴다", () => {
  it("이 문서에 없는 한 벌을 가리키는 테마도 복제된다 (고르는 것이 아니다)", () => {
    const g = loaded(theme("t", "nowhere"));
    run(
      g,
      duplicateTheme({ id: theme("t").id, name: "T2", newId: allocator() }),
    );
    const copy = (g.getEntry(PROJECT) as ProjectEntry).themeIds.at(-1)!;
    expect(copy).not.toBe(theme("t").id);
    expect(themeOf(g, copy).preset.designSystem).toBe("nowhere");
  });
});

describe("ADR-345 2d — 읽기", () => {
  it("칸이 없으면 기본 한 벌, 준비된 한 벌의 id 면 그 한 벌", () => {
    const g = graph();
    expect(catalogThemeDesignSystem(g)).toBe(SPECTRUM2_DESIGN_SYSTEM);
    run(g, createTheme({ theme: theme("t", ready.id), activate: true }));
    expect(catalogThemeDesignSystem(g)).toBe(ready);
    // 옛 모양 (Themes 패널 · resolver 입력) 도 칸을 옮긴다 — 테마 key 가 바뀐다.
    const definition = catalogThemeDefinition(g, themeOf(g, theme("t").id));
    expect(definition.preset.designSystem).toBe(ready.id);
    expect(isThemeDefinition(definition)).toBe(true);
  });

  it("모르는 id · 판정에 걸린 한 벌은 기본 한 벌로 그리고 그 id 를 표시한다 (대기 아님)", () => {
    for (const named of ["nowhere", refused.id]) {
      const g = loaded(theme("t", named));
      expect(catalogThemeDesignSystem(g)).toBe(SPECTRUM2_DESIGN_SYSTEM);
      const state = catalogThemeState(g);
      expect(state.designSystem).toBe(SPECTRUM2_DESIGN_SYSTEM);
      expect(state.designSystemPending).toBeUndefined();
      expect(state.designSystemMissing).toBe(named);
      expect(state.key).toContain(`design-system-missing:${named}`);
    }
  });

  it("등록됐지만 준비 중인 한 벌은 대기다", () => {
    const g = loaded(theme("t", waiting.id));
    const state = catalogThemeState(g);
    expect(state.designSystemPending).toBe(waiting);
    expect(state.designSystemMissing).toBeUndefined();
  });

  it("저장된 문서의 한 벌도 같은 규칙 (모르는 id = 기본)", () => {
    const g = graph();
    run(g, createTheme({ theme: theme("t", ready.id), activate: true }));
    expect(catalogDocumentDesignSystem(g.exportDocument())).toBe(ready);
    expect(
      catalogDocumentDesignSystem(
        loaded(theme("t", "nowhere")).exportDocument(),
      ),
    ).toBe(SPECTRUM2_DESIGN_SYSTEM);
  });
});

describe("ADR-345 4a — contract 105", () => {
  it("104 문서는 변환 없이 거절된다", () => {
    expect(LIBRARY_CONTRACT_VERSION).toBeGreaterThanOrEqual(105);
    const { document } = createG1Fixture();
    let failure: unknown;
    try {
      new CatalogGraph(
        {
          ...document,
          libraryContractVersion: 104,
        } as unknown as CatalogDocument,
        library(),
      );
    } catch (error) {
      failure = error;
    }
    expect((failure as { code?: string })?.code).toBe(
      "UNSUPPORTED_LIBRARY_CONTRACT",
    );
  });
});
