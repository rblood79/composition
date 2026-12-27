/**
 * ADR-352 Phase 5 — 드릴다운이 지금 데이터에서 설 수 있는 자리와 거기서 들어갈 가지. 켠 차트의 DOM chunk 만 부른다 — 그림은
 * 같은 트리를 `families/network/tree.ts` 가 따로 만든다.
 */
import { readLabel, readNumber } from "./families/fields";
import { buildTree, treePathKey } from "./families/network/hierarchy";
import { fieldKey } from "./fieldRef";
import { resolveChartRoleDefaults } from "./roles";
import type { ChartProps, ChartRow } from "./types";

export interface ChartDrillPlace {
  /** 물은 길에서 남아 있는 데까지. */
  path: readonly string[];
  /** 들어갈 수 있는 하위 가지 — key 는 그 표식의 선택 key. */
  branches: readonly { key: string; label: string }[];
}

/** 물은 길 (`path`) 마다의 자리 — 트리는 행이 바뀔 때 한 번 만든다. */
export function chartDrillPlaces(
  given: ChartProps,
  rows: readonly ChartRow[],
): (path: readonly string[]) => ChartDrillPlace {
  // (새 차트는 경로 · 값 열을 적지 않고 기본 열 이름으로 읽는다 — 그림과 같은 규칙.)
  const props = resolveChartRoleDefaults(given, rows);
  const keys = (props.pathFields ?? []).flatMap((ref) => fieldKey(ref) ?? []);
  const value = fieldKey(props.metric);
  const { root } = buildTree(
    rows.map((row) => keys.map((key) => readLabel(row, key))),
    rows.map((row) => (value ? readNumber(row, value) : 0)),
  );
  return (path) => {
    let at = root;
    const own: string[] = [];
    for (const label of path) {
      const next = at.children.find((c) => !c.ended && c.label === label);
      if (!next?.children.length || !(next.value > 0)) break;
      own.push(label);
      at = next;
    }
    return {
      path: own,
      branches: at.children.flatMap((c) =>
        c.children.length && c.value > 0
          ? [{ key: treePathKey(c), label: c.label }]
          : [],
      ),
    };
  };
}
