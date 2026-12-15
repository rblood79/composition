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
      title="공유 업무 정의"
      collapsible={false}
    >
      <PropertyInput
        label="정의 이름"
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
            label="정의 버전"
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
            label="정의 출처"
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
        label="기존 정의 사용"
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
        options={[{ value: "", label: "이 필드에서 정의" }, ...candidates]}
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
      {field.sharedDefinition ? (
        <p>
          타입·선택지·단위·집계 규칙·역할·필수 여부는 연결한 정의를 따릅니다. 이
          필드의 라벨과 표시 형식은 별도로 설정할 수 있습니다.
        </p>
      ) : null}
      {uses.length > 0 ? (
        <div>
          이 정의 변경의 영향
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
  const usages = useDataUsageSource().useFieldUsage(table, field);
  return (
    <div>
      <strong>
        {table.name}.{field.key}
      </strong>
      <ul>
        {usages.map((use) => (
          <li key={`${use.id}:${use.reason}`}>
            {use.type ?? "요소"} · {use.reason} · {use.id}
          </li>
        ))}
      </ul>
      {!usages.length ? <p>연결된 화면 요소 없음</p> : null}
    </div>
  );
}
