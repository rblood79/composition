/**
 * ADR-353 G1 — a scoped library holds exactly what the whole library holds for its scope, and is
 * validated against the whole lists. The oracle is the whole install of the same set: this suite
 * proves "the same", not "right" (the pixels are G2's).
 *
 * Inputs: every definition alone, 1,000 seeded random combinations per set, the default set (S2)
 * and the stored shadcn set, a Badge in and out of the scope. Controls that must fail: another
 * set's token list, the union of two sets' lists.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  activeDesignSystemKey,
  activeLibraryScopeKey,
  derivedFromActiveSet,
  neutralRulesOf,
  setActiveDesignSystem,
} from "../../designSystem/active";
import { hydrateDesignSystem } from "../../designSystem/hydrate";
import {
  buildDesignSystemLibrary,
  designSystemValidationLists,
  libraryScope,
  preparedDesignSystemLibrary,
  prepareDesignSystemLibrary,
  withDesignSystemValues,
} from "../../designSystem/library";
import { SHADCN_DESIGN_SYSTEM } from "../../designSystem/shadcn";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../designSystem/spectrum2";
import type { ActiveDesignSystem } from "../../designSystem/types";
import {
  catalogLibraryFromInputs,
  codeCatalogLibraryInputs,
} from "../../document/codeCatalogLibrary";
import type { CatalogLibrary } from "../../document/types";
import {
  buildDependencyTable,
  libraryValidationLists,
  traceDefinitionReads,
  wholeTableScope,
  withTracedLibraryReads,
} from "../buildDependencyTable";
import {
  closeLibraryScope,
  missingOpenedOrigins,
  scopeDataReads,
  scopeTypeNames,
  type CatalogDependencyTable,
} from "../dependencyTable";
import type { CatalogLibraryScope } from "../libraryScope";

/** mulberry32 — the combinations are the same on every run. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const json = (value: unknown) => JSON.stringify(value);

interface Whole {
  set: ActiveDesignSystem;
  library: CatalogLibrary;
  table: CatalogDependencyTable;
  definitions: Map<string, string>;
  templates: Map<string, string>;
  rules: Map<string, string>;
  tokens: string;
  execution: string;
}

async function wholeOf(set: ActiveDesignSystem): Promise<Whole> {
  const library = await buildDesignSystemLibrary(set);
  const strings = (map: ReadonlyMap<string, unknown>) =>
    new Map([...map].map(([id, value]) => [id, json(value)]));
  return {
    set,
    library,
    table: buildDependencyTable(library),
    definitions: strings(library.definitions),
    templates: strings(library.templates),
    rules: strings(library.rules),
    tokens: json([...library.tokens.values()]),
    execution: json({
      bindingIds: [...library.execution.bindingIds],
      triggerIds: [...library.execution.triggerIds],
      capabilityIds: [...library.execution.capabilityIds],
      actionOpCodes: [...library.execution.actionOpCodes],
    }),
  };
}

/** Every way `scoped` differs from `whole` in `scope` (empty = the same). */
function differences(
  whole: Whole,
  scope: CatalogLibraryScope,
  scoped: CatalogLibrary,
): string[] {
  const found: string[] = [];
  if (scoped.definitions.size !== scope.definitions.size)
    found.push(
      `definitions ${scoped.definitions.size} ≠ scope ${scope.definitions.size}`,
    );
  if (scoped.templates.size !== scope.templates.size)
    found.push(
      `templates ${scoped.templates.size} ≠ scope ${scope.templates.size}`,
    );
  for (const id of scope.definitions) {
    const definition = scoped.definitions.get(id);
    if (json(definition) !== whole.definitions.get(id))
      found.push(`definition ${id}`);
    // (the rule the definition's executors read — the same row object's content)
    if (
      definition?.ruleId &&
      json(scoped.rules.get(definition.ruleId)) !==
        whole.rules.get(definition.ruleId)
    )
      found.push(`rule ${definition.ruleId}`);
  }
  for (const id of scope.templates)
    if (json(scoped.templates.get(id)) !== whole.templates.get(id))
      found.push(`template ${id}`);
  // (the rows the scope's code reads by a constant name — declared)
  for (const id of scope.rules)
    if (
      json(scoped.rules.get(id)) !==
      json(neutralRulesOf(whole.set.table)[id as never])
    )
      found.push(`declared rule ${id}`);
  // the whole lists — every token in the set's order (id · ref · type · value · source)
  if (json([...scoped.tokens.values()]) !== whole.tokens) found.push("tokens");
  if (
    json({
      bindingIds: [...scoped.execution.bindingIds],
      triggerIds: [...scoped.execution.triggerIds],
      capabilityIds: [...scoped.execution.capabilityIds],
      actionOpCodes: [...scoped.execution.actionOpCodes],
    }) !== whole.execution
  )
    found.push("execution");
  return found;
}

