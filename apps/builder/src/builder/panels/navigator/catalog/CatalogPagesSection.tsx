import {
  CatalogNavigatorTree,
  NavigatorAddButton,
} from "./CatalogNavigatorTree";
import { memo, useCallback, useMemo, useState } from "react";
import type { Key } from "react-stately";
import { Search } from "lucide-react";
import {
  catalogHomePageId,
  removePage,
  updatePage,
} from "../../../../../../../packages/shared/src/catalog/commands";
import type { EntryId } from "../../../../../../../packages/shared/src/catalog/document/types";
import { useI18n } from "../../../../i18n";
import { iconProps } from "../../../../utils/ui/uiConstants";
import { openCatalogPage } from "../../../catalogRuntime/openView";
import {
  catalogNewPageCommand,
  catalogPageAfterDelete,
  catalogPageDropCommand,
  catalogTreePages,
  type CatalogTreePage,
} from "../../../catalogRuntime/pageTree";
import {
  useCatalogPages,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { Section } from "../../../components/panel/Section";
import { ActionIconToggleButton } from "../../../components/ui/ActionIconButton";
import { SearchField } from "../../../components/ui/SearchField";
import { openDesignPanel } from "../../design/designPanelView";
import { filterPagesByQuery } from "../filterPagesByQuery";
import { NAVIGATOR_SECTION_IDS } from "../navigatorSectionIds";
import type { TreeItemState } from "../tree/TreeBase/types";
import { buildPageTree } from "../tree/PageTree/buildPageTree";
import { PageTreeItemContent } from "../tree/PageTree/PageTreeItemContent";
import type { PageTreeNode } from "../tree/PageTree/types";
import { isValidPageDrop } from "../tree/PageTree/validation";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import { useLatestCallbacks } from "../../../components/property/latestCallbacks";
import { useStateSectionFocus } from "../../properties/state/stateSectionFocus";
import { catalogRouteFollowEdit } from "../../../catalogRuntime/pageSettings";
import { useToastStore } from "../../../stores/toast";

const notifyRouteTaken = () =>
  useToastStore.getState().showToast("error", "properties.routeTaken", {
    messageKey: "properties.routeTaken",
    bypassCooldown: true,
  });
type Node = PageTreeNode<CatalogTreePage>;
const ROW_CALLBACK_KEYS = [
  "onDelete",
  "onSettings",
  "onReselect",
  "onRename",
] as const;

/**
 * ADR-248 Phase 4e-4: the Pages tree of the open project — the project's pages (read model),
 * selecting one opens it (session page) and brings its frame into view; add · rename · delete ·
 * drag (order and parent) are one command each (one history step).
 */
export const CatalogPagesSection = memo(function CatalogPagesSection({
  pageId,
}: {
  pageId: EntryId<"page"> | undefined;
}) {
  const { t } = useI18n();
  const labels = useMemo(
    () => ({
      pages: t("navigator.pages"),
      searchPages: t("navigator.searchPages"),
      addPage: t("navigator.addPage"),
    }),
    [t],
  );
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const entries = useCatalogPages();
  const pages = useMemo(() => catalogTreePages(entries), [entries]);
  const [expandedKeys, setExpandedKeys] = useState<Set<Key>>(new Set());
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [pageQuery, setPageQuery] = useState("");

  const query = useMemo(
    () => filterPagesByQuery(pages, isSearchOpen ? pageQuery : ""),
    [isSearchOpen, pageQuery, pages],
  );
  const treeExpandedKeys = useMemo(
    () =>
      query.expandIds.size === 0
        ? expandedKeys
        : new Set<Key>([...expandedKeys, ...query.expandIds]),
    [expandedKeys, query.expandIds],
  );
  const homePageId = useMemo(
    () => catalogHomePageId(entries.map((page) => page.id)),
    [entries],
  );
  const { treeNodes, nodeMap } = useMemo(
    () =>
      buildPageTree(query.pages, homePageId ?? null, t("navigator.untitled")),
    [query.pages, homePageId, t],
  );
  const closeSearch = useCallback(() => {
    setIsSearchOpen(false);
    setPageQuery("");
  }, []);

  // Opening a page selects its body — the page's selection (Layers row · Canvas page frame), as a
  // page header press does. After the reveal: leaving a definition view replaces the root.
  const openPage = useCallback(
    (id: EntryId<"page">) => openCatalogPage(workspace, id),
    [workspace],
  );
  const selectPage = useCallback(
    (page: CatalogTreePage) => openPage(page.id),
    [openPage],
  );
  const handleAddPage = useCallback(() => {
    const { command, pageId: added } = catalogNewPageCommand(
      entries,
      workspace.newId,
    );
    if (run(command)) openPage(added);
  }, [entries, openPage, run, workspace]);
  const handleRename = useCallback(
    (page: CatalogTreePage, title: string) => {
      const name = title.trim();
      if (!name || name === page.title) return;
      run(updatePage({ id: page.id, fields: { name }, label: "Rename page" }));
    },
    [run],
  );
  // Deleting the open page opens its neighbour (before it, else after), not the first page.
  const handleDelete = useCallback(
    (page: CatalogTreePage) => {
      const next =
        page.id === pageId ? catalogPageAfterDelete(pages, page.id) : undefined;
      if (run(removePage({ id: page.id })) && next) openPage(next);
    },
    [openPage, pageId, pages, run],
  );
  // Page settings: the page body's selection is the page settings surface (Properties).
  const handleSettings = useCallback(
    (page: CatalogTreePage) => {
      selectPage(page);
      openDesignPanel("property");
      // The Design panel's Property tab: its State section (the page's variables) opens and comes into view.
      useStateSectionFocus.getState().requestFocus(page.id);
    },
    [selectPage],
  );

  const openRow = useCallback(
    (id: string) => {
      const node = nodeMap.get(id);
      if (node) selectPage(node.page);
    },
    [nodeMap, selectPage],
  );
  const getItem = useCallback(
    (key: Key | string) => {
      const value = nodeMap.get(String(key));
      return value ? { value } : undefined;
    },
    [nodeMap],
  );
  const isValidDrop = useCallback(
    (dragged: Key, target: Key, position: "before" | "after" | "on") =>
      isValidPageDrop(String(dragged), String(target), position, { getItem })
        .valid,
    [getItem],
  );
  const handleMove = useCallback(
    (payload: {
      keys: Set<Key>;
      target: { key: Key; dropPosition: "before" | "after" | "on" };
    }) => {
      const command = catalogPageDropCommand(
        entries,
        [...payload.keys].map(String),
        String(payload.target.key),
        payload.target.dropPosition,
      );
      if (!command || !run(command)) return;
      // A page that changed parent keeps its route (stable URLs); offer to bring it along.
      const parents = new Map(entries.map((page) => [page.id, page.parentId]));
      const moved = workspace.readModel
        .pages()
        .filter(
          (page) =>
            payload.keys.has(page.id) && parents.get(page.id) !== page.parentId,
        )
        .map((page) => page.id);
      if (!catalogRouteFollowEdit(workspace.readModel.pages(), moved)) return;
      useToastStore.getState().showToast("info", "properties.routeOutOfDate", {
        messageKey: "properties.routeOutOfDate",
        action: {
          label: "Update route (incl. children)",
          labelKey: "properties.updateRoute",
          onClick: () => {
            const edit = catalogRouteFollowEdit(
              workspace.readModel.pages(),
              moved,
            );
            if (edit && "command" in edit) run(edit.command);
            else if (edit) notifyRouteTaken();
          },
        },
      });
    },
    [entries, run, workspace],
  );
  // The row callbacks read the latest handlers: RAC keeps a row's element (and the render function
  // it was made with) until the row's item changes, and a row whose callbacks did not change skips
  // its render — opening another page re-rendered every row (CANVAS_PERF_SCALING_2026-11 B6).
  const { onDelete, onSettings, onReselect, onRename } = useLatestCallbacks(
    {
      onDelete: handleDelete,
      onSettings: handleSettings,
      onReselect: selectPage,
      onRename: handleRename,
    },
    ROW_CALLBACK_KEYS,
  );
  const renderContent = useCallback(
    (node: Node, state: TreeItemState) => (
      <PageTreeItemContent<CatalogTreePage>
        t={t}
        node={node}
        state={state}
        onDelete={onDelete}
        onSettings={onSettings}
        onReselect={onReselect}
        onRename={onRename}
      />
    ),
    [onDelete, onSettings, onReselect, onRename, t],
  );

  const canSearch = pages.length > 1;
  return (
    <Section
      id={NAVIGATOR_SECTION_IDS.pages}
      className="node-tree-section"
      title={labels.pages}
      actions={
        <>
          {canSearch && (
            <ActionIconToggleButton
              aria-label={labels.searchPages}
              tooltip={labels.searchPages}
              isSelected={isSearchOpen}
              onChange={(selected) =>
                selected ? setIsSearchOpen(true) : closeSearch()
              }
            >
              <Search
                color={iconProps.color}
                strokeWidth={iconProps.strokeWidth}
                size={iconProps.size}
              />
            </ActionIconToggleButton>
          )}
          <NavigatorAddButton label={labels.addPage} onPress={handleAddPage} />
        </>
      }
    >
      {isSearchOpen && canSearch && (
        <SearchField
          className="page-search-field"
          appearance="control"
          autoFocus
          value={pageQuery}
          onChange={setPageQuery}
          placeholder={labels.searchPages}
          aria-label={labels.searchPages}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeSearch();
            }
          }}
        />
      )}
      {query.query && query.matchCount === 0 ? (
        <div className="page-search-empty" role="status">
          {t("navigator.noPagesMatch")}
        </div>
      ) : (
        <CatalogNavigatorTree<Node>
          aria-label={labels.pages}
          items={treeNodes}
          renderContent={renderContent}
          activeId={pageId}
          scroll="selection"
          expandedKeys={treeExpandedKeys}
          onOpen={openRow}
          onExpandedChange={setExpandedKeys}
          dnd={{
            getNode: (key) => nodeMap.get(String(key)),
            canDrag: (node) => node.isDraggable,
            isValidDrop,
            onMove: handleMove,
            dragType: "application/x-page-tree-item",
          }}
        />
      )}
    </Section>
  );
});
