import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../../../../../../packages/rendering/src/chart/computeChartScene";
import { loadChartFamily } from "../../../../../../packages/rendering/src/chart/families/registry";
import { chartSeriesItems } from "../../../../../../packages/rendering/src/chart/seriesItems";
import {
  chartItemFields,
  chartItemsOf,
  chartRowKeys,
} from "../../../../../../packages/rendering/src/chart/selection";
import { catalogBoundRows } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { catalogFilterTreeRead } from "../../../../../../packages/shared/src/catalog/runtime/filterScope";
import { catalogTableStateRowSlices } from "../../../../../../packages/shared/src/catalog/runtime/tableRowSlices";
import { catalogRowSlicesView } from "../../../../../../packages/shared/src/catalog/runtime/tableStateQuery";
import { resolveRuleValue } from "../../../../../../packages/shared/src/interactions/valueRef";
import { catalogValueOptions } from "../../../builder/panels/interactions/valueOptions";
import { catalogChartItems } from "../../../../../../packages/shared/src/catalog/runtime/chartItems";
import { catalogCompletePages } from "../../../../../../packages/shared/src/catalog/runtime/wholePages";

/**
 * ADR-327 Phase 0 (G0) — the design review's probes (round 1 · round 2, `.agent/runs/adr327-codex-design-r1/`
 * · `-r2/` `contracts.ts`) kept in the repository. Each case pins **today's** behaviour — the gap the
 * ADR fills. The Phase named in a case turns its expectation over (the case is then rewritten to the
 * repaired result, not deleted).
 */
beforeAll(async () => {
  await loadChartFamily("kpi");
  await loadChartFamily("category");
  await loadChartFamily("geo");
});

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-sku", key: "sku", type: "string" },
];
const source = (mockData: Record<string, unknown>[]) =>
  ({
    id: "items",
    name: "Items",
    schema: SCHEMA,
    mockData,
    keyField: "f-id",
    useMockData: true,
  }) as never;
const REF = { collectionId: "data:collection:items", fieldMap: {} };
const read = (
  binding: unknown,
  rows: Record<string, unknown>[],
  slices?: unknown,
) =>
  catalogBoundRows(
    binding as never,
    [source(rows)],
    "items",
    100,
    0,
    slices as never,
  )!.map((row) => row.key);
/** A Chart's rows (`"records"`) — the keys the resolver gives it beside the rows (`dataKeys`). */
const records = (binding: unknown, rows: Record<string, unknown>[]) =>
  catalogBoundRows(binding as never, [source(rows)], "records")!;

