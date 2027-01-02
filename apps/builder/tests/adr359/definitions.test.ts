/**
 * ADR-359 Phase 0 item 10 (§2.4 · §3.9 · §8.4) — one name of the installed side changed at a time, and
 * what the document's own definitions become. Each change is made in memory and put back.
 */
import { afterEach, expect, it, vi } from "vitest";
import { expectFrozen } from "./frozen";
import { countBy, nodeEntry, paletteTypes, same } from "./support";

type Json = Record<string, unknown>;

/** The catalog modules from nothing, so no cached reading of the unchanged table is left. */
async function catalog() {
  vi.resetModules();
  const [library, active, components, slots, bindings, build] =
    await Promise.all([
      import("../../../../packages/shared/src/catalog/document/codeCatalogLibrary"),
      import("../../../../packages/shared/src/catalog/designSystem/active"),
      import("../../../../packages/shared/src/catalog/componentCatalog"),
      import("../../../../packages/shared/src/catalog/racSlotContract"),
      import("../../../../packages/shared/src/catalog/bindings/primitiveBindingSource"),
      import("../../../../packages/shared/src/catalog/runtime/executionConformance"),
    ]);
  return {
    ...library,
    ...active,
    ...components,
    ...slots,
    ...bindings,
    ...build,
  };
}

afterEach(() => vi.resetModules());

it("an implementation's name decides no definition, and the build says which differs (G11)", async () => {
  const c = await catalog();
  const before = c.codeCatalogLibraryInputs().sourceDefinitions;
  const rows: Record<string, unknown>[] = [];
  const reported: Record<string, string[]> = {};
  const types = c.primitiveRegistrationTypes();
  expect(c.catalogExecutionIssues()).toEqual([]);
  for (const type of types) {
    const binding = c.primitiveRegistration(type)!
      .binding as unknown as Json & { source: Json };
    const key = ["Icon", "Illustration"].includes(type)
      ? "skiaPrimitive"
      : binding.source.kind === "rac"
        ? "component"
        : "renderer";
    const holder = key === "skiaPrimitive" ? binding : binding.source;
    const own = holder[key];
    try {
      holder[key] = `Independent${String(own)}`;
      const after = c.codeCatalogLibraryInputs().sourceDefinitions;
      if (!same(after, before)) rows.push({ type, key });
      const issues = c.catalogExecutionIssues();
      if (issues.length) reported[type] = issues;
    } catch (error) {
      rows.push({ type, key, refused: (error as Error).message.slice(0, 160) });
    } finally {
      holder[key] = own;
    }
  }
  expect(types.length).toBe(201);
  expect(rows).toEqual([]);
  // (Every one of the 201 renamed names is reported by the build check.)
  expect(Object.keys(reported)).toHaveLength(201);
  expectFrozen("implementation-names", reported);
});

it("the slot table of the installed side decides no definition (G11)", async () => {
  const taken = async (without: "none" | "Menu" | "all") => {
    vi.resetModules();
    const slots =
      await import("../../../../packages/shared/src/catalog/racSlotContract");
    const consumers = slots.CATALOG_RAC_SLOT_CONSUMERS as unknown as Json;
    const sheet = slots.CATALOG_DOM_SLOT_TYPES as unknown as Set<string>;
    if (without === "Menu") delete consumers.Menu;
    if (without === "all") {
      for (const key of Object.keys(consumers)) delete consumers[key];
      sheet.clear();
    }
    const library =
      await import("../../../../packages/shared/src/catalog/document/codeCatalogLibrary");
    const build =
      await import("../../../../packages/shared/src/catalog/runtime/executionConformance");
    const inputs = library.codeCatalogLibraryInputs();
    await library.buildCodeCatalogLibrary();
    return {
      definitions: inputs.sourceDefinitions.filter((d) => d.accepts.slot)
        .length,
      templates: inputs.templates.filter((t) => t.props?.slot !== undefined)
        .length,
      reported: build
        .catalogExecutionIssues()
        .filter((issue) => issue.startsWith("slot:")).length,
    };
  };
  const now = await taken("none");
  const withoutMenu = await taken("Menu");
  const withoutAny = await taken("all");
  expect([withoutMenu, withoutAny]).toMatchObject([
    { definitions: now.definitions, templates: now.templates },
    { definitions: now.definitions, templates: now.templates },
  ]);
  expectFrozen("slot-receivers", { now, withoutMenu, withoutAny });
});

/**
 * ADR-359 G2 — the active set as another implementation would connect it: the same neutral rules,
 * spelled by `change`. What the document's side makes of them must not move.
 */
async function reconnect(
  name: string,
  change: Partial<
    import("../../../../packages/shared/src/catalog/connection/webSelectors").CatalogSelectorConnection
  >,
) {
  const c = await catalog();
  const { connectRules, WEB_CONNECTION } =
    await import("../../../../packages/shared/src/catalog/connection/webSelectors");
  const { registerNeutralRules } =
    await import("../../../../packages/shared/src/catalog/connection/neutralRegistry");
  const { NEUTRAL_RULES_TABLE } =
    await import("../../../../packages/shared/src/catalog/generated/componentRulesTable");
  const set = c.activeDesignSystem();
  const table = connectRules(NEUTRAL_RULES_TABLE, {
    ...WEB_CONNECTION,
    ...change,
  });
  registerNeutralRules(table, NEUTRAL_RULES_TABLE);
  // (the DOM side does see another spelling — the mock is no no-op)
  expect(same(table, set.table)).toBe(Object.keys(change).length === 0);
  c.setActiveDesignSystem({ ...set, id: `adr359-${name}`, table });
  return () => c.setActiveDesignSystem(set);
}

