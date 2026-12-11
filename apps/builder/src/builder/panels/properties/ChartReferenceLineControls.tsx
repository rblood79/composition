import { memo } from "react";
import { ACTION_ICONS } from "../../config/actionIcons";

import {
  CHART_DEFAULT_PROPS,
  CHART_REFERENCE_LINES_MAX,
  CHART_REFERENCE_LINE_TYPES_SUPPORTED,
} from "@composition/rendering";
import type {
  ChartLineType,
  ChartReferenceAxis,
  ChartReferenceLayer,
  ChartReferenceLine,
  ChartType,
} from "@composition/rendering";
import type { ResolvedField } from "@composition/shared";
import { PropertyInput } from "../../components/property/PropertyInput";
import { PropertyNumberInput } from "../../components/property/PropertyNumberInput";
import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";
import { PropertySelect } from "../../components/property/PropertySelect";
import { PropertySegment } from "../../components/property/PropertySegment";
import { BringToFront, SendToBack, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n";
import { LINE_STYLE_ICONS } from "./generic/fieldEditor";

const LINE_TYPES: readonly ChartLineType[] = ["solid", "dashed", "dotted"];
const LAYERS: readonly ChartReferenceLayer[] = ["back", "front"];
const AXES: readonly ChartReferenceAxis[] = ["y", "x"];

/** 저장 배열을 읽는다 — 형식이 아니면 빈 목록 (validator 가 진단으로 알린다). */
function readLines(raw: unknown): ChartReferenceLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is ChartReferenceLine =>
      item !== null && typeof item === "object" && "value" in item,
  );
}

/** 기준선을 하나 더한 목록 — 구획 머리줄의 「+」 가 쓴다. 상한이면 null. */
export function appendedReferenceLines(
  raw: unknown,
): ChartReferenceLine[] | null {
  const lines = readLines(raw);
  return lines.length >= CHART_REFERENCE_LINES_MAX
    ? null
    : [...lines, { value: 0 }];
}

/** 데이터 위 / 아래. */
const LAYER_ICONS: Readonly<Record<string, LucideIcon>> = {
  front: BringToFront,
  back: SendToBack,
};

/**
 * ADR-217 P3 — 값 축 기준선 (`referenceLines[]`) 편집. 자리는 Content 섹션의 시간축 컨트롤 아래.
 *
 * - 행 하나 = 기준선 하나 (값 · 라벨 · 선 모양 · 층 · 두께, scatter 는 축 — 5단계 D5a), 삭제는 행 메뉴, 추가는
 *   구획 머리줄의 「+」 (≤ 4).
 * - 모든 편집은 배열 **전체 교체** 한 번 (`seriesConfig` 와 같은 규약) — 빈 배열은 키를 지운다
 *   (미설정 = 현행, byte 동일 경로).
 * - 기준선을 그리지 않는 종류 (pie · family) 는 칸을 두지 않는다 (2026-11-16 /fix, 주석 칸과 같은 규칙. 전에는
 *   비활성 버튼 + 안내였다). radar · radial 은 원 · 방사선으로 그린다 (2026-11-30 — `CHART_REFERENCE_LINE_TYPES_SUPPORTED`).
 */