describe("ADR-327 F7 · h3 — a row's key (Phase 1 — Decision 4)", () => {
  const ROWS = [
    { id: "r1", name: "A", sku: "S1" },
    { id: "r2", name: "B", sku: "S2" },
  ];

  it("a Table keyed by `fieldMap.value` and one keyed by the collection's key field differ", () => {
    expect(
      read({ ...REF, fieldMap: { value: "data:field:f-sku" } }, ROWS),
    ).toEqual(["S1", "S2"]);
    expect(read(REF, ROWS)).toEqual(["r1", "r2"]);
  });

  it("round 2 h2 — a repeated key value is numbered by the rows read (`A~1`), so the same row's key moves", () => {
    const rows = [
      { id: "r1", sku: "A", name: "pencil" },
      { id: "r2", sku: "A", name: "needle" },
    ];
    const bySku = { ...REF, fieldMap: { value: "data:field:f-sku" } };
    expect(read(bySku, rows)).toEqual(["A", "A~1"]);
    // Only `needle` left: it is now `A` — the key a whole-read Chart gives `pencil`.
    expect(
      read(
        bySku,
        rows,
        catalogTableStateRowSlices({ search: "needle" }, [{ key: "name" }]),
      ),
    ).toEqual(["A"]);
  });

  it("a Chart's rows carry the collection's default key — the Table's own key for the same collection (oracle)", () => {
    // (Before: `String(index)` — "0" · "1".)
    const chart = records(REF, ROWS);
    expect(chart.map((row) => row.key)).toEqual(read(REF, ROWS));
    const props = { dataKeys: chart.map((row) => row.key) };
    const values = chart.map((row) => row.values);
    expect(chartRowKeys(props, values)).toEqual(["r1", "r2"]);
    // `idKey` — the Chart's key column, as a Table's `fieldMap.value`: the same keys.
    expect(chartRowKeys({ ...props, idKey: "sku" }, values)).toEqual(
      read({ ...REF, fieldMap: { value: "data:field:f-sku" } }, ROWS),
    );
  });

  it("h2 — a repeated value is the same key on the Chart (no `~N`), whatever rows were read", () => {
    const rows = [
      { id: "r1", sku: "A", name: "pencil" },
      { id: "r2", sku: "A", name: "needle" },
    ];
    expect(chartRowKeys({ idKey: "sku" }, rows)).toEqual(["A", "A"]);
    // (Both rows are the key's items — not one picked.)
    const scatter = {
      ...CHART_DEFAULT_PROPS,
      chartType: "scatter",
      dimension: "x",
      metric: "y",
      color: "",
      idKey: "sku",
    };
    const points = rows.map((row, i) => ({ ...row, x: i, y: i }));
    expect(
      chartItemsOf(scatter as never, points, ["A"]).map((item) => item.name),
    ).toEqual(["pencil", "needle"]);
    // `rows.duplicateKey` — a warning (the rows are selected together).
    expect(
      scene({ ...scatter, showTooltip: false }, points).diagnostics?.find(
        (d) => d.code === "rows.duplicateKey",
      ),
    ).toMatchObject({ severity: "warning", value: "A" });
    expect(
      (scene({ ...scatter, idKey: "name" }, points).diagnostics ?? []).some(
        (d) => d.code === "rows.duplicateKey",
      ),
    ).toBe(false);
  });
});

describe("ADR-327 F15 · m1 — a fuzzy search moved into a scope tree (Phase 5 carries the match)", () => {
  const rows = [{ id: "r1", name: "needle" }];

  it("Phase 5: the scope's search condition carries the Table's match — `ndl` finds `needle` as the Table's own fuzzy slice does; without it (「포함」) nothing", () => {
    const slices = catalogTableStateRowSlices(
      { search: "ndl" },
      [{ key: "name" }],
      { searchMatch: "fuzzy" },
    );
    expect(read(REF, rows, slices)).toEqual(["r1"]);
    // (The Table's request translation has no match — a request carries no grades.)
    const view = catalogRowSlicesView(slices, SCHEMA as never)!.where!;
    expect("match" in (view[0] as object)).toBe(false);
    const scope = (match?: "fuzzy") =>
      catalogFilterTreeRead({
        id: "root",
        op: "and",
        items: [{ ...view[0], ...(match ? { match } : {}) }],
      })!;
    expect(read(REF, rows, { where: scope("fuzzy") })).toEqual(["r1"]);
    expect(read(REF, rows, { where: scope() })).toEqual([]);
  });

  it("Phase 5: the ranking is the Table's own search only — a list reading the scope's fuzzy search keeps its rows' order", () => {
    // (`a x b x c` is a worse match of 「abc」 than `abc` — the Table puts `abc` first.)
    const ranked = [
      { id: "r1", name: "a x b x c" },
      { id: "r2", name: "abc" },
    ];
    const slices = catalogTableStateRowSlices(
      { search: "abc" },
      [{ key: "name" }],
      { searchMatch: "fuzzy" },
    );
    expect(read(REF, ranked, slices)).toEqual(["r2", "r1"]);
    const view = catalogRowSlicesView(slices, SCHEMA as never)!.where!;
    const where = catalogFilterTreeRead({
      id: "root",
      op: "and",
      items: [{ ...view[0], match: "fuzzy" }],
    })!;
    expect(read(REF, ranked, { where })).toEqual(["r1", "r2"]);
  });

  it("round 2 m1 — the scope tree's reading keeps `match: fuzzy` on `table-search` only (no `search` field)", () => {
    const item = (id: string, extra: Record<string, unknown>) => ({
      id,
      fields: [["data:field:f-name"]],
      op: "contains",
      value: "ndl",
      ...extra,
    });
    const tree = catalogFilterTreeRead({
      id: "root",
      op: "and",
      items: [
        item("table-search", { match: "fuzzy", search: "fuzzy" }),
        item("by-name", { match: "fuzzy" }),
      ],
    } as never);
    expect(tree!.items[0]).toMatchObject({ match: "fuzzy" });
    expect("search" in (tree!.items[0] as object)).toBe(false);
    expect("match" in (tree!.items[1] as object)).toBe(false);
    const other = catalogFilterTreeRead({
      id: "root",
      op: "and",
      items: [item("table-search", { match: "contains" })],
    } as never);
    expect("match" in (other!.items[0] as object)).toBe(false);
  });
});

