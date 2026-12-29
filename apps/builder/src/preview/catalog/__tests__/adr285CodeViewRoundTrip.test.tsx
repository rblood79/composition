import { act } from "@testing-library/react";
import { appendFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  insertNodes,
  renameNode,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  StateVariableEntry,
  ViewCondition,
  ViewConditionGroup,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { ChangeSet } from "@codemirror/state";
import type { CodeViewChange } from "../../../../../../packages/shared/src/codeView/inverse/identity";
import type { CodeViewCollection } from "../../../../../../packages/shared/src/codeView/types";
import { catalogCodeView } from "../../../builder/catalogRuntime/codeView";
import { catalogVariableCommands } from "../../../builder/catalogRuntime/stateVariables";
import {
  catalogCodeViewApply,
  catalogCodeViewSession,
  type CatalogCodeViewSession,
} from "../../../builder/catalogRuntime/codeViewEdit";
import {
  catalogCodeViewSnippetCode,
  catalogCodeViewSnippets,
} from "../../../builder/catalogRuntime/codeViewSnippets";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { codeEditorLineChanges } from "../../../builder/panels/codeView/CodeEditor";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import {
  catalogCreationProps,
  catalogPaletteDefinitionId,
} from "../../../builder/catalogRuntime/paletteInsert";
import {
  catalogFilterCommand,
  catalogOrFilterCondition,
  catalogResultCountCommand,
  catalogSortFollowCommand,
} from "../../../builder/catalogRuntime/viewAuthoring";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-285 Phase 0 (G0) — RED 8: a code edit outside the 1:1 positions (an element · a variable · a
 * `filter` term added, an element deleted or moved) is refused today; the identity of an edited
 * element (h1), the edit session's baseline (h2) and the derived lines (m3) are the review's
 * repairs. Each test states the expected behavior through `applyCode` — an edit session started on
 * the page and the editor's edit operations — so the cases stay when the apply path changes
 * (Phase 2 swaps the helper's body for the new path and turns `it.fails` into `it`).
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const HOME = "project:page:home" as EntryId<"page">;
const BODY = "project:node:home-body" as NodeId;

const USERS: CodeViewCollection = {
  id: "users",
  name: "users",
  schema: [
    { id: "u-id", key: "id", type: "string" },
    { id: "u-name", key: "name", type: "string" },
    { id: "u-age", key: "age", type: "number" },
  ],
};
/** The same collection loaded from an endpoint that carries its view in the request. */
const USERS_API: CodeViewCollection = {
  ...USERS,
  endpoint: {
    url: "https://api.example.com/users",
    querySerialization: { kind: "suffix" },
  },
};

async function open(
  types: readonly string[],
  collections: readonly CodeViewCollection[] = [],
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview([]);
  const graph = () => h.workspace.runtime.graph;
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: collections.map((collection) => ({
        ...collection,
        mockData: [],
        runtimeData: [],
        useMockData: true,
      })),
      variables: [],
      apiEndpoints: [],
    } as never);
  });
  /** A palette item (the Components panel's insert path). */
  const add = (type: string, props?: Record<string, unknown>) => {
    const definitionId = catalogPaletteDefinitionId(graph().library, type);
    const id = h.workspace.newId("node") as NodeId;
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id,
            definitionId,
            children: [],
            props: catalogCreationProps(graph(), definitionId, type, props),
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as NodeEntry,
        ],
        rootIds: [id],
        newId: h.workspace.newId,
      }),
    );
    return id;
  };
  for (const type of types) add(type);
  const color = (id: NodeId, value: string) =>
    h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        visual: { color: { kind: "set", value } },
        label: "Color",
      }),
    );
  const bind = (id: NodeId, collectionId: string) =>
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id }],
        catalogBindingRef({
          source: "dataTable",
          collectionId,
          name: collectionId,
        })!,
      ),
    );
  /** 「검색 추가」 on a bound list (the Data panel's command). */
  const search = (listId: NodeId, collection: CodeViewCollection) => {
    const field = collection.schema.find((item) => item.key === "name")!;
    const { command } = catalogFilterCommand(
      graph(),
      {
        listId,
        field: { id: field.id!, key: field.key, type: field.type },
        kind: "SearchField" as never,
        control: { insert: true },
        values: [],
        allLabel: "All",
      },
      h.workspace.newId,
    );
    h.workspace.execute(command);
  };
  const code = () =>
    catalogCodeView(graph(), HOME, {
      collections: [...collections],
      endpoints: [],
    })!.code;
  const body = () => (graph().getEntry(BODY) as NodeEntry).children;
  const node = (id: string) => graph().getEntry(id) as NodeEntry | undefined;
  const history = () => h.workspace.runtime.historyDepth.undo;
  return {
    ...h,
    graph,
    add,
    color,
    bind,
    search,
    code,
    body,
    node,
    history,
    collections,
  };
}
type Harness = Awaited<ReturnType<typeof open>>;

/** An edit operation of the editor: replace `[from, to)` of the text as it is at that point. */
interface Change {
  readonly from: number;
  readonly to: number;
  readonly insert: string;
}

