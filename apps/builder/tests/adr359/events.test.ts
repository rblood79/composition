/**
 * ADR-359 Phase 0 item 10 (§3.8 — Phase 5, G12) — from an event's value to what a rule, a watched
 * state and a saved variable hold. Synthetic events and jsdom files: no browser fired these.
 */
import { beforeAll, expect, it } from "vitest";
import { createElement, type ReactElement } from "react";
import { codeExecutionVocabulary } from "../../../../packages/shared/src/catalog/document/executionVocabulary";
import {
  buildCodeCatalogLibrary,
  catalogLibraryFromInputs,
  codeCatalogLibraryInputs,
} from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { createG1Fixture } from "../../../../packages/shared/src/catalog/document/fixture";
import { createCatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogLibrary,
  NodeId,
} from "../../../../packages/shared/src/catalog/document/types";
import { catalogRuntimeData } from "../../../../packages/shared/src/catalog/runtime/catalogData";
import {
  CatalogPreviewInteractions,
  catalogPreviewRules,
} from "../../../../packages/shared/src/catalog/runtime/catalogPreviewInteractions";
import { variableType } from "../../../../packages/shared/src/catalog/runtime/recordVariables";
import {
  catalogControlledProps,
  catalogSelectionValue,
  SELECTED_KEYS,
  VALUE,
} from "../../../../packages/shared/src/catalog/runtime/runtimeStateProps";
import { catalogForwardHandlers } from "../../../../packages/shared/src/catalog/runtime/stateFrames.base";
import { catalogRuntimeVariables } from "../../../../packages/shared/src/catalog/runtime/stateTemplate";
import {
  buildInteractionIndex,
  createElementHandlers,
} from "../../../../packages/shared/src/interactions/bindings";
import { wholeCapabilityRegistry } from "../../../../packages/shared/src/interactions/capabilityRegistry";
import { COMPONENT_INTERACTION_SPECS } from "../../../../packages/shared/src/interactions/componentInteractionSpecs";
import { resolveRuleValue } from "../../../../packages/shared/src/interactions/valueRef";
import { parseDateValue } from "../../../../packages/shared/src/state/dateValue";
import { resolveImplicitStateSources } from "../../../../packages/shared/src/state/implicitState";
import { createRuntimeState } from "../../../../packages/shared/src/state/runtimeState";
import { expectFrozen } from "./frozen";

type Json = Record<string, unknown>;
/** The runtime modules take their own narrow shapes; the samples hand them the least that runs. */
const loose = <T>(value: unknown) => value as T;

const OWNER = "project:node:cardA";
const VARIABLE = "project:stateVariable:probe";
const DAY = () =>
  (parseDateValue("2027-01-01") as unknown as { value: unknown }).value;

let library: CatalogLibrary;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
});

/** The fixture project with one rule on a node of `type`. */
function projectWith(type: string, rule: Json | undefined, records: Json[]) {
  const document = createG1Fixture().document as unknown as {
    projectId: string;
    entries: Record<string, Json>;
  };
  const project = document.entries[document.projectId]!;
  project.interactionIds = rule ? [rule.id] : [];
  project.stateVariableIds = records
    .filter((record) => record.kind === "stateVariable")
    .map((record) => record.id);
  project.projectVariableIds = records
    .filter((record) => record.kind === "projectVariable")
    .map((record) => record.id);
  if (rule) document.entries[String(rule.id)] = rule;
  for (const record of records) document.entries[String(record.id)] = record;
  document.entries[OWNER]!.definitionId = `lib:definition:type-${type}`;
  document.entries["project:node:cardB"]!.definitionId =
    "lib:definition:type-Button";
  return document;
}

const ruleOn = (trigger: string, actions: Json[]): Json => ({
  kind: "interaction",
  id: "project:interaction:probe",
  ownerId: OWNER,
  trigger,
  actions,
});
const variable = (type: string, rest: Json = {}): Json => ({
  kind: "stateVariable",
  id: VARIABLE,
  name: "probe",
  ownerId: "project:page:main",
  valueType: type,
  defaultValue: type === "object" ? {} : /array|\[\]/.test(type) ? [] : "",
  ...rest,
});
const write = (value: unknown, variableId = VARIABLE): Json => ({
  opcode: "setState",
  op: "set",
  variableId,
  value,
});

