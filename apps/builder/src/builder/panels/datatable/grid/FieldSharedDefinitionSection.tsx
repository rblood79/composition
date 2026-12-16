import { useDataTableI18n } from "../useDataTableI18n";
import { shareableDefinition } from "../../../../../../../packages/shared/src/collections/sharedDefinitions";
import type { DataOp } from "@composition/shared";
import { useDataStore } from "../../../stores/data";
import { Section } from "../../../components/panel/Section";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { useDataUsageSource } from "../usage/dataUsageSource";
import type { DataTable } from "../../../../types/builder/data.types";
import type { DataField } from "../../../../types/builder/data.types";

export function FieldSharedDefinitionSection({
  collectionId,
  field,
  write,
}: {
  collectionId: string;
  field: DataField;
  write: (ops: DataOp[], label?: string) => Promise<boolean>;
}) {
  const { t: dt } = useDataTableI18n();
  const collections = useDataStore((s) => s.collections);
  const candidates = [...collections.values()].flatMap((table) =>
    table.schema
      .filter(
        (f) =>
          shareableDefinition(f) &&
          !(table.id === collectionId && f.id === field.id),
      )
      .map((f) => ({
        value: JSON.stringify([table.id, f.id ?? f.key]),
        label: `${table.name} · ${f.semantic!.name}`,
      })),
  );
  const uses = [...collections.values()].flatMap((table) =>
    table.schema
      .filter(
        (f) =>
          f.sharedDefinition?.collectionId === collectionId &&
          f.sharedDefinition.fieldId === (field.id ?? field.key),
      )
      .map((f) => ({ table, field: f })),
  );
  return (
    <Section
      id="field-shared-definition"
      title={dt("sharedDefinition.title")}
      collapsible={false}
    >
      <PropertyInput
        label={dt("sharedDefinition.name")}
        value={field.semantic?.name ?? ""}
        onChange={(name) => {
          void write([
            {
              op: "update_field",
              collectionId,
              fieldId: field.id ?? field.key,
              patch: {
                semantic: name.trim()
                  ? { ...field.semantic, name: name.trim() }
                  : null,
              },
            },
          ]);
        }}
      />
      {field.semantic ? (
        <>
          <PropertyInput
            label={dt("sharedDefinition.version")}
            value={field.semantic.version ?? ""}
            onChange={(version) => {
              void write([
                {
                  op: "update_field",
                  collectionId,
                  fieldId: field.id ?? field.key,
                  patch: { semantic: { ...field.semantic!, version } },
                },
              ]);
            }}
          />
          <PropertyInput
            label={dt("sharedDefinition.source")}
            value={field.semantic.source ?? ""}
            onChange={(source) => {
              void write([
                {
                  op: "update_field",
                  collectionId,
                  fieldId: field.id ?? field.key,
                  patch: { semantic: { ...field.semantic!, source } },
                },
              ]);
            }}
          />
        </>
      ) : null}
      <PropertySelect
        label={dt("sharedDefinition.existing")}
        value={
          field.sharedDefinition
            ? JSON.stringify([
                field.sharedDefinition.collectionId,
                field.sharedDefinition.fieldId,
              ])
            : ""
        }
        optionValueMode="literal"
        translateOptions={false}
        options={[
          { value: "", label: dt("sharedDefinition.local") },
          ...candidates,
        ]}
        onChange={(value) => {
          const pair = value
            ? (JSON.parse(value) as [string, string])
            : undefined;
          void write([
            {
              op: "update_field",
              collectionId,
              fieldId: field.id ?? field.key,
              patch: {
                sharedDefinition: pair
                  ? { collectionId: pair[0], fieldId: pair[1] }
                  : null,
              },
            },
          ]);
        }}
      />
      {field.sharedDefinition ? <p>{dt("sharedDefinition.hint")}</p> : null}
      {uses.length > 0 ? (
        <div>
          {dt("sharedDefinition.impact")}
          {uses.map((use) => (
            <DefinitionUsage
              key={`${use.table.id}:${use.field.id}`}
              table={use.table}
              field={use.field}
            />
          ))}
        </div>
      ) : null}
    </Section>
  );
}

function DefinitionUsage({
  table,
  field,
}: {
  table: DataTable;
  field: DataField;
}) {
  const { t: dt } = useDataTableI18n();
  const usages = useDataUsageSource().useFieldUsage(table, field);
  return (
    <div>
      <strong>
        {table.name}.{field.key}
      </strong>
      <ul>
        {usages.map((use) => (
          <li key={`${use.id}:${use.reason}`}>
            {use.type ?? dt("sharedDefinition.element")} · {use.reason} ·{" "}
            {use.id}
          </li>
        ))}
      </ul>
      {!usages.length ? <p>{dt("sharedDefinition.unused")}</p> : null}
    </div>
  );
}
