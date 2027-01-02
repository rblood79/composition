/** ADR-359 Phase 0 items 1 · 3 · 4 — the populations the later phases are judged over. */
import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { openAdr296 } from "@/preview/catalog/__tests__/support/adr296Harness";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { insertNodes } from "../../../../packages/shared/src/catalog/commands";
import { componentCatalog } from "../../../../packages/shared/src/catalog/componentCatalog";
import { runningDesignSystemContract } from "../../../../packages/shared/src/catalog/designSystem/contract";
import { stateValueIsConsumed } from "../../../../packages/shared/src/catalog/designSystem/stateConsumers";
import { catalogTypeDefinitionId } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { instanceContract } from "../../../../packages/shared/src/catalog/document/library";
import type {
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
} from "../../../../packages/shared/src/catalog/document/types";
import { COMPONENT_RULES_TABLE } from "../../../../packages/shared/src/catalog/generated/componentRulesTable";
import { isConditionNode } from "../../../../packages/shared/src/catalog/rule/conditionTree";
import { expectFrozen } from "./frozen";
import { countBy, creationFields, nodeEntry, paletteTypes } from "./support";

const BODY = "project:node:home-body" as NodeId;

it("the palette's types and their fields", () => {
  const types = paletteTypes();
  const fields = (hidden: boolean) =>
    types.flatMap((type) =>
      creationFields(type, hidden).map((field) => `${type}.${field.key}`),
    );
  const shown = fields(false);
  const withFields = types.filter((type) => creationFields(type).length);
  expect({
    types: types.length,
    withFields: withFields.length,
    shown: shown.length,
    hidden: fields(true).length,
  }).toEqual({ types: 106, withFields: 104, shown: 1333, hidden: 353 });
  expectFrozen("fields", {
    without: types.filter((type) => !withFields.includes(type)),
    kinds: countBy(
      types.flatMap((type) => creationFields(type)),
      (field) => field.kind,
    ),
    shown,
    hidden: fields(true),
  });
});

/**
 * Keys that take values their list does not name — an open list (§3.6): any BCP 47 locale, any IANA
 * zone, a browsing context's own name. Every other list is closed: what the panel offers is all a new
 * write may say. (User decision 5, 2027-01-01. Nothing refuses an unlisted value yet: Phase 3.)
 */
const OPEN_LISTS = new Set(["locale", "timeZone", "target"]);

it("lists of choices: open or closed, and what the document takes now", async () => {
  const rows: {
    type: string;
    key: string;
    list: "open" | "closed";
    values: unknown[];
    judged: readonly unknown[] | null;
    unlisted: string;
  }[] = [];
  const { library } = await openAdr296();
  const definition = (id: LibraryDefinitionId) => library.definitions.get(id);
  for (const item of componentCatalog) {
    if (item.kind !== "primitive") continue;
    const definitionId = catalogTypeDefinitionId(item.type);
    for (const [key, field] of Object.entries(
      item.binding.props.accepts ?? {},
    )) {
      if (
        field.editorHidden ||
        !field.options?.length ||
        !field.options.every((option) => typeof option.value === "string")
      )
        continue;
      const unlisted = await (async () => {
        const h = await openAdr296();
        try {
          const entry = nodeEntry("test", definitionId, {
            props: { [key]: "__bogus__" },
          });
          h.run(
            insertNodes({
              parent: { kind: "node", id: BODY },
              entries: [entry],
              rootIds: [entry.id],
              newId: h.workspace.newId,
            }),
          );
          const read = new CatalogGraph(h.graph().exportDocument(), h.library);
          return same((read.getEntry(entry.id) as NodeEntry).props[key])
            ? "saved"
            : "changed";
        } catch (error) {
          return `refused:${(error as { code?: string }).code ?? "not placed"}`;
        } finally {
          h.workspace.dispose();
        }
      })();
      rows.push({
        type: item.type,
        key,
        list: OPEN_LISTS.has(key) ? "open" : "closed",
        values: field.options.map((option) => option.value),
        judged: definition(definitionId)?.propChoices?.[key] ?? null,
        unlisted,
      });
    }
  }
  const counts = {
    lists: rows.length,
    types: new Set(rows.map((row) => row.type)).size,
    list: countBy(rows, (row) => row.list),
    judged: rows.filter((row) => row.judged).length,
    unlisted: countBy(rows, (row) => row.unlisted),
  };
  expectFrozen("choices", { counts, rows });
  function same(write: unknown) {
    return (
      JSON.stringify(write) ===
      JSON.stringify({ kind: "set", value: "__bogus__" })
    );
  }
});

it("an origin that declares its root's key again loses the root's choices", async () => {
  const { library } = await openAdr296();
  const definition = (id: LibraryDefinitionId) => library.definitions.get(id);
  const template = (id: string) => library.templates.get(id as never);
  const contract = (id: LibraryDefinitionId) =>
    instanceContract(definition(id)!, definition as never, template as never);
  const lost: { origin: string; root: string; key: string }[] = [];
  for (const origin of library.definitions.values()) {
    if (origin.mode !== "composite") continue;
    const root = template(String(origin.templateRootId));
    if (!root) continue;
    const choices = contract(
      root.definitionId as LibraryDefinitionId,
    ).propChoices;
    for (const key of Object.keys(choices ?? {}))
      if (origin.accepts[key] && !origin.propChoices?.[key])
        lost.push({
          origin: origin.id,
          root: definition(root.definitionId as LibraryDefinitionId)!.name,
          key,
        });
  }
  expect(new Set(lost.map((row) => row.origin)).size).toBe(13);
  expect(lost).toHaveLength(22);
  expectFrozen("choices-lost-by-origins", lost);
});