/** 「코드 고치기」: the page's code at this moment (the session's baseline). */
function begin(h: Harness) {
  const session = catalogCodeViewSession(h.graph(), HOME, {
    collections: [...h.collections],
    endpoints: [],
  })!;
  return { ...session, code: session.baseline.code };
}
type Session = CatalogCodeViewSession & { code: string };

/** The text after the editor's operations, in order. */
function edited(session: Session, changes: readonly Change[]): string {
  let text = session.code;
  for (const change of changes)
    text = text.slice(0, change.from) + change.insert + text.slice(change.to);
  return text;
}

/** A change that replaces the first occurrence of `find` (at the text before it). */
function replace(text: string, find: string, insert: string): Change {
  const from = text.indexOf(find);
  if (from < 0) throw new Error(`not in the code: ${find}`);
  return { from, to: from + find.length, insert };
}

/** The editor's operations composed since the baseline (what CodeMirror hands the panel). */
function composed(
  session: Session,
  changes: readonly Change[],
): CodeViewChange[] {
  let set = ChangeSet.empty(session.code.length);
  for (const change of changes) {
    const next = ChangeSet.of([change], set.newLength);
    set = set.compose(next);
  }
  const out: CodeViewChange[] = [];
  set.iterChanges((fromA, toA, _fromB, _toB, inserted) =>
    out.push({ fromA, toA, insert: inserted.toString() }),
  );
  return out;
}

/** Apply: the edit session's code with the editor's operations (the panel's Apply). */
function applyCode(
  h: Harness,
  session: Session,
  changes: readonly Change[],
): { applied: boolean; reasons: readonly string[] } {
  const result = catalogCodeViewApply(
    h.workspace,
    session,
    edited(session, changes),
    composed(session, changes),
    { collections: [...h.collections], endpoints: [] },
  );
  // (Set `ADR285_DEBUG` to a file to see each refusal's line · reason · detail.)
  if (process.env.ADR285_DEBUG && result.rejected.length)
    appendFileSync(
      process.env.ADR285_DEBUG,
      `${JSON.stringify(result.rejected)}\n`,
    );
  return {
    applied: result.applied,
    reasons: result.rejected.map((line) => line.reason),
  };
}

const conditions = (group: ViewConditionGroup | undefined): ViewCondition[] =>
  (group?.items ?? []).flatMap((item) =>
    "items" in item ? conditions(item) : [item],
  );
const viewOf = (h: Harness, listId: NodeId) => {
  const binding = h.node(listId)!.binding!;
  if (binding.view) return binding.view;
  const view = binding.viewId ? h.graph().getEntry(binding.viewId) : undefined;
  return view?.kind === "view" ? view : undefined;
};
const textOf = (h: Harness, id: string) => {
  const write = h.node(id)?.props.children;
  return write?.kind === "set" ? write.value : undefined;
};
const colorOf = (h: Harness, id: string) => {
  const write = h.node(id)?.visual?.color as { value?: unknown } | undefined;
  return write?.value;
};
const typeOf = (h: Harness, id: string) => h.node(id)?.definitionId;

/** The whole line (with its newline) that contains `text`. */
function lineWith(code: string, text: string): string {
  const at = code.indexOf(text);
  const start = code.lastIndexOf("\n", at) + 1;
  return code.slice(start, code.indexOf("\n", at) + 1);
}

