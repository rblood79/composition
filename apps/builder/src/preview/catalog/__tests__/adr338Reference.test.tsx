import { act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  InteractionEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { codeViewDataOf } from "../../../builder/catalogRuntime/codeView";
import {
  catalogCodeViewPlan,
  catalogCodeViewSession,
} from "../../../builder/catalogRuntime/codeViewEdit";
import {
  catalogReferenceValueCommand,
  catalogViewFields,
} from "../../../builder/catalogRuntime/viewAuthoring";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-338 G3 — a running list of Users whose `team` points at Teams (its key field is `code`, not
 * `id`): the author's 「참조 값 표시」 puts the stored path token in the row, the Preview shows the
 * target's name, and nothing a rule · an edit · a save sends out carries a reference cell. The
 * target an endpoint fills loads with the list, every page (사용자 결정 5).
 */
afterEach(() => {
  vi.restoreAllMocks();
});
const HOME = "project:page:home" as EntryId<"page">;
const settle = () =>
  act(async () => {
    for (let i = 0; i < 30; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const TEAM_ROWS = [
  { code: "a", name: "Alpha" },
  { code: "b", name: "Beta" },
  { code: "c", name: "Gamma" },
];
const TEAMS = {
  id: "teams",
  name: "Teams",
  schema: [
    { id: "f-code", key: "code", type: "string" },
    { id: "f-tname", key: "name", type: "string" },
  ],
  keyField: "f-code",
  mockData: TEAM_ROWS as Record<string, unknown>[],
  useMockData: true,
};
const USERS = {
  id: "users",
  name: "Users",
  schema: [
    { id: "f-uid", key: "id", type: "string" },
    { id: "f-uname", key: "name", type: "string" },
    {
      id: "5b1c2d3e-0000-4000-8000-00000000000a",
      key: "team",
      type: "reference",
      reference: { collectionId: "teams", keyField: "f-code" },
    },
  ],
  mockData: [
    { id: "u1", name: "Kim", team: "a" },
    { id: "u2", name: "Park", team: "c" },
    { id: "u3", name: "Lee", team: "gone" },
  ],
  useMockData: true,
};
const LOG = {
  id: "log",
  name: "Log",
  schema: [],
  mockData: [],
  useMockData: true,
};
const SAVE = {
  id: "save",
  name: "save",
  baseUrl: "https://api.example.test",
  method: "POST",
  path: "/save",
};

async function open(
  teams: Record<string, unknown> = TEAMS,
  endpoints: Record<string, unknown>[] = [SAVE],
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["GridList"]);
  const list = h.ids[0] as NodeId;
  const collections = [teams, USERS, LOG];
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections,
      variables: [],
      apiEndpoints: endpoints,
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: list }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "users",
        name: "Users",
      })!,
    ),
  );
  h.workspace.execute(
    setFields({
      targets: [{ kind: "node", id: list }],
      props: { selectionMode: { kind: "set", value: "multiple" } },
      label: "Selection",
    }),
  );
  const field = catalogViewFields(USERS, collections as never).find(
    (item) => item.key === "team.name",
  )!;
  const { command, created } = catalogReferenceValueCommand(
    h.workspace.runtime.graph,
    { listId: list, field },
    h.workspace.newId,
  );
  h.workspace.execute(command);
  h.flush();
  await settle();
  const rows = () => [
    ...(h.element(list)?.querySelectorAll('[role="row"]') ?? []),
  ];
  const names = () =>
    rows().map((row) =>
      (
        /(Kim|Park|Lee).*?(Alpha|Beta|Gamma|Omega)?$/.exec(
          row.textContent ?? "",
        ) ?? []
      ).slice(1, 3),
    );
  return { ...h, list, rows, names, text: created.textId, collections };
}
const cellsIn = (value: unknown): boolean =>
  JSON.stringify(value).includes('"team.');

