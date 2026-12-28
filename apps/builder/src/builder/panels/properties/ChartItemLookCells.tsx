import {
  CHART_MARK_PATTERNS,
  seriesTokenIndex,
  type ChartItemLookKey,
  type ChartSeriesConfig,
} from "@composition/rendering";
import { chartTerm, useI18n } from "@/i18n";
import { PropertyNumberInput } from "../../components/property/PropertyNumberInput";
import { PropertySelect } from "../../components/property/PropertySelect";
import type { ChartPaletteChoices } from "./useChartPaletteChoices";

/** 무늬 이름 — 계약 (`fillPattern`) 의 선택지와 같은 영어 라벨. */
export const CHART_PATTERN_OPTIONS = [
  { value: "solid", label: "Solid Fill" },
  ...CHART_MARK_PATTERNS.map((value) => ({
    value,
    label:
      value === "lines"
        ? "Horizontal Lines"
        : value[0]!.toUpperCase() + value.slice(1),
  })),
];

/**
 * ADR-352 Phase 7-B — 항목 하나의 모양 칸 (무늬 · 이어지는 색 · 선 두께). 항목은 계열 · 범주 · 노드 · 경로 · 부호 · 단계 어느
 * 것이든 같은 `seriesConfig` 항목이다. 비운 칸은 key 를 지운다.
 */
export function ChartItemLookCells({
  keys,
  entry,
  choices,
  onChange,
}: {
  keys: readonly ChartItemLookKey[];
  entry: ChartSeriesConfig | undefined;
  choices: ChartPaletteChoices;
  onChange: (patch: Partial<ChartSeriesConfig>) => void;
}) {
  const { t } = useI18n();
  return keys.map((key) =>
    key === "lineWidth" ? (
      <PropertyNumberInput
        key={key}
        label={chartTerm(t, "Line Width")}
        value={entry?.lineWidth}
        min={0.5}
        max={12}
        step={0.5}
        onChange={(value) => onChange({ lineWidth: value })}
      />
    ) : key === "pattern" ? (
      <PropertySelect
        key={key}
        label={chartTerm(t, "Fill Pattern")}
        value={entry?.pattern ?? "solid"}
        options={CHART_PATTERN_OPTIONS.map((option) => ({
          ...option,
          label: chartTerm(t, option.label),
        }))}
        translateOptions={false}
        onChange={(value) =>
          onChange({
            pattern:
              value === "solid"
                ? undefined
                : (value as ChartSeriesConfig["pattern"]),
          })
        }
      />
    ) : (
      <PropertySelect
        key={key}
        label={chartTerm(
          t,
          key === "colorToken2" ? "Second Color" : "Third Color",
        )}
        value={
          seriesTokenIndex(entry?.[key], choices.swatchesWithDefault.length) ===
          null
            ? ""
            : entry![key]!
        }
        options={choices.options}
        grid
        gridSections={choices.gridSections.slice(0, 2)}
        translateOptions={false}
        swatches={choices.swatches}
        onChange={(value) => onChange({ [key]: value || undefined })}
      />
    ),
  );
}

/** 항목에 `patch` 를 쓴다 — `undefined` 는 key 를 지운다. */
export function patchedItem(
  entry: ChartSeriesConfig,
  patch: Partial<ChartSeriesConfig>,
): ChartSeriesConfig {
  return Object.fromEntries(
    Object.entries({ ...entry, ...patch }).filter(
      ([, value]) => value !== undefined,
    ),
  ) as unknown as ChartSeriesConfig;
}

/** key 말고 정한 것이 있는가. */
export const isStyledItem = (entry: ChartSeriesConfig): boolean =>
  Object.keys(entry).some((key) => key !== "key");