const indexOf = (graph: unknown) =>
  buildInteractionIndex(
    catalogPreviewRules(
      loose(graph),
      loose({
        recordsOfSource: (id: string) => (id === OWNER ? ["probe"] : []),
        domInputs: new Map([["probe", { instancePath: [], sourceId: OWNER }]]),
      }),
    ),
  );

const stateOf = (type: string) => {
  const state = createRuntimeState({
    projectId: "adr359",
    storage: null,
  } as never);
  state.setDefinitions(
    loose({
      projectVariables: [],
      variables: [
        {
          owner: { kind: "page", pageId: "project:page:main" },
          def: { id: VARIABLE, name: "probe", type },
        },
      ],
    }),
  );
  return state;
};

/** The event through the project's own rule to the variable. */
function ruleWrites(
  type: string,
  trigger: string,
  value: string,
  event: unknown,
  into: string,
) {
  const graph = createCatalogGraph(
    loose(projectWith(type, ruleOn(trigger, [write(value)]), [variable(into)])),
    library,
  );
  const state = stateOf(into);
  let outcome: Json | undefined;
  const handlers = createElementHandlers(
    "probe",
    indexOf(graph),
    loose({ writeState: (request: never) => state.write(request) }),
    loose((_: unknown, result: Json) => {
      outcome = result;
    }),
  ) as Record<string, (event: unknown) => void>;
  handlers[trigger]!(event);
  const read = state.read(VARIABLE);
  return {
    outcome: outcome ?? null,
    held:
      read !== null && typeof read === "object" && !Array.isArray(read)
        ? read.constructor.name
        : read,
  };
}

const jsdomFiles = () => {
  const input = document.createElement("input");
  input.type = "file";
  return input.files!;
};

it("the vocabulary a saved rule names", () => {
  const vocabulary = codeExecutionVocabulary();
  const registry = wholeCapabilityRegistry();
  expect({
    specs: Object.keys(COMPONENT_INTERACTION_SPECS).length,
    triggers: vocabulary.triggerIds.length,
    capabilities: vocabulary.capabilityIds.length,
  }).toEqual({ specs: 77, triggers: 51, capabilities: 904 });
  expectFrozen("vocabulary", {
    triggers: [...vocabulary.triggerIds].sort(),
    opcodes: [...vocabulary.actionOpCodes].sort(),
    events: Object.fromEntries(
      Object.entries(registry).map(([type, row]) => [type, row.events]),
    ),
  });
});

it("FAILS NOW (Phase 5, G12) — one key, every key and a file list do not fit an array variable", () => {
  const now: Json = {};
  for (const type of ["Tabs", "ComboBox", "SegmentedControl", "Select"])
    now[`${type}: one key`] = ruleWrites(
      type,
      "onSelectionChange",
      "!event.keys",
      "one",
      "array",
    );
  now["ListBox: some keys"] = ruleWrites(
    "ListBox",
    "onSelectionChange",
    "!event.keys",
    new Set(["one"]),
    "array",
  );
  now["ListBox: all"] = ruleWrites(
    "ListBox",
    "onSelectionChange",
    "!event.keys",
    "all",
    "array",
  );
  now["FileTrigger: a FileList"] = ruleWrites(
    "FileTrigger",
    "onSelect",
    "!event.files",
    jsdomFiles(),
    "array",
  );
  now["FileTrigger: an array"] = ruleWrites(
    "FileTrigger",
    "onSelect",
    "!event.files",
    [...jsdomFiles()],
    "array",
  );
  expectFrozen("array-variables", now);
});

