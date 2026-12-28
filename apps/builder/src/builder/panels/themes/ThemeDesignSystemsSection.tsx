/**
 * ThemeDesignSystemsSection — the panel's one Style section: the active theme's design system pick
 * (ADR-345 Phase 3) and, under it, the sets this project stores (Phase 4, user decision 8: the panel
 * edits their values; rules come from an imported file or the agent). A set is part of making a theme,
 * not a separate thing to manage, so there is no separate "Design systems" section.
 *
 * Stored-set rows are the shared `.list-row` of the theme list: [name] [duplicate · edit values · delete].
 * A set starts as a copy of another stored set or comes from a JSON file; each
 * token value is committed on its own (the Builder checks the candidate set before it is stored — one
 * history step per edit).
 */
import { useOptionalI18n, useSemanticLabel } from "@/i18n";
import { memo, useCallback, useMemo, useState } from "react";
import { Minus, Pencil } from "lucide-react";
import { Button } from "react-aria-components/Button";
import { FileTrigger } from "react-aria-components/FileTrigger";
import { Section as PropertySection } from "../../components/panel/Section";
import { PropertyInput } from "../../components/property/PropertyInput";
import { PropertySelect } from "../../components/property/PropertySelect";
import { BUILT_IN_DESIGN_SYSTEMS } from "../../catalogRuntime/designSystem";
import { ACTION_ICONS } from "../../config/actionIcons";
import { useThemesHost } from "./themesHost";
import type { StoredDesignSystemView } from "./themesHostContext";
import {
  DESIGN_SYSTEM_TOKEN_GROUPS,
  parseTokenNumber,
  type DesignSystemTokenPath,
} from "../../catalogRuntime/storedDesignSystems";
import { iconSmall } from "../../../utils/ui/uiConstants";

const GROUP_LABEL: Record<string, string> = {
  radius: "Radius",
  controlHeight: "Control height",
  iconSize: "Icon size",
  spacing: "Spacing",
  borderWidth: "Border width",
};

const TokenRow = memo(function TokenRow({
  entryId,
  path,
  label,
  value,
}: {
  entryId: string;
  path: DesignSystemTokenPath;
  label: string;
  value: number;
}) {
  const host = useThemesHost();
  const commit = useCallback(
    (raw: string) => {
      const next = parseTokenNumber(raw);
      if (next !== undefined && next !== value)
        void host.setStoredDesignSystemToken(entryId, path, next);
    },
    [entryId, host, path, value],
  );
  return (
    <div
      className="fieldset-row"
      data-wide="true"
      data-design-system-token={label}
    >
      <PropertyInput label={label} value={String(value)} onChange={commit} />
    </div>
  );
});

const SetEditor = memo(function SetEditor({
  view,
}: {
  view: StoredDesignSystemView;
}) {
  const host = useThemesHost();
  const textLabel = useSemanticLabel();
  const commitName = useCallback(
    (value: string) => {
      const next = value.trim();
      if (next && next !== view.name)
        void host.renameStoredDesignSystem(view.entryId, next);
    },
    [host, view.entryId, view.name],
  );
  return (
    <div className="list-row__fields theme-row-editor">
      <div className="fieldset-row" data-wide="true">
        <PropertyInput label="Name" value={view.name} onChange={commitName} />
      </div>
      {DESIGN_SYSTEM_TOKEN_GROUPS.map((group) => (
        <fieldset
          key={group}
          className="properties-aria"
          data-design-system-group={group}
        >
          <legend className="fieldset-legend">
            {textLabel(GROUP_LABEL[group]!)}
          </legend>
          {Object.entries(view.tokens[group]).map(([key, value]) => (
            <TokenRow
              key={key}
              entryId={view.entryId}
              path={{ group, key }}
              label={`${group}.${key}`}
              value={value}
            />
          ))}
        </fieldset>
      ))}
      <fieldset className="properties-aria" data-design-system-group="type">
        <legend className="fieldset-legend">{textLabel("Typography")}</legend>
        <TokenRow
          entryId={view.entryId}
          path={{ group: "typography", key: "base" }}
          label="typography.base"
          value={view.tokens.typography.base}
        />
        <TokenRow
          entryId={view.entryId}
          path={{ group: "typography", key: "ratio" }}
          label="typography.ratio"
          value={view.tokens.typography.ratio}
        />
      </fieldset>
    </div>
  );
});

