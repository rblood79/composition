// @vitest-environment jsdom
/**
 * ADR-353 Phase 2 · G2 — the DOM families a document names cover every lookup its drawing makes.
 *
 * Publish installs only the families of the document's types (`requiredSetOf(...).domFamilies`); Builder ·
 * Preview install all of them. The two must draw the same DOM, so for every library definition, alone
 * on a page: drawn with only its named families visible, the markup equals the one drawn with every
 * family — and no lookup asks for a family the plan did not name (`CatalogDomNotInstalledError`).
 *
 * The registry's own shape is checked first: the key table the core reads (`CATALOG_DOM_FAMILY_KEYS`)
 * is what each family module installs, no key has two families, and the loader table names the modules.
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { prepareDesignSystemLibrary } from "../../../../packages/shared/src/catalog/designSystem/library";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogLibrary,
} from "../../../../packages/shared/src/catalog/document/types";
import { CATALOG_NATIVE_SLOT_CONTEXT_NAMES } from "../../../../packages/shared/src/catalog/racSlotContract";
import { CatalogPreviewSession } from "../../../../packages/shared/src/catalog/runtime/catalogPreviewSession";
import { renderCatalogDom } from "../../../../packages/shared/src/catalog/runtime/domBinding.runtime";
import { catalogPreviewRuntime } from "../../../../packages/shared/src/catalog/runtime/domView.runtime";
import {
  CATALOG_DOM_FAMILY_KEYS,
  CATALOG_DOM_FAMILY_LOADERS,
  CATALOG_DOM_FAMILY_NAMES,
  CATALOG_DOM_FAMILY_TYPES,
  type CatalogDomFamilyKeys,
} from "../../../../packages/shared/src/catalog/runtime/domFamilies";
import {
  CatalogDomNotInstalledError,
  withOnlyCatalogDomFamilies,
} from "../../../../packages/shared/src/catalog/runtime/domFamilyState";
import { catalogDomFamiliesOfDefinition } from "../../../../packages/shared/src/catalog/runtime/domFamilyPlan";
import { CATALOG_DOM_FAMILIES_ALL } from "../../../../packages/shared/src/catalog/runtime/domFullInstall";
import { NullLayoutEngine } from "../../../../packages/shared/src/catalog/runtime/nullLayoutEngine";
import {
  CATALOG_INHERITED_RECEIVERS,
  RAC_PROVIDER_TYPES,
} from "../../../../packages/shared/src/catalog/runtime/providerContexts";
import { catalogThemeState } from "../../../../packages/shared/src/catalog/runtime/theme";
import { buildDependencyTable } from "../../../../packages/shared/src/catalog/scope/buildDependencyTable";
import type { CatalogDependencyTable } from "../../../../packages/shared/src/catalog/scope/dependencyTable";
import { requiredSetOf } from "../../../../packages/shared/src/catalog/scope/requiredSet";
import {
  loadedCatalogContent,
  readCatalogProjectText,
} from "../catalogProject";
import { documentDomFamilies } from "../openProject";

const KINDS = [
  "delegated",
  "bindings",
  "internal",
  "rac",
  "slotContexts",
  "parts",
] as const;

describe("the DOM family registry", () => {
  it("the key table is what each family module installs", () => {
    const installed = Object.fromEntries(
      CATALOG_DOM_FAMILIES_ALL.map((family) => [
        family.name,
        Object.fromEntries(
          KINDS.filter((kind) => family[kind]).map((kind) => [
            kind,
            Object.keys(family[kind]!).sort(),
          ]),
        ),
      ]),
    );
    const declared = Object.fromEntries(
      CATALOG_DOM_FAMILY_NAMES.map((name) => {
        const keys: CatalogDomFamilyKeys = CATALOG_DOM_FAMILY_KEYS[name];
        return [
          name,
          Object.fromEntries(
            KINDS.filter((kind) => keys[kind]?.length).map((kind) => [
              kind,
              [...keys[kind]!].sort(),
            ]),
          ),
        ];
      }),
    );
    expect(installed).toEqual(declared);
  });

  it("no key has two families", () => {
    const twice: string[] = [];
    for (const kind of KINDS) {
      const seen = new Map<string, string>();
      for (const name of CATALOG_DOM_FAMILY_NAMES) {
        const keys: CatalogDomFamilyKeys = CATALOG_DOM_FAMILY_KEYS[name];
        for (const key of keys[kind] ?? []) {
          // (a delegated binding and a DOM binding never share an id — `renderNode` picks by presence)
          const other = seen.get(key);
          if (other) twice.push(`${kind}:${key} — ${other} · ${name}`);
          seen.set(key, name);
        }
      }
    }
    const ids = new Map<string, string>();
    for (const name of CATALOG_DOM_FAMILY_NAMES) {
      const keys: CatalogDomFamilyKeys = CATALOG_DOM_FAMILY_KEYS[name];
      for (const kind of ["delegated", "bindings"] as const)
        for (const key of keys[kind] ?? []) {
          const other = ids.get(key);
          if (other && other !== `${kind}:${name}`)
            twice.push(`bindingId ${key} — ${other} · ${kind}:${name}`);
          ids.set(key, `${kind}:${name}`);
        }
    }
    expect(twice).toEqual([]);
  });

  it("every loader gives the family of its name", async () => {
    expect(Object.keys(CATALOG_DOM_FAMILY_LOADERS).sort()).toEqual(
      [...CATALOG_DOM_FAMILY_NAMES].sort(),
    );
    for (const name of CATALOG_DOM_FAMILY_NAMES)
      expect((await CATALOG_DOM_FAMILY_LOADERS[name]()).DOM_FAMILY.name).toBe(
        name,
      );
  });

  it("the provider rows the families install are the declared types, with the declared props", () => {
    const rows = CATALOG_DOM_FAMILIES_ALL.flatMap(
      (family) => family.providerRows ?? [],
    );
    expect(rows.map((row) => row.type).sort()).toEqual(
      RAC_PROVIDER_TYPES.map(([type]) => type).sort(),
    );
    for (const row of rows)
      expect([row.type, [...row.props]]).toEqual([
        row.type,
        [...(CATALOG_INHERITED_RECEIVERS.get(row.type) ?? [])],
      ]);
  });

  it("every native slot context has a family (or is the core's)", () => {
    const provided = new Set<string>(["Text", "Heading"]);
    for (const family of CATALOG_DOM_FAMILIES_ALL)
      for (const key of Object.keys(family.slotContexts ?? {}))
        provided.add(key);
    expect(
      Object.keys(CATALOG_NATIVE_SLOT_CONTEXT_NAMES).filter(
        (key) => !provided.has(key),
      ),
    ).toEqual([]);
  });

  // `Item === catalogDomPart("TreeLoadMoreItem")` answered "is this a Tree's?" by asking for the tree
  // family — in every list. A part is looked up to be drawn, inside the branch of its own type.
  it("a part lookup is never the operand of a comparison", () => {
    const runtime = resolve(
      import.meta.dirname,
      "../../../../packages/shared/src/catalog/runtime",
    );
    const compared: string[] = [];
    let lookups = 0;
    for (const file of readdirSync(runtime, { recursive: true }) as string[]) {
      if (!/\.tsx?$/.test(file) || file.includes("__tests__")) continue;
      const text = readFileSync(resolve(runtime, file), "utf8");
      lookups += text.match(/catalogDomPart\("/g)?.length ?? 0;
      for (const match of text.matchAll(
        /(?:[!=]==?|\bcase|\.includes\(|\.has\()\s*catalogDomPart\(|catalogDomPart\("[^"]*"\)\s*[!=]==?/g,
      ))
        compared.push(`${file}: ${match[0]}`);
    }
    expect(compared).toEqual([]);
    // (vacuity guard — the lookups are where this reads)
    expect(lookups).toBeGreaterThan(30);
  });

  it("a type the plan lists is a family's", () => {
    expect(
      Object.keys(CATALOG_DOM_FAMILY_TYPES).filter(
        (name) =>
          !(CATALOG_DOM_FAMILY_NAMES as readonly string[]).includes(name),
      ),
    ).toEqual([]);
  });
});

const PROJECT = "project:project:dom";
const BODY = "project:node:body";

/** A project whose one page holds one node of `definitionId` (with `props` written on it). */
function documentOf(
  definitionId: string,
  props: Readonly<Record<string, unknown>> = {},
  /** Props of the page root (the inherited flags), and a child of the node (its definition). */
  {
    body = {},
    child,
  }: { body?: Readonly<Record<string, unknown>>; child?: string } = {},
): CatalogDocument {
  const written = (values: Readonly<Record<string, unknown>>) =>
    Object.fromEntries(
      Object.entries(values).map(([key, value]) => [
        key,
        { kind: "set", value },
      ]),
    );
  const entries = [
    {
      kind: "project",
      id: PROJECT,
      name: "Dom",
      pageIds: ["project:page:home"],
      definitionIds: [],
      overrideIds: [],
      themeIds: [],
      tokenIds: [],
      stateVariableIds: [],
      interactionIds: [],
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
      children: ["project:node:one"],
      props: written(body),
      visual: {},
      sizing: {},
      descendantOverrides: [],
    },
    {
      kind: "node",
      id: "project:node:one",
      definitionId,
      children: child ? ["project:node:two"] : [],
      props: written(props),
      visual: {},
      sizing: {},
      descendantOverrides: [],
    },
    ...(child
      ? [
          {
            kind: "node",
            id: "project:node:two",
            definitionId: child,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ]
      : []),
  ];
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: PROJECT,
    rootId: PROJECT,
    entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
  } as unknown as CatalogDocument;
}