it("the DOM's spelling does not decide the parts of the definitions (G2)", async () => {
  const c = await catalog();
  const before = c.codeCatalogLibraryInputs();
  for (const [name, change] of [
    ["same", {}],
    ["class", { libraryPart: (role: string) => `.test-class-${role}` }],
    ["slot", { slot: "data-testslot" }],
    ["data", { condition: (key: string) => `testdata-${key}` }],
  ] as const) {
    const restore = await reconnect(name, change);
    try {
      const after = c.codeCatalogLibraryInputs();
      expect([
        name,
        same(after.sourceDefinitions, before.sourceDefinitions),
      ]).toEqual([name, true]);
      expect([name, same(after.templates, before.templates)]).toEqual([
        name,
        true,
      ]);
    } finally {
      restore();
    }
  }
});

it("a Badge dot keeps its size when data-dot is spelt otherwise (G2)", async () => {
  const c = await catalog();
  const { CatalogGraph, createCatalogGraph } =
    await import("../../../../packages/shared/src/catalog/document/graph");
  const { newCatalogProjectDocument } =
    await import("@/builder/catalogRuntime/project");
  const { resolveCatalogNode } =
    await import("../../../../packages/shared/src/catalog/resolution/resolver");
  const document = newCatalogProjectDocument({
    projectId: "project:project:adr359" as never,
    name: "ADR-359",
  }) as unknown as { entries: Record<string, Json> };
  const body = document.entries["project:node:home-body"]!;
  const badges = (["S", "M", "L"] as const).flatMap((size) =>
    [true, false].map((isDot) =>
      nodeEntry(`badge-${size}-${isDot}`, "lib:definition:type-Badge", {
        props: { size, isDot },
      }),
    ),
  );
  document.entries["project:node:home-body"] = {
    ...body,
    children: [...(body.children as string[]), ...badges.map(({ id }) => id)],
  };
  for (const badge of badges)
    document.entries[badge.id] = badge as unknown as Json;
  const library = await c.buildCodeCatalogLibrary();
  const text = JSON.stringify(
    new CatalogGraph(document as never, library).exportDocument(),
  );
  const boxes = (with_: typeof library) => {
    const graph = createCatalogGraph(JSON.parse(text), with_);
    return Object.fromEntries(
      badges.map(({ id }) => {
        const { width, height, minWidth, minHeight, paddingX, paddingY } =
          resolveCatalogNode(graph, id).visual as Json;
        return [
          id.replace("project:node:badge-", ""),
          { width, height, minWidth, minHeight, paddingX, paddingY },
        ];
      }),
    );
  };
  const now = boxes(library);
  const restore = await reconnect("badge", {
    condition: (key: string) =>
      key === "dot" ? "data-dot-new" : `data-${key}`,
  });
  try {
    expect(boxes(await c.buildCodeCatalogLibrary())).toEqual(now);
    expect(now).toMatchObject({ "M-true": { width: 10, height: 10 } });
  } finally {
    restore();
  }
});

it("the Canvas keeps a disabled ListBox description's color with another class (G2)", async () => {
  const c = await catalog();
  const { catalogListBoxDescriptionColor: color } =
    await import("../../../../packages/shared/src/catalog/runtime/presence");
  const read = () => ({
    disabled: color(false, false, true) ?? null,
    resting: color(false, false, false) ?? null,
    hoveredDisabled: color(true, false, true) ?? null,
  });
  const now = read();
  const restore = await reconnect("listbox", {
    libraryPart: (role: string) => `.test-class-${role}`,
  });
  try {
    expect(read()).toEqual(now);
    expect(now.disabled).toBe("{color.disabled-content}");
  } finally {
    restore();
  }
});

it("parents and children: what refuses first", async () => {
  await catalog();
  const { resolveNestingViolation } =
    await import("../../../../packages/shared/src/catalog/nesting/nestingRules");
  const { RAC_REQUIRED_PARTS } =
    await import("../../../../packages/shared/src/catalog/nesting/requiredParts");
  const { primitiveRegistrationTypes } =
    await import("../../../../packages/shared/src/catalog/componentCatalog");
  const types = [
    ...new Set([...paletteTypes(), ...primitiveRegistrationTypes()]),
  ];
  const layers = types.flatMap((parentType) =>
    types.map(
      (childType) =>
        resolveNestingViolation({
          parentType,
          childType,
          ancestorTypes: [parentType],
        } as never)?.layer ?? "allowed",
    ),
  );
  expectFrozen("nesting", {
    types: types.length,
    pairs: layers.length,
    layers: countBy(layers, (layer) => String(layer)),
    ownersOfRequiredParts: Object.keys(RAC_REQUIRED_PARTS).length,
  });
});
