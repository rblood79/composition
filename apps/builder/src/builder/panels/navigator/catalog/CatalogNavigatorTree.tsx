import { type ReactNode, useCallback, useMemo } from "react";
import type { Key } from "react-stately";
import { useCatalogSession } from "../../../catalogRuntime/react";
import { NavigatorTreeVirtualizer } from "./NavigatorTreeVirtualizer";
import { iconProps } from "../../../../utils/ui/uiConstants";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { ActionIconButton } from "../../../components/ui/ActionIconButton";
import {
  TreeBase,
  type BaseTreeNode,
  type TreeBaseProps,
} from "../tree/TreeBase";

const AddIcon = ACTION_ICONS.add;
export function NavigatorAddButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <ActionIconButton aria-label={label} tooltip={label} onPress={onPress}>
      <AddIcon
        color={iconProps.color}
        strokeWidth={iconProps.strokeWidth}
        size={iconProps.size}
      />
    </ActionIconButton>
  );
}

type Row = BaseTreeNode & { name: string };
const rowKey = (node: Row) => node.id;
const rowName = (node: Row) => node.name;
type Props<T extends Row> = Pick<
  TreeBaseProps<T>,
  | "aria-label"
  | "items"
  | "renderContent"
  | "expandedKeys"
  | "onExpandedChange"
  | "dnd"
> & {
  activeId: string | undefined;
  onOpen: (id: string) => void;
  scroll: "selection" | "active" | "none";
};

/** Rows handle reselect (including after Esc). RAC handles changes by pointer or keyboard. */
export function CatalogNavigatorTree<T extends Row>({
  activeId,
  onOpen,
  scroll,
  ...tree
}: Props<T>) {
  const selectedKeys = useMemo(
    () => new Set<Key>(activeId ? [activeId] : []),
    [activeId],
  );
  const onSelectionChange = useCallback(
    (keys: Set<Key>) => {
      const [key] = keys;
      if (typeof key === "string" && key !== activeId) onOpen(key);
    },
    [activeId, onOpen],
  );
  const content = (
    <TreeBase<T>
      {...tree}
      getKey={rowKey}
      getTextValue={rowName}
      selectedKeys={selectedKeys}
      onSelectionChange={onSelectionChange}
      className={
        scroll === "none" ? "page-tree" : "page-tree page-tree--rac-virtualized"
      }
      dropIndicatorClassName="layer-drop-indicator"
    />
  );
  if (scroll === "none") return content;
  if (scroll === "selection")
    return <SelectedPageList>{content}</SelectedPageList>;
  return (
    <NavigatorTreeVirtualizer selectedId={activeId}>
      {content}
    </NavigatorTreeVirtualizer>
  );
}

// Page activation alone updates the row highlight. Only an explicit selection
// moves the list. Keep that subscription below the page tree and its data reads.
function SelectedPageList({ children }: { children: ReactNode }) {
  const selectedId = useCatalogSession((state) =>
    state.selection.length ? state.pageId : undefined,
  );
  return (
    <NavigatorTreeVirtualizer selectedId={selectedId}>
      {children}
    </NavigatorTreeVirtualizer>
  );
}