async function scopedDifferences(
  whole: Whole,
  seeds: string[],
): Promise<string[]> {
  const scope = closeLibraryScope(whole.table, { definitions: seeds });
  try {
    const scoped = await buildDesignSystemLibrary(whole.set, scope);
    return differences(whole, scope, scoped).map(
      (item) => `[${seeds.join(",")}] ${item}`,
    );
  } catch (error) {
    return [
      `[${seeds.join(",")}] throw ${(error as Error).message.slice(0, 200)}`,
    ];
  }
}

function randomSeeds(
  ids: readonly string[],
  count: number,
  seed: number,
): string[][] {
  const random = seeded(seed);
  return Array.from({ length: count }, () => {
    const size = 1 + Math.floor(random() * 12);
    return Array.from(
      { length: size },
      () => ids[Math.floor(random() * ids.length)]!,
    );
  });
}

const BADGE = "lib:definition:type-Badge";
const SHADCN_ONLY_TOKENS = [
  "lib:token:length_size_unit_0_1_light",
  "lib:token:length_size_unit_1_1_light",
  "lib:token:length_size_unit_28_1_light",
];
const S2_ONLY_TOKEN = "lib:token:radius_control-xs_light";

let s2: Whole;
let shadcn: Whole;

beforeAll(async () => {
  s2 = await wholeOf(SPECTRUM2_DESIGN_SYSTEM);
  const hydrated = hydrateDesignSystem(
    JSON.parse(JSON.stringify(SHADCN_DESIGN_SYSTEM)),
  );
  if (!hydrated.ok)
    throw new Error(`shadcn refused: ${json(hydrated.rejections)}`);
  shadcn = await wholeOf(hydrated.set);
}, 120_000);

describe.each([
  ["S2", () => s2],
  ["shadcn", () => shadcn],
] as const)(
  "ADR-353 G1 — %s: 범위 library = 전체 library 의 그 범위",
  (_name, whole) => {
    it("정의 하나씩 — 정의 · template · rule · part rule 과 전체 token · 실행 어휘 · binding id 가 같다", async () => {
      const failures: string[] = [];
      for (const id of whole().definitions.keys())
        failures.push(...(await scopedDifferences(whole(), [id])));
      expect(failures).toEqual([]);
    }, 300_000);

    it("무작위 조합 1,000 건", async () => {
      const ids = [...whole().definitions.keys()];
      const failures: string[] = [];
      for (const seeds of randomSeeds(ids, 1000, 353))
        failures.push(...(await scopedDifferences(whole(), seeds)));
      expect(failures).toEqual([]);
    }, 600_000);

    it("전체 범위로 만든 library 의 revision 은 전체 설치와 같다 (범위를 줄인 것은 다르다)", async () => {
      const all = await buildDesignSystemLibrary(
        whole().set,
        wholeTableScope(whole().table),
      );
      expect(all.revision).toBe(whole().library.revision);
      const scope = closeLibraryScope(whole().table, { definitions: [BADGE] });
      const narrowed = await buildDesignSystemLibrary(whole().set, scope);
      expect(narrowed.revision).not.toBe(whole().library.revision);
      expect(libraryScope(narrowed)).toBe(scope);
      expect(libraryScope(whole().library)).toBeUndefined();
    });

    it("Badge 가 범위에 있든 없든 token 은 그 set 의 전체 목록이다", async () => {
      const table = whole().table;
      const withBadge = closeLibraryScope(table, { definitions: [BADGE] });
      const withoutBadge = closeLibraryScope(table, {
        definitions: ["lib:definition:text"],
      });
      expect(withBadge.definitions.has(BADGE as never)).toBe(true);
      expect(withoutBadge.definitions.has(BADGE as never)).toBe(false);
      for (const scope of [withBadge, withoutBadge]) {
        const scoped = await buildDesignSystemLibrary(whole().set, scope);
        expect(json([...scoped.tokens.values()])).toBe(whole().tokens);
      }
    });
  },
);

