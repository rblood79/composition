/**
 * ADR-353 G1 (검증의 수용 · 거절) · G5 Phase 1 (복구 (가)) — a file opened with its scope is accepted
 * or refused exactly as the whole library accepts or refuses it, and a scoped attempt that fails
 * before the first screen is made again with the whole library, by its own key.
 *
 * Failures are injected at each step (the dependency table · the library · the declared origins ·
 * the validation). With the fallback off the injected failure is what comes out.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildDesignSystemLibrary,
  libraryScope,
  prepareDesignSystemLibrary,
} from "../../designSystem/library";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../designSystem/spectrum2";
import { CatalogGraph } from "../../document/graph";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogLibrary,
} from "../../document/types";
import { buildDependencyTable } from "../buildDependencyTable";
import {
  missingOpenedOrigins,
  scopeTypeNames,
  type CatalogDependencyTable,
} from "../dependencyTable";
import type { CatalogLibraryScope } from "../libraryScope";
import { requiredSetOf } from "../requiredSet";
import {
  loadWithScope,
  ScopedLoadSupersededError,
  type ScopedLoadRecovery,
  type ScopedLoadSteps,
} from "../scopedLoad";

const PROJECT = "project:project:scope";
const BODY = "project:node:body";

/** A project with one page whose body holds `nodes`, plus `entries` (rules · definitions …). */
function documentOf(
  nodes: Record<string, unknown>[] = [],
  entries: Record<string, unknown>[] = [],
): CatalogDocument {
  const ids = (kind: string) =>
    entries.filter((entry) => entry.kind === kind).map((entry) => entry.id);
  const all = [
    {
      kind: "project",
      id: PROJECT,
      name: "Scope",
      pageIds: ["project:page:home"],
      definitionIds: ids("definition"),
      overrideIds: [],
      themeIds: [],
      tokenIds: [],
      stateVariableIds: [],
      interactionIds: ids("interaction"),
      assetIds: [],
    },
    {
      kind: "page",
      id: "project:page:home",
      route: "/",
      name: "Home",
      children: [BODY],
    },
    {
      kind: "node",
      id: BODY,
      definitionId: "lib:definition:type-body",
      children: nodes
        .filter((node) => !node.parent)
        .map((node) => node.id as string),
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    },
    ...nodes.map(({ parent: _parent, ...node }) => ({
      kind: "node",
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...node,
    })),
    ...entries,
  ];
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: PROJECT,
    rootId: PROJECT,
    entries: Object.fromEntries(
      (all as { id: string }[]).map((entry) => [entry.id, entry]),
    ),
  } as unknown as CatalogDocument;
}

const node = (id: string, definitionId: string, more: object = {}) => ({
  id: `project:node:${id}`,
  definitionId,
  ...more,
});

let whole: CatalogLibrary;
let table: CatalogDependencyTable;

beforeAll(async () => {
  whole = await prepareDesignSystemLibrary();
  table = buildDependencyTable(whole);
}, 120_000);

/** What a load came to: the exported document, or the reason it was refused. */
type Outcome = { accepted: unknown } | { refused: string };
/** The refusal as the user is told it: the validation code and where. */
const reasonOf = (error: unknown) => {
  const { code, message } = error as { code?: string; message: string };
  return code ? `${code}:${message}` : message;
};
const outcomeOf = (run: () => CatalogGraph): Outcome => {
  try {
    return { accepted: run().exportDocument() };
  } catch (error) {
    return { refused: reasonOf(error) };
  }
};

function steps(
  over: Partial<ScopedLoadSteps<CatalogDocument, CatalogGraph>> = {},
): ScopedLoadSteps<CatalogDocument, CatalogGraph> {
  return {
    scopeOf: (document) => requiredSetOf(document, table).scope,
    prepare: (scope) =>
      prepareDesignSystemLibrary(SPECTRUM2_DESIGN_SYSTEM, scope),
    checkDeclaredOrigins: (library, scope) => {
      const missing = missingOpenedOrigins(
        table,
        scopeTypeNames(table, scope),
        library,
      );
      if (missing.length)
        throw new Error(
          `OPENED_ORIGIN_MISSING:${missing.map((item) => item.id).join()}`,
        );
    },
    validate: (document, library) => new CatalogGraph(document, library),
    recover: false,
    ...over,
  };
}

/** Open `document` scoped (no fallback) and with the whole library: the two outcomes. */
async function both(document: CatalogDocument) {
  let scoped: Outcome;
  let library: CatalogLibrary | undefined;
  try {
    const result = await loadWithScope(document, steps());
    library = result.library;
    scoped = { accepted: result.loaded.exportDocument() };
  } catch (error) {
    scoped = { refused: reasonOf(error) };
  }
  return {
    scoped,
    whole: outcomeOf(() => new CatalogGraph(document, whole)),
    library,
  };
}

