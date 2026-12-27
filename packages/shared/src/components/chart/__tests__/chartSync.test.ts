/** ADR-352 Phase 3 (G3) — 묶음 전달: 범위 격리 · 재전파 0 · 마지막 발신자만 지운다. 받은 횟수를 센다. */
import { describe, expect, it } from "vitest";
import {
  chartSyncKey,
  joinChartSync,
  sendChartSync,
  type ChartSyncMessage,
} from "../chartSync";

function member(key: string, item = "") {
  const self = {};
  const got: ChartSyncMessage[] = [];
  const leave = joinChartSync(key, self, item, (m) => got.push(m));
  return {
    got,
    leave,
    point: (label: string | null) =>
      sendChartSync(key, self, {
        kind: "active",
        value: label === null ? null : { label },
      }),
    range: (from: number | null, field = "f") =>
      sendChartSync(key, self, {
        kind: "range",
        value: {
          field,
          range: from === null ? null : { scale: "time", from, to: from + 1 },
        },
      }),
  };
}

describe("chartSync", () => {
  it("보낸 쪽은 받지 않고, 나머지는 한 번씩만 받는다", () => {
    const key = chartSyncKey({ page: "p" }, "count");
    const [a, b, c] = [member(key), member(key), member(key)];
    a.point("Mon");
    expect([a.got.length, b.got.length, c.got.length]).toEqual([0, 1, 1]);
    a.range(1);
    expect([a.got.length, b.got.length, c.got.length]).toEqual([0, 2, 2]);
    [a, b, c].forEach((m) => m.leave());
  });

  it("같은 이름이라도 다른 페이지로는 가지 않는다", () => {
    const a = member(chartSyncKey({ page: "one" }, "g"));
    const b = member(chartSyncKey({ page: "two" }, "g"));
    a.point("Mon");
    a.range(1);
    expect(b.got).toEqual([]);
    a.leave();
    b.leave();
  });

  it("구간은 같은 반복 항목 안에서만, 가리킴은 묶음 전체로", () => {
    const key = chartSyncKey(undefined, "rows");
    const a = member(key, "r1");
    const same = member(key, "r1");
    const other = member(key, "r2");
    a.range(1);
    a.point("Mon");
    expect(same.got.map((m) => m.kind)).toEqual(["range", "active"]);
    expect(other.got.map((m) => m.kind)).toEqual(["active"]);
    [a, same, other].forEach((m) => m.leave());
  });

  it("다른 쪽이 가리키는 동안의 늦은 해제는 버린다", () => {
    const key = chartSyncKey(undefined, "last");
    const [a, b, c] = [member(key), member(key), member(key)];
    a.point("Mon");
    b.point("Tue");
    // 넘겨받은 쪽에 남은 앞 쪽의 표시는 거둔다.
    expect(b.got.at(-1)).toEqual({ kind: "active", value: null });
    a.point(null);
    expect(c.got.length).toBe(2);
    b.point(null);
    expect(c.got.at(-1)).toEqual({ kind: "active", value: null });
    [a, b, c].forEach((m) => m.leave());
  });

  it("축마다 따로 — 다른 열이 되돌려도 내 구간은 남는다", () => {
    const key = chartSyncKey(undefined, "axes");
    const [a, b] = [member(key), member(key)];
    a.range(1, "month");
    b.range(2, "base");
    a.range(null, "month");
    const late = member(key);
    expect(late.got).toMatchObject([
      { kind: "range", value: { field: "base", range: { from: 2 } } },
    ]);
    [a, b, late].forEach((m) => m.leave());
  });

  it("늦게 들어온 쪽이 지금 구간을 받고, 정한 쪽이 떠나면 풀린다", () => {
    const key = chartSyncKey(undefined, "late");
    const a = member(key);
    a.range(5);
    const b = member(key);
    expect(b.got).toHaveLength(1);
    a.leave();
    expect(b.got.at(-1)).toMatchObject({
      kind: "range",
      value: { range: null },
    });
    const c = member(key);
    expect(c.got).toEqual([]);
    b.leave();
    c.leave();
  });
});