export const ChartReferenceLineControls = memo(
  function ChartReferenceLineControls({
    fields,
    onPatch,
  }: {
    fields: ResolvedField[];
    onPatch: (patch: Record<string, unknown>) => void;
  }) {
    const { t } = useI18n();
    const props = Object.fromEntries(
      fields.map((field) => [field.key, field.currentValue]),
    ) as Record<string, unknown>;
    const chartType = (props.chartType ??
      CHART_DEFAULT_PROPS.chartType) as ChartType;
    if (!CHART_REFERENCE_LINE_TYPES_SUPPORTED.includes(chartType)) return null;
    const lines = readLines(props.referenceLines);
    const write = (next: ChartReferenceLine[]): void => {
      onPatch({ referenceLines: next.length === 0 ? undefined : next });
    };
    const update = (index: number, patch: Partial<ChartReferenceLine>) => {
      write(
        lines.map((line, i) => {
          if (i !== index) return line;
          const merged = { ...line, ...patch };
          // 기본값과 빈 문자열은 키를 지운다 — 저장 문서에 기본값을 남기지 않는다.
          if (merged.label === "") delete merged.label;
          if (merged.lineType === "solid") delete merged.lineType;
          if (merged.layer === "front") delete merged.layer;
          if (merged.thickness === undefined || merged.thickness === 1)
            delete merged.thickness;
          if (merged.axis === "y") delete merged.axis;
          return merged;
        }),
      );
    };
    const lineTypeOptions = LINE_TYPES.map((value) => ({
      value,
      label:
        value === "dashed"
          ? t("chart.lineDashed")
          : value === "dotted"
            ? t("chart.lineDotted")
            : t("chart.lineSolid"),
    }));
    const layerOptions = LAYERS.map((value) => ({
      value,
      label: value === "back" ? t("chart.layerBack") : t("chart.layerFront"),
    }));
    // x 세로선은 scatter 의 숫자 x 축만 (reaviz `LinearValueMarker` `direction` — 5단계 D5a). 다른 종류로 바꿔
    //   x 선이 쉬고 있으면 그 행에는 칸을 남긴다 — Y 로 되돌릴 길 (종류 변경은 값을 보존한다).
    const axisOptions = AXES.map((value) => ({
      value,
      label:
        value === "x" ? t("chart.referenceAxisX") : t("chart.referenceAxisY"),
    }));
    const showAxis = (line: ChartReferenceLine) =>
      chartType === "scatter" || line.axis === "x";
    return (
      <div
        className="chart-reference-lines"
        data-chart-reference-lines={lines.length}
      >
        {lines.map((line, index) => {
          const name = `${t("chart.referenceLines")} ${index + 1}`;
          // 인스펙터 행은 칸 둘 + 아이콘 칸 (`--inspector-row-columns`) — 칸 둘씩 줄을 나눈다.
          return (
            <div key={index} style={{ display: "contents" }}>
              <div className="fieldset-row chart-reference-row">
                <PropertyNumberInput
                  label={t("chart.referenceValue")}
                  value={Number.isFinite(line.value) ? line.value : undefined}
                  onChange={(value) => update(index, { value: value ?? 0 })}
                />
                <PropertyInput
                  label={t("chart.referenceLabel")}
                  value={line.label ?? ""}
                  placeholder={t("chart.referenceLabelPlaceholder")}
                  onChange={(text) => update(index, { label: text })}
                />
                <div className="fieldset-actions actions-chart-reference">
                  <PropertyRowMenu
                    label={`${name} ${t("chart.rowActions")}`}
                    items={[
                      {
                        id: "remove",
                        label: t("chart.removeReferenceLine"),
                        icon: ACTION_ICONS.delete,
                      },
                    ]}
                    onAction={(id) => {
                      if (id === "remove")
                        write(lines.filter((_, i) => i !== index));
                    }}
                  />
                </div>
              </div>
              <div className="fieldset-row chart-reference-row">
                <PropertySegment
                  label={t("chart.referenceLineType")}
                  value={line.lineType ?? "solid"}
                  options={lineTypeOptions.map((option) => ({
                    ...option,
                    icon: LINE_STYLE_ICONS[option.value],
                  }))}
                  onChange={(value) =>
                    update(index, { lineType: value as ChartLineType })
                  }
                />
                <PropertySegment
                  label={t("chart.referenceLayer")}
                  value={line.layer ?? "front"}
                  options={layerOptions.map((option) => ({
                    ...option,
                    icon: LAYER_ICONS[option.value],
                  }))}
                  onChange={(value) =>
                    update(index, { layer: value as ChartReferenceLayer })
                  }
                />
              </div>
              <div className="fieldset-row chart-reference-row">
                <PropertyNumberInput
                  label={t("chart.referenceThickness")}
                  value={line.thickness ?? 1}
                  min={1}
                  max={10}
                  onChange={(value) =>
                    update(index, { thickness: value ?? undefined })
                  }
                />
                {showAxis(line) ? (
                  <PropertySelect
                    label={t("chart.referenceAxis")}
                    value={line.axis ?? "y"}
                    options={axisOptions}
                    translateOptions={false}
                    onChange={(value) =>
                      update(index, { axis: value as ChartReferenceAxis })
                    }
                  />
                ) : null}
              </div>
            </div>
          );
        })}
        <div className="chart-actions">
          {lines.length >= CHART_REFERENCE_LINES_MAX ? (
            <span slot="description" role="status">
              {t("chart.referenceMaxHint", { max: CHART_REFERENCE_LINES_MAX })}
            </span>
          ) : null}
        </div>
      </div>
    );
  },
);