const TEXT = "lib:definition:text";
const BUTTON = "lib:definition:type-Button";
const token = (tokenId: string) => ({
  kind: "set",
  value: { kind: "token", tokenId },
});

describe("ADR-353 G1 — 범위로 열어도 수용 · 거절은 전체 library 와 같다", () => {
  it("글자만 있는 문서: 범위 library 로 받아들이고 문서가 같다", async () => {
    const document = documentOf([
      node("t", TEXT, { props: { children: { kind: "set", value: "hi" } } }),
    ]);
    const { scoped, whole: full, library } = await both(document);
    expect(scoped).toEqual(full);
    expect("accepted" in scoped).toBe(true);
    const scope = libraryScope(library!)!;
    expect(scope.definitions.has(TEXT as never)).toBe(true);
    expect(scope.definitions.has(BUTTON as never)).toBe(false);
    expect(library!.definitions.size).toBeLessThan(whole.definitions.size / 4);
  });

  it("쓰지 않는 type 이 만든 token 을 직접 가리켜도 받아들인다 (token 목록은 전체)", async () => {
    // (`radius_md` 는 rule 을 가진 정의들이 만든다 — frame 하나의 범위에는 그 정의가 없다)
    const document = documentOf([
      node("f", "lib:definition:type-frame", {
        visual: { radius: token("lib:token:radius_md_light") },
      }),
    ]);
    const { scoped, whole: full, library } = await both(document);
    expect(scoped).toEqual(full);
    expect("accepted" in scoped).toBe(true);
    expect(libraryScope(library!)!.definitions.has(BUTTON as never)).toBe(
      false,
    );
  });

  it("없는 token 은 같은 사유로 거절한다", async () => {
    const document = documentOf([
      node("f", "lib:definition:type-frame", {
        visual: { radius: token("lib:token:nope_light") },
      }),
    ]);
    const { scoped, whole: full } = await both(document);
    expect(scoped).toEqual(full);
    expect((scoped as { refused: string }).refused).toMatch(/DANGLING_TOKEN/);
  });

  it("쓰지 않는 type 의 When 도 받아들이고, 없는 When 은 같은 사유로 거절한다", async () => {
    const rule = (trigger: string) => ({
      kind: "interaction",
      id: "project:interaction:r",
      ownerId: "project:node:t",
      trigger,
      actions: [{ opcode: "navigate", pageId: "project:page:home" }],
    });
    // (a Text holds no press: the trigger is only in the whole vocabulary — the Button is not in the scope)
    const known = [...whole.execution.triggerIds].find((id) =>
      /press/i.test(id),
    )!;
    const accepted = await both(documentOf([node("t", TEXT)], [rule(known)]));
    expect(accepted.scoped).toEqual(accepted.whole);
    expect("accepted" in accepted.scoped).toBe(true);
    const refused = await both(
      documentOf([node("t", TEXT)], [rule("no-such-trigger")]),
    );
    expect(refused.scoped).toEqual(refused.whole);
    expect((refused.scoped as { refused: string }).refused).toMatch(
      /UNKNOWN_TRIGGER_ID/,
    );
  });

  it("없는 정의를 가리키는 문서는 같은 사유로 거절한다 (범위는 모르는 id 를 버린다)", async () => {
    const { scoped, whole: full } = await both(
      documentOf([node("x", "lib:definition:type-NoSuch")]),
    );
    expect(scoped).toEqual(full);
    expect("refused" in scoped).toBe(true);
  });

  it("문서가 아닌 값에서도 범위 계산은 던지지 않는다 — 거절은 검증이 한다", () => {
    for (const value of [
      null,
      1,
      "x",
      [],
      {},
      { entries: null },
      { entries: [1] },
      { entries: { a: null, b: 3 } },
    ])
      expect(() => requiredSetOf(value, table)).not.toThrow();
    // (a binding id is any text of the file — a name every object has names no definition)
    for (const bindingId of [
      "constructor",
      "toString",
      "__proto__",
      "hasOwnProperty",
    ]) {
      const required = requiredSetOf(
        {
          entries: {
            d: { kind: "definition", id: "d", bindingId },
            n: { kind: "node", id: "n", definitionId: TEXT },
          },
        },
        table,
      );
      expect([...required.scope.definitions]).toEqual([TEXT]);
    }
  });
});

