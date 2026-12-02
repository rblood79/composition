/**
 * 고친 버그를 속성으로 — 연결된 Cascader 의 단계 표가 바뀐 뒤 (ADR-326).
 *
 * - 575bd2524: 하위 단계에 따로 연결한 표 (`levelParent`) 의 행이 바뀌면 그 단계 목록만 다시 해석해,
 *   여는 Button 의 값 글자 · drill 경로 줄 · 「뒤로」 · 중복 key 알림이 옛 상태로 남았다.
 *   → 세 방식 · 열림 여부 · 값과 무관하게, 단계 표 행을 어떤 순서로 바꿔도 (빼기 · 이름 바꾸기 · key
 *     겹침) 증분 갱신 뒤 모든 record 가 같은 문서 · 데이터로 새로 만든 root 와 같게 그려진다.
 *
 * 한 입력씩의 정답은 `adr326ValueWriteScale.test.ts` 「a level table's rows refreshed」.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { drawn, open } from "./support/cascaderScene";

const ROWS = [0, 1].flatMap((i) =>
  Array.from({ length: 4 }, (_, j) => ({
    id: `R${i}-${j}`,
    name: `Child ${i}-${j}`,
    parent: `R${i}`,
  })),
);

/** A level table: some of the rows, some renamed, maybe one key repeated. */
const table = fc
  .record({
    kept: fc.subarray(ROWS),
    renamed: fc.subarray(ROWS.map((row) => row.id)),
    repeated: fc.option(fc.constantFrom(...ROWS), { nil: undefined }),
  })
  .map(({ kept, renamed, repeated }) => [
    ...kept.map((row) =>
      renamed.includes(row.id) ? { ...row, name: `${row.name}!` } : row,
    ),
    ...(repeated ? [{ ...repeated, name: "Again" }] : []),
  ]);

const changed = (a: Map<string, string>, b: Map<string, string>) =>
  [...new Set([...a.keys(), ...b.keys()])].filter(
    (id) => a.get(id) !== b.get(id),
  );

describe("bound Cascader — a level table's rows refreshed (575bd2524)", () => {
  it("after any row changes, every record draws as a fresh root's", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("columns" as const, "tree" as const, "drill" as const),
        fc.boolean(),
        fc.constantFrom(...ROWS.map((row) => row.id)),
        fc.array(table, { minLength: 1, maxLength: 4 }),
        async (mode, defaultOpen, defaultValue, tables) => {
          const roots = [0, 1].map((i) => ({ id: `R${i}`, name: `Root ${i}` }));
          const level2 = [...ROWS];
          const { workspace, fresh } = await open(
            roots,
            { mode, defaultOpen, defaultValue },
            { level2 },
          );
          for (const rows of tables) {
            level2.splice(0, level2.length, ...rows);
            workspace.refreshRows(["t2"]);
            expect(
              changed(drawn(workspace), drawn(fresh())),
              JSON.stringify(rows),
            ).toEqual([]);
          }
        },
      ),
      { numRuns: 25 },
    );
  }, 300_000);
});
