import { describe, expect, it } from "vitest";
import {
  acceptLiveRows,
  expiredRows,
  type LiveBuffer,
  type LiveConfig,
  type LiveInput,
} from "../source/liveRows";

const T = Date.UTC(2026, 0, 1);
const row = (id: string, s: number, v: number) => ({
  id,
  at: new Date(T + s * 1000).toISOString(),
  v,
});
const config = (own: Partial<LiveConfig> = {}): LiveConfig => ({
  mode: "history",
  count: 1000,
  seconds: 3600,
  timeOf: (r) => {
    const t = Date.parse(String(r.at));
    return Number.isNaN(t) ? null : t;
  },
  ...own,
});
const input = (
  rows: ReturnType<typeof row>[],
  own: Partial<LiveInput> = {},
): LiveInput => ({
  source: "s",
  rows,
  keys: rows.map((r) => r.id),
  ...own,
});
const run = (
  steps: readonly LiveInput[],
  own?: Partial<LiveConfig>,
): (LiveBuffer | null)[] => {
  const out: (LiveBuffer | null)[] = [];
  let held: LiveBuffer | null = null;
  steps.forEach((step, i) => {
    held = acceptLiveRows(held, step, config(own), 1000 + i);
    out.push(held);
  });
  return out;
};
const ids = (b: LiveBuffer | null) => b?.keys.join("");

describe("ADR-352 G4b — 최근 이력", () => {
  it("새 표본은 뒤에 쌓이고, 같은 key 의 새 값은 한 번만 바뀐다", () => {
    const [, second, third] = run([
      input([row("a", 0, 1), row("b", 1, 2)]),
      input([row("b", 1, 9), row("c", 2, 3)]),
      input([row("b", 1, 9), row("c", 2, 3)]),
    ]);
    expect(ids(second!)).toBe("abc");
    expect(second!.rows.map((r) => r.v)).toEqual([1, 9, 3]);
    expect(second!.revision).toBe(2);
    // 같은 내용의 새 응답은 판본을 올리지 않고 같은 배열을 준다.
    expect(third!.revision).toBe(2);
    expect(third!.rows).toBe(second!.rows);
  });

  it("늦게 온 표본은 제 시각의 자리에, 같은 시각의 다른 관측은 둘 다", () => {
    const [, out] = run([
      input([row("a", 0, 1), row("c", 2, 3)]),
      input([row("b", 1, 2), row("d", 2, 4)]),
    ]);
    expect(ids(out!)).toBe("abcd");
  });

  it("개수 · 기간 가운데 먼저 닿는 쪽으로 자른다", () => {
    const rows = Array.from({ length: 10 }, (_, i) => row(`${i}`, i, i));
    expect(ids(run([input(rows)], { count: 3 })[0]!)).toBe("789");
    expect(ids(run([input(rows)], { seconds: 4 })[0]!)).toBe("56789");
    expect(ids(run([input(rows)], { seconds: 4, count: 2 })[0]!)).toBe("89");
  });

  it("보존 기간보다 오래된 늦은 표본은 들어오지 않는다", () => {
    const [, out] = run(
      [input([row("a", 100, 1)]), input([row("z", 0, 1), row("b", 101, 1)])],
      { seconds: 10 },
    );
    expect(ids(out!)).toBe("ab");
  });

  it("실패 · 읽는 중에는 마지막 성공값을 둔다 — 실패는 표시한다", () => {
    const [first, loading, failed, again] = run([
      input([row("a", 0, 1)]),
      input([], { notice: "loading" }),
      input([], { notice: "failed" }),
      input([row("a", 0, 1)]),
    ]);
    expect(loading).toBe(first);
    expect(failed).toMatchObject({ failed: true, at: 1000, rows: first!.rows });
    expect(again).toMatchObject({ failed: false, revision: 1 });
  });

  it("상한을 넘은 질의는 앞 결과로 가리지 않는다", () => {
    expect(
      run([input([row("a", 0, 1)]), input([], { notice: "refused" })])[1],
    ).toBeNull();
  });

  it("묻는 것이 바뀌면 답이 오기 전에도 · 거절돼도 앞의 판본을 보이지 않는다", () => {
    const a = input([row("a", 0, 1)]);
    const asked = { source: "other", stale: true };
    const [, waiting, answered] = run([
      a,
      input([row("a", 0, 1)], asked),
      input([row("b", 1, 2)], { source: "other" }),
    ]);
    expect(waiting).toBeNull();
    expect(ids(answered!)).toBe("b");
    expect(
      run([a, input([], { source: "other", notice: "failed" })])[1],
    ).toBeNull();
    // (같은 질의를 다시 읽는 중이면 그대로 둔다.)
    expect(ids(run([a, input([], { stale: true })])[1]!)).toBe("a");
  });

  it("원천이 바뀌면 이력을 새로 시작한다", () => {
    const [, out] = run([
      input([row("a", 0, 1)]),
      input([row("b", 1, 1)], { source: "other" }),
    ]);
    expect(ids(out!)).toBe("b");
    expect(out!.revision).toBe(2);
  });

  it("자리 key · 겹치는 key · 읽을 수 없는 시각이면 쌓지 않고 최신 결과만", () => {
    const rows = [row("a", 0, 1), row("b", 1, 2)];
    const [, place] = run([
      input(rows, { keys: ["row-0", "row-1"] }),
      input([row("c", 2, 3)], { keys: ["row-0"] }),
    ]);
    expect(place).toMatchObject({ plain: "key" });
    expect(place!.rows).toHaveLength(1);
    expect(run([input(rows, { keys: ["a", "a"] })])[0]).toMatchObject({
      plain: "key",
    });
    expect(run([input([{ ...row("a", 0, 1), at: "never" }])])[0]).toMatchObject(
      { plain: "time" },
    );
  });

  it("최신 결과 모드는 사라진 행을 남기지 않는다", () => {
    const [, out] = run(
      [input([row("a", 0, 1), row("b", 1, 2)]), input([row("b", 1, 2)])],
      { mode: "latest" },
    );
    expect(ids(out!)).toBe("b");
  });

  it("멈춘 판본에서 만료된 수를 센다", () => {
    const [held, live] = run(
      [
        input([row("a", 0, 1), row("b", 1, 1)]),
        input([row("c", 2, 1), row("d", 3, 1)]),
      ],
      { count: 3 },
    );
    expect(expiredRows(held!, live!)).toBe(1);
    expect(expiredRows(held!, { ...live!, source: "x" })).toBe(2);
  });
});
