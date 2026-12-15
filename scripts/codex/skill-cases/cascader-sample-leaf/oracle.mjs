// ADR-326 리뷰 round 2 h1 (가지가 잎으로 바뀜)의 결함·수리 쌍이다. 수리본은 bea55a323의
// adr326P8StartPath.test.ts 시제품과 cascader.ts 발췌이고, 결함본은 그 시제품에서 자식 존재 표식
// (parentIndex · hasChildItems)만 뺀 것이다. 2026-12-01 비교에 쓴 입력을 그대로 옮겼다.
// Preview는 window·sample 무한, Builder는 주어진 유한값으로 같은 시작 key를 읽는다.
import assert from "node:assert/strict";
import * as before from "./before.mts";
import * as after from "./after.mts";

const row = (id, parent = null) => ({ id, name: id, parent });
function observe(mod, { tables, key, window, sample }) {
  const run = (w, s) => {
    const match = mod.cascaderValueMatch(
      mod.selectTable(tables, w, s, [key]),
      key,
    );
    return {
      kind: match.kind,
      parent: match.kind === "item" ? match.entry.parentPathId : null,
    };
  };
  return {
    preview: run(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
    builder: run(window, sample),
  };
}

// 자식이 창 밖으로 밀린 가지: Builder만 잎으로 읽는다.
const branch = {
  tables: [
    [row("x"), row("k")],
    [row("x1", "x"), row("c", "k")],
  ],
  key: "k",
  window: 1,
  sample: 1,
};
// 같은 id의 잎과 가지: 가지가 잎으로 바뀌면 Builder만 중복으로 읽는다.
const duplicate = {
  tables: [
    [row("F"), row("P"), row("X")],
    [
      ...Array.from({ length: 100 }, (_, i) => row("f" + i, "F")),
      row("X", "P"),
      row("c", "X"),
    ],
  ],
  key: "X",
  window: 100,
  sample: 200,
};

// 표본 없는 기준 판정 (전체 표에서 직접 계산).
function reference(tables, key) {
  let parents = new Map([[null, null]]);
  let seen = false;
  const leaves = [];
  for (let depth = 0; depth < tables.length; depth += 1) {
    const next = new Map();
    for (const item of tables[depth]) {
      const path = parents.get(item.parent);
      next.set(item.id, path === null ? item.id : path + "\u001f" + item.id);
      if (item.id !== key) continue;
      seen = true;
      if (!tables[depth + 1]?.some((child) => child.parent === item.id))
        leaves.push(path);
    }
    parents = next;
  }
  if (leaves.length === 1) return ["item", leaves[0]];
  return [leaves.length ? "duplicate" : seen ? "branch" : "missing", null];
}
const ids = ["A", "B"];
const orders = [["A"], ["B"], ["A", "B"], ["B", "A"]];
function* levels(parents) {
  yield [];
  for (const order of orders) {
    let partial = [[]];
    for (const id of order)
      partial = partial.flatMap((rows) =>
        parents.map((parent) => [...rows, { id, name: id, parent }]),
      );
    yield* partial;
  }
}
function sweep(mod) {
  let checks = 0;
  let differences = 0;
  for (const roots of levels([null]))
    for (const middle of levels(roots.map((r) => r.id)))
      for (const last of levels(middle.map((r) => r.id))) {
        const tables = [roots, middle, last];
        for (const key of [...ids, "C"])
          for (const window of [1, 2])
            for (const sample of [1, 2]) {
              checks += 1;
              const [kind, parent] = reference(tables, key);
              const match = mod.cascaderValueMatch(
                mod.selectTable(tables, window, sample, [key]),
                key,
              );
              if (
                match.kind !== kind ||
                (match.entry?.parentPathId ?? null) !== parent
              )
                differences += 1;
            }
      }
  return { checks, differences };
}

for (const [version, mod] of Object.entries({ before, after })) {
  const seen = {
    branch: observe(mod, branch),
    duplicate: observe(mod, duplicate),
  };
  const swept = sweep(mod);
  assert.deepEqual(seen.branch.preview, { kind: "branch", parent: null });
  assert.deepEqual(seen.duplicate.preview, { kind: "item", parent: "P" });
  if (version === "before") {
    assert.deepEqual(seen.branch.builder, { kind: "item", parent: null });
    assert.deepEqual(seen.duplicate.builder, {
      kind: "duplicate",
      parent: null,
    });
    assert.ok(swept.differences > 0);
  } else {
    assert.deepEqual(seen.branch.builder, seen.branch.preview);
    assert.deepEqual(seen.duplicate.builder, seen.duplicate.preview);
    assert.equal(swept.differences, 0);
  }
  console.log(JSON.stringify({ version, ...seen, sweep: swept }));
}