const ROWS = [
  { id: "r1", name: "A", sku: "S1", v: 40 },
  { id: "r2", name: "B", sku: "S2", v: 60 },
];
const PIE = {
  ...CHART_DEFAULT_PROPS,
  chartType: "pie",
  dimension: "name",
  metric: "v",
  color: "",
  showLegend: true,
  showTooltip: true,
};
const scene = (
  props: Record<string, unknown>,
  rows: readonly Record<string, unknown>[] = ROWS,
) =>
  computeChartScene(
    props as never,
    rows,
    { width: 480, height: 300 },
    CHART_DEFAULT_METRICS,
  );

describe("ADR-327 F13 · h4 — a category legend over one series (Phase 4 hides by the legend item)", () => {
  it("a pie lists two categories in its legend while its series identity is one", () => {
    expect(scene(PIE).legend?.items.map((item) => item.text.text)).toEqual([
      "A",
      "B",
    ]);
    expect(chartSeriesItems(PIE as never, ROWS, 6)).toHaveLength(1);
  });
});

describe("ADR-327 F14 · h5 — targets are tied to the tooltip (Phase 2 makes them for selection · action)", () => {
  it("a gauge with categories has two targets, none once the tooltip is off", () => {
    const gauge = { ...PIE, chartType: "gauge" };
    expect(
      scene(gauge).targets?.map((t) => ({
        id: t.id,
        title: t.title,
        rows: t.rows,
      })),
    ).toEqual([
      { id: "value-0", title: "A", rows: [0] },
      { id: "value-1", title: "B", rows: [1] },
    ]);
    expect(scene({ ...gauge, showTooltip: false }).targets).toEqual([]);
  });

  it("m3 — a sparkline without a category draws a target per row (the `row` key kind)", () => {
    expect(
      scene({ ...PIE, chartType: "sparkline", dimension: "" }).targets?.map(
        (t) => t.rows,
      ),
    ).toEqual([[0], [1]]);
  });
});

describe("ADR-327 F17 · m4 — the Interactions value picker (Phase 3 lists a Chart's item fields)", () => {
  const values = (items?: unknown) =>
    catalogValueOptions({
      eventArgs: ["key"],
      variables: [],
      items: items as never,
    }).map((option) => option.value);

  it("without an owner's items only `!event.key`; a collection's schema never offers a computed `count`", () => {
    expect(values()).toEqual(["!event.key"]);
    const raw = values({ fields: SCHEMA, single: true });
    expect(raw).toContain("!item.key.sku");
    expect(raw).not.toContain("!item.key.count");
  });

  it("Phase 1 — the item field list is the role table's (`chartItemFields` — Phase 3 gives it to the picker)", () => {
    const columns = ["id", "name", "sku", "v"];
    const fields = (extra: Record<string, unknown>) =>
      chartItemFields(
        { ...CHART_DEFAULT_PROPS, color: "", ...extra } as never,
        columns,
      );
    // derived — a histogram's computed bins.
    expect(fields({ chartType: "histogram", metric: "v" })).toEqual([
      "binStart",
      "binEnd",
      "count",
    ]);
    // group — the key roles' columns + the summed values.
    expect(
      fields({ chartType: "lollipop", dimension: "name", metric: "v" }),
    ).toEqual(["name", "v"]);
    // row — the source's columns.
    expect(
      fields({ chartType: "scatter", dimension: "v", metric: "v" }),
    ).toEqual(columns);
  });
});

