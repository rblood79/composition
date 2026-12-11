/**
 * 「빈 선택 금지」 — 선택 모드 행 끝의 자물쇠 (사용자 결정 2026-12-12 시안). 칩 묶음에서 빠져 나와
 * 선택 모드 옆에서 켜고 끈다. 켜짐 · 꺼짐은 칠이 아니라 아이콘 모양 (닫힌 · 열린 자물쇠 —
 * SwatchIconButton.css 2026-09-15 판정).
 */
import { Lock, LockOpen } from "lucide-react";
import type { ResolvedField } from "@composition/shared";
import { semanticLabelKeys, translateKey, useI18n } from "../../../../i18n";
import {
  ActionTooltipTrigger,
  SwatchIconToggleButton,
} from "../../../components/ui";
import { iconProps } from "../../../../utils/ui/uiConstants";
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
  const { t } = useI18n();
  const value = useFieldValue(
    elementId,
    field.origin,
    field.key,
    field.baseValue,
  );
  const on = value === true;
  const label = translateKey(
    t,
    semanticLabelKeys[field.label] ?? field.label,
    field.label,
  );
  const Icon = on ? Lock : LockOpen;
  return (
    <div className="fieldset-actions actions-field">
      <ActionTooltipTrigger tooltip={label}>
        <SwatchIconToggleButton
          aria-label={label}
          isSelected={on}
          onChange={(next) =>
            // 기본값이 없는 칸은 끄면 쓴 값을 지운다 (칩과 같은 규칙).
            onChange(next || field.baseValue !== undefined ? next : undefined)
          }
        >
          <Icon
            aria-hidden="true"
            size={iconProps.size}
            strokeWidth={iconProps.strokeWidth}
          />
        </SwatchIconToggleButton>
      </ActionTooltipTrigger>
    </div>
  );
}
