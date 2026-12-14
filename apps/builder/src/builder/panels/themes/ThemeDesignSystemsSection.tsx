/**
 * ThemeDesignSystemsSection — the design system sets this project stores (ADR-345 Phase 4, user
 * decision 8: the panel edits their values; rules come from an imported file or the agent).
 *
 * Rows are the shared `.list-row` of the theme list: [name] [edit values · delete]. A set starts as
 * a copy of Spectrum 2, shadcn/ui or another stored set, or comes from a JSON file; each token value
 * is committed on its own (the Builder checks the candidate set before it is stored — one history
 * step per edit). A theme names a set in the Style section above.
 */
import { memo, useCallback, useState } from "react";
import { Minus, Pencil } from "lucide-react";
import { Button } from "react-aria-components/Button";
import { FileTrigger } from "react-aria-components/FileTrigger";
import { Section as PropertySection } from "../../components/panel/Section";
import { PropertyInput } from "../../components/property/PropertyInput";
import { ACTION_ICONS } from "../../config/actionIcons";
import { useThemesHost } from "./themesHost";
import type { StoredDesignSystemView } from "./themesHostContext";
import {
  DESIGN_SYSTEM_TOKEN_GROUPS,
  parseTokenNumber,
  type DesignSystemTokenPath,
} from "../../catalogRuntime/storedDesignSystems";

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
  const [name, setName] = useState(view.name);
  const commitName = useCallback(
    (value: string) => {
      setName(value);
      const next = value.trim();
      if (next && next !== view.name)
        void host.renameStoredDesignSystem(view.entryId, next);
    },
    [host, view.entryId, view.name],
  );
  return (
    <div className="list-row__fields theme-row-editor">
      <div className="fieldset-row" data-wide="true">
        <PropertyInput label="Name" value={name} onChange={commitName} />
      </div>
      {DESIGN_SYSTEM_TOKEN_GROUPS.map((group) => (
        <fieldset
          key={group}
          className="properties-aria"
          data-design-system-group={group}
        >
          <legend className="fieldset-legend">{GROUP_LABEL[group]}</legend>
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
        <legend className="fieldset-legend">Typography</legend>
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
            aria-label={`Duplicate design system: ${view.name}`}
          >
            <ACTION_ICONS.duplicate size={12} />
          </Button>
          <Button
            className="list-row__action"
            onPress={() => onToggleEdit(view.entryId)}
            aria-expanded={editing}
            aria-label={`Edit design system: ${view.name}`}
          >
            <Pencil size={12} />
          </Button>
          <Button
            className="list-row__action"
            onPress={remove}
            aria-label={`Delete design system: ${view.name}`}
          >
            <Minus size={12} />
          </Button>
        </div>
      </div>
      {editing && <SetEditor view={view} />}
    </div>
  );
});

export function ThemeDesignSystemsSection() {
  const host = useThemesHost();
  const sets = host.useStoredDesignSystems();
  const [editingId, setEditingId] = useState<string | null>(null);
  const toggleEdit = useCallback(
    (entryId: string) =>
      setEditingId((cur) => (cur === entryId ? null : entryId)),
    [],
  );
  const importFile = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (file) await host.importStoredDesignSystem(await file.text());
    },
    [host],
  );
  return (
    <PropertySection title="Design systems" id="theme-design-systems">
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
        <Button
          className="control-button"
          onPress={() =>
            void host.addStoredDesignSystem({ builtIn: "spectrum2" })
          }
        >
          Add from Spectrum 2
        </Button>
        <Button
          className="control-button"
          onPress={() => void host.addStoredDesignSystem({ builtIn: "shadcn" })}
        >
          Add from shadcn/ui
        </Button>
      </div>
      <div className="fieldset-row" data-wide="true">
        <FileTrigger
          acceptedFileTypes={["application/json", ".json"]}
          onSelect={(files) => void importFile(files)}
        >
          <Button className="control-button">Import JSON…</Button>
        </FileTrigger>
      </div>
    </PropertySection>
  );
}