describe("ADR-327 §3 — a one-target form's `onAction` (Phase 1 — the Chart's provider gives the merged row)", () => {
  it("the Chart's provider: an empty key list (`onAction`'s `\"\"`) is the one target's merged row", () => {
    const gauge = {
      chartType: "gauge",
      dimension: "",
      metric: "total",
      data: [{ total: 20 }, { total: 32 }],
    };
    const value = (key: string) =>
      resolveRuleValue("!item.key.total", {
        event: { key },
        itemsOf: (keys: readonly string[] | "all") =>
          catalogChartItems(gauge, keys),
      } as never);
    expect(value("")).toEqual({ ok: true, value: 52 });
  });

  it("a group Chart's `!item` is the merged mark — its key roles + the summed value", () => {
    const lollipop = {
      chartType: "lollipop",
      dimension: "name",
      metric: "v",
      data: [
        { id: "r1", name: "A", v: 40 },
        { id: "r2", name: "A", v: 2 },
        { id: "r3", name: "B", v: 60 },
      ],
    };
    expect(catalogChartItems(lollipop, ['["A"]'])).toEqual([
      { name: "A", v: 42 },
    ]);
    expect(catalogChartItems(lollipop, "all")).toHaveLength(2);
    // A row key (`r1`) is not a key of a group Chart's marks.
    expect(catalogChartItems(lollipop, ["r1"])).toEqual([]);
  });

  it("round 2 — the value reference itself: an empty key looks up no rows (the provider decides)", () => {
    const seen: unknown[] = [];
    const action = (key: string) =>
      resolveRuleValue("!item.key.total", {
        event: { key },
        itemsOf: (keys: readonly string[]) => {
          seen.push(keys);
          return keys.length ? [{ total: 52 }] : [];
        },
      } as never);
    expect(action("")).toEqual({ ok: true, value: undefined });
    expect(action("gauge-total")).toMatchObject({ value: 52 });
    expect(seen).toEqual([[], ["gauge-total"]]);
  });
});

describe("ADR-327 Phase 1 수리 검증 — `!item` · the pages", () => {
  const CITY_ROWS = [
    { id: "o1", city: "Seoul", price: 10 },
    { id: "o2", city: "Busan", price: 5 },
    { id: "o3", city: "Seoul", price: 1 },
  ];

  it("H7 — a one-series bar (no series field): its items are the categories, merged", () => {
    expect(
      catalogChartItems(
        {
          chartType: "bar",
          dimension: "city",
          metric: "price",
          color: "",
          data: CITY_ROWS,
        },
        "all",
      ),
    ).toEqual([
      { city: "Seoul", price: 11 },
      { city: "Busan", price: 5 },
    ]);
  });

  it('M3 — `!item("all")` of a row Chart is the rows its marks drew (a point off the globe is none)', () => {
    const props = {
      ...CHART_DEFAULT_PROPS,
      chartType: "map",
      dimension: "lon",
      metric: "lat",
      labelField: "name",
      showTooltip: true,
    } as never;
    const rows = [
      { id: "seoul", name: "Seoul", lon: 127, lat: 37.5 },
      { id: "bad", name: "bad", lon: 0, lat: 99 },
    ];
    const drawn = scene(props, rows).targets;
    expect(drawn?.length).toBe(1);
    expect(
      chartItemsOf(props, rows, "all", drawn).map((item) => item.id),
    ).toEqual(["seoul"]);
  });

  it("M1 — a numbered last page that is full names a next page; the total says the rows are whole (no page past it)", async () => {
    const asked: string[] = [];
    const whole = await catalogCompletePages(
      { items: [1, 2], cursor: "2", total: 4 },
      4,
      async (cursor) => {
        asked.push(cursor);
        return { items: [3, 4], cursor: "3", total: 4 };
      },
    );
    expect(whole.items).toEqual([1, 2, 3, 4]);
    expect(asked).toEqual(["2"]);
  });
});