describe("ADR-285 G0 — RED 8 (code edit across the closed vocabulary)", () => {
  it("① a Text line added to the page's code adds a Text node (one Undo)", async () => {
    const h = await open(["Text"]);
    const session = begin(h);
    const line = "      <Text>Text</Text>\n";
    const change = replace(session.code, line, line + line);
    const before = h.history();
    const result = applyCode(h, session, [change]);
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.body()).toHaveLength(2);
    expect(h.body().map((id) => typeOf(h, id))).toEqual([
      "lib:definition:text",
      "lib:definition:text",
    ]);
    expect(h.history()).toBe((before ?? 0) + 1);
  });

  it("② 「검색 추가」 written as code — a variable, a SearchField, its rule and a condition", async () => {
    // (The code of the same page after the Data panel's 「검색 추가」 — applied on the page without it.)
    const target = await open(["ListBox"], [USERS]);
    target.bind(target.body()[0]! as NodeId, "users");
    target.search(target.body()[0]! as NodeId, USERS);
    const searched = target.code();

    const h = await open(["ListBox"], [USERS]);
    const list = h.body()[0]! as NodeId;
    h.bind(list, "users");
    const session = begin(h);
    const variables = h.graph().getEntry(h.graph().projectId);
    const result = applyCode(h, session, [
      { from: 0, to: session.code.length, insert: searched },
    ]);
    expect(result).toEqual({ applied: true, reasons: [] });
    const project = h.graph().getEntry(h.graph().projectId) as {
      stateVariableIds: readonly string[];
      interactionIds: readonly string[];
    };
    void variables;
    expect(project.stateVariableIds).toHaveLength(1);
    expect(h.body().map((id) => typeOf(h, id))).toContain(
      "lib:definition:origin-component-searchfield",
    );
    expect(project.interactionIds).toHaveLength(1);
    expect(conditions(viewOf(h, list)?.where)).toHaveLength(1);
    // (Round trip: the page's code is now the code that was applied.)
    expect(h.code()).toBe(searched);
  });

  it("③ a `filter` term added (`&& item.age >= 20`) adds a condition", async () => {
    const h = await open(["ListBox"], [USERS]);
    const list = h.body()[0]! as NodeId;
    h.bind(list, "users");
    h.search(list, USERS);
    const session = begin(h);
    const term = /contains\(String\(item\.name\), [A-Za-z]+\)/.exec(
      session.code,
    )![0];
    const result = applyCode(h, session, [
      replace(session.code, term, `${term} &&\n      item.age >= 20`),
    ]);
    expect(result).toEqual({ applied: true, reasons: [] });
    const added = conditions(viewOf(h, list)?.where).find(
      (condition) => condition.op === "gte",
    );
    expect(added?.value).toBe(20);
  });

  it("④ an element's lines deleted delete the node and the rules that read it (one Undo restores both)", async () => {
    const h = await open(["Text", "Button"]);
    const [, button] = h.body() as NodeId[];
    h.rule(button!, "onPress", {
      opcode: "toast",
      message: "Saved",
    } as never);
    const session = begin(h);
    const start = session.code.indexOf("      <Button");
    const end = session.code.indexOf("\n", session.code.indexOf("/>", start));
    const result = applyCode(h, session, [
      { from: start, to: end + 1, insert: "" },
    ]);
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.node(button!)).toBeUndefined();
    const project = () =>
      h.graph().getEntry(h.graph().projectId) as {
        interactionIds: readonly string[];
      };
    expect(project().interactionIds).toHaveLength(0);
    h.workspace.undo();
    expect(h.node(button!)).toBeDefined();
    expect(project().interactionIds).toHaveLength(1);
  });

  it("⑤ two elements' lines swapped move the nodes (not delete + add — style kept)", async () => {
    const h = await open([]);
    const a = h.add("Text", { children: "A" });
    const b = h.add("Text", { children: "B" });
    h.color(a, "#ff0000");
    const session = begin(h);
    // (Cut the A line, then paste it after the B line — two editor operations. ADR-296 Phase 4: a
    // styled node's line carries its class.)
    const lineA = lineWith(session.code, ">A</Text>");
    const cut = replace(session.code, lineA, "");
    const paste = replace(
      edited(session, [cut]),
      "      <Text>B</Text>\n",
      `      <Text>B</Text>\n${lineA}`,
    );
    const result = applyCode(h, session, [cut, paste]);
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.body()).toEqual([b, a]);
    expect(colorOf(h, a)).toBe("#ff0000");
  });

  describe("⑥ identity follows the editor's operations (h1)", () => {
    it("a letter typed inside one element keeps its id and style", async () => {
      const h = await open([]);
      const a = h.add("Text", { children: "A" });
      h.color(a, "#ff0000");
      const session = begin(h);
      const at = session.code.indexOf(">A</Text>") + 1;
      const result = applyCode(h, session, [
        { from: at, to: at + 1, insert: "B" },
      ]);
      expect(result).toEqual({ applied: true, reasons: [] });
      expect(h.body()).toEqual([a]);
      expect(textOf(h, a)).toBe("B");
      expect(colorOf(h, a)).toBe("#ff0000");
    });

    // (ADR-296 Phase 4 — a style is in the code now (a class on the line), so two same lines are
    // two unstyled nodes; their identity is their ids.)
    it("the second of two same lines deleted deletes the second node", async () => {
      const h = await open([]);
      const first = h.add("Text");
      const second = h.add("Text");
      void second;
      const session = begin(h);
      const line = "      <Text>Text</Text>\n";
      const at = session.code.indexOf(line) + line.length;
      const result = applyCode(h, session, [
        { from: at, to: at + line.length, insert: "" },
      ]);
      expect(result).toEqual({ applied: true, reasons: [] });
      expect(h.body()).toEqual([first]);
    });

    it("two same lines (different hidden names) pasted over as one are refused — nothing changes", async () => {
      const h = await open([]);
      const first = h.add("Text");
      const second = h.add("Text");
      // (An unstyled node's name is not in its line — the two lines are the same.)
      h.workspace.execute(renameNode({ id: first, name: "Lead" }));
      h.workspace.execute(renameNode({ id: second, name: "Note" }));
      const session = begin(h);
      const line = "      <Text>Text</Text>\n";
      const result = applyCode(h, session, [
        replace(session.code, line + line, line),
      ]);
      expect(result.applied).toBe(false);
      expect(result.reasons).toContain("ambiguousIdentity");
      expect(h.body()).toEqual([first, second]);
    });

    it("two lines selected and pasted as B · A move the nodes (blue B · red A — no letters rewritten)", async () => {
      const h = await open([]);
      const a = h.add("Text", { children: "A" });
      const b = h.add("Text", { children: "B" });
      h.color(a, "#ff0000");
      h.color(b, "#0000ff");
      const session = begin(h);
      const lineA = lineWith(session.code, ">A</Text>");
      const lineB = lineWith(session.code, ">B</Text>");
      const result = applyCode(h, session, [
        replace(session.code, lineA + lineB, lineB + lineA),
      ]);
      expect(result).toEqual({ applied: true, reasons: [] });
      expect(h.body().map((id) => [id, textOf(h, id), colorOf(h, id)])).toEqual(
        [
          [b, "B", "#0000ff"],
          [a, "A", "#ff0000"],
        ],
      );
    });
  });

  it("⑦ an edit started before a Canvas change applies nothing (h2 — the draft stays)", async () => {
    const h = await open(["Text"]);
    const session = begin(h);
    // (Meanwhile on the Canvas: a Button added.)
    const button = h.add("Button");
    const line = "      <Text>Text</Text>\n";
    const result = applyCode(h, session, [
      replace(session.code, line, line + line),
    ]);
    expect(result.applied).toBe(false);
    expect(result.reasons).toEqual(["staleBaseline"]);
    expect(h.node(button)).toBeDefined();
    expect(h.body()).toHaveLength(2);
  });

  it("⑧ a derived line changed (the reload effect) refuses the whole edit — the Text added with it too (m3)", async () => {
    const h = await open(["ListBox"], [USERS_API]);
    const list = h.body()[0]! as NodeId;
    h.bind(list, "users");
    h.search(list, USERS_API);
    const session = begin(h);
    const effect = /useEffect\(\(\) => \{ [A-Za-z]+\.reload\(\); \}/.exec(
      session.code,
    )![0];
    const end = session.code.lastIndexOf("    </>");
    const result = applyCode(h, session, [
      replace(session.code, effect, "useEffect(() => { doSomething(); }"),
      {
        from: end - 1,
        to: end - 1,
        insert: "\n      <Text>Text</Text>",
      },
    ]);
    expect(result.applied).toBe(false);
    expect(result.reasons).toEqual(["derivedChanged"]);
    expect(h.body()).toHaveLength(2);
  });
});

