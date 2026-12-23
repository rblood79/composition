import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  changedCollectionIds,
  changedRuntimeCollectionIds,
  changedDrawnIds,
  formulaCollectionIds,
} from "../rowsRefresh";

it("ADR-351 — a table known whole, or no longer, is drawn again though its rows did not change", () => {
  const rows = new Map([["parts", []]]);
  const orders = {
    id: "orders",
    schema: [
      { key: "part", reference: { collectionId: "parts", keyField: "f-id" } },
    ],
  };
  const tables = new Map<string, unknown>([
    ["parts", { id: "parts" }],
    ["orders", orders],
  ]);
  const known = { rows, whole: ["parts"] };
  const not = { rows, whole: [] };
  expect(changedDrawnIds(known, not, tables)).toEqual(["parts", "orders"]);
  expect(changedDrawnIds(not, known, tables)).toEqual(["parts", "orders"]);
  expect(changedDrawnIds(known, { ...known }, tables)).toEqual([]);
});

/**
 * 2026-10-21 레버 3a — 빌더 mount 가 바인딩 행을 무조건 다시 해석했다 (데이터 store 는 root 를
 * 열기 전에 초기화되므로 root 가 이미 그 행을 가진 상태 · 22 페이지 문서에서 첫 프레임의 ~125 ms,
 * 4x 에서 ~520 ms). mount 는 root 가 store 를 읽은 뒤 바뀐 collection 만 새로 고친다.
 */
describe("changedCollectionIds", () => {
  const table = (id: string) => ({ id });

  it("같은 snapshot 이면 비어 있다", () => {
    const map = new Map([["a", table("a")]]);
    expect(changedCollectionIds(map, map)).toEqual([]);
    expect(changedCollectionIds(new Map(map), map)).toEqual([]);
  });

  it("ADR-284 — 바뀐 collection 을 참조하는 collection 도 돌려준다 (Teams 변경 → team.name 을 읽는 Users)", () => {
    const users = {
      id: "users",
      schema: [
        {
          key: "teamId",
          reference: { collectionId: "teams", keyField: "f-tid" },
        },
      ],
    };
    const orders = { id: "orders", schema: [{ key: "id" }] };
    const previous = new Map<string, object>([
      ["teams", table("teams")],
      ["users", users],
      ["orders", orders],
    ]);
    const next = new Map<string, object>([
      ["teams", table("teams")],
      ["users", users],
      ["orders", orders],
    ]);
    expect(changedCollectionIds(next, previous)).toEqual(["teams", "users"]);
  });

  it("바뀐 · 추가 · 지운 collection 만 돌려준다", () => {
    const a = table("a");
    const previous = new Map([
      ["a", a],
      ["b", table("b")],
      ["c", table("c")],
    ]);
    const next = new Map([
      ["a", a],
      ["b", table("b")],
      ["d", table("d")],
    ]);
    expect(changedCollectionIds(next, previous).sort()).toEqual([
      "b",
      "c",
      "d",
    ]);
  });
});

describe("changedRuntimeCollectionIds (ADR-286 — API rows only)", () => {
  it("바뀐 API 행의 collection 과 그 collection 을 참조하는 collection 만 돌려준다", () => {
    const rows = [{ id: 1 }];
    const tables = new Map<string, object>([
      ["teams", { schema: [] }],
      [
        "users",
        {
          schema: [
            {
              key: "teamId",
              reference: { collectionId: "teams", keyField: "f-tid" },
            },
          ],
        },
      ],
      ["orders", { schema: [] }],
    ]);
    expect(changedRuntimeCollectionIds(new Map(), new Map(), tables)).toEqual(
      [],
    );
    expect(
      changedRuntimeCollectionIds(
        new Map([["teams", rows]]),
        new Map(),
        tables,
      ),
    ).toEqual(["teams", "users"]);
  });
});

describe("formulaCollectionIds (ADR-291 — the engine load reads computed cells again)", () => {
  it("돌려주는 것은 식이 있는 collection 뿐이다", () => {
    expect(
      formulaCollectionIds([
        { id: "orders", schema: [{}, { formula: "'f-a' * 2" }] },
        { id: "users", schema: [{}] },
      ]),
    ).toEqual(["orders"]);
  });
});

describe("CatalogBuilderCore rows refresh on mount", () => {
  it("mount 는 root 가 읽은 API 행과 다른 것만 새로 고친다 (무조건 refreshRows 금지) · 정의는 consume plan", async () => {
    const source = await readFile(
      resolve(__dirname, "../../main/CatalogBuilderCore.tsx"),
      "utf8",
    );
    const effect = source.slice(
      source.indexOf("// API rows changed"),
      source.indexOf("const quickConnect = useMemo("),
    );
    expect(effect).not.toContain("workspace.refreshRows();");
    expect(effect.replace(/\s+/g, " ")).toContain(
      "let held: DrawnRows = { rows: rowsSource, whole: [] };",
    );
    // ADR-291 (2026-10-29 live): the engine can land before the store's projection — the
    // collections with formulas are read from the document, never the store.
    const formula = effect.slice(effect.indexOf("onFormulaEngineLoaded("));
    expect(formula.replace(/\s+/g, " ")).toContain(
      "formulaCollectionIds( catalogCollectionTables(workspace.runtime.graph), )",
    );
    expect(formula.slice(0, formula.indexOf("});"))).not.toContain(
      "useDataStore.getState().collections",
    );
    // ADR-286 R8: no store subscription refreshes for definitions or project variables.
    expect(source).not.toContain("(store) => store.collections");
    expect(source).not.toContain("(store) => store.variables");
    expect(source).not.toContain("workspace.refreshState()");
    // The snapshot the root resolved its rows from.
    const boot = source.slice(
      source.indexOf("useDataStore.getState().reset();"),
      source.indexOf("opened = new CatalogWorkspace("),
    );
    expect(boot).toContain(
      "const rowsSource = useDataStore.getState().runtimeRows;",
    );
  });
});
