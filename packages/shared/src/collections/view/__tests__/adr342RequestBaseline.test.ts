import { describe, expect, it } from "vitest";
import type { ViewQuery } from "../../../catalog/document/types";
import type { ViewRunField } from "../evaluate";
import { serializeViewQueries } from "../serialize";

const SCHEMA: ViewRunField[] = [
  { id: "f-status", key: "status", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-age", key: "age", type: "number" },
];
const run = (
  query: ViewQuery,
  kind: "suffix" | "body",
  page?: { cursor?: string },
) =>
  serializeViewQueries(
    { kind },
    {
      queries: [query],
      schema: SCHEMA,
      resolve: (value) => ({ value }),
    },
    kind === "body" ? "POST" : "GET",
    page,
  );
const many = (count: number) =>
  Array.from({ length: count }, (_, i) => `s${i}`);
const cond = (op: "equals" | "oneOf", value: string | string[]): ViewQuery => ({
  where: {
    id: "w",
    op: "and",
    items: [{ id: "c", fields: [["data:field:f-status"]], op, value }],
  },
  sort: [{ field: ["data:field:f-age"], direction: "descending" }],
});

/**
 * 손으로 적은 기대값 (2026-12-13 HEAD `b40c07829e` 의 실제 요청을 읽고 확정). Phase 2 가 `serialize.ts`
 * 를 고치기 전 대조군 — 설정을 바꾸지 않은 endpoint 의 요청은 글자까지 같아야 한다 (HC5). `oneOf` 값 수
 * 상한은 없다: `suffix` 101 개 · `body` 1,001 개도 경고 없이 그대로 간다.
 */
describe("ADR-342 HC5 — 설정을 바꾸지 않은 endpoint 의 요청 글자 기준선 (Phase 0 대조군)", () => {
  it("suffix: 같음 + 정렬은 `_sort` · `_order` 두 파라미터", () => {
    expect(run(cond("equals", "open"), "suffix")).toEqual({
      params: [
        ["status", "open"],
        ["_sort", "age"],
        ["_order", "desc"],
      ],
      warnings: [],
    });
  });
  it("body: where · sort · page · total 한 JSON", () => {
    expect(run(cond("equals", "open"), "body", { cursor: "c1" })).toEqual({
      params: [],
      body: {
        where: {
          op: "and",
          items: [{ fields: ["status"], op: "equals", value: "open" }],
        },
        sort: { field: "age", direction: "descending" },
        page: { cursor: "c1" },
        total: true,
      },
      warnings: [],
    });
  });
  it("suffix `oneOf` 101 개: 값마다 같은 key 가 반복되고 경고 0", () => {
    const sent = run(cond("oneOf", many(101)), "suffix");
    expect(sent.warnings).toEqual([]);
    const statuses = sent.params.filter(([key]) => key === "status");
    expect(statuses).toHaveLength(101);
    expect(statuses[0]).toEqual(["status", "s0"]);
    expect(statuses.at(-1)).toEqual(["status", "s100"]);
  });
  it("body `oneOf` 1,001 개: 목록 그대로 실리고 경고 0", () => {
    const sent = run(cond("oneOf", many(1001)), "body");
    expect(sent.warnings).toEqual([]);
    const items = (sent.body as { where: { items: { value: string[] }[] } })
      .where.items;
    expect(items[0]!.value).toHaveLength(1001);
    expect(items[0]!.value.at(-1)).toBe("s1000");
  });
});
