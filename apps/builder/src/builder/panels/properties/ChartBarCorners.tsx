/**
 * 막대 모서리 — 한 값 칸 · 「네 방향」 토글 · 네 칸 (Style 탭 Border 의 모서리와 같은 모양). 네 방향 값은 있는
 * 방향만 `barRadius` 를 이기므로 (`chartBarStyle`), 한 값을 쓰면 네 방향을 지운다.
 */
import { PropertyUnitInput } from "../../components/property/PropertyUnitInput";
import type { PropertyUnitPreset } from "../../components/property/propertyUnitPresets";
import {
  CORNER_ICONS,
  CORNER_LABELS,
} from "../../components/property/cornerRadiusFields";
import { ChartExpandToggle } from "./ChartExpandAction";
import { useI18n, useSemanticLabel } from "../../../i18n";
import { useFieldValue } from "./generic/fieldValueSource";
import { PxNumberInput } from "../../components/property/PxNumberInput";

type Patch = (patch: Record<string, unknown>) => void;

/** 저장 prop — 모서리 자리 (상자의 물리 모서리) 마다 하나. */
const CORNERS = [
  { key: "barRadiusTopLeft", corner: "tl" },
  { key: "barRadiusTopRight", corner: "tr" },
  { key: "barRadiusBottomLeft", corner: "bl" },
  { key: "barRadiusBottomRight", corner: "br" },
] as const;
const CLEARED = Object.fromEntries(CORNERS.map(({ key }) => [key, undefined]));
const MAX = 50;

const parsed = (next: string): number | undefined => {
  const value = Number.parseFloat(next);
  return Number.isFinite(value) ? Math.min(MAX, Math.max(0, value)) : undefined;
};

/**
 * `baseValue` = 「막대 모서리」 칸의 기준값 (편집 계약 — 활성 rule 의 radius 토큰을 푼 px, 테마의 모서리 단계를
 * 따른다). 값이 없는 막대는 그 값으로 그려지므로 (`chartBarStyle`) 칸도 그 값을 보인다 — 0 으로 두면 둥근 막대에
 * 「0」 이 뜬다 (ADR-352 Phase 1, live 2026-12-25).
 */
function useBarCorners(elementId: string, baseValue: unknown) {
  const base = useFieldValue(elementId, "semantic", "barRadius", baseValue);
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
  baseValue,
  label,
  presets,
  onPatch,
  onPreview,
}: {
  elementId: string;
  baseValue: unknown;
  label: string;
  presets: PropertyUnitPreset[];
  onPatch: Patch;
  onPreview: (patch: Record<string, unknown> | undefined) => void;
}) {
  const { values, mixed, uniform } = useBarCorners(elementId, baseValue);
  return (
    <PxNumberInput
      label={label}
      value={mixed ? Math.max(...values) : uniform}
      max={MAX}
      presets={presets}
      // 끄는 동안의 되돌림은 patch 없이.
      onPreview={(next) =>
        onPreview(
          next === undefined ? undefined : { ...CLEARED, barRadius: next },
        )
      }
      onCommit={(next) => onPatch({ ...CLEARED, barRadius: next })}
    />
  );
}

/** 네 방향 칸을 펼친다 — 방향마다 값이 다르면 늘 펼쳐져 있다. */
export function ChartBarCornersToggle({
  elementId,
  baseValue,
  open,
  onToggle,
}: {
  elementId: string;
  baseValue: unknown;
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const { mixed } = useBarCorners(elementId, baseValue);
  return (
    <ChartExpandToggle
      label={t("styles.border.cornerRadii")}
      icon={CORNER_ICONS.tl}
      open={open}
      forced={mixed}
      onChange={onToggle}
    />
  );
}

export function ChartBarCornerFields({
  elementId,
  baseValue,
  open,
  onPatch,
}: {
  elementId: string;
  baseValue: unknown;
  open: boolean;
  onPatch: Patch;
}) {
  const localize = useSemanticLabel();
  const { values, mixed } = useBarCorners(elementId, baseValue);
  if (!open && !mixed) return null;
  return (
    <div className="style-border-corners">
      {CORNERS.map(({ key, corner }, index) => (
        <PropertyUnitInput
          key={key}
          label={localize(CORNER_LABELS[corner])}
          className={`border-corner border-corner-${corner}`}
          labelMode="icon"
          icon={CORNER_ICONS[corner]}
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