const SetRow = memo(function SetRow({
  view,
  editing,
  onToggleEdit,
}: {
  view: StoredDesignSystemView;
  editing: boolean;
  onToggleEdit: (entryId: string) => void;
}) {
  const host = useThemesHost();
  const localeText = useOptionalI18n();
  const duplicate = useCallback(
    () => void host.addStoredDesignSystem({ entryId: view.entryId }),
    [host, view.entryId],
  );
  const remove = useCallback(
    () => host.removeStoredDesignSystem(view.entryId),
    [host, view.entryId],
  );
  return (
    <div
      className="theme-row"
      data-design-system-id={view.setId}
      data-expanded={editing || undefined}
    >
      <div className="list-row">
        <div className="list-row__body">
          <span className="list-row__label theme-row-name">{view.name}</span>
          <span className="list-row__meta theme-row-meta">{view.setId}</span>
        </div>
        <div className="list-row__actions">
          <Button
            className="list-row__action"
            onPress={duplicate}
            aria-label={
              localeText?.t("editor.duplicateDesignSystem", {
                value: view.name,
              }) ?? `Duplicate design system: ${view.name}`
            }
          >
            <ACTION_ICONS.duplicate size={iconSmall.size} />
          </Button>
          <Button
            className="list-row__action"
            onPress={() => onToggleEdit(view.entryId)}
            aria-expanded={editing}
            aria-label={
              localeText?.t("editor.editDesignSystem", { value: view.name }) ??
              `Edit design system: ${view.name}`
            }
          >
            <Pencil size={iconSmall.size} />
          </Button>
          <Button
            className="list-row__action"
            onPress={remove}
            aria-label={
              localeText?.t("editor.deleteDesignSystem", {
                value: view.name,
              }) ?? `Delete design system: ${view.name}`
            }
          >
            <Minus size={iconSmall.size} />
          </Button>
        </div>
      </div>
      {editing && <SetEditor view={view} />}
    </div>
  );
});

/** The built-in sets a theme can name (ADR-345 Phase 3 — the project's own sets follow them). */
const BUILT_IN_STYLE_OPTIONS = BUILT_IN_DESIGN_SYSTEMS.map((set) => ({
  value: set.id,
  label: set.name,
}));

export function ThemeDesignSystemsSection() {
  const host = useThemesHost();
  const sets = host.useStoredDesignSystems();
  const textLabel = useSemanticLabel();
  const designSystem = host.useActiveDesignSystem();
  const [editingId, setEditingId] = useState<string | null>(null);
  const toggleEdit = useCallback(
    (entryId: string) =>
      setEditingId((cur) => (cur === entryId ? null : entryId)),
    [],
  );
  const styleOptions = useMemo(
    () => [
      ...BUILT_IN_STYLE_OPTIONS,
      ...sets.map((set) => ({ value: set.setId, label: set.name })),
    ],
    [sets],
  );
  const pickStyle = useCallback(
    (id: string) => void host.setActiveThemeDesignSystem(id),
    [host],
  );
  const importFile = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (file) await host.importStoredDesignSystem(await file.text());
    },
    [host],
  );
  return (
    <PropertySection title="Style" id="theme-style">
      <PropertySelect
        label="Style"
        value={designSystem}
        onChange={pickStyle}
        options={styleOptions}
        translateOptions={false}
      />
      {sets.length > 0 && (
        <div className="theme-list">
          {sets.map((view) => (
            <SetRow
              key={view.entryId}
              view={view}
              editing={editingId === view.entryId}
              onToggleEdit={toggleEdit}
            />
          ))}
        </div>
      )}
      <div className="fieldset-row" data-wide="true">
        <FileTrigger
          acceptedFileTypes={["application/json", ".json"]}
          onSelect={(files) => void importFile(files)}
        >
          <Button className="control-button">
            {textLabel("Import JSON…")}
          </Button>
        </FileTrigger>
      </div>
    </PropertySection>
  );
}