it("FAILS NOW (Phase 5, G12) — a row whose key is `all` is read as every row", () => {
  const rows = [
    { id: "first", name: "First" },
    { id: "all", name: "ALL" },
  ];
  const itemsOf = (keys: unknown) =>
    keys === "all"
      ? rows
      : rows.filter((row) => (keys as readonly string[]).includes(row.id));
  const read = (keys: unknown, singleSelection: boolean) =>
    resolveRuleValue(
      "!item.keys.name",
      loose({ event: { keys }, itemsOf, singleSelection }),
    );
  expectFrozen("key-named-all", {
    "single, the key": read("all", true),
    "single, a set of it": read(new Set(["all"]), true),
    "several, every row": read("all", false),
  });
});

it("FAILS NOW (Phase 5, G12) — a watched selection keeps an old value, or joins two keys into one", () => {
  const now: Json = {};
  for (const [type, prop, events] of [
    ["ListBox", "selectedKeys", [new Set(["one", "two"]), "all"]],
    ["Select", "value", [["a", "b"], ["a,b"], ["a", "b"]]],
  ] as const) {
    const source = resolveImplicitStateSources(type).find(
      (item) => item.prop === prop,
    )!;
    const document = projectWith(type, undefined, [
      variable(source.type === "array" ? "string[]" : source.type, {
        source: { nodeId: OWNER, prop },
      }),
    ]);
    document.entries[OWNER]!.props = {
      selectionMode: { kind: "set", value: "multiple" },
    };
    const graph = createCatalogGraph(loose(document), library);
    const record = {
      id: "probe",
      definitionId: `lib:definition:type-${type}`,
      ruleId: type,
      instancePath: [],
      sourceId: OWNER,
      props: { selectionMode: "multiple" },
      children: [],
      parentId: "",
    };
    const root = {
      recordsOfSource: (id: string) => (id === OWNER ? ["probe"] : []),
      domInputs: new Map([["probe", record]]),
      runtime: { graph },
      typeOf: () => type,
    };
    const entry = graph.getEntry(VARIABLE as never) as unknown as {
      valueType: never;
    };
    const state = stateOf(variableType(entry.valueType));
    const interactions = new CatalogPreviewInteractions(
      loose({
        graph: () => graph,
        root: () => root,
        subscribe: () => () => {},
        navigate: () => {},
        showToast: () => {},
        writeState: (request: never) => state.write(request),
      }),
    );
    const keys = prop === "selectedKeys";
    const controlled = catalogControlledProps(
      "probe",
      loose((id: string, patch: never) =>
        interactions.setRuntimeProps(id, patch),
      ),
      loose(keys ? SELECTED_KEYS : VALUE),
      loose([]),
      loose(keys ? catalogSelectionValue : undefined),
    );
    const element = catalogForwardHandlers(
      createElement("span", controlled as never),
      loose(interactions.handlersOf("probe")),
    ) as ReactElement<Record<string, (event: unknown) => void>>;
    now[type] = events.map((event) => {
      element.props[source.event]!(event);
      return { event, watched: state.read(VARIABLE) };
    });
  }
  expectFrozen("watched-selection", now);
});

it("FAILS NOW (Phase 5, G12) — a request goes out without the value its rule could not read", () => {
  const sent = (trigger: string, body: string, event: unknown) => {
    const rule = ruleOn(trigger, [
      { opcode: "callEndpoint", endpointId: "data:endpoint:mock", body },
      write("OK"),
    ]);
    const graph = createCatalogGraph(
      loose(
        projectWith(trigger === "onSubmit" ? "Form" : "Button", rule, [
          variable("string"),
        ]),
      ),
      library,
    );
    const trace: unknown[] = [];
    let outcome: Json | undefined;
    const handlers = createElementHandlers(
      "probe",
      indexOf(graph),
      loose({
        callEndpoint: (_: unknown, given: unknown) => {
          trace.push({ body: given === undefined ? "nothing" : given });
          return { ok: true };
        },
        writeState: (request: { value: unknown }) => {
          trace.push({ then: request.value });
          return { ok: true };
        },
      }),
      loose((_: unknown, result: Json) => {
        outcome = result;
      }),
    ) as Record<string, (event: unknown) => void>;
    handlers[trigger]!(event);
    return { outcome, trace };
  };
  expectFrozen("request-without-value", {
    "a form without FormData": sent("onSubmit", "!event.formData", {
      name: "x",
    }),
    "a press without a target": sent("onPress", "!event.value.target.tagName", {
      activation: "keyboard",
    }),
    "a press with one (control)": sent(
      "onPress",
      "!event.value.target.tagName",
      { target: { tagName: "BUTTON" } },
    ),
  });
});

