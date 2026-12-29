import { memo, useCallback, useId, useState } from "react";
import { chunkLazy } from "../../../../../../../packages/shared/src/chunk/chunkLazy";
import { PartBoundary } from "../../../components/feedback/PartBoundary";
import { Button as RACButton } from "react-aria-components/Button";
import { CircleAlert, Pencil, RefreshCw, WandSparkles } from "lucide-react";
import {
  translateKey,
  useI18n,
  useLabelPhrase,
  useSemanticLabel,
} from "@/i18n";
import type { EntryId } from "../../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogGeneratedRoute,
  catalogIsHomePage,
  catalogPageCommands,
  catalogPageLayoutId,
  catalogPageLayoutSlots,
  catalogPageLayouts,
  catalogPageRouteEdit,
  catalogParentPageOptions,
  catalogResolvedRoute,
  catalogRouteFollowEdit,
  type CatalogRouteRefusal,
} from "../../../catalogRuntime/pageSettings";
import {
  useCatalogPages,
  useCatalogStepReading,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { Section as PropertySection } from "../../../components/panel/Section";
import { PropertySelect } from "../../../components/property/PropertySelect";
import {
  iconEditProps,
  iconProps,
  iconSmall,
} from "../../../../utils/ui/uiConstants";
import { SwatchIconButton } from "../../../components/ui/SwatchIconButton";
import { ActionTooltipTrigger } from "../../../components/ui";
import { openCatalogDefinition } from "../../../catalogRuntime/openView";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import "../editors/styles/pageSelectors.css";

// ADR-286 — the page's search · sharing settings (and its image picker) load with the section
// (below the route fields), not with the Builder's first screen.
const CatalogPageMetaSection = chunkLazy(() =>
  import("./CatalogPageMetaSection").then((m) => ({
    default: m.CatalogPageMetaSection,
  })),
);

const CatalogPageItemSection = chunkLazy(() =>
  import("./CatalogPageItemSection").then((m) => ({
    default: m.CatalogPageItemSection,
  })),
);

/** (Page tree · Navigator 가 같은 거절에 쓰는 문구.) */
const ROUTE_MESSAGE_KEYS: Record<CatalogRouteRefusal, string> = {
  ROUTE_EMPTY: "operation.routeEmpty",
  ROUTE_CHARACTERS: "operation.routeCharacters",
  ROUTE_SLASHES: "operation.routeSlashes",
  ROUTE_TAKEN: "operation.routeTaken",
  ROUTE_HOME: "operation.homePageFixed",
};

/**
 * ADR-248 Phase 4e-4: the page section over the catalog document (the old PageBody editors) — a
 * page root edits its page: the reusable layout it uses (applied or removed — the content stays),
 * its parent page (nested route; never itself or a descendant) and its route (refused with a
 * message when malformed or taken). Each edit is one step. A route out of line with the parent
 * shows the route the parent gives (the old "Resolved URL") with one step that brings it — and
 * the routes under it — along; the stored route never changes on its own (stable URLs).
 *
 * Home (the project's first page) is the pages' root: no parent to choose, and its route `/` is
 * shown, not edited (user decision 2026-11-11).
 */
export const CatalogPageSection = memo(function CatalogPageSection({
  pageId,
}: {
  pageId: EntryId<"page">;
}) {
  const { t } = useI18n();
  const textLabel = useSemanticLabel();
  const phrase = useLabelPhrase();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const pages = useCatalogPages();
  const page = pages.find((entry) => entry.id === pageId);
  const { layouts, current, slots } = useCatalogStepReading(
    workspace,
    (): {
      layouts: ReturnType<typeof catalogPageLayouts>;
      current: string;
      slots: ReturnType<typeof catalogPageLayoutSlots>;
    } => ({
      layouts: catalogPageLayouts(graph),
      current: catalogPageLayoutId(graph, pageId) ?? "",
      slots: catalogPageLayoutSlots(graph, pageId),
    }),
  );
  const [routeError, setRouteError] = useState<string | null>(null);
  const routeErrorId = useId();
  // A root page has no parent to follow; offer it only right after it left one.
  const [leftParent, setLeftParent] = useState<string | null>(null);

  const changeLayout = useCallback(
    (value: string) => {
      if (value === (catalogPageLayoutId(graph, pageId) ?? "")) return;
      run(
        catalogPageCommands.layout(
          pageId,
          (value || undefined) as EntryId<"definition"> | undefined,
          workspace.newId,
        ),
      );
    },
    [graph, pageId, run, workspace],
  );
  // A layout with several slots: the one the page's content fills (re-applying the layout moves
  // the content there — the old page's slot choice).
  const changeSlot = useCallback(
    (value: string) => {
      const layout = catalogPageLayoutId(graph, pageId);
      const choice = catalogPageLayoutSlots(graph, pageId);
      const slot = choice?.slots.find((item) => item.path.join() === value);
      if (!layout || !slot || choice?.current === value) return;
      run(
        catalogPageCommands.layout(pageId, layout, workspace.newId, slot.path),
      );
    },
    [graph, pageId, run, workspace],
  );
  const changeParent = useCallback(
    (value: string) => {
      const entry = graph.getEntry(pageId);
      if (entry?.kind !== "page" || (entry.parentId ?? "") === value) return;
      setLeftParent(value ? null : pageId);
      run(
        catalogPageCommands.parent(
          pageId,
          (value || undefined) as EntryId<"page"> | undefined,
        ),
      );
    },
    [graph, pageId, run],
  );
  const changeRoute = useCallback(
    (value: string) => {
      const entry = graph.getEntry(pageId);
      if (entry?.kind !== "page" || value.trim() === entry.route)
        return setRouteError(null);
      const edit = catalogPageRouteEdit(
        workspace.readModel.pages(),
        pageId,
        value,
      );
      if ("refused" in edit)
        return setRouteError(ROUTE_MESSAGE_KEYS[edit.refused]);
      setRouteError(null);
      run(edit.command);
    },
    [graph, pageId, run, workspace],
  );

  const followRoute = useCallback(() => {
    const edit = catalogRouteFollowEdit(workspace.readModel.pages(), [pageId]);
    if (!edit) return;
    if ("refused" in edit)
      return setRouteError(ROUTE_MESSAGE_KEYS[edit.refused]);
    setRouteError(null);
    run(edit.command);
  }, [pageId, run, workspace]);

  if (!page) return null;
  const isHome = catalogIsHomePage(pages, pageId);
  // (An old document's Home that sits under a page or off `/` can still come back.)
  const routeFixed = isHome && page.route === "/";
  const resolvedRoute = catalogResolvedRoute(pages, pageId);
  const routeOutOfLine =
    resolvedRoute !== undefined &&
    resolvedRoute !== page.route &&
    (page.parentId !== undefined || leftParent === pageId);
  const currentLayout = layouts.find((layout) => layout.id === current);
  const layoutOptions = [
    { value: "", label: translateKey(t, "properties.noLayout", "No Layout") },
    ...layouts.map((layout) => ({ value: layout.id, label: layout.name })),
  ];
  const parent = pages.find((entry) => entry.id === page.parentId);
  const parentOptions = [
    { value: "", label: textLabel("No parent (root)") },
    ...catalogParentPageOptions(pages, pageId).map(
      ({ page: option, depth }) => ({
        value: option.id,
        label: `${"  ".repeat(depth)}${option.name}`,
      }),
    ),
  ];

  return (
    <>
      <PropertySection title="Page">
        {/* The 28 action column: "Generate from Title" (the old Slug row's action). */}
        <div className="fieldset-row page-slug-input" data-wide="true">
          <PropertyInput
            label="Route"
            value={page.route}
            onChange={changeRoute}
            placeholder={isHome ? "/" : catalogGeneratedRoute(pages, pageId)}
            description={translateKey(
              t,
              "editor.urlPathOfThisPage",
              "URL path of this page",
            )}
            disabled={routeFixed}
            errorId={routeError ? routeErrorId : undefined}
          />
          {!isHome && (
            <div className="fieldset-actions actions-slug">
              <SwatchIconButton
                aria-label={translateKey(
                  t,
                  "editor.generateFromTitle",
                  "Generate from title",
                )}
                onPress={() =>
                  changeRoute(catalogGeneratedRoute(pages, pageId))
                }
              >
                <WandSparkles aria-hidden="true" size={iconProps.size} />
              </SwatchIconButton>
            </div>
          )}
        </div>
        {routeError && (
          <div id={routeErrorId} className="page-slug-error" role="alert">
            <CircleAlert size={iconSmall.size} />
            <span>{t(routeError)}</span>
          </div>
        )}
        {(!isHome || page.parentId !== undefined) && (
          <div className="fieldset-row" data-wide="true">
            <PropertySelect
              label="Parent Page"
              value={page.parentId ?? ""}
              onChange={changeParent}
              options={parentOptions}
              translateOptions={false}
              description={
                parent
                  ? phrase("childOfPage", parent.name, true)
                  : textLabel("This page is at root level")
              }
            />
          </div>
        )}
        {routeOutOfLine && (
          <>
            <div className="fieldset-row" data-wide="true">
              <fieldset className="properties-aria page-resolved-url">
                <legend className="fieldset-legend">
                  {translateKey(t, "properties.resolvedUrl", "Resolved URL")}
                </legend>
                <div className="react-aria-control react-aria-Group">
                  <code className="page-resolved-url-value">
                    {resolvedRoute}
                  </code>
                </div>
              </fieldset>
            </div>
            <RACButton className="control-button" onPress={followRoute}>
              <RefreshCw aria-hidden="true" size={iconEditProps.size} />
              <span>
                {translateKey(
                  t,
                  "properties.updateRoute",
                  "Update route (incl. children)",
                )}
              </span>
            </RACButton>
          </>
        )}
        {/* The 28 action column: the applied layout opens for editing ("No Layout" removes it). */}
        <div className="fieldset-row" data-wide="true">
          <PropertySelect
            label="Apply Layout"
            value={current}
            onChange={changeLayout}
            options={layoutOptions}
            translateOptions={false}
            description={
              currentLayout
                ? translateKey(
                    t,
                    "properties.usingLayout",
                    `Using "${currentLayout.name}" layout`,
                    { name: currentLayout.name },
                  )
                : translateKey(
                    t,
                    "properties.selectReusableLayout",
                    "Select a reusable layout for this page",
                  )
            }
          />
          {currentLayout && (
            <fieldset className="properties-aria fieldset-actions actions-layout">
              <legend className="fieldset-legend">{t("common.edit")}</legend>
              <ActionTooltipTrigger tooltip={t("catalogProject.editLayout")}>
                <SwatchIconButton
                  aria-label={t("catalogProject.editLayout")}
                  onPress={() =>
                    openCatalogDefinition(
                      workspace,
                      currentLayout.id as EntryId<"definition">,
                    )
                  }
                >
                  <Pencil aria-hidden="true" size={iconProps.size} />
                </SwatchIconButton>
              </ActionTooltipTrigger>
            </fieldset>
          )}
        </div>
        {currentLayout && slots && slots.slots.length > 1 && (
          <PropertySelect
            label={translateKey(t, "properties.contentSlot", "Content Slot")}
            value={slots.current ?? ""}
            onChange={changeSlot}
            options={slots.slots.map((slot) => ({
              value: slot.path.join(),
              label: slot.name,
            }))}
            translateOptions={false}
          />
        )}
      </PropertySection>
      {page.route.includes(":") && (
        <PartBoundary>
          <CatalogPageItemSection pageId={pageId} />
        </PartBoundary>
      )}
      <PartBoundary>
        <CatalogPageMetaSection pageId={pageId} />
      </PartBoundary>
    </>
  );
});