/**
 * ADR-285 G3 — a panel action and its code are the same document: the Data panel's action on one
 * page, its code pasted whole over the same page without it → applied, and the page's code is the
 * code pasted (the snippets are this projection).
 */
async function pasteRoundTrip(
  types: readonly string[],
  collections: readonly CodeViewCollection[],
  setup: (h: Harness) => void,
  action: (h: Harness) => void,
) {
  const target = await open(types, collections);
  setup(target);
  action(target);
  const code = target.code();
  if (process.env.ADR285_DEBUG)
    appendFileSync(process.env.ADR285_DEBUG, `----\n${code}\n`);
  const h = await open(types, collections);
  setup(h);
  const session = begin(h);
  const before = h.history() ?? 0;
  const result = applyCode(h, session, [
    { from: 0, to: session.code.length, insert: code },
  ]);
  // (One step: one Undo gives the page back as it was.)
  if (result.applied) {
    expect(h.history()).toBe(before + 1);
    h.workspace.undo();
    expect(h.code()).toBe(session.code);
    h.workspace.redo();
  }
  return { target, h, code, result };
}

/**
 * The page as a document without ids: its nodes (type · props · binding), variables, rules and
 * views — ids become their order of appearance, a variable's start as the code shows it (an empty
 * sort is `""` or `null`).
 */
