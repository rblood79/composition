import { describe, expect, it } from "vitest";
import type {
  CollectionPeriod,
  ViewCondition,
} from "../../catalog/document/types";
import {
  serializeViewQueries,
  viewQueryLimits,
  type EndpointQuerySerialization,
} from "../view/serialize";

/**
 * ADR-343 Phase 3 — the request a period condition makes (breakdown §3.1 「서버 요청」): `body`
 * carries it with the viewer's zone only when the endpoint declares `periodTimeZone`; `suffix`
 * carries one top-level `validAt` over the `asOfServer` period as the as-of parameter; anything else
 * is `PERIOD` and the view loads whole (`load: "all"`).
 */
const SCHEMA = [
  { id: "f-s", key: "installed", type: "string" },
  { id: "f-e", key: "removed", type: "string" },
  { id: "f-ws", key: "warrantyFrom", type: "string" },
  { id: "f-we", key: "warrantyTo", type: "string" },
  { id: "f-due", key: "due", type: "date" },
];
const PERIODS: CollectionPeriod[] = [
  { id: "mount", start: "f-s", end: "f-e", asOfServer: true },
  { id: "warranty", start: "f-ws", end: "f-we", dateOnly: true },
];
const NOW = Date.UTC(2026, 11, 11, 16, 30); // 12/11 16:30 UTC = 12/12 01:30 in Seoul
const period = (
  id: string,
  extra: Partial<ViewCondition> = {},
): ViewCondition => ({
  id: `c-${id}`,
  fields: [],
  period: id,
  op: "validAt",
  ...extra,
});
const serialize = (
  serialization: EndpointQuerySerialization,
  items: ViewCondition[],
  options: { periods?: CollectionPeriod[]; timeZone?: string } = {},
  op: "and" | "or" = "and",
) =>
  serializeViewQueries(
    serialization,
    {
      queries: [{ where: { id: "w", op, items } }],
      schema: SCHEMA,
      resolve: (value) => ({ value }),
      periods: options.periods ?? PERIODS,
      now: NOW,
      timeZone: options.timeZone ?? "Asia/Seoul",
    },
    "POST",
  );
const codes = (result: { warnings: { code: string }[] }) =>
  result.warnings.map((warning) => warning.code);

describe("body — the period item carries the viewer's zone, only where declared", () => {
  const body: EndpointQuerySerialization = {
    kind: "body",
    periodTimeZone: true,
  };
  it("an endpoint with `periodTimeZone` gets the item: field keys · `timeZone` · a date as its day · a time as a Z instant", () => {
    const result = serialize(body, [
      period("mount", { value: "2026-12-12" }),
      period("warranty", {
        op: "overlaps",
        value: ["2026-12-01", "2026-12-31T09:00:00Z"],
      }),
    ]);
    expect(codes(result)).toEqual([]);
    expect(result.load).toBeUndefined();
    expect(result.body?.where).toEqual({
      op: "and",
      items: [
        {
          period: { start: "installed", end: "removed" },
          op: "validAt",
          value: "2026-12-12",
          timeZone: "Asia/Seoul",
        },
        {
          period: { start: "warrantyFrom", end: "warrantyTo" },
          op: "overlaps",
          value: ["2026-12-01", "2026-12-31T09:00:00.000Z"],
          timeZone: "Asia/Seoul",
        },
      ],
    });
  });
  it("no value is 「now」 — the item carries none (the server's clock); `endIncluded` goes with it", () => {
    const result = serialize(body, [period("warranty", { value: undefined })], {
      periods: [{ ...PERIODS[1]!, endIncluded: true }],
    });
    expect(result.body?.where).toEqual({
      op: "and",
      items: [
        {
          period: {
            start: "warrantyFrom",
            end: "warrantyTo",
            endIncluded: true,
          },
          op: "validAt",
          timeZone: "Asia/Seoul",
        },
      ],
    });
  });
  it("two viewers' zones make two requests (Seoul ≠ UTC) — the server judges each by its own", () => {
    const items = [period("mount", { value: "2026-12-12" })];
    const seoul = serialize(body, items, { timeZone: "Asia/Seoul" });
    const utc = serialize(body, items, { timeZone: "UTC" });
    expect(JSON.stringify(seoul.body)).not.toBe(JSON.stringify(utc.body));
  });
  it("an endpoint without `periodTimeZone`: no item, `PERIOD`, the view loads whole", () => {
    const result = serialize({ kind: "body" }, [
      period("mount", { value: "2026-12-12" }),
    ]);
    expect(codes(result)).toContain("PERIOD");
    expect(result.load).toBe("all");
    expect(JSON.stringify(result.body ?? {})).not.toContain("installed");
  });
  it("keeps inverted and zero-length ranges local even with a declared server timezone", () => {
    for (const end of ["2026-12-11", "2026-12-12"]) {
      const result = serialize(body, [
        period("mount", { op: "overlaps", value: ["2026-12-12", end] }),
      ]);
      expect(codes(result)).toContain("PERIOD");
      expect(result.load).toBe("all");
      expect(result.body?.where).toBeUndefined();
    }
  });
});

