/**
 * ADR-359 §8.4 (G9) — a project that holds a copy of a design system, read while one declaration of
 * the running set is different. The file is the same each time, and so is its reading; what this
 * build can draw of it is a second answer. (Phase 0 recorded each of these as a refused file.)
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { expectFrozen } from "./frozen";

type Json = Record<string, unknown>;
const ENTRY = "project:designSystem:mine";
const PROJECT = "project:project:adr359";

afterEach(() => {
  vi.doUnmock(
    "../../../../packages/shared/src/catalog/document/manualBoxRules",
  );
  vi.resetModules();
});

async function modules() {
  vi.resetModules();
  const [rules, bindings, library, exchange, checks] = await Promise.all([
    import("../../../../packages/shared/src/catalog/generated/componentRulesTable"),
    import("../../../../packages/shared/src/catalog/bindings"),
    import("../../../../packages/shared/src/catalog/document/codeCatalogLibrary"),
    import("../../../../packages/shared/src/catalog/runtime/exchange"),
    import("../../../../packages/shared/src/catalog/designSystem/validate"),
  ]);
  return {
    connectionIssues: checks.designSystemConnectionIssues,
    table: rules.COMPONENT_RULES_TABLE as unknown as Record<string, Json>,
    bindingOf: bindings.getPrimitiveBinding,
    ...library,
    ...exchange,
  };
}

/** The project's JSON, with the copy in use by its theme or only held. */
async function projectFile(active: boolean): Promise<string> {
  const m = await modules();
  const { CatalogGraph } =
    await import("../../../../packages/shared/src/catalog/document/graph");
  const { newCatalogProjectDocument } =
    await import("@/builder/catalogRuntime/project");
  const { copiedDefinition } =
    await import("@/builder/catalogRuntime/storedDesignSystems");
  const { createDesignSystem } =
    await import("../../../../packages/shared/src/catalog/commands/designSystems");
  const { applyCatalogTransaction } =
    await import("../../../../packages/shared/src/catalog/transactions/transaction");
  const { SHADCN_DESIGN_SYSTEM } =
    await import("../../../../packages/shared/src/catalog/designSystem/shadcn");
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: PROJECT as never,
      name: "ADR-359",
    }),
    await m.buildCodeCatalogLibrary(),
  );
  const plan = createDesignSystem({
    entry: {
      kind: "designSystem",
      id: ENTRY,
      definition: copiedDefinition(SHADCN_DESIGN_SYSTEM, new Set(), "mine"),
    } as never,
  })(graph);
  applyCatalogTransaction(graph, {
    projectId: PROJECT as never,
    expectedRevision: graph.revision,
    history: { kind: "record", label: plan.label },
    ops: plan.ops,
  });
  const content = JSON.parse(
    JSON.stringify(m.catalogProjectContent(graph)),
  ) as { document: { entries: Record<string, Json> } };
  if (active) {
    const themes = Object.values(content.document.entries).filter(
      (entry) => entry.kind === "theme",
    );
    expect(themes.length).toBeGreaterThan(0);
    for (const theme of themes)
      theme.preset = { ...(theme.preset as Json), designSystem: "mine" };
  }
  return JSON.stringify(content);
}

const files: Record<"held" | "active", string> = { held: "", active: "" };
beforeAll(async () => {
  files.held = await projectFile(false);
  files.active = await projectFile(true);
});

type Modules = Awaited<ReturnType<typeof modules>>;
const structureOf = (m: Modules, type: string) =>
  m.table[type]!.structure as Json;

const PREVIEW = "&% .react-aria-CardPreview";
/** One declaration of the running code, changed. `late`: after the definitions are built from it. */
const CHANGES: Readonly<
  Record<string, { late?: boolean; change?: (m: Modules) => void }>
> = {
  "nothing (control)": {},
  "CardPreview's class": {
    change: (m) => {
      const rules = m.table.Card!.partStateStyles as Json;
      rules["&% .new-CardPreview"] = rules[PREVIEW];
      delete rules[PREVIEW];
    },
  },
  "TextArea's receiver": {
    change: (m) => {
      (
        m.bindingOf("TextArea") as unknown as { source: Json }
      ).source.component = "Input";
    },
  },
  "Input's class aliases": {
    change: (m) => {
      structureOf(m, "Input").classAliases = ["TextArea", "OtherBox"];
    },
  },
  "Card's element": {
    change: (m) => {
      structureOf(m, "Card").element = "section";
    },
  },
  "Card generates no CSS": {
    change: (m) => {
      structureOf(m, "Card").skipCSSGeneration = true;
    },
  },
  "Card's archetype": {
    late: true,
    change: (m) => {
      structureOf(m, "Card").archetype = "button";
    },
  },
  "Card has no structure": {
    late: true,
    change: (m) => {
      delete m.table.Card!.structure;
    },
  },
};

