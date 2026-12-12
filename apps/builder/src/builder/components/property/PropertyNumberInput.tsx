import "./PropertyNumberInput.css";
import { Hash } from "lucide-react";
import React, { useState, useRef, useEffect, memo } from "react";
import { NumberField } from "react-aria-components/NumberField";
import { Input } from "react-aria-components/Input";
import { Group } from "react-aria-components/Group";
import { Text } from "react-aria-components/Text";
import { PropertyFieldset } from "./PropertyFieldset";
import { usePropertySelection } from "./propertySelection";
import {
  semanticLabelKeys,
  translateKey,
  useOptionalI18n,
} from "../../../i18n";
import { isImeComposing } from "@/builder/utils/imeComposition";

interface PropertyNumberInputProps {
  label?: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  icon?: React.ComponentType<{
    color?: string;
    size?: number;
    strokeWidth?: number;
  }>;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  className?: string;
  /** 칸 끝의 단위 표시 (「°」 · 「%」 · 「자」) — CSS 단위가 아닌 수. */
  suffix?: string;
  /** 값 · 데이터에 반응하는 상태 문구 (「적용되지 않음」) — 정적 설명에는 쓰지 않는다. */
  description?: string;
  /** true 시 빈 입력을 undefined로 처리. 기본값: true */
  allowEmpty?: boolean;
}

export const PropertyNumberInput = memo(
  function PropertyNumberInput({
    label,
    value,
    onChange,
    icon,
    min,
    max,
    step = 1,
    placeholder,
    className,
    allowEmpty = true,
    suffix,
    description,
  }: PropertyNumberInputProps) {
    const i18n = useOptionalI18n();
    const displayLabel =
      label && i18n
        ? translateKey(i18n.t, semanticLabelKeys[label] ?? label, label)
        : label;
    const selection = usePropertySelection();
    const selectedElementId = selection.useSelectedId();
    const [localValue, setLocalValue] = useState<number | undefined>(value);
    const committedRef = useRef(false);
    const focusedElementIdRef = useRef<string | null>(null);
    // 외부 value 또는 선택 요소가 바뀌면 렌더 중 즉시 동기화 (effect 불필요)
    const [prevSync, setPrevSync] = useState({ value, selectedElementId });
    // (`Object.is`: a NaN value — `Number()` of a non-numeric prop — must not re-sync every render.)
    if (
      !Object.is(prevSync.value, value) ||
      prevSync.selectedElementId !== selectedElementId
    ) {
      setPrevSync({ value, selectedElementId });
      setLocalValue(value);
    }

    // ref 리셋은 렌더 중 수행 불가 → effect로 분리
    useEffect(() => {
      committedRef.current = false;
      focusedElementIdRef.current = null;
    }, [value, selectedElementId]);

    const commit = (val: number | undefined) => {
      if (val !== value) {
        onChange(val);
      }
      committedRef.current = true;
    };

    return (
      <PropertyFieldset
        legend={label}
        // 숫자 칸 공통 앞 표시 — 지정이 없으면 `#` (Figma · Pen 방식, 2026-11-10)
        icon={icon ?? Hash}
        className={className}
      >
        <NumberField
          aria-label={
            displayLabel ||
            (i18n
              ? translateKey(
                  i18n.t,
                  semanticLabelKeys.Number ?? "Number",
                  "Number",
                )
              : "Number")
          }
          value={localValue ?? NaN}
          onChange={(val) => {
            // React Aria NumberField onChange는 커밋 시점에만 호출됨
            // (blur, Enter, stepper 클릭) → 즉시 store 반영
            const resolved = isNaN(val)
              ? allowEmpty
                ? undefined
                : (min ?? 0)
              : val;
            setLocalValue(resolved);
            commit(resolved);
          }}
          minValue={min}
          maxValue={max}
          step={step}
          isWheelDisabled={false}
        >
          <Group className="react-aria-NumberField-group">
            <Input
              className="react-aria-Input react-aria-NumberField-input"
              placeholder={placeholder}
              onFocus={(e) => {
                e.target.select();
                committedRef.current = false;
                focusedElementIdRef.current = selection.readSelectedId();
              }}
              onBlur={() => {
                if (committedRef.current) {
                  committedRef.current = false;
                  return;
                }
                const currentId = selection.readSelectedId();
                if (
                  focusedElementIdRef.current !== null &&
                  currentId !== focusedElementIdRef.current
                ) {
                  return;
                }
                commit(localValue);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isImeComposing(e)) {
                  e.preventDefault();
                  commit(localValue);
                  (e.target as HTMLInputElement).blur();
                }
              }}
            />
            {suffix ? (
              <span
                className="property-field__suffix property-number-suffix"
                aria-hidden="true"
              >
                {suffix}
              </span>
            ) : null}
          </Group>
          {description ? (
            <Text
              slot="description"
              className="property-field__status property-number-status"
              data-tone="notice"
            >
              {description}
            </Text>
          ) : null}
        </NumberField>
      </PropertyFieldset>
    );
  },
  (prevProps, nextProps) =>
    Object.is(prevProps.value, nextProps.value) &&
    prevProps.onChange === nextProps.onChange &&
    prevProps.label === nextProps.label &&
    prevProps.min === nextProps.min &&
    prevProps.max === nextProps.max &&
    prevProps.step === nextProps.step &&
    prevProps.suffix === nextProps.suffix &&
    prevProps.description === nextProps.description &&
    prevProps.placeholder === nextProps.placeholder,
);
