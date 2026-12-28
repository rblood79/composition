import React, { useMemo } from "react";
import { InputContext } from "react-aria-components/Input";
import { TextAreaContext } from "react-aria-components/TextArea";
import { iconProps } from "../../../utils/ui/uiConstants";
import { useSemanticLabel } from "../../../i18n";

interface PropertyFieldsetProps {
  legend?: string;
  /** `false` — legend 가 사용자가 지은 이름이라 그대로 보인다. */
  translateLegend?: boolean;
  icon?: React.ComponentType<{
    color?: string;
    size?: number;
    strokeWidth?: number;
  }>;
  children: React.ReactNode;
  afterControl?: React.ReactNode;
  className?: string;
  /**
   * `legend` (기본, 필드 위 18 행 + 아이콘) / `suffix` — legend·아이콘 없이 라벨을 상자 안
   * 우측 suffix (10 mono caps) 로 둔다 (PropertyUnitInput 과 같은 어법).
   * `hidden` — 표시 라벨 없이 접근 이름만 유지.
   * 접근 이름은 fieldset `aria-label` 로 유지.
   */
  labelMode?: "legend" | "suffix" | "hidden";
  /** suffix 모드의 표시 글자 (기본 legend). 접근 이름은 언제나 legend. */
  suffixLabel?: string;
}

export function PropertyFieldset({
  legend,
  translateLegend = true,
  icon: Icon,
  children,
  afterControl,
  className = "",
  labelMode = "legend",
  suffixLabel,
}: PropertyFieldsetProps) {
  const localize = useSemanticLabel();
  const displayLegend = legend && translateLegend ? localize(legend) : legend;
  const suffix = labelMode === "suffix";
  const hideLegend = labelMode !== "legend";
  // The legend names the group, not the text control inside it — a control with no name of its own
  // (an `<input>` a screen reader reads as 「edit text」, axe `label`) takes the legend's. Its own
  // `aria-label` comes first, and so does a RAC field around it (TextField · NumberField ·
  // ComboBox give their inputs a context of their own).
  const named = useMemo(
    () => (displayLegend ? { "aria-label": displayLegend } : {}),
    [displayLegend],
  );
  return (
    <fieldset
      className={`properties-aria ${className}`}
      data-label-mode={hideLegend ? labelMode : undefined}
      aria-label={hideLegend ? displayLegend : undefined}
    >
      {displayLegend && !hideLegend && (
        <legend className="fieldset-legend">{displayLegend}</legend>
      )}
      <div className="react-aria-control react-aria-Group">
        {Icon && !suffix && (
          <label className="control-label">
            <Icon
              color={iconProps.color}
              size={iconProps.size}
              strokeWidth={iconProps.strokeWidth}
            />
          </label>
        )}
        <InputContext.Provider value={named}>
          <TextAreaContext.Provider value={named}>
            {children}
          </TextAreaContext.Provider>
        </InputContext.Provider>
        {suffix && displayLegend && (
          <span className="property-field__suffix" aria-hidden="true">
            {suffixLabel ?? displayLegend}
          </span>
        )}
      </div>
      {afterControl}
    </fieldset>
  );
}
