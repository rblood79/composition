// Composition의 bf6ea02583^와 bf6ea02583에서 rollupCells.ts의 planOf · childIndex · withRollupCells를
// 옮겼다 (정렬 · 캐시 · 서버 우선 · 시간대 분기는 뺐다). runViewQueries · viewAggregateOf는
// view/evaluate.ts의 조건 묶음 평가(묶음 op, 읽을 조건이 없는 묶음은 건너뜀)를 이 계산이 쓰는 만큼만
// 줄인 것이다. 원천은 ADR-343 리뷰 round 3 h4다.
// 세 부모의 자식을 where로 세고 셀 값을 관찰한다.
import assert from "node:assert/strict";
import { withRollupCells as before } from "./before.mts";
import { withRollupCells as after } from "./after.mts";

const childSchema = [
  { id: "parent", key: "parent", reference: { keyField: "id" } },
  { id: "status", key: "status" },
  { id: "amount", key: "amount" },
  { id: "from", key: "from" },
  { id: "to", key: "to" },
];
const children = {
  schema: childSchema,
  periods: [{ id: "valid", start: "from", end: "to" }],
  rows: [
    { parent: "p1", status: "ok", amount: 10, from: 0, to: 100 },
    { parent: "p1", status: "bad", amount: 20, from: 0, to: 5 },
    { parent: "p1", status: "hold", amount: 30, from: 0, to: 100 },
    { parent: "p2", status: "bad", amount: 40, from: 0, to: 100 },
    { parent: "p2", status: "hold", amount: 50, from: 0, to: 100 },
    { parent: "p3", status: "hold", amount: 60, from: 0, to: 100 },
  ],
};
const parents = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];
const is = (id, value) => ({
  id,
  fields: ["data:field:status"],
  op: "equals",
  value,
});
const cells = (withRollupCells, rollup) =>
  withRollupCells(
    parents,
    [
      { id: "id", key: "id" },
      {
        id: "cell",
        key: "cell",
        rollup: {
          from: { collectionId: "children", field: "parent" },
          fn: "count",
          ...rollup,
        },
      },
    ],
    (id) => (id === "children" ? children : undefined),
    { now: 10 },
  ).map((row) => row.cell);

for (const [version, withRollupCells] of Object.entries({ before, after })) {
  const either = {
    id: "w",
    op: "or",
    items: [is("a", "ok"), is("b", "bad")],
  };
  // status = ok OR bad: 보기 조건으로 걸면 p1 2행 · p2 1행 · p3 0행이 남는다.
  const anyOf = cells(withRollupCells, { where: either });
  assert.deepEqual(anyOf, version === "before" ? [0, 0, 0] : [2, 1, 0]);
  // 같은 OR에 기간을 더하면 기간은 바깥에서 AND다 (p1의 bad 행은 기준 시각에 끝났다).
  const anyOfValid = cells(withRollupCells, { where: either, period: "valid" });
  assert.deepEqual(anyOfValid, version === "before" ? [0, 0, 0] : [1, 1, 0]);
  // 대조: 두 버전이 같은 답을 내는 정의.
  const controls = {
    all: cells(withRollupCells, {}),
    one: cells(withRollupCells, {
      where: { id: "w", op: "and", items: [is("a", "hold")] },
    }),
    period: cells(withRollupCells, { period: "valid" }),
    sum: cells(withRollupCells, {
      fn: "sum",
      field: "amount",
      where: { id: "w", op: "and", items: [is("a", "hold")] },
    }),
  };
  assert.deepEqual(controls, {
    all: [3, 2, 1],
    one: [1, 1, 1],
    period: [2, 2, 1],
    sum: [30, 50, 60],
  });
  console.log(JSON.stringify({ version, anyOf, anyOfValid, controls }));
}
