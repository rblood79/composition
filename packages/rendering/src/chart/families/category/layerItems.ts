/**
 * ADR-328 Phase 3 — 레이어 표식의 선택 key 와 `!item` 항목 (breakdown §6.2). 극좌표 · 직교 묶음이 같이 쓴다.
 *
 * | 표식                  | key                        | 항목                     |
 * | --------------------- | -------------------------- | ------------------------ |
 * | 레이어 조합의 base 점 | `[표식 key, ["base"]]`     | 그 원본 행               |
 * | 범주 레이어           | `[범주 값, ["layer", id]]` | 범주 열 + 레이어 값의 합 |
 * | 점 레이어             | `[행 key, ["layer", id]]`  | 그 원본 행               |
 */
import { CHART_BUDGET_DEFAULTS } from "../../budget";
import { resolveChartLayers } from "../../layers";
import { resolveChartRoleDefaults } from "../../roles";
import { toFiniteNumber } from "../../scales";
import { chartRowKeys } from "../../selection";
import type { ChartTarget } from "../../types";
import { fieldKey, readLabel } from "../fields";
import { applyChartRowPolicy } from "../rowPolicy";
import type { ChartLayerItems } from "../types";

/** key 를 읽는다 — 레이어 표식이면 `{ layer }`, base 점이면 `{ base: 벗긴 key }`, 그 밖은 null. */
export function readLayerKey(
  key: string,
): { layer: string } | { base: string } | null {
  if (!key.startsWith("[")) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(key);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length !== 2) return null;
  const [head, tag] = parsed as [unknown, unknown];
  if (!Array.isArray(tag) || typeof head !== "string") return null;
  if (tag.length === 1 && tag[0] === "base") return { base: head };
  if (tag.length === 2 && tag[0] === "layer" && typeof tag[1] === "string")
    return { layer: tag[1] };
  return null;
}

const isLayerKey = (key: string | undefined) => {
  const read = key === undefined ? null : readLayerKey(key);
  return read !== null && "layer" in read;
};

/**
 * 항목은 행에서 읽는다 — 그린 대상 (`targets`) 은 base 가 읽을 것을 추리는 데만 쓴다. 규칙의 앞 Do 가 변수를 쓰면
 * Chart 의 행 배열이 새로 와 그린 대상이 아직 없다 (2026-12-03 live — 둘째 Do 의 `!item` 이 비었다).
 */
export const layerItems: ChartLayerItems = (
  inputProps,
  rows,
  wanted,
  targets,
) => itemsOf(inputProps, rows, wanted, targets);

/**
 * 행 상한 (`rowCap`) 을 쓰는 family 의 항목 — Chart 가 그리는 행만 읽는다 (category family: `categoryContext` 가
 * 모델에 앞 행만 넣는다). 행을 먼저 합치는 base (lollipop — 행 정책) 는 상한이 **합친 행**에 걸린다: 남은 합친 행의
 * 원본 행이 모두 그려진다. 종료 리뷰 2 · 3 (2026-12-03): 전체 행을 읽으면 직교 base 의 툴팁 (5) 과 `!item` (995) 이
 * 달랐고, 원본을 먼저 자르면 lollipop 이 거꾸로 달랐다 (995 · 5).
 * 원본 전체로 그리는 family (distribution · matrix — `capRows = false`) 는 `layerItems` 를 그대로 쓴다.
 */
export const cappedLayerItems: ChartLayerItems = (
  inputProps,
  rows,
  wanted,
  targets,
) => {
  const cap = CHART_BUDGET_DEFAULTS.rowCap;
  if (rows.length <= cap) return itemsOf(inputProps, rows, wanted, targets);
  const { sources } = applyChartRowPolicy(
    resolveChartRoleDefaults(inputProps, rows),
    rows,
  );
  if (sources === null)
    return itemsOf(inputProps, rows, wanted, targets, (i) => i < cap);
  if (sources.length <= cap) return itemsOf(inputProps, rows, wanted, targets);
  const drawn = new Set<number>();
  for (let k = 0; k < cap; k += 1) for (const i of sources[k]!) drawn.add(i);
  return itemsOf(inputProps, rows, wanted, targets, (i) => drawn.has(i));
};

