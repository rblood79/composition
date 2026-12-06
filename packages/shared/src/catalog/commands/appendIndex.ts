// 끝에 붙이는 넣기의 자리 (빈 상태 앞) — structure.ts 가 다시 export 한다. collections.ts 는 여기서 직접 읽는다
// (structure.ts 를 거치면 collections → structure → collections 순환이 된다).
import {
  CATALOG_ACTION_BAR_COLLECTIONS,
  CATALOG_EMPTY_STATE_COLLECTIONS,
  CATALOG_EMPTY_STATE_TYPE,
  catalogEmptyStateType,
  catalogIsLinkedActionBar,
} from "../nesting/nestingRules";
import { CommandDraft, definitionTypeName } from "./context";

/**
 * Where a node appended to `list` goes: before a collection's empty state (its IllustratedMessage —
 * RAC `renderEmptyState`, 2026-10-23), which stays after the items; the end otherwise (and for an
 * empty state itself).
 */
export function catalogAppendIndex(
  draft: CommandDraft,
  list: readonly string[],
  ids: readonly string[],
  /** The list's owner type — a Menu's empty state is its Text (S2, 2026-11-18). */
  parentType?: string,
): number {
  const emptyType =
    parentType && CATALOG_EMPTY_STATE_COLLECTIONS.has(parentType)
      ? catalogEmptyStateType(parentType)
      : CATALOG_EMPTY_STATE_TYPE;
  const emptyState = (id: string) => {
    const entry = draft.read(id);
    return (
      entry?.kind === "node" &&
      definitionTypeName(draft.reader, entry.definitionId) === emptyType
    );
  };
  // (A CardView's · Table's · Tree's ActionBar — S2 `renderActionBar`, 부록 D.3 2단계 — stays after
  //  the items too.)
  const actionBar = (id: string) => {
    if (!parentType || !CATALOG_ACTION_BAR_COLLECTIONS.has(parentType))
      return false;
    const entry = draft.read(id);
    return (
      entry?.kind === "node" &&
      catalogIsLinkedActionBar(
        definitionTypeName(draft.reader, entry.definitionId),
        parentType,
      )
    );
  };
  const trailing = (id: string) => emptyState(id) || actionBar(id);
  if (ids.some(trailing)) return list.length;
  // S2 Tab (`Tabs.tsx` — `IconContext` `order: 0`, `TextContext` `order: 1`): an Icon put in a
  // Tab sits before its words — the engine and the DOM keep the child order (no CSS `order`), so
  // the place is the order (S2 마이그레이션 2026-11-18).
  if (parentType === "Tab" && ids.length > 0) {
    const typeOf = (id: string) => {
      const entry = draft.read(id);
      return entry?.kind === "node"
        ? definitionTypeName(draft.reader, entry.definitionId)
        : undefined;
    };
    if (ids.every((id) => typeOf(id) === "Icon")) {
      const text = list.findIndex((id) => typeOf(id) === "Text");
      if (text >= 0) return text;
    }
  }
  const at = list.findIndex(trailing);
  return at < 0 ? list.length : at;
}
