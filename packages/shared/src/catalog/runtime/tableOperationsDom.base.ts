// tableOperationsDom.runtime.ts 와 tableOperationsDom.components.tsx 가 같이 쓰는 선언 — 두 파일이 서로를 import 하는 순환을
// 끊으려고 runtime 에서 옮겼다 (이 파일은 둘 중 어느 쪽도 값으로 import 하지 않는다).
import { createContext, type ReactElement } from "react";
import type {
  CatalogColumnMenuItem,
  CatalogColumnMenuItemId,
} from "./tableColumnMenu";

/**
 * ADR-257 Phase 4 — the RAC Table's Preview operations in the DOM (S2 Column `allowsSorting` ·
 * `allowsResizing`). RAC owns the behavior (D1): the Column sorts through the Table's
 * `onSortChange`, the `ColumnResizer` drags the RAC column width state of the
 * `ResizableTableContainer`.
 */

/** The CSS variable a resizable Table's header row · Rows take their tracks from (RAC's px). */
export const CATALOG_RESIZED_TRACKS_VAR = "--table-resized-tracks";

/**
 * The sort of the sortable Column being rendered — `null` outside one: its direction (RAC's Column
 * render props — the Table's first sort; a Column sorted after it has the Table state's), and its
 * 1-based place in a sort of several columns (ADR-315 Phase 2 — absent in a sort of one).
 */
export interface CatalogColumnSort {
  readonly direction?: string;
  readonly order?: number;
}

export const CatalogColumnSortContext = createContext<CatalogColumnSort | null>(
  null,
);

/**
 * S2 `ColumnWithMenu` — what the menu of the Column being rendered does (RAC's Column render props
 * `sort` · `startResize`): `null` outside a Column with a menu.
 */
export interface CatalogColumnMenu {
  readonly allowsSorting: boolean;
  readonly sort: (direction: "ascending" | "descending") => void;
  /** A resizable Column's (RAC's `startResize` — its Table is in RAC's resizable container). */
  readonly startResize?: () => void;
  /**
   * ADR-315 Phase 4 — the menu's items as the Table's state is now, and an item pressed (the
   * Preview session's — `tableColumnMenu.ts`). Absent (no session): sort and resize only.
   */
  readonly items?: () => readonly CatalogColumnMenuItem[];
  readonly run?: (id: CatalogColumnMenuItemId) => void;
  /** ADR-315 Phase 4 증분 4c — 「Filter…」 opens the dialog on this (absent: no session). */
  readonly openFilter?: (anchor: string) => void;
  /** S2 `menuItems` (§9.2) — the Column's own MenuItem elements, after the Table's items. */
  readonly authorItems?: readonly ReactElement[];
}

export const CatalogColumnMenuContext = createContext<CatalogColumnMenu | null>(
  null,
);
