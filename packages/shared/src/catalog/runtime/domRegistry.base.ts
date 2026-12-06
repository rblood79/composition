// domRegistry.runtime.ts 와 domRegistry.components.tsx 가 같이 쓰는 선언 — 두 파일이 서로를 import 하는 순환을
// 끊으려고 runtime 에서 옮겼다 (이 파일은 둘 중 어느 쪽도 값으로 import 하지 않는다).
import { type CSSProperties } from "react";

/**
 * ADR-256 Phase 5g: RAC `Keyboard` (`<kbd>`) — in a MenuItem it takes the item's `KeyboardContext`
 * (its id, the item's `aria-describedby`). RAC sets no class of its own; the rule's sheet reads
 * `.react-aria-Keyboard`.
 */
/**
 * ADR-256 Phase 5i — the node tree's RAC Table (`[data-node-table]` — `Table.css`). Its height is
 * its Styles height (the origin's default 400 — a `<table>` is `box-sizing: border-box`); with
 * none it follows the rows.
 */
/**
 * ADR-257 Phase 4 — a resizable Table's `<table>` inside RAC's `ResizableTableContainer`: the
 * container is the Table's box (its border, background, height and scroll — RAC measures it and
 * gives the table `width: min-content`), the table only lays the rows out.
 */
export const RESIZABLE_TABLE_STYLE: CSSProperties = {
  border: "none",
  borderRadius: 0,
  background: "transparent",
  boxShadow: "none",
  margin: 0,
  minHeight: 0,
  maxWidth: "none",
  overflow: "visible",
};
