import {
  memo,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "react-aria-components/Button";
import { File, LayoutTemplate, Lock, LockOpen } from "lucide-react";
import {
  deleteLayout,
  renameDefinition,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { useI18n } from "../../../../i18n";
import {
  catalogNewLayoutPlan,
  catalogNextLayoutName,
  type CatalogDefinitionItem,
} from "../../../catalogRuntime/layouts";
import {
  CatalogNavigatorTree,
  NavigatorAddButton,
} from "./CatalogNavigatorTree";
import { useCatalogLayouts } from "../../../catalogRuntime/useCatalogLayouts";
import { openCatalogPage } from "../../../catalogRuntime/openView";
import {
  useCatalogSession,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import {
  COMPONENTS_VIEW,
  PROJECT_COMPONENTS_VIEW,
} from "../../../catalogRuntime/originView";
import { confirmCatalogOriginReset } from "../../../catalogRuntime/originUnlock";
import { useToastStore } from "../../../stores/toast";
import type { CatalogDefinitionViewId } from "../../../catalogRuntime/session";
import { Section } from "../../../components/panel/Section";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { NAVIGATOR_SECTION_IDS } from "../navigatorSectionIds";
import { ICON_EDIT_PROPS } from "../tree/helpers";
import { InlineRenameInput } from "../tree/InlineRenameInput";
import type { TreeItemState } from "../tree/TreeBase/types";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";

/** A layout or one of the two fixed Components pages. */
type DefinitionNode = Omit<CatalogDefinitionItem, "id"> & {
  id: CatalogDefinitionViewId;
  parentId: null;
  depth: 0;
  hasChildren: false;
};

const DeleteIcon = ACTION_ICONS.delete;
const ResetIcon = ACTION_ICONS.reset;

/**
 * ADR-248 4e: the project's layouts or components (the Navigator's Layouts / Components tab).
 * Selecting one opens the definition edit view (its template on the Canvas and in Layers); a new
 * layout is a body with one content slot; a layout is deleted with its pages' content given back,
 * and renamed in place by double-clicking its row, as a page is (user 2026-10-24).
 * A component is made from a selection (Create component) and dissolved from Properties. The
 * Components tab lists the Components page first — one derived page that draws every built-in
 * component origin with its state variants (user 2026-10-05, `componentsPage`) — then the
 * project's components page: every component made with Create component on one page, as the
 * built-in origins are (user 2026-10-14 — no item per component).
 */
export const CatalogDefinitionsSection = memo(
  function CatalogDefinitionsSection({
    usage,
  }: {
    usage: CatalogDefinitionItem["usage"];
  }) {
    return usage === "layout" ? <LayoutsList /> : <ComponentsList />;
  },
);

const flatRow = { parentId: null, depth: 0, hasChildren: false } as const;

function ComponentsList() {
  const { t } = useI18n();
  const items = useMemo<DefinitionNode[]>(
    () => [
      {
        ...flatRow,
        id: COMPONENTS_VIEW,
        name: t("navigator.builtinComponents"),
        usage: "component",
      },
      {
        ...flatRow,
        id: PROJECT_COMPONENTS_VIEW,
        name: t("navigator.userComponents"),
        usage: "component",
      },
    ],
    [t],
  );
  return <DefinitionList items={items} />;
}

function LayoutsList() {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const list = useCatalogLayouts(workspace);
  const items = useMemo(
    () => list.map((item) => ({ ...item, ...flatRow })),
    [list],
  );
  const addLayout = () => {
    const { rootId, command } = catalogNewLayoutPlan(
      catalogNextLayoutName(list, t("navigator.layoutDefaultName")),
      workspace.newId,
    );
    if (!run(command)) return;
    const graph = workspace.runtime.graph;
    const owner = graph.ownerOf(rootId);
    const created = owner && graph.getEntry(owner);
    if (created && created.kind === "definition")
      openCatalogPage(workspace, created.id);
  };
  return <DefinitionList items={items} onAdd={addLayout} />;
}

function DefinitionList({
  items,
  onAdd,
}: {
  items: DefinitionNode[];
  onAdd?: () => void;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const definitionView = useCatalogSession((state) => state.definitionView);
  const openDefinition = useCallback(
    (id: string) => openCatalogPage(workspace, id as CatalogDefinitionViewId),
    [workspace],
  );
  const renameLayout = useCallback(
    (item: DefinitionNode, typed: string) => {
      const name = typed.trim();
      if (!name || name === item.name) return;
      run(
        renameDefinition({
          id: item.id as CatalogDefinitionItem["id"],
          name,
          label: "Rename layout",
        }),
      );
    },
    [run],
  );
  const removeLayout = useCallback(
    (item: DefinitionNode) =>
      run(
        deleteLayout({
          definitionId: item.id as CatalogDefinitionItem["id"],
        }),
      ),
    [run],
  );
  const renderContent = useCallback(
    (item: DefinitionNode, state: TreeItemState) => (
      <DefinitionRowContent
        item={item}
        state={state}
        onReselect={openDefinition}
        onRename={renameLayout}
        onDelete={removeLayout}
      />
    ),
    [openDefinition, removeLayout, renameLayout],
  );

  const title = onAdd ? t("navigator.layouts") : t("navigator.components");
  return (
    <Section
      id={
        onAdd ? NAVIGATOR_SECTION_IDS.layouts : NAVIGATOR_SECTION_IDS.components
      }
      className="node-tree-section"
      title={title}
      actions={
        onAdd && (
          <NavigatorAddButton
            label={t("navigator.addLayout")}
            onPress={onAdd}
          />
        )
      }
    >
      {items.length === 0 ? (
        <div className="page-search-empty" role="status">
          {t("navigator.noLayouts")}
        </div>
      ) : (
        <CatalogNavigatorTree
          aria-label={title}
          items={items}
          renderContent={renderContent}
          activeId={definitionView}
          onOpen={openDefinition}
          scroll={onAdd ? "active" : "none"}
        />
      )}
    </Section>
  );
}

/**
 * A Layouts / Components row. The rename field's state lives here, not in the section: the RAC
 * collection keeps a row's rendered content until its item changes, so section state would not
 * reach the row (the Page row keeps its own the same way).
 */
function DefinitionRowContent({
  item,
  state,
  onReselect,
  onRename,
  onDelete,
}: {
  item: DefinitionNode;
  state: TreeItemState;
  onReselect: (id: CatalogDefinitionViewId) => void;
  onRename: (item: DefinitionNode, name: string) => void;
  onDelete: (item: DefinitionNode) => void;
}) {
  const { t } = useI18n();
  const [isRenaming, setIsRenaming] = useState(false);
  const isLayout = item.usage === "layout";
  const Icon = isLayout ? LayoutTemplate : File;
  return (
    <div
      className={`elementItem ${state.isSelected ? "active" : ""}`}
      onClick={(event) => {
        // Esc clears the canvas selection while the open row stays selected in the tree.
        if (!state.isSelected) return;
        const target = event.target;
        if (target instanceof Element && target.closest("button, input"))
          return;
        onReselect(item.id);
      }}
      onDoubleClick={(event) => {
        if (!isLayout) return;
        const target = event.target;
        if (target instanceof Element && target.closest("button, input"))
          return;
        event.stopPropagation();
        setIsRenaming(true);
      }}
    >
      <div className="elementItemIndent" />
      <div className="elementItemIcon">
        <Icon
          color={ICON_EDIT_PROPS.color}
          strokeWidth={ICON_EDIT_PROPS.stroke}
          size={ICON_EDIT_PROPS.size}
        />
      </div>
      <div className="elementItemLabel">
        {isRenaming ? (
          <InlineRenameInput
            label={`${t("navigator.renameLayout")} ${item.name}`}
            defaultValue={item.name}
            onDone={(typed) => {
              setIsRenaming(false);
              if (typed !== undefined) onRename(item, typed);
            }}
          />
        ) : (
          item.name
        )}
      </div>
      <div className="elementItemActions">
        {item.id === COMPONENTS_VIEW && <LibraryOriginActions />}
        {isLayout && (
          <Button
            className="iconButton"
            aria-label={`${t("navigator.deleteLayout")} ${item.name}`}
            onPress={() => onDelete(item)}
          >
            <DeleteIcon
              color={ICON_EDIT_PROPS.color}
              strokeWidth={ICON_EDIT_PROPS.stroke}
              size={ICON_EDIT_PROPS.size}
            />
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * ADR-282 — the Library page row's actions (user 2026-10-24 「리셋(초기화) - 해제(잠금)」 · 「Library
 * 전체 해제」): the lock (`lock` ↔ `lock-open`) unlocks the whole Library for editing — every ◆ is
 * its origin's copy — and locks it again (the copies nobody edited go back to the library); reset
 * takes every overridden origin back to the library default (after the reset dialog) and locks.
 * Its own subscriptions: the RAC row keeps rendered content until its item changes.
 */
function LibraryOriginActions() {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const unlocked = useSyncExternalStore(
    useCallback(
      (notify: () => void) => workspace.subscribeLibraryMode(notify),
      [workspace],
    ),
    () => workspace.isLibraryUnlocked,
  );
  const hasOverrides = useSyncExternalStore(
    useCallback(
      (notify: () => void) =>
        workspace.runtime.subscribeEntryField(
          graph.projectId,
          "overrideIds.length",
          notify,
        ),
      [workspace, graph],
    ),
    () => {
      const project = graph.getEntry(graph.projectId);
      return project?.kind === "project" && project.overrideIds.length > 0;
    },
  );
  const LockIcon = unlocked ? LockOpen : Lock;
  const lockLabel = unlocked
    ? t("navigator.lockOrigin")
    : t("navigator.unlockOrigin");
  return (
    <>
      <Button
        className="iconButton"
        aria-label={t("navigator.resetOrigins")}
        isDisabled={!hasOverrides}
        onPress={() => void confirmCatalogOriginReset(graph, run)}
      >
        <ResetIcon
          color={ICON_EDIT_PROPS.color}
          strokeWidth={ICON_EDIT_PROPS.stroke}
          size={ICON_EDIT_PROPS.size}
        />
      </Button>
      <span title={lockLabel}>
        <Button
          className="iconButton"
          aria-label={lockLabel}
          aria-pressed={unlocked}
          onPress={() => {
            try {
              workspace.setLibraryUnlocked(!unlocked);
            } catch (error) {
              useToastStore
                .getState()
                .showToast("error", String((error as Error).message ?? error));
            }
          }}
        >
          <LockIcon
            color={ICON_EDIT_PROPS.color}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            size={ICON_EDIT_PROPS.size}
          />
        </Button>
      </span>
    </>
  );
}
