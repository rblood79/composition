import { editErrorText } from "../../../catalogRuntime/operationNotice";
import { useDataTableI18n } from "../useDataTableI18n";
import { useState } from "react";
import { Button } from "react-aria-components/Button";
import { Section } from "../../../components/panel/Section";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { PropertySelect } from "../../../components/property/PropertySelect";
import {
  PanelMultiSelectValue,
  PanelSelect,
  PanelSelectItem,
} from "../../../components/property/PanelSelect";
import { useControlPopoverMetrics } from "../../../components/property/useControlPopoverMetrics";
import { useDataStore } from "../../../stores/data";
import type { DataTable } from "../../../../types/builder/data.types";
import type { BusinessAction } from "../../../../../../../packages/shared/src/collections/businessAction";

export function CollectionActionsSection({ table }: { table: DataTable }) {
  const { localize } = useDataTableI18n();
  const apply = useDataStore((state) => state.applyDataChange);
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const collections = useDataStore((state) => state.collections);
  const [error, setError] = useState("");
  // (A state field picked before its values are typed: nothing is stored yet — `values: []` would
  //  refuse every run, `[""]` would run only on empty states.)
  const [pendingField, setPendingField] = useState<Record<string, string>>({});
  const actions = table.actions ?? [];
  // (An action names its fields by id — renaming a field's key keeps it working.)
  const fields = (table.schema ?? []).filter((field) => field.id);
  const write = async (next: BusinessAction[]) => {
    try {
      await apply({
        origin: "user",
        ops: [
          {
            op: "update_collection",
            collectionId: table.id,
            patch: { actions: next },
          },
        ],
      });
      setError("");
    } catch (e) {
      setError(editErrorText(e));
    }
  };
  const patch = (id: string, value: Partial<BusinessAction>) =>
    void write(
      actions.map((action) =>
        action.id === id ? { ...action, ...value } : action,
      ),
    );
  const choices = [...endpoints.values()].map((endpoint) => ({
    value: endpoint.id,
    label: endpoint.name,
  }));
  return (
    <Section
      title={localize("businessAction.title", "Shared business actions")}
      collapsible={false}
    >
      {actions.map((action) => (
        <div key={action.id}>
          <PropertyInput
            label={localize("businessAction.name", "Action name")}
            value={action.name}
            onChange={(name) => patch(action.id, { name })}
          />
          <PropertySelect
            label={localize("businessAction.endpoint", "API to run")}
            value={action.endpointId}
            options={choices}
            translateOptions={false}
            optionValueMode="literal"
            onChange={(endpointId) => patch(action.id, { endpointId })}
          />
          <PropertyInput
            label={localize("businessAction.confirm", "Confirmation message")}
            value={action.confirmation ?? ""}
            onChange={(confirmation) => patch(action.id, { confirmation })}
          />
          <RequiredFieldsPicker
            label={localize("businessAction.required", "Required fields")}
            fields={fields}
            picked={action.required ?? []}
            onChange={(required) =>
              patch(action.id, {
                required: required.length ? required : undefined,
              })
            }
          />
          <PropertySelect
            label={localize("businessAction.state", "Status field")}
            value={action.allowed?.field ?? pendingField[action.id] ?? ""}
            options={[
              {
                value: "",
                label: localize(
                  "businessAction.unrestricted",
                  "No restriction",
                ),
              },
              ...fields.map((field) => ({
                value: field.id!,
                label: field.label ?? field.key,
              })),
            ]}
            optionValueMode="literal"
            onChange={(field) => {
              setPendingField((held) => ({ ...held, [action.id]: field }));
              if (action.allowed) patch(action.id, { allowed: undefined });
            }}
          />
          {action.allowed || pendingField[action.id] ? (
            <PropertyInput
              label={localize(
                "businessAction.values",
                "Allowed values (comma-separated)",
              )}
              value={action.allowed?.values.join(", ") ?? ""}
              onChange={(value) => {
                const allowedField =
                  action.allowed?.field ?? pendingField[action.id] ?? "";
                const type = fields.find(
                  (field) => field.id === allowedField,
                )?.type;
                const values = value
                  .split(",")
                  .map((part) => part.trim())
                  .filter(Boolean)
                  .map((part) =>
                    type === "number"
                      ? Number(part)
                      : type === "boolean"
                        ? part === "true"
                        : part,
                  );
                if (values.length) {
                  patch(action.id, {
                    allowed: { field: allowedField, values },
                  });
                  setPendingField(({ [action.id]: _, ...rest }) => rest);
                }
              }}
            />
          ) : null}
          <PropertySwitch
            label={localize(
              "businessAction.partial",
              "Run only on eligible items",
            )}
            isSelected={!!action.partial}
            onChange={(partial) => patch(action.id, { partial })}
          />
          {[...collections.values()].map((collection) => (
            <PropertySwitch
              key={collection.id}
              label={`${localize("businessAction.refresh", "Refresh after running")} · ${collection.name}`}
              isSelected={!!action.refresh?.includes(collection.id)}
              onChange={(on) =>
                patch(action.id, {
                  refresh: on
                    ? [...(action.refresh ?? []), collection.id]
                    : action.refresh?.filter((id) => id !== collection.id),
                })
              }
            />
          ))}
          <PropertyInput
            label={localize("businessAction.refusal", "Reason for refusal")}
            value={action.refusal ?? ""}
            onChange={(refusal) => patch(action.id, { refusal })}
          />
        </div>
      ))}
      <Button
        className="control-button"
        isDisabled={!choices.length}
        onPress={() =>
          void write([
            ...actions,
            {
              id: crypto.randomUUID(),
              name: localize("businessAction.new", "New business action"),
              endpointId: choices[0]!.value,
              refresh: [table.id],
            },
          ])
        }
      >
        {localize("businessAction.add", "Add business action")}
      </Button>
      {error ? <p role="alert">{error}</p> : null}
    </Section>
  );
}

/** The fields an action needs filled — a select that takes several, by field id. */
function RequiredFieldsPicker({
  label,
  fields,
  picked,
  onChange,
}: {
  label: string;
  fields: readonly { id?: string; key: string; label?: string }[];
  picked: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const { anchorRef, controlRef, popoverStyle } = useControlPopoverMetrics();
  return (
    <fieldset className="properties-aria">
      <legend className="fieldset-legend">{label}</legend>
      <div className="react-aria-control react-aria-Group" ref={anchorRef}>
        <PanelSelect
          aria-label={label}
          selectionMode="multiple"
          selectedKeys={picked}
          onSelectionKeysChange={(next) => onChange(next.map(String))}
          selectRef={controlRef}
          popoverStyle={popoverStyle}
          trigger={<PanelMultiSelectValue />}
        >
          {fields.map((field) => (
            <PanelSelectItem
              key={field.id}
              id={field.id!}
              label={field.label ?? field.key}
            />
          ))}
        </PanelSelect>
      </div>
    </fieldset>
  );
}
