import { memo, type ReactNode, useCallback } from "react";
import { Button as RACButton } from "react-aria-components/Button";
import { Diamond } from "lucide-react";
import { useI18n } from "@/i18n";
import type {
  EntryId,
  DefinitionId,
  EditTarget,
  LibraryDefinitionId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { iconProps, iconEditProps } from "../../../../utils/ui/uiConstants";
import {
  catalogComponentCommands,
  catalogComponentState,
} from "../../../catalogRuntime/componentActions";
import {
  confirmCatalogDetach,
  confirmCatalogDissolve,
  confirmCatalogPush,
  promptCatalogComponentName,
} from "../../../catalogRuntime/componentConfirm";
import type { CatalogDefinitionViewId } from "../../../catalogRuntime/session";
import {
  useCatalogOwnFields,
  useCatalogSession,
  useCatalogStepReading,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { renameDefinition } from "../../../../../../../packages/shared/src/catalog/commands";
import { useToastStore } from "../../../stores/toast";
import { Section as PropertySection } from "../../../components/panel/Section";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { ActionTooltipTrigger } from "../../../components/ui";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import { catalogSwapPlan } from "../../../catalogRuntime/swapInstance";
import { CatalogSwapPicker } from "./CatalogSwapPicker";
import { CatalogOverridesMenu } from "./CatalogOverridesMenu";
import { catalogInstanceOverrideCount } from "./catalogOverrideRows";
import {
  CatalogInstanceEventRows,
  CatalogInstancePropertiesRows,
  CatalogInstanceVariableRows,
} from "./CatalogInstancePropertiesSection";
import { catalogOriginOverride } from "../../../catalogRuntime/originView";
import { boundLabelOrigin } from "../../../../../../../packages/shared/src/catalog/document/originFork";
import { setLibraryDefault } from "../../../../../../../packages/shared/src/catalog/commands";

const ComponentIcon = ACTION_ICONS.component;

/**
 * ADR-248 Phase 4e-4: the Component section over the catalog document (the old section's actions,
 * user 2026-10-01) —
 * - an instance (of a project component or a built-in origin): what it is an instance of, go to
 *   component (the project template, or the built-in origin's view), detach, select instances,
 *   its own overrides (props and styles, each resettable); a project component's also dissolves;
 * - the origin (a project component's node in place — ADR-260 — or the root the definition edit
 *   view shows): what it is the origin of, select instances, and a project component dissolves
 *   (the node stays); a built-in origin lists its project defaults (each resettable);
 * - an instance of a component whose origin was deleted also restores the origin beside it;
 * - any other node (and an instance, as the old section did) can become a component — never a
 *   body (the panel mounts no section for it); a position with nothing to show renders none.
 * Each action is one step.
 */
export const CatalogComponentSection = memo(function CatalogComponentSection({
  target,
  children,
}: {
  /** The section's last rows — a user component's properties (2026-11-12 섹션 병합). */
  children?: ReactNode;
  /**
   * An owned node, or a position of an instance's template — an instance of its row's definition
   * (a ToggleButtonGroup's "Toggle 1" is a ToggleButton instance, user 2026-10-14): identity, go
   * to origin and its own overrides; create and detach need an owned node.
   */
  target: EditTarget;
}) {
  const nodeId = target.kind === "node" ? target.id : undefined;
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const definitionView = useCatalogSession((state) => state.definitionView);
  const { instanceOf, originOf, unlocked } = useCatalogStepReading(
    workspace,
    (): ReturnType<typeof catalogComponentState> =>
      catalogComponentState(graph, target, definitionView),
  );
  const component = instanceOf ?? originOf;
  const own = useCatalogOwnFields(target);
  // An instance's overrides, or a built-in origin's project defaults (its sample's own fields).
  // (An unlocked origin's copy root: its own fields are its template's, not the project's
  // defaults — those are its override's, edited below — ADR-282.)
  const listsOwn =
    !!instanceOf || (!!originOf && !originOf.project && !unlocked);
  // The Overrides trigger's count — the rows themselves are read when its menu opens
  // (`CatalogOverridesMenu`); selection reads one number (2026-12-03 — the list stacked here).
  const positionCount = useCatalogStepReading(workspace, (): number =>
    instanceOf && nodeId ? catalogInstanceOverrideCount(graph, nodeId) : 0,
  );
  const overrideCount = listsOwn
    ? Object.keys(own.props).length +
      Object.keys(own.visual).length +
      positionCount
    : 0;
  // ADR-262: push · reset all act on the selected instance itself (not a position inside one) —
  // the same test as `catalogOverrideCleanupTarget`, from the state already read above.
  const cleanupTarget =
    instanceOf && !originOf && nodeId
      ? { id: nodeId, name: instanceOf.name }
      : undefined;
  const create = useCallback(() => {
    if (!nodeId) return;
    const node = graph.getEntry(nodeId);
    // An unnamed node names its component after what it is (Frame, Card …).
    const name =
      (node?.kind === "node" &&
        (node.name ||
          graph.getDefinition(node.definitionId as DefinitionId)?.name)) ||
      t("componentAction.createComponent");
    // ADR-279 Decision 3a: the name is asked first (the dialog; none = this default).
    void promptCatalogComponentName(name, (typed) =>
      run(catalogComponentCommands.create(nodeId, typed, workspace.newId)),
    );
  }, [graph, nodeId, run, t, workspace]);
  // ADR-279 Decision 3b: the origin's name (the Local page card's title) is edited here too.
  const rename = useCallback(
    (name: string) => {
      if (!originOf?.project || name.trim() === originOf.name) return;
      run(
        renameDefinition({
          id: originOf.definitionId as EntryId<"definition">,
          name,
          label: "Rename component",
        }),
      );
    },
    [originOf, run],
  );
  // Detach and dissolve ask first (the old component confirmation dialog).
  const detach = useCallback(() => {
    if (!nodeId) return;
    void confirmCatalogDetach(graph, nodeId, () =>
      run(catalogComponentCommands.detach(nodeId, workspace.newId)),
    );
  }, [graph, nodeId, run, workspace]);
  const dissolve = useCallback(() => {
    if (component?.project)
      void confirmCatalogDissolve(graph, component.definitionId, () =>
        run(
          catalogComponentCommands.dissolve(
            component.definitionId,
            workspace.newId,
          ),
        ),
      );
  }, [graph, component, run, workspace]);
  const selectInstances = useCallback(() => {
    if (!originOf) return;
    // From the origin's view: back to the pages, where the instances are drawn.
    if (definitionView) workspace.showDefinition(undefined);
    workspace.session.select(
      originOf.instanceIds.flatMap((id) => workspace.itemsOfNode(id, 1)),
    );
  }, [originOf, definitionView, workspace]);
  // ADR-261 Decision 2: one step; the notice counts what moved, what was dropped and what moved
  // out (user decisions 1 · 6), with undo.
  const swap = useCallback(
    (definitionId: DefinitionId) => {
      if (!nodeId) return;
      const { command, report } = catalogSwapPlan(graph, nodeId, definitionId);
      if (!run(command)) return;
      const name = graph.getDefinition(definitionId)?.name ?? definitionId;
      useToastStore.getState().showToast(
        "info",
        t("componentAction.swapped", {
          name,
          kept: report.kept,
          dropped: report.dropped,
          movedOut: report.movedOut,
          targetsUnset: report.targetsUnset,
        }),
        {
          bypassCooldown: true,
          action: { label: t("errors.undo"), onClick: () => workspace.undo() },
        },
      );
    },
    [graph, nodeId, run, t, workspace],
  );
  // ADR-262 (user decision 4): push asks when other instances take it; reset all is a toast + undo.
  const pushChanges = useCallback(() => {
    if (!cleanupTarget) return;
    const { id, name } = cleanupTarget;
    void confirmCatalogPush(graph, id, () => {
      if (!run(catalogComponentCommands.push(id, workspace.newId))) return;
      useToastStore
        .getState()
        .showToast("info", t("componentAction.pushed", { name }), {
          bypassCooldown: true,
          action: { label: t("errors.undo"), onClick: () => workspace.undo() },
        });
    });
  }, [cleanupTarget, graph, run, t, workspace]);
  const resetAll = useCallback(() => {
    if (!cleanupTarget) return;
    if (!run(catalogComponentCommands.resetAll(cleanupTarget.id))) return;
    useToastStore
      .getState()
      .showToast("info", t("componentAction.resetAllDone"), {
        bypassCooldown: true,
        action: { label: t("errors.undo"), onClick: () => workspace.undo() },
      });
  }, [cleanupTarget, run, t, workspace]);
  // A position that is no instance (a layout's slot on a page) has nothing to show or to make.
  if (!component && !nodeId && !children) return null;
  return (
    <PropertySection id="component" title="Component">
      {/* (The name chip and the action strip stand straight in the section content — a
          `.fieldset-row` holds fieldsets only; 사용자 2026-11-28 「fieldset-row 가 fieldset 이 아니라
          버튼과 버튼 줄을 감싸고 있다 — 고쳐」.) */}
      {component && instanceOf && nodeId && !originOf ? (
        <CatalogSwapPicker
          key={nodeId}
          nodeId={nodeId}
          name={component.name}
          onSwap={swap}
        />
      ) : (
        component && (
          <div
            className="component-semantics-identity"
            data-role={instanceOf ? "instance" : "origin"}
          >
            <ComponentIcon aria-hidden="true" size={iconEditProps.size} />
            <span
              className="component-semantics-identity-name"
              title={component.name}
            >
              {component.name}
            </span>
            <span className="component-semantics-identity-role">
              {instanceOf ? t("properties.instance") : t("properties.origin")}
            </span>
          </div>
        )
      )}
      {originOf?.project && (
        <div className="fieldset-row" data-wide="true">
          <PropertyInput
            key={originOf.definitionId}
            label={t("componentAction.componentName")}
            value={originOf.name}
            onChange={rename}
          />
        </div>
      )}
      {unlocked && originOf && (
        <CatalogOriginDefaultsRows
          definitionId={originOf.definitionId as LibraryDefinitionId}
        />
      )}
      <div className="component-semantics-strip">
        {instanceOf && (
          <ActionTooltipTrigger tooltip={t("componentAction.goToOrigin")}>
            <RACButton
              aria-label={t("componentAction.goToOrigin")}
              className="control-button"
              data-icon-only="true"
              onPress={() =>
                workspace.showDefinition(
                  instanceOf.definitionId as CatalogDefinitionViewId,
                )
              }
            >
              <ACTION_ICONS.goToOrigin
                aria-hidden="true"
                size={iconProps.size}
              />
            </RACButton>
          </ActionTooltipTrigger>
        )}
        {instanceOf && nodeId && (
          <ActionTooltipTrigger
            shortcutId="detachInstance"
            tooltip={t("componentAction.detachInstance")}
          >
            <RACButton
              aria-label={t("componentAction.detachInstance")}
              className="control-button"
              data-icon-only="true"
              onPress={detach}
            >
              <ACTION_ICONS.detach aria-hidden="true" size={iconProps.size} />
            </RACButton>
          </ActionTooltipTrigger>
        )}
        {/* The origin's instances (an instance itself has none to pick — old app's rule). */}
        {originOf && originOf.instanceIds.length > 0 && (
          <ActionTooltipTrigger
            tooltip={t("componentAction.selectInstances", {
              count: originOf.instanceIds.length,
            })}
          >
            <RACButton
              aria-label={t("componentAction.selectInstances", {
                count: originOf.instanceIds.length,
              })}
              className="control-button"
              data-icon-only="true"
              onPress={selectInstances}
            >
              <Diamond aria-hidden="true" size={iconProps.size} />
              <span aria-hidden="true" className="component-semantics-count">
                {originOf.instanceIds.length}
              </span>
            </RACButton>
          </ActionTooltipTrigger>
        )}
        {/* Dissolving is the origin's (it detaches every instance) — an instance has its own
            Detach instance (user 2026-10-14: a second detach after Create component). */}
        {originOf?.project && (
          <RACButton className="control-button" onPress={dissolve}>
            <ACTION_ICONS.delete aria-hidden="true" size={iconProps.size} />
            {t("componentAction.deleteComponent")}
          </RACButton>
        )}
        {!originOf && nodeId && (
          <RACButton className="control-button" onPress={create}>
            <ACTION_ICONS.createComponent
              aria-hidden="true"
              size={iconProps.size}
            />
            {t("componentAction.createComponent")}
          </RACButton>
        )}
      </div>
      {/* ADR-261 Phase 5: the instance's swap properties (a nested instance's component). */}
      {instanceOf && <CatalogInstancePropertiesRows target={target} />}
      {/* ADR-294: the instance's component events — received in Interactions. */}
      {instanceOf && <CatalogInstanceEventRows target={target} />}
      {instanceOf && <CatalogInstanceVariableRows target={target} />}
      {overrideCount > 0 && (
        <CatalogOverridesMenu
          target={target}
          nodeId={instanceOf ? nodeId : undefined}
          legend={
            instanceOf
              ? t("propertiesPanel.overridesLegend")
              : t("propertiesPanel.originDefaultsLegend")
          }
          count={overrideCount}
          rootLabel={component?.name ?? ""}
          definitionId={instanceOf?.definitionId}
          onResetAll={cleanupTarget ? resetAll : undefined}
          onPush={cleanupTarget ? pushChanges : undefined}
        />
      )}
      {children}
    </PropertySection>
  );
});

/**
 * ADR-282 Decision 3: an unlocked origin's defaults — its `accepts` text values every instance
 * shows unless it writes its own (the composite namespace: the copy root's own props are the
 * template's) — edited as the locked ◆'s Property fields were (`setLibraryDefault`).
 */
function CatalogOriginDefaultsRows({
  definitionId,
}: {
  definitionId: LibraryDefinitionId;
}) {
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const fields = useCatalogStepReading(workspace, (): [string, string][] => {
    const definition = graph.library.definitions.get(definitionId);
    const written = catalogOriginOverride(graph, definitionId)?.defaults ?? {};
    return Object.entries(definition?.accepts ?? {})
      .filter(
        ([prop, type]) =>
          type === "string" &&
          !(prop === "label" && boundLabelOrigin(graph.library, definitionId)),
      )
      .map(([prop]): [string, string] => {
        const write = written[prop];
        const value =
          write?.kind === "set" ? write.value : definition?.defaults[prop];
        return [prop, typeof value === "string" ? value : ""];
      });
  });
  if (!fields.length) return null;
  return (
    <>
      {fields.map(([prop, value]) => (
        <div className="fieldset-row" data-wide="true" key={prop}>
          <PropertyInput
            label={prop}
            value={value}
            onChange={(next) =>
              run(
                setLibraryDefault({
                  definitionId,
                  scope: "defaults",
                  key: prop,
                  write: { kind: "set", value: next },
                  newId: workspace.newId,
                }),
              )
            }
          />
        </div>
      ))}
    </>
  );
}
