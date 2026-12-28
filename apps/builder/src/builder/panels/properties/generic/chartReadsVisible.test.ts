/**
 * ADR-352 Phase 7-B — 종류가 읽는 옵션이면 패널에 그 칸이 나오는 상태가 있다. 읽는 표 (`chartTypesReading`) 에만 종류를 더하고
 * binding 의 `visibleWhen` 을 빠뜨리면 그림은 되는데 고를 길이 없다 (histogram 의 `stackType` — 독립 확인 2026-12-28).
 */
import { expect, it } from "vitest";
import {
  CHART_KINDS,
  chartTypesReading,
  type VisibilityCondition,
} from "@composition/rendering";
import { getCatalogEntry } from "@composition/shared";
import { evaluateVisibility } from "./evaluateVisibility";

/** 조건이 읽는 다른 키마다 시험해 볼 값. */
function values(
  condition: VisibilityCondition,
  out = new Map<string, Set<unknown>>(),
): Map<string, Set<unknown>> {
  const { key } = condition;
  if (key && key !== "chartType") {
    const own = out.get(key) ?? new Set<unknown>([undefined]);
    if (condition.equals !== undefined) own.add(condition.equals);
    for (const value of condition.oneOf ?? []) own.add(value);
    if (condition.truthy) own.add(true);
    if (condition.notEquals !== undefined) own.add("·");
    out.set(key, own);
  }
  for (const part of [...(condition.all ?? []), ...(condition.any ?? [])])
    values(part, out);
  return out;
}

/** `a.b` 키는 겹친 값으로. */
const withValue = (
  state: Record<string, unknown>,
  [head, ...rest]: string[],
  value: unknown,
): Record<string, unknown> => ({
  ...state,
  [head!]: rest.length
    ? withValue(
        (state[head!] as Record<string, unknown> | undefined) ?? {},
        rest,
        value,
      )
    : value,
});

function reachable(condition: VisibilityCondition, chartType: string): boolean {
  let states: Record<string, unknown>[] = [{ chartType }];
  for (const [key, own] of values(condition))
    states = states
      .flatMap((state) =>
        [...own].map((value) => withValue(state, key.split("."), value)),
      )
      .slice(0, 20000);
  return states.some((state) => evaluateVisibility(condition, state));
}

it("종류가 읽는 옵션은 패널에서 고를 수 있다", () => {
  const entry = getCatalogEntry("Chart");
  if (entry?.kind !== "primitive") throw new Error("Chart binding 없음");
  const accepts = entry.binding.props.accepts as Record<
    string,
    { visibleWhen?: VisibilityCondition; editorHidden?: boolean }
  >;
  const missing: string[] = [];
  let checked = 0;
  for (const [key, contract] of Object.entries(accepts)) {
    const { visibleWhen } = contract;
    if (!visibleWhen || contract.editorHidden) continue;
    const reading = new Set<string>(chartTypesReading(key as never));
    for (const { chartType } of CHART_KINDS) {
      if (!reading.has(chartType)) continue;
      checked++;
      if (!reachable(visibleWhen, chartType))
        missing.push(`${chartType}.${key}`);
    }
  }
  expect(checked).toBeGreaterThan(300);
  expect(missing).toEqual([]);
});
