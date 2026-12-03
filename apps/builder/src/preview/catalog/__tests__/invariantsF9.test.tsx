import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addComponentOutputProperty,
  addRecord,
  createComponent,
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  DefinitionEntry,
  EntryId,
  InteractionEntry,
  NodeEntry,
  NodeId,
  StateVariableEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingQuery } from "../../../../../../packages/shared/src/catalog/runtime/viewQuery";
import { createRuntimeState } from "../../../../../../packages/shared/src/state/runtimeState";
import { catalogCodeViewSession } from "../../../builder/catalogRuntime/codeViewEdit";
import { catalogCodeViewApply } from "../../../builder/catalogRuntime/codeViewEdit";
import { catalogVisibleVariables } from "../../../builder/catalogRuntime/interactions";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-294 Phase 0 (G0) — what the ADR changes, on the whole Builder → Preview path before any
 * change (breakdown §2c). `it.fails` = the behavior a later Phase reaches (it fails today; the
 * Phase that fixes it flips it to `it`). `it` = a control or a fact the design rests on.
 * Measurement: jsdom + the Builder workspace → channel → Preview session (synthetic fixture —
 * "does the document · rule · code reach" only).
 */
const HOME = "project:page:home" as EntryId<"page">;
const BODY = "project:node:home-body" as NodeId;

afterEach(() => {
  vi.restoreAllMocks();
});

/** A page with a user component "Picker" (its origin = a Button) placed once (J). */
async function openPicker() {
  const h = await openAdr280Preview(["Button"]);
  const graph = () => h.workspace.runtime.graph;
  act(() => {
    h.workspace.execute(
      createComponent({
        id: h.ids[0] as NodeId,
        name: "Picker",
        newId: h.workspace.newId,
      }),
    );
  });
  const project = graph().getEntry(graph().projectId);
  const definitionId =
    project?.kind === "project"
      ? (project.definitionIds.at(-1) as EntryId<"definition">)
      : ("" as EntryId<"definition">);
  const definition = () => graph().getEntry(definitionId) as DefinitionEntry;
  const instance = (graph().getEntry(BODY) as NodeEntry).children[0]!;
  const origin = definition().templateRootId as NodeId;
  const pageVariable: StateVariableEntry = {
    kind: "stateVariable",
    id: "project:stateVariable:picked" as EntryId<"stateVariable">,
    ownerId: HOME,
    name: "picked",
    valueType: "string",
    defaultValue: "",
  };
  act(() => {
    h.workspace.execute(addRecord({ entry: pageVariable }));
  });
  const run = (command: Parameters<typeof h.workspace.execute>[0]) =>
    act(() => {
      h.workspace.execute(command);
    });
  return {
    ...h,
    graph,
    definitionId,
    definition,
    instance,
    origin,
    pageVariable,
    run,
  };
}


import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { catalogVariableCommands } from "../../../builder/catalogRuntime/stateVariables";
import type { CatalogCommand } from "../../../../../../packages/shared/src/catalog/commands";

/**
 * Invariants F9 (`packages/shared/src/catalog/__tests__/invariants/README.md`) — a component's
 * event property is read two steps away (a `property:<key>` rule through its instance, an `emit` Do
 * through its origin). A step that dropped the property kept those rules: it committed, and the
 * saved document did not open again. The Delete property command removes the rules with it; a step
 * that writes the definition alone is refused now.
 */
const codeOf = (run: () => unknown) => {
  try {
    run();
    return undefined;
  } catch (error) {
    return (error as { code?: string }).code ?? String(error);
  }
};
const reopens = (h: Awaited<ReturnType<typeof openPicker>>) => {
  const graph = h.graph();
  return codeOf(
    () =>
      new CatalogGraph(
        JSON.parse(JSON.stringify(graph.exportDocument())),
        graph.codeLibrary,
      ),
  );
};
/** The definition written without its properties — no rule removed with it. */
const dropProperties =
  (definitionId: string): CatalogCommand =>
  (reader) => ({
    label: "Drop properties",
    ops: [
      {
        kind: "put",
        entry: {
          ...(reader.getEntry(definitionId) as DefinitionEntry),
          properties: [],
        },
      },
    ],
  });

describe("invariants F9 — a dropped event property and the rules that read it", () => {
  it("a property: rule on an instance", async () => {
    const h = await openPicker();
    h.run(
      addComponentOutputProperty({
        definitionId: h.definitionId,
        key: "select",
        name: "select",
        kind: "event",
      }),
    );
    h.run(
      addRecord({
        entry: {
          kind: "interaction",
          id: "project:interaction:receive" as EntryId<"interaction">,
          ownerId: h.instance as NodeId,
          trigger: "property:select",
          actions: [
            {
              opcode: "setState",
              variableId: h.pageVariable.id,
              op: "set",
              value: "!event.value",
            },
          ],
        } as InteractionEntry,
      }),
    );
    expect(
      codeOf(() => h.workspace.execute(dropProperties(h.definitionId))),
    ).toBe("UNKNOWN_TRIGGER_ID");
    expect(reopens(h)).toBeUndefined();
    h.view.unmount();
  });
  it("an emit Do on the origin", async () => {
    const h = await openPicker();
    h.run(
      addComponentOutputProperty({
        definitionId: h.definitionId,
        key: "select",
        name: "select",
        kind: "event",
      }),
    );
    h.run(
      addRecord({
        entry: {
          kind: "interaction",
          id: "project:interaction:emit" as EntryId<"interaction">,
          ownerId: h.origin,
          trigger: "onPress",
          actions: [{ opcode: "emit", propertyKey: "select", value: "x" }],
        } as unknown as InteractionEntry,
      }),
    );
    expect(
      codeOf(() => h.workspace.execute(dropProperties(h.definitionId))),
    ).toBe("DANGLING_PROPERTY");
    expect(reopens(h)).toBeUndefined();
    h.view.unmount();
  });
});

/**
 * Invariants F10 — an input variable's type is read two steps away: the instance prop that passes a
 * value is checked against the variable's `valueType`. The State section's type change committed
 * without rechecking the instances, and the saved document did not open again.
 */
describe("invariants F10 — an input variable's type change and the instances that pass it", () => {
  it("a type change the passed value no longer fits is refused", async () => {
    const h = await openPicker();
    const variableId = "project:stateVariable:role" as EntryId<"stateVariable">;
    h.run(
      addComponentOutputProperty({
        definitionId: h.definitionId,
        key: "role",
        name: "role",
        kind: "variable",
        variable: { id: variableId, valueType: "string", defaultValue: "guest" },
      }),
    );
    h.run(
      setFields({
        targets: [{ kind: "node", id: h.instance as NodeId }],
        props: { role: { kind: "set", value: "admin" } },
      } as never),
    );
    expect(
      codeOf(() =>
        h.workspace.execute(
          catalogVariableCommands.setType(
            h.graph().getEntry(variableId) as never,
            "number",
          ),
        ),
      ),
    ).toBe("PROP_TYPE_MISMATCH");
    expect(reopens(h)).toBeUndefined();
    h.view.unmount();
  });
});
