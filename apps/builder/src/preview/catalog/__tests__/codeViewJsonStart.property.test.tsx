import { act } from "@testing-library/react";
import { ChangeSet } from "@codemirror/state";
import fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  StateVariableEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CodeViewChange } from "../../../../../../packages/shared/src/codeView/inverse/identity";
import { catalogVariableCommands } from "../../../builder/catalogRuntime/stateVariables";
import {
  catalogCodeViewApply,
  catalogCodeViewSession,
} from "../../../builder/catalogRuntime/codeViewEdit";
import {
  catalogCreationProps,
  catalogPaletteDefinitionId,
} from "../../../builder/catalogRuntime/paletteInsert";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * Property (00b90f6cc review H1): a state variable whose start is any JSON object or array is
 * written into the page's code (`useState({…})` · `useState([…])`) and read back as the same
 * value — so an unrelated code edit on the page applies and leaves the start as it was. Before the
 * fix a `{` / `[` start could not be read back and every edit on the page was refused.
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const HOME = "project:page:home" as EntryId<"page">;
const BODY = "project:node:home-body" as NodeId;

/** Keys that the writer has to quote or compute (`['__proto__']`), next to plain ones. */
const key = fc.oneof(
  fc.constantFrom(
    "__proto__",
    "constructor",
    "toString",
    "a-b",
    "with space",
    "it's",
    'say "hi"',
    "back\\slash",
    "0",
    "12",
    "",
    "한글",
  ),
  fc.string({ maxLength: 6 }),
);
const leaf = fc.oneof(
  fc.boolean(),
  fc.constant(null),
  fc.integer({ min: -1e6, max: 1e6 }),
  fc.double({ noNaN: true, noDefaultInfinity: true }),
  fc.string({ maxLength: 8 }),
);
const { json } = fc.letrec<{ json: unknown; object: unknown; array: unknown }>(
  (tie) => ({
    json: fc.oneof({ depthSize: "small" }, leaf, tie("object"), tie("array")),
    object: fc
      .uniqueArray(fc.tuple(key, tie("json")), {
        maxLength: 4,
        selector: ([k]) => k,
      })
      .map((entries) => {
        const out: Record<string, unknown> = {};
        for (const [k, v] of entries)
          Object.defineProperty(out, k, {
            value: v,
            enumerable: true,
            writable: true,
            configurable: true,
          });
        return out;
      }),
    array: fc.array(tie("json"), { maxLength: 4 }),
  }),
);
/** A start the variable keeps as JSON: an object or an array at the top. */
const start = json.filter(
  (value) => typeof value === "object" && value !== null,
);

/** JSON text of a value, with -0 as 0 (JSON has no -0). */
const text = (value: unknown) => JSON.stringify(value);

describe("code view — JSON starts round-trip through a code edit (property)", () => {
  it("an unrelated edit applies and the start stays the same value", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = await openAdr280Preview([]);
    const graph = () => h.workspace.runtime.graph;
    act(() => {
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        collections: [],
        variables: [],
        apiEndpoints: [],
      } as never);
    });
    const definitionId = catalogPaletteDefinitionId(graph().library, "Button");
    const button = h.workspace.newId("node") as NodeId;
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: button,
            definitionId,
            children: [],
            props: catalogCreationProps(graph(), definitionId, "Button"),
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as NodeEntry,
        ],
        rootIds: [button],
        newId: h.workspace.newId,
      }),
    );
    h.workspace.execute(
      catalogVariableCommands.add(HOME, "payload", h.workspace.newId),
    );
    const begin = () =>
      catalogCodeViewSession(graph(), HOME, {
        collections: [],
        endpoints: [],
      })!;
    const id = Object.values(begin().baseline.symbols.variables)[0]!;
    const variable = () => graph().getEntry(id) as StateVariableEntry;

    fc.assert(
      fc.property(start, (value) => {
        h.workspace.execute(
          catalogVariableCommands.setJsonDefault(variable(), value),
        );
        const session = begin();
        const code = session.baseline.code;
        // Toggle the button's attribute so every run is a real edit.
        const find = code.includes("<Button isDisabled={true}")
          ? "<Button isDisabled={true}"
          : "<Button";
        const insert =
          find === "<Button" ? "<Button isDisabled={true}" : "<Button";
        const from = code.indexOf(find);
        const next =
          code.slice(0, from) + insert + code.slice(from + find.length);
        const changes: CodeViewChange[] = [];
        ChangeSet.of(
          [{ from, to: from + find.length, insert }],
          code.length,
        ).iterChanges((fromA, toA, _fromB, _toB, inserted) =>
          changes.push({ fromA, toA, insert: inserted.toString() }),
        );
        const result = catalogCodeViewApply(
          h.workspace,
          session,
          next,
          changes,
          {
            collections: [],
            endpoints: [],
          },
        );
        expect(result.rejected).toEqual([]);
        expect(result.applied).toBe(true);
        expect(text(variable().defaultValue)).toBe(text(value));
        if (value && typeof value === "object" && !Array.isArray(value))
          for (const own of Object.keys(value))
            expect(Object.hasOwn(variable().defaultValue as object, own)).toBe(
              true,
            );
      }),
      { numRuns: 60 },
    );
  }, 120_000);
});