describe("suffix — the as-of parameter carries one validAt of the asOfServer period", () => {
  const suffix: EndpointQuerySerialization = {
    kind: "suffix",
    asOfParam: "asOf",
  };
  it("a value-less validAt over a non-dateOnly period sends this session's instant (or the server's own 「now」)", () => {
    const sent = serialize(suffix, [period("mount")]);
    expect(sent.params).toEqual([["asOf", "2026-12-11T16:30:00.000Z"]]);
    const own = serialize({ ...suffix, asOfNowValue: "now" }, [
      period("mount"),
    ]);
    expect(own.params).toEqual([["asOf", "now"]]);
  });
  it("a time asked is sent as that absolute instant; a date asked of an instant period is `PERIOD`", () => {
    expect(
      serialize(suffix, [
        period("mount", { value: "2026-12-12T09:00:00+09:00" }),
      ]).params,
    ).toEqual([["asOf", "2026-12-12T00:00:00.000Z"]]);
    const dated = serialize(suffix, [period("mount", { value: "2026-12-12" })]);
    expect(dated.params).toEqual([]);
    expect(codes(dated)).toEqual(["PERIOD"]);
    expect(dated.load).toBe("all");
  });
  it("a `dateOnly` asOfServer period sends the viewer's local day — 12/12 in Seoul, 12/11 in UTC", () => {
    const only: CollectionPeriod[] = [
      {
        id: "mount",
        start: "f-s",
        end: "f-e",
        asOfServer: true,
        dateOnly: true,
      },
    ];
    const seoul = serialize(suffix, [period("mount")], {
      periods: only,
      timeZone: "Asia/Seoul",
    });
    const utc = serialize(suffix, [period("mount")], {
      periods: only,
      timeZone: "UTC",
    });
    expect(seoul.params).toEqual([["asOf", "2026-12-12"]]);
    expect(utc.params).toEqual([["asOf", "2026-12-11"]]);
  });
  it("a day-only notation (`compactDate`) writes a dateOnly period's day; an instant period cannot be written in it", () => {
    const compact = { ...suffix, asOfEncoding: "compactDate" };
    const only: CollectionPeriod[] = [
      {
        id: "mount",
        start: "f-s",
        end: "f-e",
        asOfServer: true,
        dateOnly: true,
      },
    ];
    expect(
      serialize(compact, [period("mount")], { periods: only }).params,
    ).toEqual([["asOf", "20261212"]]);
    const instant = serialize(compact, [period("mount")]);
    expect(instant.params).toEqual([]);
    expect(codes(instant)).toEqual(["PERIOD"]);
  });
  it("another period's validAt (the warranty) is `PERIOD` and loads whole; only the mount period's reaches the parameter", () => {
    const result = serialize(suffix, [
      period("mount"),
      period("warranty", { value: "2026-12-12" }),
    ]);
    expect(result.params).toEqual([["asOf", "2026-12-11T16:30:00.000Z"]]);
    expect(codes(result)).toEqual(["PERIOD"]);
    expect(result.load).toBe("all");
  });
  it("two validAt on the asOfServer period, an overlaps, a lone one under an `or`, or no `asOfParam`: none is sent", () => {
    for (const result of [
      serialize(suffix, [period("mount"), period("mount", { id: "c-2" })]),
      serialize(suffix, [
        period("mount", { op: "overlaps", value: ["2026-12-01", ""] }),
      ]),
      serialize(suffix, [period("mount")], {}, "or"),
      serialize({ kind: "suffix" }, [period("mount")]),
    ]) {
      expect(result.params).toEqual([]);
      expect(codes(result)).toContain("PERIOD");
      expect(result.load).toBe("all");
    }
  });
  it("loads whole when the flat format omits the periods inside an OR", () => {
    const result = serialize(
      suffix,
      [period("mount"), period("warranty", { value: "2026-12-12" })],
      {},
      "or",
    );
    expect(result.params).toEqual([]);
    expect(codes(result)).toContain("OR_GROUP");
    expect(codes(result)).toContain("PERIOD");
    expect(result.load).toBe("all");
  });
  it("ignores a disabled period in an OR", () => {
    const result = serialize(
      suffix,
      [
        period("mount", { enabled: false }),
        { id: "f1", fields: [["data:field:f-s"]], op: "equals", value: "a" },
        { id: "f2", fields: [["data:field:f-e"]], op: "equals", value: "b" },
      ],
      {},
      "or",
    );
    expect(codes(result)).toEqual(["OR_GROUP"]);
  });
  it("withinNext is local even if the endpoint declares a custom suffix for it", () => {
    const due: ViewCondition = {
      id: "due",
      fields: [["data:field:f-due"]],
      op: "withinNext",
      value: 3,
      unit: "day",
    };
    for (const format of [
      { ...suffix, pageSize: 1 },
      { ...suffix, pageSize: 1, suffixes: { withinNext: "_next" } },
    ]) {
      const result = serialize(format, [due]);
      expect(codes(result)).toEqual(["PERIOD"]);
      expect(result.params).toEqual([
        ["_page", "1"],
        ["_limit", "1"],
      ]);
      expect(result.load).toBe("all");
    }
    const warnings = viewQueryLimits(suffix, {
      schema: SCHEMA,
      periods: PERIODS,
      queries: [
        {
          where: {
            id: "outer",
            op: "or",
            items: [period("mount"), { id: "inner", op: "and", items: [due] }],
          },
        },
      ],
    });
    expect(warnings).toContainEqual({ code: "PERIOD", conditionId: "due" });
    expect(warnings).toContainEqual({ code: "PERIOD", conditionId: "c-mount" });
  });
});