describe("ADR-353 G1 — set 마다 다른 token 목록", () => {
  it("shadcn 은 Badge 가 없어도 자기 길이 token 셋을 갖고 S2 전용 token 은 없다", async () => {
    const scope = closeLibraryScope(shadcn.table, {
      definitions: ["lib:definition:text"],
    });
    const scoped = await buildDesignSystemLibrary(shadcn.set, scope);
    for (const id of SHADCN_ONLY_TOKENS) {
      expect(scoped.tokens.has(id as never), id).toBe(true);
      expect(s2.library.tokens.has(id as never), id).toBe(false);
    }
    expect(scoped.tokens.has(S2_ONLY_TOKEN as never)).toBe(false);
    expect(s2.library.tokens.has(S2_ONLY_TOKEN as never)).toBe(true);
    expect(scoped.tokens.size).toBe(shadcn.library.tokens.size);
    expect(shadcn.library.tokens.size).not.toBe(s2.library.tokens.size);
  });

  it("대조군 — S2 의 목록으로 shadcn 범위를 읽으면 거절된다", () => {
    const scope = closeLibraryScope(shadcn.table, { definitions: [BADGE] });
    const s2Lists = designSystemValidationLists(SPECTRUM2_DESIGN_SYSTEM);
    expect(() =>
      withDesignSystemValues(shadcn.set, () =>
        codeCatalogLibraryInputs("light", { scope, lists: s2Lists }),
      ),
    ).toThrow(/CODE_CATALOG_SCOPE_TOKEN/);
  });

  it("대조군 — 두 set 의 목록을 합치면 전체 설치와 순서 · 내용이 달라진다", async () => {
    const own = designSystemValidationLists(shadcn.set);
    const merged = new Map(
      [
        ...designSystemValidationLists(SPECTRUM2_DESIGN_SYSTEM).tokens,
        ...own.tokens,
      ].map((token) => [token.id, token]),
    );
    // (ids of both sets, shadcn's values — the count alone would hide it)
    expect(merged.size).toBe(own.tokens.length + 1);
    const scope = wholeTableScope(shadcn.table);
    const inputs = withDesignSystemValues(shadcn.set, () =>
      codeCatalogLibraryInputs("light", {
        scope,
        lists: { ...own, tokens: [...merged.values()] },
      }),
    );
    const library = await catalogLibraryFromInputs(inputs);
    expect(json([...library.tokens.values()])).not.toBe(shadcn.tokens);
    expect(library.revision).not.toBe(shadcn.library.revision);
  });

  it("검증 목록은 전체 입력에서 그대로 뽑는다 (JSON 으로 왕복해도 같은 library)", async () => {
    const inputs = withDesignSystemValues(SPECTRUM2_DESIGN_SYSTEM, () =>
      codeCatalogLibraryInputs("light"),
    );
    const lists = JSON.parse(json(libraryValidationLists(inputs)));
    const scope = closeLibraryScope(s2.table, { definitions: [BADGE] });
    const scopedInputs = withDesignSystemValues(SPECTRUM2_DESIGN_SYSTEM, () =>
      codeCatalogLibraryInputs("light", { scope, lists }),
    );
    const library = await catalogLibraryFromInputs(scopedInputs);
    expect(differences(s2, scope, library)).toEqual([]);
  });
});

