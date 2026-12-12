/**
 * ADR-159 P4a — `{field}` 템플릿 텍스트 입력 + 컬럼 피커.
 *
 * slot Text(및 템플릿 텍스트 prop) 편집용: 자유 입력을 유지하면서, 소유 collection 의
 * 컬럼 목록에서 선택하면 **커서 위치에 `{key}` 를 삽입**하고 즉시 commit 한다.
 * 텍스트 자체의 저장 규약은 PropertyInput 과 동일 (blur/Enter commit).
 */
import React, { useRef, useState } from "react";
import { Button } from "react-aria-components/Button";
import { Menu, MenuItem, MenuTrigger } from "react-aria-components/Menu";
import { Popover } from "react-aria-components/Popover";
import { Braces } from "lucide-react";
import { storedToTemplate, templateToStored } from "@composition/shared";
import { iconEditProps } from "../../../utils/ui/uiConstants";
import { PropertyFieldset } from "./PropertyFieldset";
import { useControlPopoverMetrics } from "./useControlPopoverMetrics";
import "./PropertyFieldTemplateInput.css";
import { useI18n } from "@/i18n";
import { Input } from "react-aria-components/Input";
import { isImeComposing } from "@/builder/utils/imeComposition";

interface PropertyFieldTemplateInputProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  /** 소유 collection 의 컬럼(필드) 키 목록 — 피커 항목. */
  columns: string[];
  /**
   * ADR-152 1b: 소유 collection 필드 (key + id). 있으면 `value` (저장형 `{#id}`) 를 이름
   * 문법으로 보여 주고, commit 은 저장형으로 변환한다 — 사용자는 id 를 보지 않는다.
   */
  fields?: readonly { key: string; id?: string; label?: string }[] | null;
  placeholder?: string;
  disabled?: boolean;
  icon?: React.ComponentType<{
    color?: string;
    size?: number;
    strokeWidth?: number;
  }>;
}

export function PropertyFieldTemplateInput({
  label,

  icon,
  value,
  onChange,
  columns,
  fields,
  placeholder,
  disabled,
}: PropertyFieldTemplateInputProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  // 표시는 이름 문법 — 저장형 `{#id}` 는 schema 로 되돌린다 (schema 없으면 그대로).
  const normalizedValue = storedToTemplate(value ?? "", fields);
  const [draft, setDraft] = useState(() => ({
    sourceValue: normalizedValue,
    inputValue: normalizedValue,
  }));
  const inputValue =
    draft.sourceValue === normalizedValue ? draft.inputValue : normalizedValue;
  const updateInputValue = (next: string): void => {
    setDraft({ sourceValue: normalizedValue, inputValue: next });
  };

  // 필드 삽입 팝오버를 패널 표준 규약(PropertySelect / PropertyUnitInput 과 동일)에
  // 맞춰 control 외곽 박스(`.react-aria-Group`) 폭·좌측에 정렬한다. controlRef 는
  // input+trigger 컨테이너에 붙이고, anchor(group)는 PropertyFieldset 이 렌더하므로
  // closest 자동 해석에 맡긴다.
  const { controlRef, popoverStyle } = useControlPopoverMetrics();

  const commit = (next: string) => {
    // 저장형으로 변환해 기록 (이름 → `#id`; schema 밖 이름은 그대로). 표시값과의 비교는
    // 이름 문법끼리 — 같은 텍스트면 재기록 0.
    if (next === normalizedValue) return;
    const stored = templateToStored(next, fields);
    if (stored !== value) onChange(stored);
  };

  const insertField = (key: string) => {
    const token = `{${key}}`;
    const input = inputRef.current;
    const start = input?.selectionStart ?? inputValue.length;
    const end = input?.selectionEnd ?? inputValue.length;
    const next = inputValue.slice(0, start) + token + inputValue.slice(end);
    updateInputValue(next);
    // 피커 선택은 즉시 commit — 캔버스 행 보간이 바로 반영되도록.
    commit(next);
    // 커서를 삽입 토큰 뒤로 복원.
    requestAnimationFrame(() => {
      input?.focus();
      const caret = start + token.length;
      input?.setSelectionRange(caret, caret);
    });
  };

  return (
    <PropertyFieldset legend={label} icon={icon}>
      <div className="property-field-template-input">
        <Input
          ref={inputRef}
          className="react-aria-Input"
          type="text"
          value={inputValue}
          onChange={(e) => updateInputValue(e.target.value)}
          onBlur={() => commit(inputValue)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !isImeComposing(e)) commit(inputValue);
          }}
          placeholder={
            placeholder ?? t("propertiesPanel.fieldTemplatePlaceholder")
          }
          disabled={disabled}
        />
        <MenuTrigger>
          <Button
            className="react-aria-Button field-picker-trigger"
            aria-label={t("propertiesPanel.insertField")}
            isDisabled={disabled || columns.length === 0}
            // 팝오버를 필드 박스(부모 react-aria-Group) 좌측·폭에 정렬하려면 offset 을
            // 트리거 버튼 기준으로 계산해야 한다 — controlRef 를 우측 버튼에 붙이면
            // margin-left = group.left − button.left 로 팝오버가 부모 시작점에 맞춰진다.
            ref={controlRef}
          >
            <span aria-hidden="true" className="field-picker-icon">
              <Braces size={iconEditProps.size} />
            </span>
          </Button>
          <Popover
            className="react-aria-Popover property-select-popover"
            style={popoverStyle}
          >
            <Menu
              className="react-aria-Menu field-picker-menu"
              aria-label={t("propertiesPanel.collectionField")}
              onAction={(key) => insertField(String(key))}
            >
              {columns.map((column) => (
                <MenuItem
                  key={column}
                  id={column}
                  className="react-aria-MenuItem"
                  textValue={column}
                >
                  {fields?.find((field) => field.key === column)?.label ??
                    `{${column}}`}
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
      </div>
    </PropertyFieldset>
  );
}
