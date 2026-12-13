import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../document/graph";
import { buildCatalogLibrary } from "../document/library";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogEntry,
  type TokenEntry,
} from "../document/types";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "../runtime/compositionRoot";
import {
  catalogAuthoredVisual,
  catalogDerivedConditionalVisual,
  catalogLibraryVisual,
  catalogWithoutPaintMemo,
} from "../runtime/libraryVisual";
import { docCounters } from "../docCounters";
import { applyCatalogTransaction } from "../transactions/transaction";
import { installThemeMaps } from "../runtime/themeMaps";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "../../theme/themesCollection";

const PROJECT = "project:project:paint" as const;
const DEFINITION = "project:definition:paint" as const;
const COLOR = "lib:token:paint-color" as const;
const RADIUS = "lib:token:paint-radius" as const;
const PROJECT_COLOR = "project:token:paint-color" as const;
function fixture(
  value = "#123456",
  mode: "light" | "dark" = "light",
  project = false,
  themed = true,
) {
  const library = buildCatalogLibrary({
    contractVersion: LIBRARY_CONTRACT_VERSION,
    revision: value,
    bindingIds: ["rectangle"],
    actionOpCodes: [],
    triggerIds: [],
    capabilityIds: [],
    templates: [],
    tokens: [
      {
        id: COLOR,
        tokenType: "color",
        value,
        ...(themed ? { ref: "{color.base}" as const } : {}),
        source: "spec-token",
      },
      { id: RADIUS, tokenType: "number", value: 0, source: "spec-token" },
    ],
    definitions: [
      {
        id: "lib:definition:paint",
        name: "Rectangle",
        mode: "native",
        bindingId: "rectangle",
        accepts: { size: "string", active: "boolean" },
        defaults: {},
        visual: {
          color: { kind: "token", tokenId: COLOR },
          radius: { kind: "token", tokenId: RADIUS },
        },
        propVisualRules: {
          size: { L: { borderColor: { kind: "token", tokenId: COLOR } } },
        },
        conditionalRules: [
          {
            when: { active: true },
            visual: { fill: { kind: "token", tokenId: COLOR } },
          },
        ],
        stateRules: {},
      },
    ],
  });
  const entries: Record<string, CatalogEntry> = {
    [PROJECT]: {
      kind: "project",
      id: PROJECT,
      name: "Paint",
      pageIds: [],
      definitionIds: project ? [DEFINITION] : [],
      overrideIds: [],
      themeIds: [],
      tokenIds: project ? [PROJECT_COLOR] : [],
      stateVariableIds: [],
      interactionIds: [],
      assetIds: [],
    },
    ...(project
      ? {
          [DEFINITION]: {
            kind: "definition",
            id: DEFINITION,
            name: "Rectangle",
            mode: "native",
            bindingId: "rectangle",
            accepts: {},
            defaults: {},
            visual: { color: { kind: "token", tokenId: PROJECT_COLOR } },
            stateRules: {},
          },
          [PROJECT_COLOR]: {
            kind: "token",
            id: PROJECT_COLOR,
            name: "Color",
            tokenType: "color",
            value,
            source: "user-defined",
          },
        }
      : {}),
  };
  const doc: CatalogDocument = {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: PROJECT,
    rootId: PROJECT,
    entries,
  };
  let graph = new CatalogGraph(doc, library);
  const runtime = {
    get graph() {
      return graph;
    },
  };
  const records = new Map<string, CatalogConsumerNode>();
  const root = {
    runtime,
    colorMode: mode,
    typeOf: () => "Rectangle",
    domInputs: { get: (id: string) => records.get(id) },
  } as unknown as CatalogCompositionRoot;
  const record = (i: number, ownColor = "#abcdef") => {
    const out = {
      id: `record:${i}`,
      sourceId: `project:node:${i}`,
      definitionId: project ? DEFINITION : "lib:definition:paint",
      parentId: "catalog:root",
      children: [],
      props: { size: "L", active: true },
      visual: { color: ownColor },
      layout: {},
      sizing: {},
      instancePath: [],
    } as unknown as CatalogConsumerNode;
    records.set(out.id, out);
    return out;
  };
  return {
    root,
    get graph() {
      return graph;
    },
    replaceGraph(next: CatalogGraph) {
      graph = next;
    },
    record,
  };
}
function snapshot(hex: string) {
  const result = resolveThemeSnapshot(
    createThemeDefinition("paint", "Paint", DEFAULT_THEME_PRESET, {}),
    {
      baseTypographySeed: {
        fontFamily: "Pretendard",
        fontSize: 16,
        lineHeight: 1.5,
      },
    },
  );
  return {
    ...result,
    colors: {
      light: { ...result.colors.light, base: hex },
      dark: { ...result.colors.dark, base: "#111122" },
    },
  };
}
afterEach(() => installThemeMaps(null));

