import { useState } from "react";
import { Button } from "react-aria-components/Button";
import { Section } from "../../../components/panel/Section";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { useDataStore } from "../../../stores/data";
import type { DataTable } from "../../../../types/builder/data.types";
import type { BusinessAction } from "../../../../../../../packages/shared/src/collections/businessAction";

export function CollectionActionsSection({ table }: { table: DataTable }) {
  const apply = useDataStore((state) => state.applyDataChange);
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const collections = useDataStore((state) => state.collections);
  const [error, setError] = useState("");
  const actions = table.actions ?? [];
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
      setError(e instanceof Error ? e.message : String(e));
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
    <Section title="공용 업무 동작" collapsible={false}>
      {actions.map((action) => (
        <div key={action.id}>
          <PropertyInput
            label="동작 이름"
            value={action.name}
            onChange={(name) => patch(action.id, { name })}
          />
          <PropertySelect
            label="실행 API"
            value={action.endpointId}
            options={choices}
            optionValueMode="literal"
            onChange={(endpointId) => patch(action.id, { endpointId })}
          />
          <PropertyInput
            label="확인 문구"
            value={action.confirmation ?? ""}
            onChange={(confirmation) => patch(action.id, { confirmation })}
          />
          <PropertyInput
            label="필수 필드 (쉼표 구분)"
            value={action.required?.join(", ") ?? ""}
            onChange={(value) =>
              patch(action.id, {
                required: value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
          <PropertySelect
            label="허용 상태 필드"
            value={action.allowed?.field ?? ""}
            options={[
              { value: "", label: "제한 없음" },
              ...table.schema.map((field) => ({
                value: field.key,
                label: field.label ?? field.key,
              })),
            ]}
            optionValueMode="literal"
            onChange={(field) =>
              patch(action.id, {
                allowed: field ? { field, values: [""] } : undefined,
              })
            }
          />
          {action.allowed ? (
            <PropertyInput
              label="허용 값 (쉼표 구분)"
              value={action.allowed.values.join(", ")}
              onChange={(value) => {
                const type = table.schema.find(
                  (field) => field.key === action.allowed!.field,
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
                if (values.length)
                  patch(action.id, {
                    allowed: { field: action.allowed!.field, values },
                  });
              }}
            />
          ) : null}
          <PropertySwitch
            label="가능한 항목만 실행"
            isSelected={!!action.partial}
            onChange={(partial) => patch(action.id, { partial })}
          />
          {[...collections.values()].map((collection) => (
            <PropertySwitch
              key={collection.id}
              label={`실행 후 다시 읽기 · ${collection.name}`}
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
            label="거절 사유"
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
              name: "새 업무 동작",
              endpointId: choices[0]!.value,
              refresh: [table.id],
            },
          ])
        }
      >
        업무 동작 추가
      </Button>
      {error ? <p role="alert">{error}</p> : null}
    </Section>
  );
}