describe("ADR-327 Phase 1 수리 검증 2 — keys · pages · drawn marks", () => {
  const groupKeys = (
    collections: unknown[],
    binding: Record<string, unknown>,
  ) =>
    catalogBoundRows(binding as never, collections as never, "records")!.map(
      (row) => row.key,
    );
  const CITIES = {
    id: "orders",
    useMockData: true,
    mockData: [
      { id: "o1", city: "Seoul", price: 10 },
      { id: "o2", city: "Busan", price: 5 },
      { id: "o3", city: "Seoul", price: 1 },
    ],
    schema: [
      { id: "f-id", key: "id", type: "string" },
      { id: "f-city", key: "city", type: "string" },
      { id: "f-price", key: "price", type: "number" },
    ],
  };
  const NONE = { id: "where", op: "and", items: [] };
  const BY_CITY = {
    where: NONE,
    groupBy: [["data:field:f-city"]],
    aggregates: [{ fn: "count", as: "n" }],
  };

  it("H6 — a view after the grouping (a sort) keeps the group keys (before: `row-1` · `row-2` — the place in the answer)", () => {
    const sorted = (direction: "asc" | "desc") =>
      groupKeys([CITIES], {
        collectionId: "data:collection:orders",
        fieldMap: {},
        query: {
          queries: [
            BY_CITY,
            {
              where: NONE,
              sort: [{ id: "s", field: ["data:field:n"], direction }],
            },
          ],
        },
      });
    expect([...sorted("asc")].sort()).toEqual(['["Busan"]', '["Seoul"]']);
  });

  it("H6 — a grouping by a reference path keys a group by its value (`team.name`)", () => {
    const users = {
      id: "users",
      useMockData: true,
      mockData: [
        { id: "u1", teamId: "t1" },
        { id: "u2", teamId: "t2" },
        { id: "u3", teamId: "t1" },
      ],
      schema: [
        { id: "uid", key: "id", type: "string" },
        {
          id: "team",
          key: "teamId",
          type: "reference",
          reference: { collectionId: "teams", keyField: "tid" },
        },
      ],
    };
    const teams = {
      id: "teams",
      useMockData: true,
      mockData: [
        { id: "t1", name: "Red" },
        { id: "t2", name: "Blue" },
      ],
      schema: [
        { id: "tid", key: "id", type: "string" },
        { id: "tname", key: "name", type: "string" },
      ],
    };
    const keys = groupKeys([users, teams], {
      collectionId: "data:collection:users",
      fieldMap: {},
      query: {
        queries: [
          {
            where: NONE,
            groupBy: [["data:field:team", "data:field:tname"]],
            aggregates: [{ fn: "count", as: "n" }],
          },
        ],
      },
    });
    expect(keys).toHaveLength(2);
    expect(keys.some((key) => /^row-/.test(key))).toBe(false);
    expect(keys.join()).toContain("Red");
    expect(keys.join()).toContain("Blue");
  });

  it("M1 — a page that names a cursor already asked for: not whole, even when its rows reach the total", async () => {
    await expect(
      catalogCompletePages(
        { items: [{ city: "Seoul", n: 3 }], cursor: "2", total: 2 },
        10,
        async () => ({
          items: [{ city: "Seoul", n: 3 }],
          cursor: "2",
          total: 2,
        }),
      ),
    ).rejects.toThrow();
  });

  it("M3 — a scene that drew no mark (every point off the globe) has no items; one that makes no targets (tooltip off) keeps the rows", () => {
    const map = {
      ...CHART_DEFAULT_PROPS,
      chartType: "map",
      dimension: "lon",
      metric: "lat",
      labelField: "name",
      showTooltip: true,
    };
    const rows = [{ id: "bad", name: "bad", lon: 0, lat: 99 }];
    const empty = scene(map, rows);
    expect(empty.empty).toBe(true);
    // (The host records a scene that drew nothing as no targets — `FamilySceneHost`.)
    expect(chartItemsOf(map as never, rows, "all", [])).toEqual([]);
    const quiet = { ...map, showTooltip: false };
    const ok = [{ id: "seoul", name: "Seoul", lon: 127, lat: 37.5 }];
    expect(
      chartItemsOf(quiet as never, ok, "all", scene(quiet, ok).targets).map(
        (item) => item.id,
      ),
    ).toEqual(["seoul"]);
  });
});