const itemsOf = (
  inputProps: Parameters<ChartLayerItems>[0],
  rows: Parameters<ChartLayerItems>[1],
  wanted: Parameters<ChartLayerItems>[2],
  targets: Parameters<ChartLayerItems>[3],
  /** 그려지는 행인가 (행 상한 — 없으면 모두). */
  drawnOnly?: (i: number) => boolean,
): ReturnType<ChartLayerItems> => {
  const drawn = drawnOnly ?? (() => true);
  // 그림과 같은 역할 기본 열 (범주 필드를 적지 않은 Chart 는 `category` — 종료 리뷰 2026-12-03: 풀지 않은
  //   `props.dimension` 을 읽어 범주 레이어의 항목이 비었다).
  const props = resolveChartRoleDefaults(inputProps, rows);
  // 레이어도 그려지는 행으로 판정한다 — 값 열이 상한 밖의 행에만 있으면 Chart 는 그 레이어를 그리지 않는다
  //   (`layers.valueMissing`. 종료 리뷰 4 2026-12-03: 전체 행으로 판정해 그리지 않은 레이어의 항목이 나왔다).
  const layers = resolveChartLayers(
    props,
    drawnOnly ? rows.filter((_, i) => drawnOnly(i)) : rows,
  ).layers;
  const dimension = fieldKey(props.dimension);
  const rowKeys = chartRowKeys(props, rows);
  const isPoint = (type: string) => /catter$/.test(type);
  /** 범주 레이어의 항목 — 그 범주 값의 행들: 범주 열 + 레이어 값의 합 (box base 는 그린 값과 같이 평균). */
  const mean = props.chartType === "box";
  const categoryItem = (label: string, layer: (typeof layers)[number]) => {
    let first: (typeof rows)[number] | undefined;
    // (radial 의 띠는 아래 값도 그린 값이다 — ADR-352 Phase 7-B.)
    const keys =
      layer.type === "radialArea" && layer.valueLow
        ? [layer.value, layer.valueLow]
        : [layer.value];
    const sums = keys.map((key) => ({
      key,
      total: null as number | null,
      count: 0,
    }));
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i]!;
      if (!drawn(i) || readLabel(row, dimension) !== label) continue;
      first ??= row;
      for (const sum of sums) {
        const n = toFiniteNumber(row[sum.key]);
        if (n === null) continue;
        sum.total = (sum.total ?? 0) + n;
        sum.count++;
      }
    }
    return first
      ? [
          {
            ...(dimension !== null ? { [dimension]: first[dimension] } : {}),
            ...Object.fromEntries(
              sums.map(({ key, total, count }) => [
                key,
                mean && total !== null ? total / count : total,
              ]),
            ),
          },
        ]
      : [];
  };
  const items: Record<string, unknown>[] = [];
  if (wanted === "all")
    for (const layer of layers) {
      // (계산 선은 행의 값이 아니다 — 항목이 없다.)
      if (layer.derive) continue;
      if (isPoint(layer.type))
        items.push(
          ...rows
            .filter(
              (row, i) => drawn(i) && toFiniteNumber(row[layer.value]) !== null,
            )
            .map((row) => ({ ...row })),
        );
      else
        for (const label of new Set(
          rows.flatMap((row, i) =>
            drawn(i) ? [readLabel(row, dimension)] : [],
          ),
        ))
          items.push(...categoryItem(label, layer));
    }
  else
    for (const key of new Set(wanted)) {
      let head: unknown;
      const read = readLayerKey(key);
      if (!read || !("layer" in read)) continue;
      const layer = layers.find((l) => l.id === read.layer);
      if (!layer || layer.derive) continue;
      try {
        [head] = JSON.parse(key) as [unknown];
      } catch {
        continue;
      }
      if (isPoint(layer.type))
        rows.forEach((row, i) => {
          if (drawn(i) && rowKeys[i] === head) items.push({ ...row });
        });
      else items.push(...categoryItem(head as string, layer));
    }
  return {
    items,
    wanted:
      wanted === "all"
        ? "all"
        : wanted.flatMap((key) => {
            const read = readLayerKey(key);
            return !read ? [key] : "base" in read ? [read.base] : [];
          }),
    // base 가 읽을 대상 — 레이어 대상 · 부분을 빼고 base 점의 key 를 벗긴다.
    targets: targets?.flatMap((target): ChartTarget[] => {
      if (target.layer) return [];
      const read =
        target.selectKey === undefined ? null : readLayerKey(target.selectKey);
      const parts = target.parts?.filter((part) => !isLayerKey(part.selectKey));
      const { parts: _parts, ...rest } = target;
      return [
        {
          ...rest,
          ...(read && "base" in read ? { selectKey: read.base } : {}),
          ...(parts?.length ? { parts } : {}),
        },
      ];
    }),
  };
};