describe("ADR-338 — a running list reads past its reference", () => {
  it("「참조 값 표시」 stores the path by ids, and the rows show the target's name (empty when it is gone)", async () => {
    const h = await open();
    const text = h.workspace.runtime.graph.getEntry(h.text);
    expect(text).toMatchObject({
      props: {
        children: {
          value: "{#5b1c2d3e-0000-4000-8000-00000000000a.#f-tname}",
        },
      },
    });
    expect(text && "binding" in text && text.binding).toBeFalsy();
    expect(h.names()).toEqual([
      ["Kim", "Alpha"],
      ["Park", "Gamma"],
      ["Lee", undefined],
    ]);
    // (A target row's edit in the running app — the rows follow in the same step.)
    act(() => {
      h.session.update("teams", "a", { name: "Omega" });
    });
    await settle();
    expect(h.names()[0]).toEqual(["Kim", "Omega"]);
    h.view.unmount();
  });

  it("a rule sends the stored rows whole, and reads past the reference by path", async () => {
    const h = await open();
    const bodies: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response("{}", {
        headers: { "content-type": "application/json" },
      });
    });
    const press = (action: unknown) =>
      h.rule(
        h.list,
        "onSelectionChange",
        action as InteractionEntry["actions"][number],
      );
    press({
      opcode: "callEndpoint",
      endpointId: "data:endpoint:save",
      body: "!item.keys",
    });
    await userEvent.setup().click(h.rows()[0]!);
    await settle();
    expect(bodies.at(-1)).toEqual([{ id: "u1", name: "Kim", team: "a" }]);
    press({
      opcode: "callEndpoint",
      endpointId: "data:endpoint:save",
      body: "!item.keys.team.name",
    });
    await userEvent.setup().click(h.rows()[1]!);
    await settle();
    expect(bodies.at(-1)).toEqual(["Alpha", "Gamma"]);
    // (A collection with no schema keeps every key it is given — none is a cell.)
    h.declare(h.list, { selectionMode: "single" });
    press({
      opcode: "append",
      collectionId: "data:collection:log",
      value: "!item.keys",
    });
    await userEvent.setup().click(h.rows()[2]!);
    await settle();
    expect(h.session.collectionItems("log").length).toBeGreaterThan(0);
    expect(cellsIn(h.session.collectionItems("log"))).toBe(false);
    expect(cellsIn(h.session.itemsByKeys("users", "all"))).toBe(false);
    h.view.unmount();
  });

  it("an edit by a cell's name is refused, and the store's rows hold none", async () => {
    const h = await open();
    const result = h.session.updateMany("users", [
      { key: "u1", fields: { "team.name": "Hacked" } },
    ]);
    expect(result.skipped).toEqual({ unknown: 1 });
    act(() => {
      h.session.update("users", "u1", { name: "Kim2" });
    });
    expect(cellsIn(h.session.collectionItems("users"))).toBe(false);
    expect(cellsIn(h.session.collectionItems("teams"))).toBe(false);
    h.view.unmount();
  });

  it("the code reads the target with `targetRow` by its key field (ADR-347 — one row holding it), the stored ids as field names — and reads back", async () => {
    const h = await open();
    const graph = h.workspace.runtime.graph;
    const data = codeViewDataOf(h.collections as never, [] as never);
    const session = catalogCodeViewSession(graph, HOME, data)!;
    const { code } = session.baseline;
    expect(code).toContain(
      "${targetRow(teams, 'code', item?.team)?.name ?? ''}",
    );
    expect(code).toContain("import teams from './data/teams'");
    expect(code).not.toContain("5b1c2d3e");
    expect(
      catalogCodeViewPlan({
        reader: graph.commandReader,
        session,
        edited: code,
        changes: [],
        data,
        newId: h.workspace.newId,
        strict: true,
      }).rejected,
    ).toEqual([]);
    h.view.unmount();
  });

  it("사용자 결정 5 — the target an endpoint pages loads with the list, every page", async () => {
    const urls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      urls.push(`${url.pathname}${url.search}`);
      const page = Number(url.searchParams.get("page") || 1);
      return new Response(
        JSON.stringify({
          items: TEAM_ROWS.slice((page - 1) * 2, page * 2),
          next: page === 1 ? "2" : null,
        }),
        { headers: { "content-type": "application/json" } },
      );
    });
    const h = await open(
      { ...TEAMS, mockData: [], runtimeData: [], useMockData: false },
      [
        {
          id: "list",
          name: "listTeams",
          baseUrl: "https://api.example.test",
          method: "GET",
          path: "/teams",
          targetCollection: "Teams",
          queryParams: [{ key: "page", value: "{{ cursor }}" }],
          responseMapping: { dataPath: "items", cursorPath: "next" },
        },
      ],
    );
    await settle();
    // (Teams' own first page, then the references' list of every page — apart from it.)
    expect(urls).toEqual(["/teams", "/teams", "/teams?page=2"]);
    expect(h.names().slice(0, 2)).toEqual([
      ["Kim", "Alpha"],
      ["Park", "Gamma"],
    ]);
    h.view.unmount();
  });
});
