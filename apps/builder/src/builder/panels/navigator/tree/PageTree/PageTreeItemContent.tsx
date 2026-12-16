import type { I18nContextValue } from "../../../../../i18n";
import { memo, useMemo, useState } from "react";
import { Button } from "react-aria-components/Button";
import {
  ChevronRight,
  File,
  Home,
  Settings2,
  GripVertical,
} from "lucide-react";
import { ICON_EDIT_PROPS } from "../helpers";
import { InlineRenameInput } from "../InlineRenameInput";
import type { TreeItemState } from "../TreeBase/types";
import type { PageTreeNode, PageTreePage } from "./types";
import { ACTION_ICONS } from "../../../../config/actionIcons";

/** 여러 화면에 공통으로 나오는 액션의 아이콘 정본 (`config/actionIcons.ts`). */
const DeleteIcon = ACTION_ICONS.delete;

interface PageTreeItemContentProps<P extends PageTreePage> {
  t: I18nContextValue["t"];
  node: PageTreeNode<P>;
  state: TreeItemState;
  onDelete: (page: P) => Promise<void> | void;
  onSettings?: (page: P) => void;
  onReselect?: (page: P) => void;
  onRename?: (page: P, title: string) => void;
}

/**
 * PageTree 아이템 콘텐츠
 * - 일반 페이지: 드래그/삭제 가능
 * - Home 페이지: 드래그/삭제 불가
 *
 * 활성 페이지가 바뀌면 RAC 가 모든 TreeItem 을 다시 그린다 — 행 내용은 그 행의 node · 상태 ·
 * 콜백이 같으면 다시 그리지 않는다 (CANVAS_PERF_SCALING_2026-11 B6: 페이지 전환마다 전 행).
 */
export const PageTreeItemContent = memo(
  PageTreeItemContentRow,
  (previous, next) =>
    previous.t === next.t &&
    previous.node === next.node &&
    previous.state.isSelected === next.state.isSelected &&
    previous.state.isExpanded === next.state.isExpanded &&
    previous.state.isDisabled === next.state.isDisabled &&
    previous.state.isFocusVisible === next.state.isFocusVisible &&
    previous.onDelete === next.onDelete &&
    previous.onSettings === next.onSettings &&
    previous.onReselect === next.onReselect &&
    previous.onRename === next.onRename,
) as typeof PageTreeItemContentRow;

function PageTreeItemContentRow<P extends PageTreePage>({
  t,
  node,
  state,
  onDelete,
  onSettings,
  onReselect,
  onRename,
}: PageTreeItemContentProps<P>) {
  const { depth, hasChildren, isRoot, isSystemPage, page, name } = node;
  const { isSelected, isExpanded, isFocusVisible } = state;
  const isImmutablePage = isRoot || isSystemPage;
  const labels = useMemo(
    () => ({
      drag: isImmutablePage ? undefined : t("navigator.dragRow", { name }),
      settings: isSystemPage ? undefined : t("navigator.rowSettings", { name }),
      remove: isImmutablePage ? undefined : t("navigator.deleteRow", { name }),
    }),
    [t, name, isImmutablePage, isSystemPage],
  );
  const [isRenaming, setIsRenaming] = useState(false);

  const beginRename = () => {
    if (isSystemPage || !onRename) return;
    onReselect?.(page);
    setIsRenaming(true);
  };

  const commitRename = (title: string | undefined) => {
    setIsRenaming(false);
    if (title !== undefined) onRename?.(page, title);
  };

  return (
    <div
      className={`elementItem ${isSelected ? "active" : ""} ${
        isFocusVisible ? "focused" : ""
      }`}
      onClick={(event) => {
        if (!isSelected) return;
        const target = event.target;
        if (target instanceof Element && target.closest("button, input"))
          return;
        onReselect?.(page);
      }}
      onDoubleClick={(event) => {
        const target = event.target;
        if (target instanceof Element && target.closest("button, input"))
          return;
        event.stopPropagation();
        beginRename();
      }}
    >
      <div
        className="elementItemIndent"
        style={{ width: depth > 0 ? `${depth * 8}px` : "0px" }}
      />
      <div className="elementItemIcon">
        {hasChildren ? (
          <Button
            slot="chevron"
            className="layer-expand-button"
            aria-label={t(
              isExpanded ? "navigator.collapseRow" : "navigator.expandRow",
              { name },
            )}
          >
            <ChevronRight
              color={ICON_EDIT_PROPS.color}
              strokeWidth={ICON_EDIT_PROPS.stroke}
              size={ICON_EDIT_PROPS.size}
              data-chevron="true"
            />
          </Button>
        ) : isRoot ? (
          <Home
            color={ICON_EDIT_PROPS.color}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            size={ICON_EDIT_PROPS.size}
            style={{ padding: "2px" }}
          />
        ) : (
          <File
            color={ICON_EDIT_PROPS.color}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            size={ICON_EDIT_PROPS.size}
            style={{ padding: "2px" }}
          />
        )}
      </div>
      <div className="elementItemLabel">
        {isRenaming ? (
          <InlineRenameInput
            label={t("navigator.renamePage", { name })}
            defaultValue={page.title}
            onDone={commitRename}
          />
        ) : (
          name
        )}
      </div>
      <div className="elementItemActions">
        {/* react-aria DnD requires slot="drag" on all items for a11y */}
        <Button
          slot="drag"
          className={`iconButton layer-drag-handle${
            isImmutablePage ? " layer-drag-handle--hidden" : ""
          }`}
          aria-label={labels.drag}
          aria-hidden={isImmutablePage}
          isDisabled={isImmutablePage}
        >
          <GripVertical
            color={ICON_EDIT_PROPS.color}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            size={ICON_EDIT_PROPS.size}
          />
        </Button>
        {/* ADR-214 Phase 5 — 페이지 설정 (페이지 변수) 은 시스템 페이지만 빼고 모든 페이지 */}
        {!isSystemPage && (
          <Button
            className="iconButton"
            aria-label={labels.settings}
            onPress={() => onSettings?.(page)}
          >
            <Settings2
              color={ICON_EDIT_PROPS.color}
              strokeWidth={ICON_EDIT_PROPS.stroke}
              size={ICON_EDIT_PROPS.size}
            />
          </Button>
        )}
        {!isImmutablePage && (
          <Button
            className="iconButton"
            aria-label={labels.remove}
            onPress={() => onDelete(page)}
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
