import { useContext, type ReactElement, type ReactNode } from "react";
import { ChunkBoundary } from "../../chunk/ChunkBoundary";
import { chunkFailureInOverlay } from "../../chunk/ChunkFailure";
import { chunkLazy } from "../../chunk/chunkLazy";
import { Dialog } from "react-aria-components/Dialog";
import {
  Cascader,
  CascaderStateContext,
  CascaderStateProvider,
  type CascaderProps,
  type CascaderViewValue,
} from "../../components/Cascader";
import type { CascaderEntry, CascaderTable } from "./cascader";
import { CatalogPopoverContentContext } from "./CatalogPopover";

/**
 * ADR-322 — a Cascader's field in the catalog's DOM (breakdown §3 · §4.5): the public `Cascader`
 * (`components/Cascader.tsx` — ADR-335, its state · behavior hooks and contexts) with the catalog's
 * Popover content wrap (ADR-326): the Popover node opens with the field's contexts; its search scope
 * and list box body load with the first open (`cascaderMenu.components.tsx`). The field's part
 * nodes are Select's origins (Label · Button(SelectValue + Icon) · Description · FieldError).
 */

// (ADR-326 — the Popover node's search scope, loaded with the first open.)
const CascaderOpenScope = chunkLazy(() =>
  import("./cascaderMenu.components").then((module) => ({
    default: module.CascaderOpenScope,
  })),
);

/** The open view given further in (the lazy chunk's view — a prop, see `components/Cascader.tsx`). */
function CascaderViewScope({
  value,
  children,
}: {
  readonly value: CascaderViewValue;
  readonly children: ReactNode;
}): ReactElement {
  return (
    <CascaderStateProvider value={{ view: value }}>
      {children}
    </CascaderStateProvider>
  );
}

/** The Popover node's content inside the field's search scope (and a Dialog's — `tree` · `drill`). */
function CascaderOpenContent({
  children,
}: {
  readonly children: ReactNode;
}): ReactNode {
  const state = useContext(CascaderStateContext);
  if (!state) return children;
  // (`tree` · `drill`: RAC `Dialog` (the `DialogTrigger` contexts) — no box of its own. It is here,
  //  not in the lazy chunk: the Popover looks for a dialog inside as it mounts, and is one itself
  //  without — the first open suspends the chunk.)
  const scope = (
    <ChunkBoundary fallback={null} failed={chunkFailureInOverlay}>
      <CascaderOpenScope open={state.open} View={CascaderViewScope}>
        {children}
      </CascaderOpenScope>
    </ChunkBoundary>
  );
  return state.open.mode === "columns" ? scope : <Dialog>{scope}</Dialog>;
}

const OPEN_CONTENT = {
  trigger: "Cascader",
  wrap: (content: ReactNode) => (
    <CascaderOpenContent>{content}</CascaderOpenContent>
  ),
};

/** The catalog's Cascader: the public field with the Popover node's open content. */
export function CatalogCascader(props: CascaderProps): ReactElement {
  return (
    <CatalogPopoverContentContext.Provider value={OPEN_CONTENT}>
      <Cascader {...props} />
    </CatalogPopoverContentContext.Provider>
  );
}

/** A trail crumb's label: the position's path text while its field is open, else the record's. */
export function CatalogCascaderCrumbText({
  crumb,
  fallback,
}: {
  readonly crumb: string;
  readonly fallback: ReactNode;
}) {
  return useContext(CascaderStateContext)?.crumbTexts?.get(crumb) ?? fallback;
}

/**
 * ADR-326 Phase 5 (판독 1 #1) — a `drill` level's own row (「<branch> 전체」) is its branch's record:
 * its label Text reads the level name here (given around the row's parts). Without it the record's
 * own label — the same record is its upper level's row.
 */
export function CatalogCascaderOwnLabel({
  fallback,
}: {
  readonly fallback: ReactNode;
}) {
  return useContext(CascaderStateContext)?.ownLabel ?? fallback;
}

/**
 * 사용자 결정 2026-11-29 — a branch row's item count (its record's `Text[slot="count"]`): how many
 * items its next level holds in the running table (levels loaded one by one count what is here) —
 * the Canvas's derived text reads the same table of its own pass (`catalogCascaderCount`).
 */
const COUNT_ENTRIES = new WeakMap<
  CascaderTable,
  ReadonlyMap<string, CascaderEntry>
>();
export function CatalogCascaderCount({
  item,
  fallback,
}: {
  /** The item record's id. */
  readonly item: string;
  readonly fallback: ReactNode;
}) {
  const state = useContext(CascaderStateContext);
  if (!state) return fallback;
  const { table } = state.open;
  let byRecord = COUNT_ENTRIES.get(table);
  if (!byRecord) {
    byRecord = new Map(
      table.entries.flatMap((entry) =>
        entry.recordId ? [[entry.recordId, entry] as const] : [],
      ),
    );
    COUNT_ENTRIES.set(table, byRecord);
  }
  const entry = byRecord.get(item);
  const count = entry ? (table.byParent.get(entry.pathId)?.length ?? 0) : 0;
  return count ? String(count) : null;
}
