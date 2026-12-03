import { useMemo, useSyncExternalStore } from "react";
import { ActionBarView } from "../../../components/overlay/actionBar/ContextualActionBar";
import {
  catalogActionBarModel,
  catalogActionBarState,
  stableActionBarModel,
} from "../../../catalogRuntime/actionBar";
import { catalogMenuHost } from "../../../catalogRuntime/shortcuts";
import { catalogMenuView } from "./catalogMenuView";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import { usePanelCommitCount } from "../../../catalogRuntime/panelCounters";

/**
 * The bar over the session's selection, kept per key (revision · page · text editing · selection);
 * the render reads it through `useMemo` on the key, as before. A key change that leaves the same
 * buttons keeps the shown model (`stableActionBarModel` — the memoized buttons do not render
 * again); a button press builds the bar over the selection at that moment (`live`) and runs the
 * item there.
 */
function catalogActionBarStore(
  workspace: CatalogWorkspace,
  onError: ((error: unknown) => void) | undefined,
) {
  const read = () => {
    const snapshot = workspace.session.getSnapshot();
    const state = catalogActionBarState(
      workspace.runtime.graph,
      workspace.root.domInputs,
      snapshot.selection,
      snapshot.pageId,
    );
    return {
      state,
      model: catalogActionBarModel(
        catalogMenuHost(workspace, onError, catalogMenuView(workspace)),
        state,
      ),
      isEditing: !!snapshot.textEditing,
    };
  };
  const live = () => read().model;
  let last: { key: string; view: ReturnType<typeof read> } | undefined;
  return {
    subscribe: (notify: () => void) => {
      const offSession = workspace.session.subscribe(notify);
      const offSteps = workspace.runtime.subscribeSteps(() => notify());
      return () => {
        offSession();
        offSteps();
      };
    },
    key: () => {
      const snapshot = workspace.session.getSnapshot();
      return [
        workspace.runtime.graph.revision,
        snapshot.pageId ?? "",
        snapshot.textEditing ? 1 : 0,
        ...snapshot.selection.map((item) => item.identity),
      ].join("|");
    },
    /** The bar for a key, built at render (not per notification — an edit sends several). */
    view: (key: string) => {
      if (last?.key === key) return last.view;
      const next = read();
      const view = {
        ...next,
        model: stableActionBarModel(last?.view.model ?? null, next.model, live),
      };
      last = { key, view };
      return view;
    },
  };
}

/**
 * ADR-248 Phase 4e: the Contextual Action Bar (ADR-192) of the catalog Builder — the same bar
 * (`ActionBarView`: placement below the page frame, pin / reset / hide, ⋯) over the catalog
 * selection; its items are the Canvas context menu's under the bar's policy. It renders again
 * only when the selection, the open page, text editing or the document changes (not on hover).
 * ADR-330 Phase 2: a change that leaves the same buttons keeps them (`stableActionBarModel`) and a
 * press acts on the selection at that moment.
 */
export function CatalogActionBar({
  workspace,
  onError,
  openMenu,
}: {
  workspace: CatalogWorkspace;
  onError?: (error: unknown) => void;
  /** ⋯ — the Canvas context menu at a screen point, over the selection. */
  openMenu: (clientX: number, clientY: number) => void;
}) {
  usePanelCommitCount("actionBarRenders"); // ADR-330 하니스 카운터
  const store = useMemo(
    () => catalogActionBarStore(workspace, onError),
    [onError, workspace],
  );
  const key = useSyncExternalStore(store.subscribe, store.key);
  const { state, model, isEditing } = useMemo(
    () => store.view(key),
    [key, store],
  );
  return (
    <ActionBarView
      isEditing={isEditing}
      selectedIds={state.selectedIds}
      pageSelection={state.pageSelection}
      selectedPageId={state.selectedPageId}
      resolved={state.resolved}
      model={model}
      openOverflow={(target) => {
        const rect = target?.getBoundingClientRect();
        openMenu(rect?.left ?? 0, rect?.top ?? 0);
      }}
      pageRectOf={(pageId) => workspace.root.pageFrameRects().get(pageId)}
    />
  );
}