function documentShape(h: Harness): unknown {
  const graph = h.graph();
  const names = new Map<string, string>();
  const name = (id: string) => {
    if (!names.has(id)) names.set(id, `#${names.size}`);
    return names.get(id)!;
  };
  const ids = (value: unknown): unknown =>
    JSON.parse(
      JSON.stringify(value ?? null).replace(
        /(project:[A-Za-z]+:[^"\\.]+|code-[\w-]+|filter-[\w-]+|or-[\w-]+)/g,
        (id) => name(id),
      ),
    );
  const node = (id: string): unknown => {
    const entry = graph.getEntry(id) as NodeEntry;
    return {
      id: name(id),
      type: entry.definitionId,
      props: ids(entry.props),
      binding: ids(entry.binding),
      children: entry.children.map(node),
    };
  };
  const project = graph.getEntry(graph.projectId) as {
    stateVariableIds: readonly string[];
    interactionIds: readonly string[];
    viewIds?: readonly string[];
  };
  const body = node(BODY);
  return {
    body,
    variables: project.stateVariableIds.map((id) => {
      const {
        id: _id,
        ownerId: _owner,
        ...rest
      } = graph.getEntry(id) as {
        id: string;
        ownerId: string;
        defaultValue: unknown;
      };
      return ids({
        id: name(id),
        ...rest,
        defaultValue: rest.defaultValue ?? "",
      });
    }),
    rules: project.interactionIds.map((id) => ids(graph.getEntry(id))),
    views: (project.viewIds ?? []).map((id) => {
      const { name: _name, ...rest } = graph.getEntry(id) as { name: string };
      return ids(rest);
    }),
  };
}

describe("ADR-285 G3 — panel action == its code pasted", () => {
  const bound = (h: Harness) => h.bind(h.body()[0]! as NodeId, "users");
  const list = (h: Harness) =>
    h.body().find((id) => h.node(id)?.binding)! as NodeId;

  it("검색 추가", async () => {
    const { target, h, code, result } = await pasteRoundTrip(
      ["ListBox"],
      [USERS],
      bound,
      (t) => t.search(list(t), USERS),
    );
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
    expect(documentShape(h)).toEqual(documentShape(target));
  });

  it("라디오로 거르기", async () => {
    const { target, h, code, result } = await pasteRoundTrip(
      ["ListBox"],
      [USERS],
      bound,
      (t) => {
        const field = USERS.schema.find((item) => item.key === "name")!;
        t.workspace.execute(
          catalogFilterCommand(
            t.graph(),
            {
              listId: list(t),
              field: { id: field.id!, key: field.key, type: field.type },
              kind: "RadioGroup" as never,
              control: { insert: true },
              values: ["Ann", "Bob"],
              allLabel: "All",
            } as never,
            t.workspace.newId,
          ).command,
        );
      },
    );
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
    expect(documentShape(h)).toEqual(documentShape(target));
  });

  it("정렬 따라가기", async () => {
    const { target, h, code, result } = await pasteRoundTrip(
      ["Table"],
      [USERS],
      bound,
      (t) =>
        t.workspace.execute(
          catalogSortFollowCommand(
            { tableId: list(t), followerIds: [] },
            t.workspace.newId,
          ).command,
        ),
    );
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
    expect(documentShape(h)).toEqual(documentShape(target));
  });

  it("결과 수 표시", async () => {
    const { target, h, code, result } = await pasteRoundTrip(
      ["ListBox"],
      [USERS],
      bound,
      (t) =>
        t.workspace.execute(
          catalogResultCountCommand(
            t.graph(),
            {
              listId: list(t),
              viewName: "users view",
              text: "{count} results",
            },
            t.workspace.newId,
          ).command,
        ),
    );
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
    expect(documentShape(h)).toEqual(documentShape(target));
  });

  it("API 요청 매개변수", async () => {
    const { target, h, code, result } = await pasteRoundTrip(
      ["ListBox"],
      [USERS_API],
      bound,
      (t) => t.search(list(t), USERS_API),
    );
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
    expect(documentShape(h)).toEqual(documentShape(target));
  });

  it("또는 조건", async () => {
    const { target, h, code, result } = await pasteRoundTrip(
      ["ListBox"],
      [USERS],
      (h) => {
        bound(h);
        h.search(list(h), USERS);
      },
      (t) => {
        const id = conditions(viewOf(t, list(t))?.where)[0]!.id;
        t.workspace.execute(catalogOrFilterCondition(list(t), id, "or-probe"));
      },
    );
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
    expect(documentShape(h)).toEqual(documentShape(target));
  });
});

describe("ADR-285 G2 — the forms read back (edits)", () => {
  it("a list written with `items={users}` is a new list connected to the data", async () => {
    const target = await open(["ListBox"], [USERS]);
    target.bind(target.body()[0]! as NodeId, "users");
    const code = target.code();
    const h = await open(["Text"], [USERS]);
    const session = begin(h);
    const result = applyCode(
      h,
      session,
      codeEditorLineChanges(session.code, code).reverse(),
    );
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
  });

  it("a prop that compares a variable (`isDisabled={count >= 3}`) is a value condition", async () => {
    const h = await open(["Button"]);
    const [button] = h.body() as NodeId[];
    const session = begin(h);
    const head = "export default function Home() {\n";
    const tag = /<Button\b/.exec(session.code)![0];
    const result = applyCode(h, session, [
      replace(
        session.code,
        head,
        `${head}  let [count, setCount] = useState(0);\n`,
      ),
      replace(
        edited(session, [
          replace(
            session.code,
            head,
            `${head}  let [count, setCount] = useState(0);\n`,
          ),
        ]),
        tag,
        `${tag} isDisabled={count >= 3}`,
      ),
    ]);
    expect(result).toEqual({ applied: true, reasons: [] });
    const write = h.node(button!)!.props.isDisabled;
    expect(write?.kind === "set" ? write.value : undefined).toMatchObject({
      kind: "when",
      op: "gte",
      value: 3,
    });
  });

  it("a date variable written as `useState<DateValue | null>(parseDate('…'))` is a `date` variable, and comes back with its import (2026-10-29)", async () => {
    const h = await open(["Button"]);
    const session = begin(h);
    const head = "export default function Home() {\n";
    const line =
      "  let [due, setDue] = useState<DateValue | null>(parseDate('2026-10-29'));\n";
    const result = applyCode(h, session, [
      replace(session.code, head, `${head}${line}`),
    ]);
    expect(result).toEqual({ applied: true, reasons: [] });
    const project = h.graph().getEntry(h.graph().projectId) as {
      stateVariableIds: readonly string[];
    };
    expect(project.stateVariableIds).toHaveLength(1);
    expect(h.graph().getEntry(project.stateVariableIds[0]!)).toMatchObject({
      kind: "stateVariable",
      name: "due",
      valueType: "date",
      defaultValue: "2026-10-29",
    });
    expect(h.code()).toContain(line);
    expect(h.code()).toContain(
      "import {parseDate, type DateValue} from '@internationalized/date';",
    );
    // (A time's start is a `Time`; none is `null` — the empty date.)
    const session2 = begin(h);
    const result2 = applyCode(h, session2, [
      replace(
        session2.code,
        line,
        "  let [due, setDue] = useState<DateValue | null>(null);\n",
      ),
    ]);
    expect(result2).toEqual({ applied: true, reasons: [] });
    const after = h.graph().getEntry(h.graph().projectId) as {
      stateVariableIds: readonly string[];
    };
    expect(after.stateVariableIds).toHaveLength(1);
    expect(h.graph().getEntry(after.stateVariableIds[0]!)).toMatchObject({
      name: "due",
      valueType: "date",
      defaultValue: "",
    });
  });

  it("a JSON start (`useState({count: 1})`) reads back — its own edit and an unrelated one both apply (review 2026-10-29 H1)", async () => {
    const h = await open(["Button"]);
    const session = begin(h);
    const head = "export default function Home() {\n";
    const line = "  let [payload, setPayload] = useState({count: 1});\n";
    expect(
      applyCode(h, session, [replace(session.code, head, `${head}${line}`)]),
    ).toEqual({ applied: true, reasons: [] });
    const project = () =>
      h.graph().getEntry(h.graph().projectId) as {
        stateVariableIds: readonly string[];
      };
    const variable = () => h.graph().getEntry(project().stateVariableIds[0]!);
    expect(variable()).toMatchObject({
      valueType: "object",
      defaultValue: { count: 1 },
    });
    expect(h.code()).toContain(line);
    const session2 = begin(h);
    expect(
      applyCode(h, session2, [replace(session2.code, "count: 1", "count: 2")]),
    ).toEqual({ applied: true, reasons: [] });
    expect(variable()).toMatchObject({ defaultValue: { count: 2 } });
    const [button] = h.body() as NodeId[];
    const session3 = begin(h);
    expect(
      applyCode(h, session3, [
        replace(session3.code, "<Button", "<Button isDisabled={true}"),
      ]),
    ).toEqual({ applied: true, reasons: [] });
    expect(h.node(button!)!.props.isDisabled).toMatchObject({ value: true });
    expect(variable()).toMatchObject({ defaultValue: { count: 2 } });
  });

  it("a JSON array start stays an array in code (`useState([1, 1, 2])`, not a Set — review 2026-10-29 M2)", async () => {
    const h = await open(["Button"]);
    const session = begin(h);
    const head = "export default function Home() {\n";
    const line = "  let [ids, setIds] = useState([1, 1, 2]);\n";
    expect(
      applyCode(h, session, [replace(session.code, head, `${head}${line}`)]),
    ).toEqual({ applied: true, reasons: [] });
    const project = h.graph().getEntry(h.graph().projectId) as {
      stateVariableIds: readonly string[];
    };
    expect(h.graph().getEntry(project.stateVariableIds[0]!)).toMatchObject({
      valueType: "array",
      defaultValue: [1, 1, 2],
    });
    expect(h.code()).toContain(line);
    expect(h.code()).not.toContain("new Set([1, 1, 2])");
  });

  it.each(["selectedKeys", "defaultSelectedKeys"])(
    "passes a JSON array directly to %s without changing its data semantics",
    async (prop) => {
      const h = await open(["ListBox", "Button"]);
      const session = begin(h);
      const head = "export default function Home() {\n";
      const line = "  let [chosen, setChosen] = useState(['a', 'a', 'b']);\n";
      expect(
        applyCode(h, session, [replace(session.code, head, `${head}${line}`)]),
      ).toEqual({ applied: true, reasons: [] });
      const id = Object.values(begin(h).baseline.symbols.variables)[0]!;
      h.declare(h.body()[0]! as NodeId, {
        selectionMode: "multiple",
        [prop]: { kind: "var", ref: `!var.${id}` },
      });
      const bound = begin(h);
      expect(bound.code).toContain(line);
      expect(bound.code).toContain(`${prop}={chosen}`);
      expect(bound.code).not.toContain(`${prop}={[chosen]}`);
      expect(
        applyCode(h, bound, [
          replace(bound.code, "<Button", "<Button isDisabled={true}"),
        ]),
      ).toEqual({ applied: true, reasons: [] });
      expect(h.graph().getEntry(id)).toMatchObject({
        defaultValue: ["a", "a", "b"],
      });
    },
  );

  it("keeps an empty legacy array on unrelated edits but saves an explicit [] with Undo/Redo", async () => {
    const h = await open(["Button"]);
    h.workspace.execute(
      catalogVariableCommands.add(HOME, "pending", h.workspace.newId),
    );
    const id = Object.values(begin(h).baseline.symbols.variables)[0]!;
    const variable = () => h.graph().getEntry(id) as StateVariableEntry;
    h.workspace.execute(catalogVariableCommands.setType(variable(), "array"));
    const session = begin(h);
    expect(session.code).toContain("useState<Selection>(new Set())");
    expect(
      applyCode(h, session, [
        replace(session.code, "<Button", "<Button isDisabled={true}"),
      ]),
    ).toEqual({ applied: true, reasons: [] });
    expect(variable().defaultValue).toBe("");
    const next = begin(h);
    expect(
      applyCode(h, next, [
        replace(next.code, "useState<Selection>(new Set())", "useState([])"),
      ]),
    ).toEqual({ applied: true, reasons: [] });
    expect(variable()).toMatchObject({ valueType: "array", defaultValue: [] });
    expect(h.code()).toContain("useState([])");
    h.workspace.undo();
    expect(variable().defaultValue).toBe("");
    h.workspace.redo();
    expect(variable().defaultValue).toEqual([]);
  });

  it("preserves JSON __proto__ own keys through code edits and Undo/Redo", async () => {
    const h = await open(["Button"]);
    h.workspace.execute(
      catalogVariableCommands.add(HOME, "payload", h.workspace.newId),
    );
    const id = Object.values(begin(h).baseline.symbols.variables)[0]!;
    const variable = () => h.graph().getEntry(id) as StateVariableEntry;
    const value = JSON.parse(
      '{"__proto__":{"enabled":true},"nested":{"__proto__":1},"count":1}',
    );
    h.workspace.execute(
      catalogVariableCommands.setJsonDefault(variable(), value),
    );
    const session = begin(h);
    expect(session.code).toContain("['__proto__']: {enabled: true}");
    expect(session.code).toContain("nested: {['__proto__']: 1}");
    expect(
      applyCode(h, session, [
        replace(session.code, "<Button", "<Button isDisabled={true}"),
      ]),
    ).toEqual({ applied: true, reasons: [] });
    expect(JSON.stringify(variable().defaultValue)).toBe(JSON.stringify(value));
    const next = begin(h);
    expect(
      applyCode(h, next, [replace(next.code, "count: 1", "count: 2")]),
    ).toEqual({ applied: true, reasons: [] });
    expect(JSON.stringify(variable().defaultValue)).toBe(
      JSON.stringify({ ...value, count: 2 }),
    );
    expect(Object.hasOwn(variable().defaultValue as object, "__proto__")).toBe(
      true,
    );
    h.workspace.undo();
    expect(JSON.stringify(variable().defaultValue)).toBe(JSON.stringify(value));
    h.workspace.redo();
    expect(JSON.stringify(variable().defaultValue)).toBe(
      JSON.stringify({ ...value, count: 2 }),
    );
  });

  it("an absolute instant (`…Z`) is `parseAbsolute('…', 'UTC')` both ways (review 2026-10-29 M3)", async () => {
    const h = await open(["Button"]);
    const session = begin(h);
    const head = "export default function Home() {\n";
    const line =
      "  let [due, setDue] = useState<DateValue | null>(parseAbsolute('2026-10-29T10:30:00Z', 'UTC'));\n";
    expect(
      applyCode(h, session, [replace(session.code, head, `${head}${line}`)]),
    ).toEqual({ applied: true, reasons: [] });
    const project = h.graph().getEntry(h.graph().projectId) as {
      stateVariableIds: readonly string[];
    };
    expect(h.graph().getEntry(project.stateVariableIds[0]!)).toMatchObject({
      valueType: "date",
      defaultValue: "2026-10-29T10:30:00Z",
    });
    expect(h.code()).toContain(line);
    expect(h.code()).not.toContain("parseZonedDateTime");
  });

  it("a literal sort written (`toSorted` by a field, descending) sorts the list's view", async () => {
    const h = await open(["ListBox"], [USERS]);
    const list = h.body()[0]! as NodeId;
    h.bind(list, "users");
    h.search(list, USERS);
    const session = begin(h);
    const end = /contains\(String\(item\.name\), [A-Za-z]+\)\);/.exec(
      session.code,
    )![0];
    const result = applyCode(h, session, [
      replace(
        session.code,
        end,
        `${end.slice(0, -1)}\n    .toSorted((a, b) => collator.compare(String(a.age), String(b.age)) * -1);`,
      ),
    ]);
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(viewOf(h, list)?.sort).toEqual([
      { field: ["data:field:u-age"], direction: "descending" },
    ]);
  });
});

describe("ADR-285 G3 — snippets: a snippet's code is its panel action's document", () => {
  const TEXT = {
    allLabel: "All",
    countText: "{count} results",
    viewName: (list: string) => `${list} view`,
  };
  const bound = (h: Harness) => {
    const list = h.body()[0]! as NodeId;
    h.bind(list, "users");
    return list;
  };
  const tables = (h: Harness) =>
    h.collections.map((collection) => ({
      ...collection,
      mockData: [],
      useMockData: true,
    }));
  /** The page's snippet `kind` (the first) — its code, applied as the editor would. */
  const viaSnippet = async (
    type: string,
    collection: CodeViewCollection,
    kind: string,
  ) => {
    const h = await open([type], [collection]);
    bound(h);
    const session = begin(h);
    const data = { collections: [...h.collections], endpoints: [] };
    const snippet = catalogCodeViewSnippets(
      h.graph().commandReader,
      HOME,
      tables(h),
      data,
    ).find((item) => item.kind === kind)!;
    expect(snippet).toBeDefined();
    const code = (await catalogCodeViewSnippetCode({
      graph: h.graph(),
      session,
      edited: session.code,
      changes: [],
      data,
      tables: tables(h),
      newId: h.workspace.newId,
      snippet,
      text: TEXT,
    }))!;
    // (As the editor writes it: the lines that differ — later ones first, offsets stay valid.)
    const result = applyCode(
      h,
      session,
      [...codeEditorLineChanges(session.code, code)].reverse(),
    );
    return { h, code, result };
  };
  const viaPanel = async (
    type: string,
    collection: CodeViewCollection,
    action: (h: Harness, list: NodeId) => void,
  ) => {
    const h = await open([type], [collection]);
    action(h, bound(h));
    return h;
  };
  const name = USERS.schema.find((item) => item.key === "name")!;
  const field = { id: name.id!, key: name.key, type: name.type };
  const filter = (kind: string) => (h: Harness, list: NodeId) =>
    h.workspace.execute(
      catalogFilterCommand(
        h.graph(),
        {
          listId: list,
          field,
          kind: kind as never,
          control: { insert: true },
          values: [],
          allLabel: TEXT.allLabel,
        } as never,
        h.workspace.newId,
      ).command,
    );
  const cases: [
    string,
    string,
    CodeViewCollection,
    (h: Harness, list: NodeId) => void,
  ][] = [
    ["검색 추가", "search", USERS, filter("SearchField")],
    ["라디오로 거르기", "radio", USERS, filter("RadioGroup")],
    [
      "정렬 따라가기",
      "sortFollow",
      USERS,
      (h, list) =>
        h.workspace.execute(
          catalogSortFollowCommand(
            { tableId: list, followerIds: [] },
            h.workspace.newId,
          ).command,
        ),
    ],
    [
      "결과 수 표시",
      "resultCount",
      USERS,
      (h, list) =>
        h.workspace.execute(
          catalogResultCountCommand(
            h.graph(),
            { listId: list, viewName: "users view", text: TEXT.countText },
            h.workspace.newId,
          ).command,
        ),
    ],
    ["API 요청 매개변수", "requestParam", USERS_API, filter("SearchField")],
  ];
  it.each(cases)("%s", async (_, kind, collection, action) => {
    const type = kind === "sortFollow" ? "Table" : "ListBox";
    const { h, code, result } = await viaSnippet(type, collection, kind);
    expect(result).toEqual({ applied: true, reasons: [] });
    expect(h.code()).toBe(code);
    const panel = await viaPanel(type, collection, action);
    expect(h.code()).toBe(panel.code());
    expect(documentShape(h)).toEqual(documentShape(panel));
  });
});

describe("ADR-352 G7 — a range condition reads back from the request", () => {
  it("another parameter removed, the range stays as it was", async () => {
    const h = await open(["ListBox", "Chart"], [USERS_API]);
    const [list, chart] = h.body() as [NodeId, NodeId];
    h.bind(list, "users");
    h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: chart }],
        props: {
          chartType: { kind: "set", value: "line" },
          zoomControls: { kind: "set", value: true },
        },
      }),
    );
    h.workspace.execute(
      catalogFilterCommand(
        h.graph(),
        {
          listId: list,
          field: { id: "u-age", key: "age", type: "number" },
          kind: "Chart:range",
          control: { nodeId: chart },
          values: [],
          allLabel: "All",
        },
        h.workspace.newId,
      ).command,
    );
    h.search(list, USERS_API);
    const [range] = conditions(viewOf(h, list)?.where);
    const session = begin(h);
    expect(session.code).toContain(
      "if (!(!ageFilter?.start && !ageFilter?.end)) url.searchParams.append('age_gte'",
    );
    const line = lineWith(session.code, "append('name");
    expect(applyCode(h, session, [replace(session.code, line, "")])).toEqual({
      applied: true,
      reasons: [],
    });
    const left = conditions(viewOf(h, list)?.where);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({
      fields: range!.fields,
      op: "between",
      value: range!.value,
    });
    expect(left[0]).not.toHaveProperty("skip");
  });
});