describe("ADR-344 root 내 library visual scalar 재사용", () => {
  it("파생 값이 정의의 paint prop을 바꾸는 경우에만 시각 차이를 해석한다", () => {
    const f = fixture("#123456", "light", false, false);
    const base = f.record(0);
    vi.stubEnv("NODE_ENV", "development");
    try {
      const unrelated = {
        ...base,
        derivedProps: { fontWeight: 700, size: "L" },
      };
      const before = docCounters.libraryVisualCalls;
      expect(catalogDerivedConditionalVisual(f.root, unrelated)).toEqual({});
      expect(docCounters.libraryVisualCalls - before).toBe(0);

      const matching = {
        ...base,
        props: { size: "S", active: false },
        derivedProps: { size: "L", active: true },
      };
      const diff = catalogDerivedConditionalVisual(f.root, matching);
      expect(diff).toEqual({ borderColor: "#123456", fill: "#123456" });
      expect(diff).toEqual(
        catalogWithoutPaintMemo(() =>
          catalogDerivedConditionalVisual(f.root, matching),
        ),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("동일한 동기 visual 해석의 revision은 한 번 읽고 type은 memo 분류에만 조회한다", () => {
    const f = fixture();
    const revision = vi.spyOn(f.graph, "revision", "get");
    const type = vi.spyOn(f.root, "typeOf");
    try {
      for (let i = 0; i < 2; i++) {
        revision.mockClear();
        type.mockClear();
        const output = catalogLibraryVisual(f.root, f.record(i), true);
        expect(output.fill).toBe(output.color);
        expect(revision).toHaveBeenCalledTimes(1);
        expect(type).toHaveBeenCalledTimes(1);
      }
    } finally {
      revision.mockRestore();
      type.mockRestore();
    }
  });

  it("readonly visual source와 규칙 항목은 600 record에서 각각 한 번만 열거한다", () => {
    const f = fixture();
    const definition = f.graph.getDefinition("lib:definition:paint")!;
    if (
      !("propVisualRules" in definition) ||
      !("conditionalRules" in definition)
    )
      throw Error("Missing library rules");
    const sources = new Map<object, string>([
      [definition.visual, "base"],
      [definition.propVisualRules!, "propRules"],
      [definition.propVisualRules!.size!.L!, "large"],
      [definition.conditionalRules![0]!.when!, "condition"],
      [definition.conditionalRules![0]!.visual!, "active"],
    ]);
    const reads: Record<string, number> = {};
    const original = Object.entries;
    const entries = vi.spyOn(Object, "entries").mockImplementation((source) => {
      const name = sources.get(source);
      if (name) reads[name] = (reads[name] ?? 0) + 1;
      return original(source);
    });
    try {
      for (let i = 0; i < 600; i++) {
        const output = catalogLibraryVisual(f.root, f.record(i), true);
        expect(output.fill).toBe(output.color);
        expect(output.borderColor).toBe(output.color);
      }
      expect(reads).toEqual({
        base: 1,
        propRules: 1,
        large: 1,
        condition: 1,
        active: 1,
      });
    } finally {
      entries.mockRestore();
    }
  });

  it("같은 source를 공유해도 record의 prop·조건부 규칙 선택은 매번 평가한다", () => {
    const f = fixture();
    const a = f.record(0);
    const b = { ...f.record(1), props: { size: "S", active: false } };
    for (const record of [a, b, a, b]) {
      const output = catalogLibraryVisual(f.root, record, true);
      expect(output).toEqual(
        catalogWithoutPaintMemo(() =>
          catalogLibraryVisual(f.root, record, true),
        ),
      );
      expect(output.borderColor).toBe(
        record.props.size === "L" ? output.color : undefined,
      );
      expect(output.fill).toBe(
        record.props.active === true ? output.color : undefined,
      );
    }
  });

  it("한 libraryVisual 해석은 검증한 graph를 기본·prop·조건부 token에 공유한다", () => {
    const f = fixture();
    const graph = vi.spyOn(f.root.runtime, "graph", "get");
    try {
      for (let i = 0; i < 2; i++) {
        graph.mockClear();
        const output = catalogLibraryVisual(f.root, f.record(i), true);
        expect(output.color).toBe(output.borderColor);
        expect(output.color).toBe(output.fill);
        // The synchronous record memo and visual pass share the graph read.
        expect(graph).toHaveBeenCalledTimes(1);
      }
    } finally {
      graph.mockRestore();
    }
  });

  it("600 record의 기본·prop·조건부 토큰 조회는 각 token 한 번이며 record 객체는 독립이다", () => {
    const f = fixture();
    const lookup = vi.spyOn(f.graph, "getToken");
    const definition = vi.spyOn(f.graph, "getDefinition");
    const outputs = Array.from({ length: 600 }, (_, i) =>
      catalogLibraryVisual(f.root, f.record(i), true),
    );
    expect(outputs).toHaveLength(600);
    expect(outputs[0]).toEqual(outputs[599]);
    expect(outputs[0]).not.toBe(outputs[599]);
    expect(Object.isFrozen(outputs[0])).toBe(true);
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(definition).toHaveBeenCalledTimes(1);
    expect(lookup.mock.calls.map(([id]) => id).sort()).toEqual(
      [COLOR, RADIUS].sort(),
    );
  });

  it("memo를 끈 독립 oracle은 같은 값을 실제로 다시 해석한다", () => {
    const f = fixture();
    const a = f.record(0),
      b = f.record(1);
    const memo = catalogLibraryVisual(f.root, a, true);
    const lookup = vi.spyOn(f.graph, "getToken");
    expect(
      catalogWithoutPaintMemo(() => catalogLibraryVisual(f.root, b, true)),
    ).toEqual(memo);
    expect(lookup.mock.calls.filter(([id]) => id === COLOR)).toHaveLength(3);
    expect(lookup.mock.calls.filter(([id]) => id === RADIUS)).toHaveLength(1);
  });

  it("한 graph의 token 수정·inverse는 유지한 record에서도 현재 revision을 읽는다", () => {
    const f = fixture("#123456", "light", true);
    const record = f.record(0);
    const original = catalogLibraryVisual(f.root, record);
    const token = f.graph.getEntry(PROJECT_COLOR) as TokenEntry;
    const result = applyCatalogTransaction(f.graph, {
      projectId: PROJECT,
      expectedRevision: f.graph.revision,
      history: { kind: "record", label: "Color" },
      ops: [{ kind: "put", entry: { ...token, value: "#44556680" } }],
    });
    expect(catalogLibraryVisual(f.root, record).color).toBe("#44556680");
    applyCatalogTransaction(f.graph, {
      projectId: PROJECT,
      expectedRevision: f.graph.revision,
      history: { kind: "record", label: "Undo" },
      ops: result.inverse,
    });
    expect(catalogLibraryVisual(f.root, record)).toEqual(original);
  });

  it("같은 graph·revision에 theme 설치·재설치·해제하면 유지한 record도 새 값을 읽는다", () => {
    const f = fixture();
    const record = f.record(0);
    const theme = snapshot("#112233");
    installThemeMaps(theme);
    expect(catalogLibraryVisual(f.root, record).color).toBe("#112233");
    theme.colors.light.base = "#aabbcc";
    installThemeMaps(theme);
    expect(catalogLibraryVisual(f.root, record).color).toBe("#aabbcc");
    expect(catalogLibraryVisual(f.root, f.record(1)).color).toBe("#aabbcc");
    installThemeMaps(null);
    expect(catalogLibraryVisual(f.root, record)).toEqual(
      catalogWithoutPaintMemo(() => catalogLibraryVisual(f.root, record)),
    );
  });

  it("서로 다른 root·mode·같은 revision의 graph/library를 섞지 않는다", () => {
    installThemeMaps(snapshot("#112233"));
    const light = fixture(),
      dark = fixture("#998877", "dark");
    expect(catalogLibraryVisual(light.root, light.record(0)).color).toBe(
      "#112233",
    );
    expect(catalogLibraryVisual(dark.root, dark.record(0)).color).toBe(
      "#111122",
    );
    const same = fixture("#223344", "light", false, false);
    const kept = same.record(0);
    expect(catalogLibraryVisual(same.root, kept).color).toBe("#223344");
    const replacement = fixture("#998877", "light", false, false);
    same.replaceGraph(replacement.graph);
    expect(same.graph.revision).toBe(0);
    expect(catalogLibraryVisual(same.root, kept).color).toBe("#998877");
  });

  it("각 record의 authored 차이는 token scalar 공유와 독립이다", () => {
    const f = fixture();
    const a = f.record(0, "#abcdef"),
      b = f.record(1, "#fedcba");
    expect(catalogAuthoredVisual(f.root, a).color).toBe("#abcdef");
    expect(catalogAuthoredVisual(f.root, b).color).toBe("#fedcba");
    expect(
      catalogWithoutPaintMemo(() => catalogAuthoredVisual(f.root, a)),
    ).toEqual(catalogAuthoredVisual(f.root, a));
    expect(
      catalogWithoutPaintMemo(() => catalogAuthoredVisual(f.root, b)),
    ).toEqual(catalogAuthoredVisual(f.root, b));
  });
});