let library: CatalogLibrary;
let table: CatalogDependencyTable;

beforeAll(async () => {
  library = await prepareDesignSystemLibrary();
  table = buildDependencyTable(library);
}, 120_000);

/** A session that received `document` — `undefined` when the document is refused. */
function sessionOf(
  document: CatalogDocument,
): CatalogPreviewSession | undefined {
  const session = new CatalogPreviewSession(library, {
    requestSnapshot: () => {},
    engine: () => new NullLayoutEngine(),
    viewport: { width: 1280, height: 800 },
    locale: "en-US",
    theme: catalogThemeState,
    applyTheme: () => {},
    standalone: true,
  });
  const receipt = session.receive({
    type: "CATALOG_SNAPSHOT",
    version: 1,
    projectId: document.projectId,
    revision: document.revision,
    document,
  });
  return receipt.kind === "snapshot" ? session : undefined;
}

/** The page of `document`, drawn — or the reason it could not be. */
function drawn(document: CatalogDocument): () => string {
  const session = sessionOf(document);
  if (!session) return () => "refused";
  const { root, pageRecord } = session;
  if (!root || !pageRecord) return () => "no page";
  return () =>
    renderToStaticMarkup(
      renderCatalogDom(root, pageRecord, { slotMode: "page" }),
    );
}