async function importing(m: Modules, text: string, late?: () => void) {
  const library = await m.buildCodeCatalogLibrary();
  late?.();
  const content = JSON.parse(text) as {
    document: { entries: Record<string, { definition?: unknown }> };
  };
  const written = JSON.stringify(content.document.entries[ENTRY]!.definition);
  let replaced = 0;
  try {
    const read = (await m.importCatalogProjectContent({
      content,
      projectId: PROJECT,
      library,
      replace: async () => {
        replaced += 1;
      },
    } as never)) as unknown as typeof content;
    const kept =
      JSON.stringify(read.document.entries[ENTRY]!.definition) === written;
    const issues = m.connectionIssues(JSON.parse(written));
    return {
      opens: kept ? "as written" : "changed",
      replaced,
      ...(issues.length
        ? { cannotDraw: [...new Set(issues.map((item) => item.check))].sort() }
        : {}),
    };
  } catch (error) {
    // (The checks by name, not every place they name.)
    const text_ = String((error as Error).message);
    return {
      refused: text_.split(":")[0],
      checks: [...new Set(text_.match(/\bV\d+(?= rules)/g) ?? [])].sort(),
      replaced,
    };
  }
}

describe("the same file opens whatever the running set calls its parts (Phase 1, G9)", () => {
  it.each(["held", "active"] as const)("the copy is %s", async (use) => {
    const now: Record<string, unknown> = {};
    for (const [name, { late, change }] of Object.entries(CHANGES)) {
      const m = await modules();
      if (!late) change?.(m);
      now[name] = await importing(
        m,
        files[use],
        late && change ? () => change(m) : undefined,
      );
    }
    // V1 — which types a set may replace is read from the running layout code.
    vi.doMock(
      "../../../../packages/shared/src/catalog/document/manualBoxRules",
      async (original) => {
        const own = (await original()) as {
          manualBoxRule: (type: string) => unknown;
        };
        return {
          ...own,
          manualBoxRule: (type: string) =>
            type === "Card" ? {} : own.manualBoxRule(type),
        };
      },
    );
    now["Card's box is drawn by hand"] = await importing(
      await modules(),
      files[use],
    );
    expect(now["nothing (control)"]).toEqual({
      opens: "as written",
      replaced: 1,
    });
    for (const [name, result] of Object.entries(now))
      expect(result, name).toMatchObject({ opens: "as written", replaced: 1 });
    expectFrozen(`stored-set-${use}`, now);
  });
});

it("a file that is itself wrong stays refused, and nothing is replaced", async () => {
  const tamper = async (change: (rules: Record<string, Json>) => void) => {
    const content = JSON.parse(files.held) as {
      document: {
        entries: Record<
          string,
          { definition: { rules: Record<string, Json> } }
        >;
      };
    };
    change(content.document.entries[ENTRY]!.definition.rules);
    return importing(await modules(), JSON.stringify(content));
  };
  const { table } = await modules();
  const parts = (rules: Record<string, Json>) =>
    rules.Card!.partStateStyles as Record<string, Json>;
  const now = {
    "a selector of its own": await tamper((rules) => {
      parts(rules)["& > .anything"] = parts(rules)[PREVIEW]!;
    }),
    "a condition no one reads": await tamper((rules) => {
      parts(rules)[PREVIEW]!.boxShadow = { isInvented: "none", default: null };
    }),
    "another element": await tamper((rules) => {
      (rules.Card!.structure as Json).element = "section";
    }),
    "another archetype": await tamper((rules) => {
      (rules.Card!.structure as Json).archetype = "button";
    }),
    // (TextField and TextArea share a root: a set replaces both or neither.)
    "half of a shared root": await tamper((rules) => {
      rules.TextArea = JSON.parse(JSON.stringify(table.TextArea)) as Json;
    }),
    "no CSS generated": await tamper((rules) => {
      (rules.Card!.structure as Json).skipCSSGeneration = true;
    }),
  };
  for (const [name, result] of Object.entries(now))
    expect(result, name).toMatchObject({
      refused: "INVALID_DESIGN_SYSTEM",
      replaced: 0,
    });
  expectFrozen("stored-set-tampered", now);
});
