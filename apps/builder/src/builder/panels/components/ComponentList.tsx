import { memo, useCallback, useEffect, type ReactNode } from "react";
import { SearchX } from "lucide-react";
import { Button } from "react-aria-components/Button";
import { Badge } from "@composition/shared/components/Badge";
import "@composition/shared/components/styles/ComponentList.css";
import { translateKey, useI18n, useSemanticLabel } from "../../../i18n";
import { iconProps } from "../../../utils/ui/uiConstants";
import { EmptyState } from "../../components/feedback/EmptyState";
import { Section } from "../../components/panel/Section";
import { useSectionCollapse } from "../../components/panel/useSectionCollapse";
import { ActionTooltipTrigger } from "../../components/ui/ActionTooltip";
import { ACTION_ICONS } from "../../config/actionIcons";
import { useFavoriteComponents } from "../../hooks/useFavoriteComponents";
import { useRecentComponents } from "../../hooks/useRecentComponents";
import { paletteSectionId } from "./paletteItems";
import {
  PALETTE_COMPONENTS,
  paletteLabelKey,
  type PaletteSearch,
  type PaletteSearchItem,
} from "./usePaletteSearch";

/** 컨텍스트 메뉴·다중 선택 툴바와 같은 삭제 아이콘 정본 (`config/actionIcons.ts`). */
const DeleteIcon = ACTION_ICONS.delete;

/** Inserts one palette item (where it goes is the host's: the selection at that moment). */
export type AddElement = (
  type: string,
  initialProps?: Record<string, unknown>,
) => void;

/** The palette items of stored types, in the stored order (a type no longer listed is dropped). */
const itemsOfTypes = (types: readonly string[]) =>
  types.flatMap(
    (type) => PALETTE_COMPONENTS.find((item) => item.type === type) ?? [],
  );

function ComponentItem({
  component,
  onAdd,
  count = 0,
}: {
  component: PaletteSearchItem;
  onAdd: (component: PaletteSearchItem) => void;
  /** How often it was used — shown in 「Recently used」 only. */
  count?: number;
}) {
  const { t } = useI18n();
  const label = translateKey(t, paletteLabelKey(component), component.label);
  return (
    <ActionTooltipTrigger tooltip={`${t("builder.addElement")}: ${label}`}>
      <Button className="list-item" onPress={() => onAdd(component)}>
        <div className="list-item-icon">
          <component.icon strokeWidth={1} width={16} height={16} />
        </div>
        {count > 0 && <Badge>{count}</Badge>}
        <span className="list-item-name">{label}</span>
      </Button>
    </ActionTooltipTrigger>
  );
}

/** One `Section` of palette items with their number in its header. */
function ComponentSection({
  id,
  title,
  components,
  actions,
  onAdd,
  countOf,
}: {
  /** The collapse key — a section without one is always open. */
  id?: string;
  title: string;
  components: PaletteSearchItem[];
  actions?: ReactNode;
  onAdd: (component: PaletteSearchItem) => void;
  countOf?: (type: string) => number;
}) {
  return (
    <Section
      id={id}
      title={title}
      badge={<span className="category-count">{components.length}</span>}
      actions={actions}
      collapsible={id !== undefined}
    >
      <div className="list-group" role="list">
        {components.map((component) => (
          <ComponentItem
            key={component.type}
            component={component}
            onAdd={onAdd}
            count={countOf?.(component.type)}
          />
        ))}
      </div>
    </Section>
  );
}

/**
 * The Components tab's body of the Components panel — recent · favorites · one `Section` per
 * palette category. The panel (`ComponentsPanelView`) owns the header, the search and the tabs.
 */
export const ComponentList = memo(function ComponentList({
  groups,
  isSearching,
  handleAddElement,
}: Pick<PaletteSearch, "groups" | "isSearching"> & {
  handleAddElement: AddElement;
}) {
  const textLabel = useSemanticLabel();
  const {
    recentTags,
    addRecentComponent,
    clearRecentComponents,
    getComponentCount,
  } = useRecentComponents();
  const { favoriteTags } = useFavoriteComponents();
  const expandSections = useSectionCollapse((s) => s.expandSections);

  const handleAdd = useCallback(
    ({ type, componentType, initialProps }: PaletteSearchItem) => {
      handleAddElement(componentType ?? type, initialProps);
      addRecentComponent(type);
    },
    [handleAddElement, addRecentComponent],
  );

  const recentComponents = itemsOfTypes(recentTags).slice(0, 8);
  const favoriteComponents = itemsOfTypes(favoriteTags);
  const categoryKeys = Object.keys(groups);

  // 검색 결과가 있는 카테고리는 접혀 있어도 펼친다
  useEffect(() => {
    if (isSearching) expandSections(Object.keys(groups).map(paletteSectionId));
  }, [groups, isSearching, expandSections]);

  return (
    <>
      {!isSearching && recentComponents.length > 0 && (
        <ComponentSection
          title="Recently used"
          components={recentComponents}
          onAdd={handleAdd}
          countOf={getComponentCount}
          actions={
            <Button
              className="iconButton"
              aria-label={textLabel("Clear recent history")}
              onPress={clearRecentComponents}
            >
              <DeleteIcon
                color={iconProps.color}
                strokeWidth={iconProps.strokeWidth}
                size={iconProps.size}
              />
            </Button>
          }
        />
      )}

      {/* 검색 중에도 보인다 */}
      {favoriteComponents.length > 0 && (
        <ComponentSection
          title="Favorites"
          components={favoriteComponents}
          onAdd={handleAdd}
        />
      )}

      {categoryKeys.map((key) => {
        const components = groups[key];
        return (
          components && (
            <ComponentSection
              key={key}
              id={paletteSectionId(key)}
              title={components[0].category}
              components={components}
              onAdd={handleAdd}
            />
          )
        );
      })}

      {/* 검색 결과 없음 — 섹션이 아니라 빈 상태 하나 (다른 패널과 같이 스크롤 영역에 직접) */}
      {categoryKeys.length === 0 && (
        <EmptyState
          icon={<SearchX size={32} />}
          message={textLabel("No components found")}
          description={textLabel("Try 'button', 'input', or 'table'")}
        />
      )}
    </>
  );
});