describe("ADR-353 — 의존 표", () => {
  it("범위는 닫혀 있다 — template 은 나무 전체와 주인을, 정의는 part rule 의 자식을 데려온다", () => {
    const table = s2.table;
    for (const id of Object.keys(table.definitions)) {
      const scope = closeLibraryScope(table, { definitions: [id] });
      for (const templateId of scope.templates) {
        const template = table.templates[templateId]!;
        expect(
          scope.definitions.has(template.definition as never),
          `${id} → ${templateId}`,
        ).toBe(true);
        expect(scope.templates.has(template.root as never)).toBe(true);
        for (const child of template.children ?? [])
          expect(scope.templates.has(child as never)).toBe(true);
      }
      for (const definitionId of scope.definitions)
        for (const part of table.definitions[definitionId]!.parts ?? [])
          expect(
            scope.definitions.has(part as never),
            `${definitionId} → ${part}`,
          ).toBe(true);
    }
  });

  it("template 하나에서 시작해도 같은 나무와 그 주인 정의가 들어온다", () => {
    const table = s2.table;
    const leaf = Object.entries(table.templates).find(
      ([id, template]) => template.root !== id && !template.children?.length,
    )![0];
    const scope = closeLibraryScope(table, { templates: [leaf] });
    const root = table.templates[leaf]!.root;
    const owner = Object.entries(table.definitions).find(
      ([, definition]) => definition.root === root,
    )![0];
    expect(scope.templates.has(root as never)).toBe(true);
    expect(scope.definitions.has(owner as never)).toBe(true);
  });

  it("project 정의의 binding id 는 그 type 의 정의를 데려오고, 모르는 id 는 버린다", () => {
    const scope = closeLibraryScope(s2.table, {
      bindingIds: ["button"],
      definitions: ["lib:definition:nope"],
      templates: ["lib:template:nope"],
    });
    expect(scopeTypeNames(s2.table, scope).has("Button")).toBe(true);
    expect(scope.definitions.has("lib:definition:nope" as never)).toBe(false);
    expect(scope.templates.has("lib:template:nope" as never)).toBe(false);
  });

  it("Gantt 가 범위에 들면 선언한 원본 (새 작업 행) 이 따라온다", () => {
    const gantt = Object.entries(s2.table.definitions).find(
      ([, definition]) => definition.name === "Gantt" && definition.primitive,
    )![0];
    const scope = closeLibraryScope(s2.table, { definitions: [gantt] });
    for (const id of s2.table.opened.Gantt!.templates!)
      expect(scope.templates.has(id as never)).toBe(true);
  });

  it("Dialog 가 범위에 들면 선언한 rule (Modal 의 underlay) 이 library 에 실린다 — Modal 정의는 없어도", async () => {
    // `compositionRoot.ts` 가 `library.rules.get("Modal")` 을 상수 이름으로 읽는다: DialogTrigger 아래
    // Dialog 는 Modal 노드 없이 modal 이다.
    const dialog = "lib:definition:type-Dialog";
    const scope = closeLibraryScope(s2.table, { definitions: [dialog] });
    expect(scopeTypeNames(s2.table, scope).has("Modal")).toBe(false);
    expect([...scope.rules]).toEqual(["Modal"]);
    const scoped = await buildDesignSystemLibrary(s2.set, scope);
    expect(scoped.rules.get("Modal")?.underlay).toBe(
      s2.library.rules.get("Modal")?.underlay,
    );
    expect(scoped.rules.get("Modal")?.underlay).toBeTruthy();
    expect(
      missingOpenedOrigins(s2.table, scopeTypeNames(s2.table, scope), scoped),
    ).toEqual([]);
    // the same types against a library made without the declaration
    const undeclared = closeLibraryScope(
      { ...s2.table, opened: {} },
      { definitions: [dialog] },
    );
    expect(undeclared.key).not.toBe(scope.key);
    const narrow = await buildDesignSystemLibrary(s2.set, undeclared);
    expect(narrow.rules.has("Modal")).toBe(false);
    expect(
      missingOpenedOrigins(s2.table, scopeTypeNames(s2.table, scope), narrow),
    ).toEqual([{ type: "Dialog", id: "rule:Modal" }]);
  });

  it("같은 범위는 같은 키, 다른 범위는 다른 키다", () => {
    const a = closeLibraryScope(s2.table, { definitions: [BADGE] });
    const b = closeLibraryScope(s2.table, { definitions: [BADGE, BADGE] });
    const c = closeLibraryScope(s2.table, {
      definitions: ["lib:definition:text"],
    });
    expect(a.key).toBe(b.key);
    expect(a.key).not.toBe(c.key);
    expect(a.key).not.toBe("full");
  });
});

