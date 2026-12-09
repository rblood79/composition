import { useCallback, useState, useSyncExternalStore } from "react";
import type { Key } from "react-stately";
import { Box, FileText, LayoutTemplate, ListTree } from "lucide-react";
import { TabPanel, Tabs } from "react-aria-components/Tabs";
import "../NavigatorPanel.css";
import { useI18n } from "../../../../i18n";
import { iconProps } from "../../../../utils/ui/uiConstants";
import {
  catalogDefinitionList,
  catalogNavigatorTabOf,
  type CatalogNavigatorTab,
} from "../../../catalogRuntime/layouts";
import { COMPONENTS_VIEW } from "../../../catalogRuntime/originView";
import { catalogPageLayoutId } from "../../../catalogRuntime/pageSettings";
import {
  openCatalogDefinition,
  selectCatalogViewBody,
} from "../../../catalogRuntime/openView";
import {
  CatalogWorkspaceGate,
  useCatalogSession,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { EmptyState } from "../../../components/feedback/EmptyState";
import { PanelHeader } from "../../../components/panel/PanelHeader";
import {
  PanelIconTabList,
  type PanelIconTab,
} from "../../../components/panel/PanelIconTabList";
import { Section } from "../../../components/panel/Section";
import { SectionGroupToggleButton } from "../../../components/panel/SectionGroupToggleButton";
import { SectionSplitStack } from "../../../components/panel/SectionSplitStack";
import { panelContents } from "../../../components/panel/panelContentsUtils";
import { ACTION_ICONS } from "../../../config/actionIcons";
import {
  NAVIGATOR_SECTION_IDS,
  NAVIGATOR_SPLIT_STORAGE_KEYS,
} from "../navigatorSectionIds";
import { CatalogLayersSection } from "./CatalogLayersSection";
import { CatalogDefinitionsSection } from "./CatalogDefinitionsSection";
import { CatalogPagesSection } from "./CatalogPagesSection";

/** Each tab's list section (the header toggle folds it with Layers). */
const TAB_LIST_SECTION: Record<CatalogNavigatorTab, string> = {
  pages: NAVIGATOR_SECTION_IDS.pages,
  components: NAVIGATOR_SECTION_IDS.components,
  layouts: NAVIGATOR_SECTION_IDS.layouts,
};

/**
 * ADR-248 Phase 4e-4: the Navigator of the open catalog project — tabs Pages / Components /
 * Layouts, each its list over the Layers of what the Canvas shows (the session page, or the
 * definition edit view's template). Reads and edits go through the workspace (read model ·
 * commands). The tab follows the edit view: entering one selects its tab, leaving it returns to
 * Pages, and choosing Pages leaves it and selects the page's body when nothing is selected;
 * choosing Components opens Library, and choosing Layouts opens the page's layout, else the
 * first — each tab shows something, as Pages always shows a page.
 */
export function CatalogNavigatorPanel() {
  // Panels mount before the workspace exists: the whole panel waits for it (like every panel).
  return (
    <CatalogWorkspaceGate>
      <NavigatorPanelContent />
    </CatalogWorkspaceGate>
  );
}

function NavigatorPanelContent() {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const definitionView = useSyncExternalStore(
    workspace.session.subscribe,
    () => workspace.session.getSnapshot().definitionView,
  );
  const viewTab = catalogNavigatorTabOf(
    workspace.runtime.graph,
    definitionView,
  );
  // The chosen tab, reset when the edit view changes (adjusted while rendering — no stale frame).
  const [chosen, setChosen] = useState<{
    view: typeof definitionView;
    tab: CatalogNavigatorTab;
  }>({ view: definitionView, tab: viewTab ?? "pages" });
  let tab = chosen.tab;
  if (chosen.view !== definitionView) {
    tab = viewTab ?? "pages";
    setChosen({ view: definitionView, tab });
  }
  const handleTabChange = useCallback(
    (key: Key) => {
      const next = String(key) as CatalogNavigatorTab;
      setChosen({ view: definitionView, tab: next });
      if (next === "pages") {
        if (definitionView) workspace.showDefinition(undefined);
        const { pageId, selection } = workspace.session.getSnapshot();
        if (pageId && !selection.length)
          selectCatalogViewBody(workspace, pageId);
      }
      if (next === "components" && viewTab !== "components")
        openCatalogDefinition(workspace, COMPONENTS_VIEW);
      if (next === "layouts" && viewTab !== "layouts") {
        const { graph } = workspace.runtime;
        const { pageId } = workspace.session.getSnapshot();
        const id =
          (pageId && catalogPageLayoutId(graph, pageId)) ??
          catalogDefinitionList(graph, "layout")[0]?.id;
        if (id) openCatalogDefinition(workspace, id);
      }
    },
    [definitionView, viewTab, workspace],
  );
  const tabs: PanelIconTab<CatalogNavigatorTab>[] = [
    { id: "pages", label: t("navigator.pages"), Icon: FileText },
    {
      id: "components",
      label: t("navigator.components"),
      Icon: ACTION_ICONS.component,
    },
    { id: "layouts", label: t("navigator.layouts"), Icon: LayoutTemplate },
  ];
  return (
    <div className="panel navigator-panel navigator-panel--new-tree">
      <PanelHeader
        icon={
          <ListTree
            color={iconProps.color}
            size={iconProps.size}
            strokeWidth={iconProps.strokeWidth}
          />
        }
        title={t("panels.navigator")}
        panelId="navigator"
        actions={
          <SectionGroupToggleButton
            sectionIds={[TAB_LIST_SECTION[tab], NAVIGATOR_SECTION_IDS.layers]}
          />
        }
      />
      <Tabs
        className="panel-tabs"
        selectedKey={tab}
        onSelectionChange={handleTabChange}
      >
        <div className="panel-header panel-tabrow">
          {/* 선택된 탭만 라벨 — Design 탭과 같은 공통 줄 (2026-11-10) */}
          <PanelIconTabList tabs={tabs} aria-label={t("navigator.panelTabs")} />
        </div>
        {tabs.map(({ id }) => (
          <TabPanel
            key={id}
            id={id}
            className={panelContents("navigator-panel-content")}
          >
            <NavigatorSections tab={id} />
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

function NavigatorSections({ tab }: { tab: CatalogNavigatorTab }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const pageId = useCatalogSession((state) => state.pageId);
  const definitionView = useCatalogSession((state) => state.definitionView);
  // Layers lists what the tab is about: the page on Pages, the opened definition's template on
  // its own tab — Components / Layouts with nothing opened list nothing (not the page).
  const owner =
    tab === "pages"
      ? pageId
      : catalogNavigatorTabOf(workspace.runtime.graph, definitionView) === tab
        ? definitionView
        : undefined;
  // (Components always has an owner: choosing the tab opens Library.)
  const hint =
    tab === "pages" ? t("navigator.selectPage") : t("navigator.selectLayout");
  return (
    <SectionSplitStack
      storageKey={NAVIGATOR_SPLIT_STORAGE_KEYS[tab]}
      topId={TAB_LIST_SECTION[tab]}
      bottomId={NAVIGATOR_SECTION_IDS.layers}
      label={t("navigator.resizeSections")}
      top={
        tab === "pages" ? (
          <CatalogPagesSection />
        ) : (
          <CatalogDefinitionsSection
            usage={tab === "layouts" ? "layout" : "component"}
          />
        )
      }
      bottom={
        owner ? (
          <CatalogLayersSection key={owner} ownerId={owner} />
        ) : (
          <Section
            id={NAVIGATOR_SECTION_IDS.layers}
            className="node-tree-section"
            title={t("navigator.layers")}
          >
            <EmptyState icon={<Box size={32} />} message={hint} />
          </Section>
        )
      }
    />
  );
}
