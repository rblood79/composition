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

/** The same value with every string — keys too — put through `change`; getters and lengths are kept. */
function renamed<T>(
  value: T,
  change: (text: string) => string,
  memo = new Map<unknown, unknown>(),
): T {
  if (typeof value === "string") return change(value) as T;
  if (value === null || typeof value !== "object") return value;
  if (memo.has(value)) return memo.get(value) as T;
  let changed = false;
  const own: PropertyDescriptorMap = {};
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    const name = typeof key === "string" ? change(key) : key;
    changed ||= name !== key;
    if ("value" in descriptor) {
      const item = renamed(descriptor.value as unknown, change, memo);
      changed ||= !Object.is(item, descriptor.value);
      descriptor.value = item;
    }
    own[name as string] = descriptor;
  }
  const result = changed
    ? Object.defineProperties(
        Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value)),
        own,
      )
    : value;
  memo.set(value, result);
  return result as T;
}

it("FAILS NOW (Phase 4, G2) — the DOM's spelling in a rule decides the parts of the definitions", async () => {
  const c = await catalog();
  const set = c.activeDesignSystem();
  const before = c.codeCatalogLibraryInputs();
  const count = (inputs: typeof before) =>
    inputs.sourceDefinitions.reduce(
      (sum, definition) => sum + (definition.partRules?.length ?? 0),
      0,
    );
  const with_ = (name: string, change: (text: string) => string) => {
    c.setActiveDesignSystem({
      ...set,
      id: `adr359-${name}`,
      table: renamed(set.table, change),
    });
    try {
      const after = c.codeCatalogLibraryInputs();
      const changed = after.sourceDefinitions.filter(
        (definition, index) =>
          !same(
            definition.partRules,
            before.sourceDefinitions[index]!.partRules,
          ),
      );
      return {
        partRules: count(after),
        definitionsChanged: changed.length,
        templatesKept: same(after.templates, before.templates),
        of: Object.fromEntries(
          ["Card", "Select", "Slider"].map((name) => [
            name,
            after.sourceDefinitions.find(
              (definition) => definition.id === `lib:definition:type-${name}`,
            )?.partRules?.length ?? 0,
          ]),
        ),
      };
    } finally {
      c.setActiveDesignSystem(set);
    }
  };
  const now = {
    unchanged: with_("same", (text) => text),
    class: with_("class", (text) =>
      text.replaceAll(".react-aria-", ".test-class-"),
    ),
    slot: with_("slot", (text) => text.replaceAll("[slot=", "[data-testslot=")),
    data: with_("data", (text) => text.replaceAll("[data-", "[testdata-")),
  };
  expect(now.unchanged).toMatchObject({
    partRules: count(before),
    definitionsChanged: 0,
  });
  expectFrozen("rule-spelling", now);
});

it("FAILS NOW (Phase 4, G2) — a Badge dot loses its size when only data-dot is spelt otherwise", async () => {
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
  const set = c.activeDesignSystem();
  const before = c.codeCatalogLibraryInputs();
  const own = set.table.Badge as unknown as Json;
  c.setActiveDesignSystem({
    ...set,
    id: "adr359-badge",
    table: {
      ...set.table,
      Badge: renamed(own, (item) =>
        item.replaceAll("[data-dot]", "[data-dot-new]"),
      ),
    } as never,
  });
  try {
    const after = c.codeCatalogLibraryInputs();
    expect({
      partRules: same(
        before.sourceDefinitions.map((item) => item.partRules),
        after.sourceDefinitions.map((item) => item.partRules),
      ),
      templates: same(before.templates, after.templates),
    }).toEqual({ partRules: true, templates: true });
    const now = {
      now: boxes(library),
      renamed: boxes(await c.buildCodeCatalogLibrary()),
    };
    expect(now.renamed).not.toEqual(now.now);
    expectFrozen("badge-dot", now);
  } finally {
    c.setActiveDesignSystem(set);
  }
});

it("FAILS NOW (Phase 4, G2) — the Canvas loses a disabled ListBox description's color with the class", async () => {
  const c = await catalog();
  const { catalogListBoxDescriptionColor: color } =
    await import("../../../../packages/shared/src/catalog/runtime/presence");
  const read = () => ({
    disabled: color(false, false, true) ?? null,
    resting: color(false, false, false) ?? null,
    hoveredDisabled: color(true, false, true) ?? null,
  });
  const set = c.activeDesignSystem();
  const now = read();
  c.setActiveDesignSystem({
    ...set,
    id: "adr359-listbox",
    table: {
      ...set.table,
      ListBox: renamed(set.table.ListBox as unknown as Json, (item) =>
        item.replaceAll(
          ".react-aria-ListBoxItem[data-disabled]",
          ".test-class-ListBoxItem[data-disabled]",
        ),
      ),
    } as never,
  });
  try {
    expectFrozen("listbox-description", { now, renamed: read() });
  } finally {
    c.setActiveDesignSystem(set);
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