describe("ADR-353 — 정의를 만드는 중의 읽기 (의존 표의 자료 범위)", () => {
  let table: CatalogDependencyTable;

  beforeAll(() => {
    table = buildDependencyTable(
      s2.library,
      traceDefinitionReads(
        s2.set,
        s2.table,
        designSystemValidationLists(s2.set),
      ),
    );
  }, 120_000);

  /** `seeds` 의 범위를, 기록에 든 rule 행 · 등록 정보만 보이는 채로 읽는다. */
  async function hiddenDifferences(
    whole: Whole,
    seeds: string[],
    hide: readonly string[] = [],
  ): Promise<string[]> {
    const scope = closeLibraryScope(table, { definitions: seeds });
    const visible = scopeDataReads(table, scope);
    for (const type of hide) visible.rules.delete(type);
    try {
      const { value } = withTracedLibraryReads(
        whole.set,
        () =>
          codeCatalogLibraryInputs("light", {
            scope,
            lists: designSystemValidationLists(whole.set),
          }),
        visible,
      );
      const library = await catalogLibraryFromInputs(value);
      return differences(whole, scope, library).map(
        (item) => `[${seeds.join(",")}] ${item}`,
      );
    } catch (error) {
      return [
        `[${seeds.join(",")}] throw ${(error as Error).message.slice(0, 200)}`,
      ];
    }
  }

  it("범위 읽기는 표 전체를 돌지 않는다 — Text 는 자기 행과 자기 등록 정보만 읽는다", () => {
    expect(table.reads["lib:definition:text"]).toEqual({
      rules: ["Text"],
      registrations: ["Text"],
    });
    // (the walk over every row · registration is gone: no definition reads them all)
    const rows = Object.keys(s2.set.table).length;
    for (const [id, read] of Object.entries(table.reads))
      expect(read.rules?.length ?? 0, id).toBeLessThan(rows / 2);
  });

  it("rule 을 가진 정의는 자기 행을 읽은 것으로 기록된다", () => {
    for (const [id, definition] of s2.library.definitions)
      if (definition.ruleId)
        expect(table.reads[id]?.rules, id).toContain(definition.ruleId);
  });

  it("기록에 든 자료만 보여도 같은 library 다 — 정의 하나씩 · 무작위 조합 300 건 (S2)", async () => {
    const ids = [...s2.definitions.keys()];
    const failures: string[] = [];
    for (const id of ids) failures.push(...(await hiddenDifferences(s2, [id])));
    for (const seeds of randomSeeds(ids, 300, 3533))
      failures.push(...(await hiddenDifferences(s2, seeds)));
    expect(failures).toEqual([]);
  }, 600_000);

  it("같은 기록으로 shadcn 도 같다 — 정의 하나씩", async () => {
    const failures: string[] = [];
    for (const id of shadcn.definitions.keys())
      failures.push(...(await hiddenDifferences(shadcn, [id])));
    expect(failures).toEqual([]);
  }, 600_000);

  it("대조군 — 기록에 든 행 하나를 숨기면 결과가 달라지거나 실패한다", async () => {
    const button = "lib:definition:type-Button";
    expect(table.reads[button]?.rules).toContain("Icon");
    expect(await hiddenDifferences(s2, [button])).toEqual([]);
    expect(await hiddenDifferences(s2, [button], ["Icon"])).not.toEqual([]);
  });
});

