/**
 * 막대 모서리 — 한 값 칸 · 「네 방향」 토글 · 네 칸 (Style 탭 Border 의 모서리와 같은 모양). 네 방향 값은 있는
 * 방향만 `barRadius` 를 이기므로 (`chartBarStyle`), 한 값을 쓰면 네 방향을 지운다.
 */
import type { ComponentType } from "react";
import { PropertyUnitInput } from "../../components/property/PropertyUnitInput";
import type { PropertyUnitPreset } from "../../components/property/propertyUnitPresets";
import { CornerRadius, type CornerRadiusCorner } from "../../components/icons";
import { SwatchIconToggleButton } from "../../components/ui";
import { iconProps } from "../../../utils/ui/uiConstants";
import { useI18n, useSemanticLabel } from "../../../i18n";
import { useFieldValue } from "./generic/fieldValueSource";
import "./ChartBarCorners.css";

type Patch = (patch: Record<string, unknown>) => void;

const CORNERS: readonly {
  key: string;
  label: string;
  corner: CornerRadiusCorner;
}[] = [
  { key: "barRadiusTopLeft", label: "Top left radius", corner: "tl" },
  { key: "barRadiusTopRight", label: "Top right radius", corner: "tr" },
  { key: "barRadiusBottomLeft", label: "Bottom left radius", corner: "bl" },
  { key: "barRadiusBottomRight", label: "Bottom right radius", corner: "br" },
];
const CLEARED = Object.fromEntries(CORNERS.map(({ key }) => [key, undefined]));
const MAX = 50;

const cornerIcon =
  (corner: CornerRadiusCorner): ComponentType<{ size?: number }> =>
  (props) => <CornerRadius corner={corner} {...props} />;
const ICONS = {
  tl: cornerIcon("tl"),
  tr: cornerIcon("tr"),
  bl: cornerIcon("bl"),
  br: cornerIcon("br"),
};

const parsed = (next: string): number | undefined => {
  const value = Number.parseFloat(next);
  return Number.isFinite(value) ? Math.min(MAX, Math.max(0, value)) : undefined;
};

function useBarCorners(elementId: string) {
  const base = useFieldValue(elementId, "semantic", "barRadius", undefined);
  const raw = [
    useFieldValue(elementId, "semantic", CORNERS[0]!.key, undefined),
    useFieldValue(elementId, "semantic", CORNERS[1]!.key, undefined),
    useFieldValue(elementId, "semantic", CORNERS[2]!.key, undefined),
    useFieldValue(elementId, "semantic", CORNERS[3]!.key, undefined),
  ];
  const uniform = typeof base === "number" ? base : 0;
  const values = raw.map((v) => (typeof v === "number" ? v : uniform));
  return {
    values,
    mixed: values.some((v) => v !== values[0]),
    uniform: values[0]!,
  };
}

export function ChartBarRadiusField({
  elementId,
  label,
  presets,
  onPatch,
  onPreview,
}: {
  elementId: string;
  label: string;
  presets: PropertyUnitPreset[];
  onPatch: Patch;
  onPreview: (patch: Record<string, unknown> | undefined) => void;
}) {
  const { values, mixed, uniform } = useBarCorners(elementId);
  return (
    <PropertyUnitInput
      label={label}
      value={`${mixed ? Math.max(...values) : uniform}px`}
      units={["px"]}
      defaultUnit="px"
      unitSuffix
      allowKeywords={false}
      allowEmptyReset
      min={0}
      max={MAX}
      presets={presets}
      presetAriaLabel={`${label} presets`}
      snapScrubToPresets
      onDrag={(next) => onPreview({ ...CLEARED, barRadius: parsed(next) })}
      onDragCancel={() => onPreview(undefined)}
      onChange={(next) => {
        onPatch({ ...CLEARED, barRadius: parsed(next) });
        onPreview(undefined);
      }}
    />
  );
}

/** 네 방향 칸을 펼친다 — 방향마다 값이 다르면 늘 펼쳐져 있다. */
export function ChartBarCornersToggle({
  elementId,
  open,
  onToggle,
}: {
  elementId: string;
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const { mixed } = useBarCorners(elementId);
  return (
    <SwatchIconToggleButton
      aria-label={t("styles.border.cornerRadii")}
      isSelected={open || mixed}
      isDisabled={mixed}
      onChange={onToggle}
    >
      <CornerRadius
        corner="tl"
        size={iconProps.size}
        strokeWidth={iconProps.strokeWidth}
      />
    </SwatchIconToggleButton>
  );
}

export function ChartBarCornerFields({
  elementId,
  open,
  onPatch,
}: {
  elementId: string;
  open: boolean;
  onPatch: Patch;
}) {
  const localize = useSemanticLabel();
  const { values, mixed } = useBarCorners(elementId);
  if (!open && !mixed) return null;
  return (
    <div className="chart-bar-corners">
      {CORNERS.map(({ key, label, corner }, index) => (
        <PropertyUnitInput
          key={key}
          label={localize(label)}
          labelMode="icon"
          icon={ICONS[corner]}
          value={`${values[index]}px`}
          units={["px", "reset"]}
          defaultUnit="px"
          allowEmptyReset
          min={0}
          max={MAX}
          onChange={(next) => onPatch({ [key]: parsed(next) })}
        />
      ))}
    </div>
  );
}