it("FAILS NOW (Phase 5, G12) — a saved variable comes back as another value", () => {
  const id = "data:variable:probe";
  const reopened = (
    type: string,
    trigger: string,
    value: string,
    event: unknown,
    into: string,
  ) => {
    const graph = createCatalogGraph(
      loose(
        projectWith(type, ruleOn(trigger, [write(value, id)]), [
          {
            kind: "projectVariable",
            id,
            name: "probe",
            valueType: into,
            persist: true,
            defaultValue: into === "object" ? {} : into === "array" ? [] : "",
          },
        ]),
      ),
      library,
    );
    const saved = new Map<string, string>();
    const session = () => {
      const state = createRuntimeState(
        loose({
          projectId: "adr359",
          storage: {
            getItem: (key: string) => saved.get(key) ?? null,
            setItem: (key: string, text: string) => saved.set(key, text),
            removeItem: (key: string) => saved.delete(key),
          },
        }),
      );
      state.setDefinitions(
        loose({
          projectVariables: [],
          variables: catalogRuntimeVariables(
            graph,
            catalogRuntimeData(graph).variables as never,
          ),
        }),
      );
      return state;
    };
    const state = session();
    const handlers = createElementHandlers(
      "probe",
      indexOf(graph),
      loose({ writeState: (request: never) => state.write(request) }),
      loose(() => {}),
    ) as Record<string, (event: unknown) => void>;
    handlers[trigger]!(event);
    const digest = (held: unknown) => {
      const item = (Array.isArray(held) ? held[0] : held) as Json | string;
      return typeof item === "object" && item
        ? {
            // (A bundled library's class has a made-up name.)
            class: item.constructor.name.replace(/^\$.*/, "the library's"),
            name: item.name,
            text: String(item),
          }
        : item;
    };
    return {
      now: digest(state.read(id)),
      afterRestart: digest(session().read(id)),
    };
  };
  const file = new File(["AB"], "sample.txt", { type: "text/plain" });
  expectFrozen("saved-variables", {
    "a file": reopened(
      "FileTrigger",
      "onSelect",
      "!event.files",
      [file],
      "array",
    ),
    "a file's name and size (control)": reopened(
      "FileTrigger",
      "onSelect",
      "!event.files",
      [{ name: file.name, size: file.size }],
      "array",
    ),
    "a date in an object": reopened(
      "DateField",
      "onChange",
      "!event.value",
      DAY(),
      "object",
    ),
    "a date in a date (control)": reopened(
      "DateField",
      "onChange",
      "!event.value",
      DAY(),
      "date",
    ),
  });
});

it("FAILS NOW (Phase 5, G8) — a project is refused when an installed event's name goes", async () => {
  const inputs = codeCatalogLibraryInputs();
  const without = await catalogLibraryFromInputs({
    ...inputs,
    execution: {
      ...inputs.execution,
      triggerIds: inputs.execution!.triggerIds.filter((id) => id !== "onPress"),
    },
  } as never);
  const open = (given: CatalogLibrary) => {
    try {
      const graph = createCatalogGraph(
        loose(
          projectWith("Button", ruleOn("onPress", [write("x")]), [
            variable("string"),
          ]),
        ),
        given,
      );
      return graph.getEntry("project:interaction:probe" as never)
        ? "opens"
        : "rule lost";
    } catch (error) {
      return (error as { code?: string }).code ?? String(error);
    }
  };
  expectFrozen("trigger-name-gone", {
    now: open(library),
    without: open(without),
  });
});