describe("ADR-353 — 범위 키와 저장형 set", () => {
  it("활성 set 의 파생값은 범위가 바뀌면 다시 만든다 — 전체 범위의 키는 set 의 것 그대로다", () => {
    let made = 0;
    const derived = derivedFromActiveSet(() => ++made);
    try {
      setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
      expect(activeDesignSystemKey()).toBe("spectrum2@0");
      expect(activeLibraryScopeKey()).toBe("full");
      const whole = derived();
      expect(derived()).toBe(whole);
      setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM, "s:a");
      expect(activeDesignSystemKey()).toBe("spectrum2@0|s:a");
      const scoped = derived();
      expect(scoped).not.toBe(whole);
      expect(derived()).toBe(scoped);
      setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM, "s:b");
      expect(derived()).not.toBe(scoped);
      // a library read sees the whole table and puts the reader's scope back
      withDesignSystemValues(SPECTRUM2_DESIGN_SYSTEM, () =>
        expect(activeLibraryScopeKey()).toBe("full"),
      );
      expect(activeLibraryScopeKey()).toBe("s:b");
    } finally {
      setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
    }
  });

  it("저장형 set 의 범위 library 는 기본 library 와 같은 정의 · template 을 갖고 자기 token 을 갖는다", async () => {
    // (a document without a Switch — the set replaces the Switch row all the same)
    const scope = closeLibraryScope(s2.table, {
      definitions: ["lib:definition:text", BADGE],
    });
    expect(scopeTypeNames(s2.table, scope).has("Switch")).toBe(false);
    expect(shadcn.set.replacedTypes.has("Switch")).toBe(true);
    const base = await prepareDesignSystemLibrary(
      SPECTRUM2_DESIGN_SYSTEM,
      scope,
    );
    const stored = await prepareDesignSystemLibrary(shadcn.set, scope);
    expect(preparedDesignSystemLibrary(shadcn.set, scope)).toBe(stored);
    // (prepared for this scope only — the whole library of the set is another entry)
    expect(preparedDesignSystemLibrary(shadcn.set)).not.toBe(stored);
    expect([...stored.definitions.keys()]).toEqual([
      ...base.definitions.keys(),
    ]);
    expect([...stored.templates.keys()]).toEqual([...base.templates.keys()]);
    expect([...stored.execution.bindingIds]).toEqual([
      ...base.execution.bindingIds,
    ]);
    expect(json([...stored.tokens.values()])).toBe(shadcn.tokens);
    expect(json([...base.tokens.values()])).toBe(s2.tokens);
    expect(differences(shadcn, scope, stored)).toEqual([]);
    expect(libraryScope(stored)).toBe(scope);
  });

  it("쓰지 않는 type 의 교체 행이 잘못된 set 은 범위와 무관하게 거절된다 (검사는 S2 표 전체가 기준)", () => {
    const broken = JSON.parse(JSON.stringify(SHADCN_DESIGN_SYSTEM));
    broken.rules.Switch.sizes = "not-a-size-table";
    const refused = hydrateDesignSystem(broken, { revision: 353 });
    expect(refused.ok).toBe(false);
    if (!refused.ok)
      expect(
        refused.rejections.some((item) => item.path.includes("Switch")),
      ).toBe(true);
    // the same stored form, unbroken, under that revision is accepted
    const sound = hydrateDesignSystem(
      JSON.parse(JSON.stringify(SHADCN_DESIGN_SYSTEM)),
      { revision: 354 },
    );
    expect(sound.ok).toBe(true);
  });
});