type Json = Readonly<Record<string, unknown>>;
const isRecord = (value: unknown): value is Json =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Every selector a rule names, by where it stands. */
function ruleSelectors(type: string, rule: unknown) {
  const out: { type: string; place: string; selector: string }[] = [];
  const walk = (value: unknown, path: readonly string[]): void => {
    if (value === null || typeof value !== "object") return;
    const at = path.at(-1) ?? "";
    for (const [key, item] of Object.entries(value)) {
      const place =
        typeof item === "string" && ["selector", "childSelector"].includes(key)
          ? "named"
          : [
                "partStateStyles",
                "staticSelectors",
                "rootSelectors",
                "domOnly",
              ].includes(at)
            ? at
            : path.at(-2) === "sizeSelectors"
              ? "sizeSelectors"
              : at === "states" && path.includes("delegation")
                ? "delegation.states"
                : at === "nested" && path.includes("rootSelectors")
                  ? "rootSelectors.nested"
                  : undefined;
      if (place)
        out.push({
          type,
          place,
          selector: place === "named" ? String(item) : key,
        });
      walk(item, [...path, key]);
    }
  };
  walk(rule, []);
  return out;
}

it("selectors of the rules that name the installed DOM", () => {
  const rows = Object.entries(COMPONENT_RULES_TABLE).flatMap(([type, rule]) =>
    ruleSelectors(type, rule),
  );
  const named = {
    racClass: rows.filter((row) => row.selector.includes(".react-aria-")),
    data: rows.filter((row) => row.selector.includes("[data-")),
    slot: rows.filter((row) => /\[slot\b/.test(row.selector)),
  };
  const any = rows.filter((row) =>
    /\.react-aria-|\[data-|\[slot\b/.test(row.selector),
  );
  const size = (list: typeof rows) => ({
    types: new Set(list.map((row) => row.type)).size,
    places: list.length,
  });
  expectFrozen("rule-selectors", {
    rules: Object.keys(COMPONENT_RULES_TABLE).length,
    all: size(rows),
    racClass: size(named.racClass),
    data: size(named.data),
    slot: size(named.slot),
    any: size(any),
    byPlace: countBy(any, (row) => row.place),
    rows: any,
  });
});

/** The leaves of a condition tree by the conditions that lead to them. */
const leaves = (tree: unknown): { route: string[]; value: unknown }[] =>
  isConditionNode(tree)
    ? Object.entries(tree as Json).flatMap(([key, item]) =>
        leaves(item).map(({ route, value }) => ({
          route: [key, ...route],
          value,
        })),
      )
    : [{ route: [], value: tree }];

/**
 * `unknown`: no reader is registered. That is no proof of a difference — some declarations copy a paint
 * or a size the Canvas reads elsewhere (`stateConsumers.ts`).
 */
it("state declarations by their registered reader", () => {
  const contract = runningDesignSystemContract();
  const rows: { type: string; path: string; when: string; reader: string }[] =
    [];
  for (const [type, rule] of Object.entries(COMPONENT_RULES_TABLE)) {
    const judge = (path: string, tree: unknown) => {
      for (const { route, value } of leaves(tree))
        // (`default` alone is the resting value — no state.)
        if (route.some((key) => key !== "default"))
          rows.push({
            type,
            path,
            when: route.join("."),
            reader: stateValueIsConsumed(
              type,
              path,
              route,
              rule,
              false,
              contract,
              value,
            )
              ? "canvas"
              : stateValueIsConsumed(
                    type,
                    path,
                    route,
                    rule,
                    true,
                    contract,
                    value,
                  )
                ? "dom only"
                : "unknown",
          });
    };
    const structure = (rule as { structure?: Json }).structure ?? {};
    for (const [key, tree] of Object.entries(
      (structure.stateStyles as Json) ?? {},
    ))
      judge(`structure.stateStyles.${key}`, tree);
    for (const [selector, block] of Object.entries(
      (rule as { partStateStyles?: Json }).partStateStyles ?? {},
    ))
      for (const [key, tree] of Object.entries(block as Json))
        judge(`partStateStyles.${selector}.${key}`, tree);
  }
  const focus = rows.filter(
    (row) =>
      row.path.startsWith("partStateStyles.") &&
      row.path.endsWith(".outline") &&
      row.when.includes("isFocusVisible"),
  );
  expectFrozen("state-readers", {
    declarations: countBy(rows, (row) => row.reader),
    types: new Set(rows.map((row) => row.type)).size,
    partFocusRings: {
      all: focus.length,
      read: focus.filter((row) => row.reader === "canvas").length,
    },
    rows,
  });
});

it("the definitions behind the palette", async () => {
  const { library } = await openAdr296();
  const primitives = componentCatalog.filter(
    (item) => item.kind === "primitive",
  );
  expect({
    primitives: primitives.length,
    definitions: library.definitions.size,
    templates: library.templates.size,
  }).toEqual({ primitives: 201, definitions: 411, templates: 1380 });
  expectFrozen(
    "palette-definitions",
    Object.fromEntries(
      paletteTypes().map((type) => [
        type,
        catalogPaletteDefinitionId(library, type),
      ]),
    ),
  );
});
