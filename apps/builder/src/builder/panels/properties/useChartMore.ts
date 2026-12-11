import type { ResolvedField } from "@composition/shared";
import { useOwnedState } from "./useOwnedState";

/**
 * 「더 보기」 펼침 — `keys` 의 값을 바꾼 요소는 늘 펼쳐져 있다. (현재 값은 기본값을 포함하므로 바꾼 값만
 * 펼침을 고정한다.)
 */
export function useChartMore(
  elementId: string,
  fields: readonly ResolvedField[],
  keys: readonly string[],
) {
  const [open, setOpen] = useOwnedState(elementId, false);
  const forced = fields.some(
    (field) => field.isOverridden && keys.includes(field.key),
  );
  return { shown: open || forced, open, forced, setOpen };
}
