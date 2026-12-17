import { useMemo, useCallback, useState, useRef, useEffect } from "react";
import type { Key } from "react-stately";
import { Box, FileText, LayoutTemplate, ListTree } from "lucide-react";
import { TabPanel, Tabs } from "react-aria-components/Tabs";
import "../NavigatorPanel.css";
import { catalogComponentPageStored } from "../../../catalogRuntime/componentsPage";
import { preloadLibraryChartFamilies } from "../../../catalogRuntime/libraryChartFamilies";
import { useI18n } from "../../../../i18n";
import { iconProps } from "../../../../utils/ui/uiConstants";
import {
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
import type { CatalogDefinitionViewId } from "../../../catalogRuntime/session";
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
  const definitionView = useCatalogSession((state) => state.definitionView);
  const viewTab = catalogNavigatorTabOf(
    workspace.runtime.graph,
    definitionView,
  );
  // Only the empty Layouts list can be open without a corresponding canvas.
  const [emptyLayouts, setEmptyLayouts] = useState<{
    view: typeof definitionView;
  }>();
  const showingEmpty = emptyLayouts && emptyLayouts.view === definitionView;
  if (emptyLayouts && !showingEmpty) setEmptyLayouts(undefined);
  const tab = showingEmpty ? "layouts" : (viewTab ?? "pages");
  const pendingOpen = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const cancelOpen = useCallback(() => {
    clearTimeout(pendingOpen.current);
    pendingOpen.current = undefined;
  }, []);
  useEffect(() => cancelOpen, [workspace, definitionView, cancelOpen]);
  const prepareLibrary = useCallback(() => {
    if (!catalogComponentPageStored(workspace.runtime.graph, COMPONENTS_VIEW))
      return preloadLibraryChartFamilies();
  }, [workspace]);
  const handleTabChange = useCallback(
    (key: Key) => {
      cancelOpen();
      const next = String(key) as CatalogNavigatorTab;
      if (emptyLayouts) setEmptyLayouts(undefined);
      if (next === "pages") {
        if (definitionView) workspace.showDefinition(undefined);
        const { pageId, selection } = workspace.session.getSnapshot();
        if (pageId && !selection.length)
          selectCatalogViewBody(workspace, pageId);
      }
      if (next === "components" && viewTab !== "components") {
        const ready = prepareLibrary();
        if (!ready) openCatalogDefinition(workspace, COMPONENTS_VIEW);
        else {
          // Give in-flight chunks one short interaction budget. On a slow connection
          // the workspace still provides the editable Local frame while Library loads.
          const open = () => {
            if (pendingOpen.current !== timer) return;
            cancelOpen();
            if (
              workspace.session.getSnapshot().definitionView === definitionView
            )
              openCatalogDefinition(workspace, COMPONENTS_VIEW);
          };
          const timer = setTimeout(open, 100);
          pendingOpen.current = timer;
          void ready.then(open);
        }
      }
      if (next === "layouts" && viewTab !== "layouts") {
        const { graph } = workspace.runtime;
        const { pageId } = workspace.session.getSnapshot();
        const id =
          (pageId && catalogPageLayoutId(graph, pageId)) ??
          workspace.readModel.layouts()[0]?.id;
        if (id) openCatalogDefinition(workspace, id);
        else setEmptyLayouts({ view: definitionView });
      }
    },
    [
      definitionView,
      viewTab,
      workspace,
      emptyLayouts,
      cancelOpen,
      prepareLibrary,
    ],
  );
  const tabs: PanelIconTab<CatalogNavigatorTab>[] = [
    { id: "pages", label: t("navigator.pages"), Icon: FileText },
    {
      id: "components",
      label: t("navigator.components"),
      Icon: ACTION_ICONS.component,
      onIntent: prepareLibrary,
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
            sectionIds={[
              NAVIGATOR_SECTION_IDS[tab],
              NAVIGATOR_SECTION_IDS.layers,
            ]}
          />
        }
      />
      <Tabs
        className="panel-tabs"
        selectedKey={tab}
        onSelectionChange={handleTabChange}
      >
        <div
          className="panel-header panel-tabrow"
          onPointerDownCapture={cancelOpen}
          onKeyDownCapture={cancelOpen}
        >
          {/* 선택된 탭만 라벨 — Design 탭과 같은 공통 줄 (2026-11-10) */}
          <PanelIconTabList tabs={tabs} aria-label={t("navigator.panelTabs")} />
        </div>
        {tabs.map(({ id }) => (
          <TabPanel
            key={id}
            id={id}
            className={panelContents("navigator-panel-content")}
          >
            <NavigatorSections
              tab={id}
              definitionOwner={viewTab === id ? definitionView : undefined}
            />
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

function NavigatorSections({
  tab,
  definitionOwner,
}: {
  tab: CatalogNavigatorTab;
  definitionOwner: CatalogDefinitionViewId | undefined;
}) {
  const { t } = useI18n();
  // The panel already tracks the definition view. Empty Layouts has no owner.
  const pageId = useCatalogSession((state) => state.pageId);
  const owner = tab === "pages" ? pageId : definitionOwner;
  // (Components always has an owner: choosing the tab opens Library.)
  const resizeLabel = useMemo(() => t("navigator.resizeSections"), [t]);
  return (
    <SectionSplitStack
      storageKey={NAVIGATOR_SPLIT_STORAGE_KEYS[tab]}
      topId={NAVIGATOR_SECTION_IDS[tab]}
      bottomId={NAVIGATOR_SECTION_IDS.layers}
      label={resizeLabel}
      top={
        tab === "pages" ? (
          <CatalogPagesSection pageId={pageId} />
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
            <EmptyState
              icon={<Box size={32} />}
              message={t(
                tab === "pages"
                  ? "navigator.selectPage"
                  : "navigator.selectLayout",
              )}
            />
          </Section>
        )
      }
    />
  );
}
