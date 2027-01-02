import { useCallback } from "react";
import type { Key } from "react-aria-components/Collection";
import { Button as RACButton } from "react-aria-components/Button";
import {
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
} from "react-aria-components/Menu";
import { useI18n } from "@/i18n";
import type {
  DefinitionId,
  EditTarget,
  NodeId,
  VisualField,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { componentPropertiesOf } from "../../../../../../../packages/shared/src/catalog/document/componentProperties";
import {
  resetOverrideField,
  resetReplacement,
  setFields,
  type ResetOverrideFieldInput,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { iconSmall } from "../../../../utils/ui/uiConstants";
import { catalogPropertiesPatchCommand } from "../../../catalogRuntime/editContract";
import {
  useCatalogOwnFields,
  useCatalogStepReading,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import { SelectChevron } from "../../../components/property/PanelSelect";
import { useControlPopoverMetrics } from "../../../components/property/useControlPopoverMetrics";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { useToastStore } from "../../../stores/toast";
import {
  catalogInstanceOverrideRows,
  OVERRIDE_ROOT_GROUP,
  type OverrideRow,
} from "./catalogOverrideRows";
import "./CatalogOverridesMenu.css";

const RESET_ALL = "\u0000reset-all";
const PUSH = "\u0000push";

/**
 * The Component section's Overrides (2026-12-03 — the list no longer stacks in the section): a
 * field whose trigger reads 「N changed」 like a select, and a menu — Figma's Reset menu — with
 * Reset all · Push changes first, then every change grouped by template position; an item resets
 * its change. The rows are read only while the menu is open (the section counts them).
 */
export function CatalogOverridesMenu({
  target,
  nodeId,
  legend,
  count,
  rootLabel,
  definitionId,
  onResetAll,
  onPush,
}: {
  target: EditTarget;
  /** The selected instance — its positions' rows (absent: a built-in origin's own defaults only). */
  nodeId?: NodeId;
  legend: string;
  count: number;
  /** The first group's header — the instance's component. */
  rootLabel: string;
  /** The instance's definition — a component property's value reads as its name (ADR-261 D4). */
  definitionId?: string;
  /** Present when the whole list can be reset · pushed (the instance itself is selected). */
  onResetAll?: () => void;
  onPush?: () => void;
}) {
  const { t } = useI18n();
  const { anchorRef, controlRef, popoverStyle } = useControlPopoverMetrics({
    widthMode: "min-width",
  });
  return (
    <fieldset className="properties-aria component-semantics-overrides">
      <legend className="fieldset-legend">{legend}</legend>
      <div className="react-aria-control react-aria-Group" ref={anchorRef}>
        <MenuTrigger>
          <RACButton
            aria-label={`${legend}, ${t("propertiesPanel.overrideCount", { count })}`}
            className="react-aria-Button component-overrides-trigger"
            ref={controlRef}
          >
            <span className="component-overrides-value">
              {t("propertiesPanel.overrideCount", { count })}
            </span>
            <SelectChevron />
          </RACButton>
          <Popover
            className="react-aria-Popover property-select-popover component-overrides-popover"
            placement="bottom start"
            style={popoverStyle}
          >
            <OverridesMenuBody
              target={target}
              nodeId={nodeId}
              legend={legend}
              rootLabel={rootLabel}
              definitionId={definitionId}
              onResetAll={onResetAll}
              onPush={onPush}
            />
          </Popover>
        </MenuTrigger>
      </div>
    </fieldset>
  );
}

/** The open menu — mounted with the popover, so the rows are read only while it is open. */
function OverridesMenuBody({
  target,
  nodeId,
  legend,
  rootLabel,
  definitionId,
  onResetAll,
  onPush,
}: {
  target: EditTarget;
  nodeId?: NodeId;
  legend: string;
  rootLabel: string;
  definitionId?: string;
  onResetAll?: () => void;
  onPush?: () => void;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const own = useCatalogOwnFields(target);
  const positionRows = useCatalogStepReading(workspace, () =>
    nodeId ? catalogInstanceOverrideRows(graph, nodeId, t) : [],
  );
  const propertyNames = new Map(
    (definitionId?.startsWith("project:")
      ? (componentPropertiesOf(graph.getEntry(definitionId as DefinitionId)) ??
        [])
      : []
    ).map((property) => [property.key, property.name]),
  );
  const root = { group: OVERRIDE_ROOT_GROUP, groupLabel: "", target };
  const rows: OverrideRow[] = [
    ...Object.keys(own.props).map((key) => {
      const label = propertyNames.get(key) ?? key;
      return {
        id: `props:${key}`,
        key,
        field: "props" as const,
        label,
        name: label,
        ...root,
      };
    }),
    ...Object.keys(own.visual).map((key) => ({
      id: `visual:${key}`,
      key,
      field: "visual" as const,
      label: key,
      name: key,
      ...root,
    })),
    ...positionRows.map(({ address, ...row }) => ({
      ...row,
      target: address
        ? ({ kind: "descendant", ownerId: nodeId!, address } as const)
        : target,
    })),
  ];
  const groups = new Map<string, { label: string; rows: OverrideRow[] }>();
  for (const row of rows) {
    const group = groups.get(row.group);
    if (group) group.rows.push(row);
    else
      groups.set(row.group, {
        label: row.group === OVERRIDE_ROOT_GROUP ? rootLabel : row.groupLabel,
        rows: [row],
      });
  }

  const reset = useCallback(
    ({
      key,
      field,
      label,
      target,
      replacementId,
      state,
      breakpoint,
      axis,
    }: OverrideRow) => {
      const command =
        field === "replace"
          ? resetReplacement({ id: replacementId! })
          : field === "enabled" ||
              field === "fills" ||
              field === "fillSizing" ||
              field === "visibility" ||
              field === "stateRules" ||
              field === "responsive"
            ? resetOverrideField({
                target,
                field,
                ...(state ? { state } : {}),
                ...(breakpoint ? { breakpoint } : {}),
                ...(axis ? { axis } : {}),
                ...(key ? { key } : {}),
                label: "Reset override",
              } as ResetOverrideFieldInput)
            : field === "props"
              ? catalogPropertiesPatchCommand(
                  graph,
                  [target],
                  { [key]: undefined },
                  () => undefined,
                  new Set(),
                  undefined,
                  undefined,
                  new Set([key]),
                )
              : setFields({
                  targets: [target],
                  [field]: { [key as VisualField]: { kind: "remove" } },
                  label: "Reset override",
                } as Parameters<typeof setFields>[0]);
      // No confirmation (the flow keeps going); one step, so the toast's undo restores it.
      if (command && run(command))
        useToastStore
          .getState()
          .showToast("info", t("propertiesPanel.overrideCleared", { label }), {
            bypassCooldown: true,
            action: {
              label: t("errors.undo"),
              onClick: () => workspace.undo(),
            },
          });
    },
    [graph, run, t, workspace],
  );

  const onAction = (key: Key) => {
    if (key === RESET_ALL) return onResetAll?.();
    if (key === PUSH) return onPush?.();
    const row = rows.find((item) => item.id === key);
    if (row) reset(row);
  };

  return (
    <Menu
      aria-label={legend}
      className="react-aria-Menu component-overrides-menu"
      onAction={onAction}
    >
      {onResetAll && onPush && (
        <MenuSection
          aria-label={t("componentAction.resetAllChanges")}
          className="component-overrides-section"
        >
          <MenuItem
            id={RESET_ALL}
            className="react-aria-MenuItem"
            textValue={t("componentAction.resetAllChanges")}
          >
            <ACTION_ICONS.reset
              aria-hidden="true"
              size={iconSmall.size}
              strokeWidth={iconSmall.strokeWidth}
            />
            <span>{t("componentAction.resetAllChanges")}</span>
          </MenuItem>
          <MenuItem
            id={PUSH}
            className="react-aria-MenuItem"
            textValue={t("componentAction.pushChanges")}
          >
            <ACTION_ICONS.pushChanges
              aria-hidden="true"
              size={iconSmall.size}
              strokeWidth={iconSmall.strokeWidth}
            />
            <span>{t("componentAction.pushChanges")}</span>
          </MenuItem>
        </MenuSection>
      )}
      {[...groups].map(([id, group]) => (
        <MenuSection key={id} id={id} className="component-overrides-section">
          <Header className="component-overrides-header">{group.label}</Header>
          {group.rows.map((row) => (
            <MenuItem
              key={row.id}
              id={row.id}
              aria-label={t("propertiesPanel.resetOverride", {
                label: row.label,
              })}
              className="react-aria-MenuItem"
              textValue={row.label}
            >
              <span aria-hidden="true" className="component-overrides-dot" />
              <span className="component-overrides-name">{row.name}</span>
              <span className="component-overrides-reset">
                {t("propertiesPanel.reset")}
              </span>
            </MenuItem>
          ))}
        </MenuSection>
      ))}
    </Menu>
  );
}