/**
 * 2026-12-29: a Tab moved into another Tabs takes its TabPanel along (`moveNodes`) — the code says
 * where each element is, so an edit that moves the Tab's lines alone moves the Tab alone.
 */
it("a Tab's lines moved into another Tabs, its TabPanel's left: applied as written", async () => {
  const h = await open(["Tabs", "Tabs"]);
  const under = (id: string): string[] => {
    const entry = h.node(id)!;
    return [
      id,
      ...[
        ...entry.children,
        ...entry.descendantOverrides.flatMap((item) =>
          item.kind === "fillSlot" ? item.childIds : [],
        ),
      ].flatMap(under),
    ];
  };
  const keyed = (tabs: string, prop: "id" | "itemId", key: string) =>
    under(tabs).filter((id) => {
      const write = h.node(id)!.props[prop];
      return write?.kind === "set" && write.value === key;
    });
  const [first, second] = h.body();
  for (const prop of ["id", "itemId"] as const)
    h.workspace.execute(
      setFields({
        targets: keyed(first!, prop, "tab-1").map((id) => ({
          kind: "node" as const,
          id: id as NodeId,
        })),
        props: { [prop]: { kind: "set", value: "uniq" } },
      }),
    );
  const session = begin(h);
  const from = session.code.indexOf('<Tab id="uniq"');
  expect(from).toBeGreaterThan(0);
  const start = session.code.lastIndexOf("\n", from) + 1;
  const close = session.code.indexOf("}} />", from);
  const lines = session.code.slice(
    start,
    session.code.indexOf("\n", close) + 1,
  );
  const cut = { from: start, to: start + lines.length, insert: "" };
  const rest = edited(session, [cut]);
  const at = rest.lastIndexOf("</TabList>");
  const into = rest.lastIndexOf("\n", at) + 1;
  expect(
    applyCode(h, session, [cut, { from: into, to: into, insert: lines }]),
  ).toEqual({ applied: true, reasons: [] });
  expect(keyed(first!, "id", "uniq")).toEqual([]);
  expect(keyed(second!, "id", "uniq")).toHaveLength(1);
  expect(keyed(first!, "itemId", "uniq")).toHaveLength(1);
});
