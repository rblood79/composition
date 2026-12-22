import { useMemo, useCallback, memo, useEffect } from "react";
import { translateKey, useOptionalI18n, useSemanticLabel } from "../../../i18n";
// ADR-912 collapse: palette icon 은 getPaletteItems() 가 catalog entry.panel.icon → lucide 매핑.
// 아래 lucide import 는 ComponentList 자체 UI(빈 검색 결과) 전용으로만 잔존.
import { SearchX } from "lucide-react";
import { getPaletteItems, PALETTE_CATEGORIES } from "./paletteItems";
import { paletteLabelKey, type PaletteSearch } from "./usePaletteSearch";
import { EmptyState } from "../../components/feedback/EmptyState";
import { Section } from "../../components/panel/Section";
import { iconProps } from "../../../utils/ui/uiConstants";
import { useRecentComponents } from "../../hooks/useRecentComponents";
import { useFavoriteComponents } from "../../hooks/useFavoriteComponents";
import { useSectionCollapse } from "../../components/panel/useSectionCollapse";
import "@composition/shared/components/styles/ComponentList.css";
import { Badge } from "@composition/shared/components/Badge";
import { ACTION_ICONS } from "../../config/actionIcons";
import { Button } from "react-aria-components/Button";
import { ActionTooltipTrigger } from "../../components/ui/ActionTooltip";

/** 컨텍스트 메뉴·다중 선택 툴바와 같은 삭제 아이콘 정본 (`config/actionIcons.ts`). */
const DeleteIcon = ACTION_ICONS.delete;

interface ComponentListProps {
  /** The palette under the panel's search (`usePaletteSearch` — the panel owns the query). */
  palette: PaletteSearch;
  handleAddElement: (
    type: string,
    parentId?: string,
    initialProps?: Record<string, unknown>,
  ) => void;
  selectedElementId?: string | null;
}

// 컴포넌트 정의 — ADR-912 6 registry collapse §2-5 #1: catalog entry.panel 파생.
// 7 정적 배열(contentComp/layoutComp/...)은 `getPaletteItems()` 단일 source 로 collapse 됨.
// 표시 메타(category/label/icon/layoutOnly)는 catalog entry.panel + PALETTE_ONLY overlay 에서 파생.
// → 새 컴포넌트 추가 시 ComponentList 손 등록 불필요(catalog entry 1곳이 palette 파생).

// 카테고리 설정 (레이블 및 설명) — Navigator Components 탭과 공유 (paletteItems.ts)
const categoryConfig = PALETTE_CATEGORIES;

// 개별 컴포넌트 아이템을 메모이제이션
const ComponentItem = ({
  component,
  onAdd,
  selectedElementId,
  isRecent = false,
  count = 0,
}: {
  component: {
    type: string;
    label: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  };
  onAdd: (type: string, parentId?: string) => void;
  selectedElementId?: string | null;
  isRecent?: boolean;
  count?: number;
}) => {
  const i18n = useOptionalI18n();
  const labelKey = paletteLabelKey(component);
  const displayLabel = i18n
    ? translateKey(i18n.t, labelKey, component.label)
    : component.label;
  const handleClick = useCallback(() => {
    onAdd(component.type, selectedElementId || undefined);
  }, [component.type, onAdd, selectedElementId]);

  return (
    <ActionTooltipTrigger
      tooltip={
        i18n
          ? `${i18n.t("common.addElement")}: ${displayLabel}`
          : `Add ${component.label} element`
      }
    >
      <Button className="list-item" onPress={handleClick}>
        <div className="list-item-icon">
          <component.icon strokeWidth={1} width={16} height={16} />
        </div>
        {isRecent && count > 0 && <Badge>{count}</Badge>}
        <span className="list-item-name">{displayLabel}</span>
      </Button>
    </ActionTooltipTrigger>
  );
};

ComponentItem.displayName = "ComponentItem";

/**
 * The Components tab's body of the Components panel — recent · favorites · one `Section` per
 * palette category. The panel (`ComponentsPanelView`) owns the header, the search and the tabs.
 */