describe("ADR-353 G5 — 첫 화면 전의 실패는 전체 범위로 처음부터 다시 한다 (복구 (가))", () => {
  const document = () => documentOf([node("b", BUTTON), node("t", TEXT)]);
  const sameAsWhole = (result: {
    loaded: CatalogGraph;
    library: CatalogLibrary;
  }) => {
    // (the whole library by its own key — never the scoped attempt's)
    expect(result.library).toBe(whole);
    expect(libraryScope(result.library)).toBeUndefined();
    expect(result.loaded.exportDocument()).toEqual(
      new CatalogGraph(document(), whole).exportDocument(),
    );
  };
  const failing: [
    string,
    Partial<ScopedLoadSteps<CatalogDocument, CatalogGraph>>,
    RegExp,
  ][] = [
    [
      "scope",
      {
        scopeOf: () => {
          throw new Error("TABLE_BROKEN");
        },
      },
      /TABLE_BROKEN/,
    ],
    [
      "library",
      {
        prepare: (scope) =>
          scope
            ? Promise.reject(new Error("BUNDLE_REQUEST_FAILED"))
            : prepareDesignSystemLibrary(),
      },
      /BUNDLE_REQUEST_FAILED/,
    ],
    [
      "declared-origins",
      {
        checkDeclaredOrigins: () => {
          throw new Error("OPENED_ORIGIN_MISSING:x");
        },
      },
      /OPENED_ORIGIN_MISSING/,
    ],
    [
      "validation",
      {
        validate: (raw, library) => {
          if (libraryScope(library))
            throw new Error("SCOPED_VALIDATION_FAILED");
          return new CatalogGraph(raw, library);
        },
      },
      /SCOPED_VALIDATION_FAILED/,
    ],
  ];

  it.each(failing)(
    "%s 단계의 실패 — 복구를 켜면 전체 library 로 같은 결과, 끄면 그 실패가 드러난다",
    async (stage, over, message) => {
      const reported: ScopedLoadRecovery[] = [];
      const result = await loadWithScope(
        document(),
        steps({
          ...over,
          recover: true,
          report: (item) => reported.push(item),
        }),
      );
      sameAsWhole(result);
      expect(result.recovered?.stage).toBe(stage);
      expect(reported).toHaveLength(1);
      expect(String((reported[0]!.cause as Error).message)).toMatch(message);
      await expect(
        loadWithScope(document(), steps({ ...over, recover: false })),
      ).rejects.toThrow(message);
    },
  );

  it("의존 표의 한 항목이 빠져 범위가 닫히지 않으면 library 생성이 실패한다 — 복구하면 전체와 같다", async () => {
    // an origin (composite) the whole library accepts as a bare instance
    const origin = Object.entries(table.definitions).find(
      ([id, item]) =>
        !item.primitive &&
        item.root &&
        "accepted" in
          outcomeOf(() => new CatalogGraph(documentOf([node("o", id)]), whole)),
    )![0];
    const referencing = documentOf([node("o", origin)]);
    // (the table lost that origin's template root: its scope holds the definition without its tree)
    const { root: _root, ...rootless } = table.definitions[origin]!;
    const broken: CatalogDependencyTable = {
      ...table,
      definitions: { ...table.definitions, [origin]: rootless },
    };
    const withTable = (recover: boolean, reported: ScopedLoadRecovery[] = []) =>
      steps({
        scopeOf: (raw) => requiredSetOf(raw, broken).scope,
        recover,
        report: (item) => reported.push(item),
      });
    await expect(
      loadWithScope(referencing, withTable(false)),
    ).rejects.toMatchObject({ code: "DANGLING_TEMPLATE" });
    const reported: ScopedLoadRecovery[] = [];
    const result = await loadWithScope(referencing, withTable(true, reported));
    expect(reported.map((item) => item.stage)).toEqual(["library"]);
    expect(result.library).toBe(whole);
    expect(result.loaded.exportDocument()).toEqual(
      new CatalogGraph(referencing, whole).exportDocument(),
    );
    // the unbroken table opens the same file scoped, with no fallback
    const direct = await loadWithScope(referencing, steps());
    expect(direct.recovered).toBeUndefined();
    expect(libraryScope(direct.library)).toBeDefined();
    expect(direct.loaded.exportDocument()).toEqual(
      result.loaded.exportDocument(),
    );
  });

  it("전체 library 가 거절하는 파일은 복구 뒤에도 그 사유로 거절된다", async () => {
    const invalid = documentOf([
      node("f", "lib:definition:type-frame", {
        visual: { radius: token("lib:token:nope_light") },
      }),
    ]);
    const reported: ScopedLoadRecovery[] = [];
    await expect(
      loadWithScope(
        invalid,
        steps({ recover: true, report: (item) => reported.push(item) }),
      ),
    ).rejects.toMatchObject({ code: "DANGLING_TOKEN" });
    // (the scoped validation refused it, the whole library was asked once, and refused it too)
    expect(reported.map((item) => item.stage)).toEqual(["validation"]);
  });

  it("범위가 없으면 (전체) 실패는 한 번 그대로 나온다 — 다시 시도하지 않는다", async () => {
    const prepare = vi.fn(() => prepareDesignSystemLibrary());
    const validate = vi.fn((): CatalogGraph => {
      throw new Error("WHOLE_REFUSED");
    });
    await expect(
      loadWithScope(
        document(),
        steps({ scopeOf: () => undefined, prepare, validate, recover: true }),
      ),
    ).rejects.toThrow(/WHOLE_REFUSED/);
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(validate).toHaveBeenCalledTimes(1);
  });

  it("준비 캐시가 찬 뒤에도 전체 범위는 범위 library 를 다시 쓰지 않는다", async () => {
    const scope = requiredSetOf(document(), table).scope;
    const scoped = await prepareDesignSystemLibrary(
      SPECTRUM2_DESIGN_SYSTEM,
      scope,
    );
    expect(
      await prepareDesignSystemLibrary(SPECTRUM2_DESIGN_SYSTEM, scope),
    ).toBe(scoped);
    const again = await prepareDesignSystemLibrary();
    expect(again).toBe(whole);
    expect(again).not.toBe(scoped);
    expect(again.definitions.size).toBeGreaterThan(scoped.definitions.size);
    // a fresh whole build names what the prepared whole library names
    const fresh = await buildDesignSystemLibrary(SPECTRUM2_DESIGN_SYSTEM);
    expect([...fresh.definitions.keys()]).toEqual([
      ...whole.definitions.keys(),
    ]);
    expect(fresh.revision).toBe(whole.revision);
    // another scope is another library
    const other = requiredSetOf(documentOf([node("t", TEXT)]), table).scope;
    expect(other.key).not.toBe(scope.key);
    expect(
      await prepareDesignSystemLibrary(SPECTRUM2_DESIGN_SYSTEM, other),
    ).not.toBe(scoped);
  });

  it("밀려난 load 는 전체 범위 복구를 시작하지 않는다", async () => {
    const prepare = vi.fn((scope?: CatalogLibraryScope) =>
      scope
        ? Promise.reject(new Error("BUNDLE_REQUEST_FAILED"))
        : prepareDesignSystemLibrary(),
    );
    await expect(
      loadWithScope(
        document(),
        steps({ prepare, recover: true, stale: () => true }),
      ),
    ).rejects.toBeInstanceOf(ScopedLoadSupersededError);
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("필요한 선언 원본을 뺀 범위 — 복구를 끄면 검사가 실패하고, 켜면 전체 범위로 한 번 복구한다 (Gantt 의 새 작업 행)", async () => {
    const gantt = Object.entries(table.definitions).find(
      ([, item]) => item.name === "Gantt" && item.primitive,
    )![0];
    const referencing = documentOf([node("g", gantt)]);
    const full = outcomeOf(() => new CatalogGraph(referencing, whole));
    // with the declaration the scope holds the origin: nothing is missing
    const closed = requiredSetOf(referencing, table).scope;
    expect(
      missingOpenedOrigins(
        table,
        scopeTypeNames(table, closed),
        await prepareDesignSystemLibrary(SPECTRUM2_DESIGN_SYSTEM, closed),
      ),
    ).toEqual([]);
    // the scope closed without the declaration (the check still reads the real table)
    const undeclared = (
      recover: boolean,
      reported: ScopedLoadRecovery[] = [],
    ) =>
      steps({
        scopeOf: (raw) => requiredSetOf(raw, { ...table, opened: {} }).scope,
        recover,
        report: (item) => reported.push(item),
      });
    await expect(loadWithScope(referencing, undeclared(false))).rejects.toThrow(
      /OPENED_ORIGIN_MISSING/,
    );
    const reported: ScopedLoadRecovery[] = [];
    const outcome = await loadWithScope(
      referencing,
      undeclared(true, reported),
    ).then(
      (result) => {
        expect(result.library).toBe(whole);
        return { accepted: result.loaded.exportDocument() } as Outcome;
      },
      (error: Error) => ({ refused: reasonOf(error) }) as Outcome,
    );
    expect(reported.map((item) => item.stage)).toEqual(["declared-origins"]);
    expect(outcome).toEqual(full);
  });
});
