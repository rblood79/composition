/**
 * 위치 격자 오른쪽의 「간격 | 교차 간격」 위아래 (Popover · ContextualHelp — 사용자 결정 2026-12-12 시안).
 * 값은 같은 요소의 형제 칸 (`offset` · `crossOffset`) 이고, 쓰기는 그 칸의 origin 을 따른다.
 */
import type { ResolvedField } from "@composition/shared";
import { PropertyNumberInput } from "../../../components/property/PropertyNumberInput";
import { useFieldValue } from "./fieldValueSource";

/** 위치 칸이 받아 가는 형제 칸 — 이 칸들은 행 목록에서 빠진다. */
export const PLACEMENT_ASIDE_KEYS: readonly string[] = [
  "offset",
  "crossOffset",
];

function AsideNumber({
  field,
  elementId,
  onChange,
}: {
  field: ResolvedField;
  elementId: string | undefined;
  onChange: (field: ResolvedField, value: unknown) => void;
}) {
  const stored = useFieldValue(
    elementId,
    field.origin,
    field.key,
    field.baseValue,
  );
  return (
    <PropertyNumberInput
      label={field.label}
      value={typeof stored === "number" ? stored : undefined}
      suffix="px"
      step={field.step}
      onChange={(next) => onChange(field, next)}
    />
  );
}

export function PlacementOffsetsAside({
  fields,
  elementId,
  onChange,
}: {
  fields: readonly ResolvedField[];
  elementId: string | undefined;
  onChange: (field: ResolvedField, value: unknown) => void;
}) {
  return (
    <>
      {fields.map((field) => (
        <AsideNumber
          key={field.key}
          field={field}
          elementId={elementId}
          onChange={onChange}
        />
      ))}
    </>
  );
}