describe("a document's DOM families cover its drawing (G2)", () => {
  it("every library definition alone draws the same with only its families", () => {
    const missing: string[] = [];
    const different: string[] = [];
    let compared = 0;
    for (const id of library.definitions.keys()) {
      const document = documentOf(id);
      const families = requiredSetOf(document, table).domFamilies;
      const draw = drawn(document);
      let whole: string;
      try {
        whole = draw();
      } catch (error) {
        // (a part that cannot stand alone — it throws with every family too; nothing to compare)
        whole = `threw:${error instanceof Error ? error.message : String(error)}`;
      }
      let scoped: string;
      try {
        scoped = withOnlyCatalogDomFamilies(families, draw);
      } catch (error) {
        if (error instanceof CatalogDomNotInstalledError) {
          missing.push(`${id} → ${error.family} (${error.kind}:${error.key})`);
          continue;
        }
        scoped = `threw:${error instanceof Error ? error.message : String(error)}`;
      }
      compared += 1;
      if (scoped !== whole) different.push(id);
    }
    expect(missing).toEqual([]);
    expect(different).toEqual([]);
    // (vacuity guard — the whole library was drawn)
    expect(compared).toBe(library.definitions.size);
    expect(compared).toBeGreaterThan(400);
  }, 600_000);

  it("the sample documents draw the same with only their families — and fewer than all", async () => {
    const counts: Record<string, number> = {};
    for (const name of ["simple", "form", "full-palette"]) {
      const raw = await readCatalogProjectText(
        readFileSync(
          resolve(import.meta.dirname, "fixtures/adr353", `${name}.json`),
          "utf8",
        ),
      );
      const { document } = loadedCatalogContent(
        raw.content,
        library,
        raw.assets,
      );
      const families = documentDomFamilies(document, library);
      counts[name] = families.length;
      const draw = drawn(document);
      expect(withOnlyCatalogDomFamilies(families, draw), name).toBe(draw());
    }
    // (the plan follows the document: text · image · button · link need one family, the palette most)
    expect(counts.simple).toBeLessThan(counts.form!);
    expect(counts.form).toBeLessThan(counts["full-palette"]!);
    expect(counts.simple).toBeLessThanOrEqual(2);
    expect(counts["full-palette"]).toBeLessThanOrEqual(
      CATALOG_DOM_FAMILY_NAMES.length,
    );
  }, 120_000);

  // The page's static markup leaves out what a prop value or a press brings: a variant's glyph, the
  // content of a closed overlay. Each record of the composition root is drawn on its own, with the
  // session's rule runtime, under every choice of every finite prop — a record's lookups do not
  // depend on whether its overlay is open.
  it("every record of every definition, under each prop choice, asks only for the plan's families", () => {
    const missing = new Map<string, string>();
    let records = 0;
    let variants = 0;
    for (const definition of library.definitions.values()) {
      const choices: Readonly<Record<string, unknown>>[] = [{}];
      for (const [prop, values] of Object.entries(definition.propChoices ?? {}))
        for (const value of values) choices.push({ [prop]: value });
      for (const [prop, type] of Object.entries(definition.accepts))
        if (type === "boolean") choices.push({ [prop]: true });
      for (const props of choices) {
        const document = documentOf(definition.id, props);
        const session = sessionOf(document);
        if (!session?.root) continue;
        variants += 1;
        const root = session.root;
        const runtime = catalogPreviewRuntime(session, { show: () => {} });
        const families = requiredSetOf(document, table).domFamilies;
        for (const id of root.domInputs.keys()) {
          records += 1;
          try {
            withOnlyCatalogDomFamilies(
              families,
              () =>
                renderToStaticMarkup(
                  renderCatalogDom(root, id, { slotMode: "page", runtime }),
                ),
              (miss) =>
                missing.set(
                  `${definition.id} → ${miss.family} (${miss.kind}:${miss.key})`,
                  JSON.stringify(props),
                ),
            );
          } catch {
            // (a part drawn outside its owner's RAC context throws with every family too — its
            //  lookups up to there are recorded, and its own children are drawn as records)
          }
        }
        runtime.dispose();
        session.dispose();
      }
    }
    expect([...missing]).toEqual([]);
    // (vacuity guard — the choices were drawn, record by record)
    expect(variants).toBeGreaterThan(library.definitions.size * 2);
    expect(records).toBeGreaterThan(variants * 2);
  }, 600_000);

  // A type the core draws by itself (a Group · a frame · an Icon — no family of its own) is drawn by
  // what it is inside: a field's control Group is RAC's Group with the field's context. A field whose
  // origin was detached keeps the Group without the Label · Description that named the family.
  it("a type the core draws, inside every type, asks only for the plan's families", () => {
    const types = [...library.definitions.values()].filter((definition) =>
      definition.id.startsWith("lib:definition:type-"),
    );
    const coreDrawn = types.filter(
      (definition) =>
        definition.bindingId &&
        catalogDomFamiliesOfDefinition(definition).length === 0,
    );
    const missing = new Map<string, string>();
    let pairs = 0;
    for (const parent of types)
      for (const child of coreDrawn) {
        const document = documentOf(parent.id, {}, { child: child.id });
        const session = sessionOf(document);
        if (!session?.root) continue;
        pairs += 1;
        const root = session.root;
        const families = requiredSetOf(document, table).domFamilies;
        for (const id of root.domInputs.keys())
          try {
            withOnlyCatalogDomFamilies(
              families,
              () =>
                renderToStaticMarkup(
                  renderCatalogDom(root, id, { slotMode: "page" }),
                ),
              (miss) =>
                missing.set(
                  `${parent.id} → ${miss.family} (${miss.kind}:${miss.key})`,
                  child.id,
                ),
            );
          } catch {
            // (as above — a part outside its owner's RAC context)
          }
        session.dispose();
      }
    expect([...missing]).toEqual([]);
    expect(coreDrawn.length).toBeGreaterThan(5);
    expect(pairs).toBeGreaterThan(types.length);
  }, 600_000);

  // What a family adds besides lookup keys — the RAC contexts a page root's `Provider` fills with the
  // inherited flags (ADR-281): a type the core draws with a family's RAC component reads that context.
  it("every library definition under an inherited flag draws the same with only its families", () => {
    const different: string[] = [];
    let compared = 0;
    for (const id of library.definitions.keys())
      for (const flag of ["isDisabled", "isReadOnly", "isRequired"]) {
        const document = documentOf(id, {}, { body: { [flag]: true } });
        const families = requiredSetOf(document, table).domFamilies;
        const draw = drawn(document);
        let whole: string;
        try {
          whole = draw();
        } catch {
          continue;
        }
        if (whole === "refused") continue;
        compared += 1;
        let scoped: string;
        try {
          scoped = withOnlyCatalogDomFamilies(families, draw);
        } catch (error) {
          scoped = `threw:${error instanceof Error ? error.message : String(error)}`;
        }
        if (scoped !== whole) different.push(`${id} (${flag})`);
      }
    expect(different).toEqual([]);
    expect(compared).toBeGreaterThan(library.definitions.size * 2);
  }, 600_000);

  it("a family the plan does not name is refused, not drawn as a generic element (control)", () => {
    const button = [...library.definitions.values()].find(
      (definition) => definition.name === "Button" && definition.bindingId,
    )!;
    const draw = drawn(documentOf(button.id));
    expect(() => withOnlyCatalogDomFamilies([], draw)).toThrow(
      CatalogDomNotInstalledError,
    );
  });
});
