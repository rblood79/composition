/**
 * 「빈 선택 금지」 — 선택 모드 행 끝의 자물쇠 (사용자 결정 2026-12-12 시안). 칩 묶음에서 빠져 나와
 * 선택 모드 옆에서 켜고 끈다. 켜짐 · 꺼짐은 칠이 아니라 아이콘 모양 (닫힌 · 열린 자물쇠 —
 * SwatchIconButton.css 2026-09-15 판정).
 */
import { Lock, LockOpen } from "lucide-react";
import type { ResolvedField } from "@composition/shared";
import { useSemanticLabel } from "../../../../i18n";
import { booleanWrite, RowToggleButton } from "./FieldRowActions";
import { useFieldValue } from "./fieldValueSource";

/** 선택 모드 행이 자물쇠로 받는 필드의 key. */
export const SELECTION_LOCK_KEY = "disallowEmptySelection";

export function SelectionLockAction({
  field,
  elementId,
  onChange,
}: {
  field: ResolvedField;
  elementId: string | undefined;
  onChange: (next: boolean | undefined) => void;
}) {
  const label = useSemanticLabel()(field.label);
  const value = useFieldValue(
    elementId,
    field.origin,
    field.key,
    field.baseValue,
  );
  const on = value === true;
  return (
    <div className="fieldset-actions actions-field">
      <RowToggleButton
        label={label}
        on={on}
        Icon={on ? Lock : LockOpen}
        onChange={(next) => onChange(booleanWrite(field, next))}
      />
    </div>
  );
}
