import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import { catalogLocalToday } from "../filterRelativeDates";

/**
 * ADR-343 Phase 0 (G0) — 지금 사실 셋을 「실패하는 시험」 으로 고정했다. F9 · F10 은 Phase 3 에서 고쳐져 `it` 이 됐다 (F9 는 연산자를 `equals` 로 바로잡음 — 처음 핀의 `eq` 는 없는 연산자라 다른 이유로도 실패했다). 남은 핀은 없다 —
 * 고칠 Phase 가 사실을 바꾸면 이 시험이 통과로 뒤집혀 `it.fails` 가 실패하고, 그때 `it` 로 바꾼다.
 * F9 (`@today` 가 글자로 비교됨 → Phase 3) · F10 (날짜가 넘어가도 보기 결과가 같음 → Phase 3) ·
 * F17 (참조 경로 열의 합 → Phase 4 — 고쳐져 `it`). 기대값은 아래 작은 표에서 손으로 쓴다.
 */
const SCHEMA = [
  { id: "o-id", key: "id", type: "string" },
  { id: "o-day", key: "day", type: "date" },
];
const sourcesOf = (rows: Record<string, unknown>[]) => [
  {
    id: "orders",
    name: "Orders",
    schema: SCHEMA as never,
    mockData: rows as never,
    useMockData: true,
  },
];
const bindingOf = (op: string, value: unknown, unit?: string) => ({
  collectionId: "data:collection:orders" as const,
  fieldMap: {},
  query: {
    queries: [
      {
        where: {
          id: "where",
          op: "and" as const,
          items: [
            {
              id: "c",
              fields: [["data:field:o-day" as const]],
              op,
              value,
              ...(unit ? { unit } : {}),
            },
          ],
        },
      },
    ],
    values: {},
    names: [],
  },
});
const idsOf = (binding: unknown, rows: Record<string, unknown>[]) =>
  catalogBoundRows(binding as never, sourcesOf(rows))!.map(
    (row) => row.values.id,
  );

describe("ADR-343 Phase 0 — 지금 사실 (고치는 Phase 에서 it 로 바뀐다)", () => {
  afterEach(() => vi.useRealTimers());

  // F9 — 상대 날짜 토큰은 필터 트리에서만 풀린다. 바인딩의 보기에 적으면 글자로 비교된다.
  it("F9: 바인딩 보기의 `@today` 는 오늘 날짜로 풀린다 (Phase 3 — 고쳐짐)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 12, 12, 0, 0)); // 지역 시각 정오
    const today = catalogLocalToday();
    expect(today).toBe("2026-12-12");
    const rows = [
      { id: "a", day: today },
      { id: "b", day: "2026-12-01" },
    ];
    expect(idsOf(bindingOf("equals", "@today"), rows)).toEqual(["a"]);
  });

  // F10 — 결과 memo 의 키에 날짜가 없다. 같은 원본 행 배열이면 날짜가 넘어가도 같은 결과다.
  it("F10: 날짜가 넘어가면 `withinLast` 보기의 결과가 바뀐다 (Phase 3 — 고쳐짐)", () => {
    const rows = [{ id: "a", day: "2026-12-12" }];
    const sources = sourcesOf(rows); // 같은 원본 행 배열을 두 번 읽는다
    const binding = bindingOf("withinLast", 1, "day");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-12T12:00:00Z"));
    const first = catalogBoundRows(binding as never, sources)!.map(
      (row) => row.values.id,
    );
    vi.setSystemTime(new Date("2026-12-15T12:00:00Z")); // 사흘 뒤 (어느 시간대에서나 날짜가 넘어감)
    const later = catalogBoundRows(binding as never, sources)!.map(
      (row) => row.values.id,
    );
    expect(first).toEqual(["a"]);
    expect(later).toEqual([]);
  });

  // F17 — 참조 경로 열의 합은 대상 행의 값이 그것을 가리키는 행 수만큼 더해진다 (10 + 10 + 5 = 25 —
  // 대상 값의 합은 10 + 5 = 15). 사용자 결정 7 의 권장안 (칸을 비운다) 이 확정되면 기대값이 빈 값이다.
  it("F17: 참조 경로를 건넌 열의 합은 값을 내지 않는다 (결정 7 — Phase 4 고쳐짐)", () => {
    const teams = {
      id: "teams",
      name: "Teams",
      useMockData: true,
      schema: [
        { id: "t-key", key: "code", type: "string" },
        { id: "t-size", key: "size", type: "number" },
      ],
      mockData: [
        { code: "a", size: 10 },
        { code: "b", size: 5 },
      ],
    };
    const users = {
      id: "users",
      name: "Users",
      useMockData: true,
      schema: [
        { id: "u-id", key: "id", type: "string" },
        {
          id: "u-team",
          key: "team",
          type: "reference",
          reference: {
            collectionId: "data:collection:teams",
            keyField: "t-key",
          },
        },
      ],
      mockData: [
        { id: "1", team: "a" },
        { id: "2", team: "a" },
        { id: "3", team: "b" },
      ],
    };
    const rows = catalogBoundRows(
      {
        collectionId: "data:collection:users",
        fieldMap: {},
        query: {
          values: {},
          names: [],
          queries: [
            {
              where: { id: "w", op: "and", items: [] },
              aggregates: [
                {
                  fn: "sum",
                  field: ["data:field:u-team", "data:field:t-size"],
                  as: "total",
                },
              ],
            },
          ],
        },
      } as never,
      [users, teams] as never,
    )!;
    expect(rows[0]!.values.total ?? null).toBeNull();
  });
});
