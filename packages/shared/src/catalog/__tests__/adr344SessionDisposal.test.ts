// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { buildCodeCatalogLibrary } from "../document/codeCatalogLibrary";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogLibrary,
  type ThemePreset,
} from "../document/types";
import { CatalogPreviewSession } from "../runtime/catalogPreviewSession";
import { NullLayoutEngine } from "../runtime/nullLayoutEngine";
import { catalogThemeState } from "../runtime/theme";
import { loadThemeLadders, themeLadderModule } from "../runtime/themeLadders";

let library: CatalogLibrary;
const opened: CatalogPreviewSession[] = [];
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
});
afterEach(() => {
  opened.splice(0).forEach((session) => session.dispose());
  vi.unstubAllGlobals();
});

function documentFor(
  name: string,
  preset: Partial<ThemePreset>,
): CatalogDocument {
  const project = `project:project:${name}` as const;
  const theme = `project:theme:${name}` as const;
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: project,
    rootId: project,
    entries: {
      [project]: {
        kind: "project",
        id: project,
        name,
        pageIds: ["project:page:home"],
        definitionIds: [],
        overrideIds: [],
        themeIds: [theme],
        activeThemeId: theme,
        tokenIds: [],
        stateVariableIds: [],
        interactionIds: [],
        assetIds: [],
      },
      "project:page:home": {
        kind: "page",
        id: "project:page:home",
        name: "Home",
        route: "/",
        children: ["project:node:body"],
      },
      "project:node:body": {
        kind: "node",
        id: "project:node:body",
        definitionId: "lib:definition:type-body",
        children: [],
        props: {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      },
      [theme]: {
        kind: "theme",
        id: theme,
        name,
        tokenIds: [],
        preset: {
          tint: "blue",
          neutral: "neutral",
          radius: "md",
          darkMode: "light",
          colorModel: "adaptive-v1",
          ...preset,
        },
      },
    },
  };
}

function open(document: CatalogDocument, applied: string[]) {
  const session = new CatalogPreviewSession(library, {
    requestSnapshot: () => {},
    engine: () => new NullLayoutEngine(),
    viewport: { width: 1000, height: 800 },
    theme: catalogThemeState,
    applyTheme: (theme) => {
      applied.push(`${theme.snapshot().themeId}/${theme.colorMode}`);
    },
  });
  opened.push(session);
  session.receive({
    type: "CATALOG_SNAPSHOT",
    version: 1,
    projectId: document.projectId,
    revision: document.revision,
    document,
  });
  return session;
}

describe("ADR-344 G4 — 종료된 Publish 세션의 테마 구독", () => {
  it("지연 사다리 로드 완료는 이미 교체된 세션을 다시 적용하지 않는다", async () => {
    expect(themeLadderModule()).toBeUndefined();
    const applied: string[] = [];
    const old = open(
      documentFor("old", { tint: "yellow", neutral: "mist" }),
      applied,
    );
    open(documentFor("current", {}), applied);
    old.dispose();
    const before = [...applied];
    await loadThemeLadders();
    await Promise.resolve();
    expect(applied).toEqual(before);
    expect(applied.at(-1)).toBe("project:theme:current/light");
  });

  it("system 세션을 fixed-light로 교체한 뒤 OS 변경이 이전 테마를 복원하지 않는다", () => {
    let dark = false;
    const listeners = new Set<() => void>();
    const query = {
      get matches() {
        return dark;
      },
      addEventListener: (_name: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_name: string, listener: () => void) =>
        listeners.delete(listener),
    };
    vi.stubGlobal("matchMedia", () => query);
    const applied: string[] = [];
    const old = open(
      documentFor("old", {
        tint: "yellow",
        neutral: "mist",
        darkMode: "system",
      }),
      applied,
    );
    open(documentFor("current", {}), applied);
    old.dispose();
    old.dispose();
    const before = [...applied];
    dark = true;
    listeners.forEach((listener) => listener());
    expect(applied).toEqual(before);
    expect(listeners.size).toBe(1);
    expect(applied.at(-1)).toBe("project:theme:current/light");
  });
});