const ComponentList = memo(
  ({ palette, handleAddElement, selectedElementId }: ComponentListProps) => {
    const textLabel = useSemanticLabel();
    const {
      recentTags,
      addRecentComponent,
      clearRecentComponents,
      getComponentCount,
    } = useRecentComponents();
    const { favoriteTags } = useFavoriteComponents();
    const { allComponents, componentGroups, filteredGroups, isSearching } =
      palette;

    // 검색 시 카테고리 자동 펼치기 (Section 컴포넌트가 collapse 상태 자체를 관리)
    const expandSections = useSectionCollapse((s) => s.expandSections);

    // 이벤트 핸들러를 메모이제이션
    const handleComponentAdd = useCallback(
      (type: string, parentId?: string) => {
        const item = getPaletteItems().find(
          (candidate) => candidate.type === type,
        );
        handleAddElement(
          item?.componentType ?? type,
          parentId,
          item?.initialProps,
        );
        addRecentComponent(type); // Recent에 추가
      },
      [handleAddElement, addRecentComponent],
    );

    // Recent 컴포넌트 가져오기
    const recentComponents = useMemo(() => {
      return recentTags
        .map((type) => allComponents.find((comp) => comp.type === type))
        .filter((comp): comp is (typeof allComponents)[0] => comp !== undefined)
        .slice(0, 8);
    }, [recentTags, allComponents]);

    // Favorites 컴포넌트 가져오기
    const favoriteComponents = useMemo(() => {
      return favoriteTags
        .map((type) => allComponents.find((comp) => comp.type === type))
        .filter(
          (comp): comp is (typeof allComponents)[0] => comp !== undefined,
        );
    }, [favoriteTags, allComponents]);

    // 검색 시 검색 결과가 있는 카테고리 자동 펼치기
    useEffect(() => {
      if (filteredGroups) {
        const sectionIds = Object.keys(filteredGroups).map(
          (key) => `comp-${key}`,
        );
        expandSections(sectionIds);
      }
    }, [filteredGroups, expandSections]);

    return (
      <>
        {/* Recent 컴포넌트 - 검색 시 숨김 */}
        {!isSearching && recentComponents.length > 0 && (
          <Section
            title="Recently used"
            badge={
              <span className="category-count">{recentComponents.length}</span>
            }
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
            collapsible={false}
          >
            <div className="list-group" role="list">
              {recentComponents.map((component) => (
                <ComponentItem
                  key={component.type}
                  component={component}
                  onAdd={handleComponentAdd}
                  selectedElementId={selectedElementId}
                  isRecent={true}
                  count={getComponentCount(component.type)}
                />
              ))}
            </div>
          </Section>
        )}

        {/* Favorites 컴포넌트 - 항상 표시 */}
        {favoriteComponents.length > 0 && (
          <Section
            title="Favorites"
            badge={
              <span className="category-count">
                {favoriteComponents.length}
              </span>
            }
            collapsible={false}
          >
            <div className="list-group" role="list">
              {favoriteComponents.map((component) => (
                <ComponentItem
                  key={component.type}
                  component={component}
                  onAdd={handleComponentAdd}
                  selectedElementId={selectedElementId}
                />
              ))}
            </div>
          </Section>
        )}

        {/* 카테고리별 컴포넌트 */}
        {filteredGroups || !isSearching ? (
          Object.entries(filteredGroups ?? componentGroups).map(
            ([groupName, components]) => {
              const categoryKey = groupName as keyof typeof categoryConfig;
              const config = categoryConfig[categoryKey];
              if (!components?.length) return null;

              return (
                <Section
                  key={groupName}
                  id={`comp-${categoryKey}`}
                  title={config.label}
                  badge={
                    <span className="category-count">{components.length}</span>
                  }
                >
                  <div className="list-group" role="list">
                    {components.map((component) => (
                      <ComponentItem
                        key={component.type}
                        component={component}
                        onAdd={handleComponentAdd}
                        selectedElementId={selectedElementId}
                      />
                    ))}
                  </div>
                </Section>
              );
            },
          )
        ) : (
          // 검색 결과 없음 — 섹션이 아니라 빈 상태 하나 (다른 패널과 같이 스크롤 영역에 직접)
          <EmptyState
            icon={<SearchX size={32} />}
            message={textLabel("No components found")}
            description={textLabel("Try 'button', 'input', or 'table'")}
          />
        )}
      </>
    );
  },
);

ComponentList.displayName = "ComponentList";

export default ComponentList;
