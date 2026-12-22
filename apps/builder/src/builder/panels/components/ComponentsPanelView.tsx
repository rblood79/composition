import { useState } from "react";
import { Blocks } from "lucide-react";
import { TabPanel, Tabs } from "react-aria-components/Tabs";
import { translateKey, useOptionalI18n, useSemanticLabel } from "../../../i18n";
import { iconProps } from "../../../utils/ui/uiConstants";
import { PanelHeader } from "../../components/panel/PanelHeader";
import {
  PanelIconTabList,
  type PanelIconTab,
} from "../../components/panel/PanelIconTabList";
import { SectionGroupToggleButton } from "../../components/panel/SectionGroupToggleButton";
import { panelContents } from "../../components/panel/panelContentsUtils";
import { ACTION_ICONS } from "../../config/actionIcons";
import { BlockList } from "./BlockList";
import ComponentList from "./ComponentList";
import { ComponentSearch } from "./ComponentSearch";
import { PALETTE_CATEGORIES } from "./paletteItems";
import { usePaletteSearch } from "./usePaletteSearch";

/** Components = one palette item per insert · Blocks = a combination per insert (ADR-329). */
export type ComponentsPanelTab = "components" | "blocks";

/** 패널 정체 아이콘 — rail (`panelConfigs.ts`) 과 같은 정본. */
const ComponentIcon = ACTION_ICONS.component;

// 헤더 전체 토글의 대상 = 팔레트 카테고리 Section id 집합 (`comp-${categoryKey}`)
const compSectionIds = Object.keys(PALETTE_CATEGORIES).map(
  (key) => `comp-${key}`,
);

interface ComponentsPanelViewProps {
  handleAddElement: (
    type: string,
    parentId?: string,
    initialProps?: Record<string, unknown>,
  ) => void;
  selectedElementId?: string | null;
}

/**
 * The Components panel — tabs `Components | Blocks` under one search (ADR-329 사용자 결정 3 (a),
 * 2026-12-22). The search sits above the tab row because it spans both tabs: the query survives
 * a tab change and the tab that is not open shows a dot while it has matches. Recent and
 * favorites belong to each tab's body.
 */
export function ComponentsPanelView({
  handleAddElement,
  selectedElementId,
}: ComponentsPanelViewProps) {
  const i18n = useOptionalI18n();
  const textLabel = useSemanticLabel();
  const [tab, setTab] = useState<ComponentsPanelTab>("components");
  const [searchQuery, setSearchQuery] = useState("");
  const palette = usePaletteSearch(searchQuery);
  const componentsLabel = i18n ? i18n.t("panels.components") : "Components";
  const tabs: PanelIconTab<ComponentsPanelTab>[] = [
    {
      id: "components",
      label: componentsLabel,
      Icon: ComponentIcon,
      marked: palette.matchCount > 0,
      hint:
        palette.matchCount > 0
          ? i18n
            ? translateKey(
                i18n.t,
                "editor.searchMatchCount",
                `${palette.matchCount} matches`,
                { count: palette.matchCount },
              )
            : `${palette.matchCount} matches`
          : undefined,
    },
    { id: "blocks", label: textLabel("Blocks"), Icon: Blocks },
  ];
  return (
    <div className="panel">
      <PanelHeader
        icon={<ComponentIcon size={iconProps.size} />}
        title={componentsLabel}
        panelId="components"
        actions={
          <SectionGroupToggleButton
            sectionIds={compSectionIds}
            isDisabled={tab !== "components"}
          />
        }
      />

      {/* 검색바 — 두 탭이 같이 쓴다 */}
      <ComponentSearch onSearchChange={setSearchQuery} />

      <Tabs
        className="panel-tabs"
        selectedKey={tab}
        onSelectionChange={(key) => setTab(key as ComponentsPanelTab)}
      >
        <div className="panel-header panel-tabrow">
          <PanelIconTabList
            tabs={tabs}
            aria-label={textLabel("Components panel tabs")}
          />
        </div>
        <TabPanel id="components" className={panelContents()}>
          <ComponentList
            palette={palette}
            handleAddElement={handleAddElement}
            selectedElementId={selectedElementId}
          />
        </TabPanel>
        <TabPanel id="blocks" className={panelContents()}>
          <BlockList />
        </TabPanel>
      </Tabs>
    </div>
  );
}
