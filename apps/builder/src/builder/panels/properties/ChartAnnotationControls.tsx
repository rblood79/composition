import { memo } from "react";
import {
  CHART_ANNOTATION_TYPES,
  CHART_ANNOTATIONS_MAX,
  CHART_DEFAULT_PROPS,
  chartTypesReading,
  isChartAnnotation,
  toFiniteNumber,
} from "@composition/rendering";
import type {
  ChartAnnotation,
  ChartAnnotationType,
  ChartEdgeFade,
  ChartLineType,
  ChartType,
} from "@composition/rendering";
import type { ResolvedField } from "@composition/shared";
import { ACTION_ICONS } from "../../config/actionIcons";
import { PropertyInput } from "../../components/property/PropertyInput";
import { PropertyNumberInput } from "../../components/property/PropertyNumberInput";
import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";
import { PropertySelect } from "../../components/property/PropertySelect";
import { chartTerm, useI18n } from "@/i18n";
import type { ChartPaletteChoices } from "./useChartPaletteChoices";

/** 저장 배열을 읽는다 — 종류가 없는 칸은 버린다 (scene 과 같은 판정 `isChartAnnotation`, 상한은 「+」 메뉴가). */
function readAnnotations(raw: unknown): ChartAnnotation[] {
  return Array.isArray(raw) ? raw.filter(isChartAnnotation) : [];
}

/** 주석을 하나 더한 목록 — 구획 머리줄의 「+」 가 쓴다. 상한이면 null. */
export function appendedAnnotations(raw: unknown): ChartAnnotation[] | null {
  const list = readAnnotations(raw);
  return list.length >= CHART_ANNOTATIONS_MAX
    ? null
    : [...list, { type: "event" }];
}

const toNumber = (v: unknown): number | undefined =>
  toFiniteNumber(v) ?? undefined;

/**
 * ADR-306 Phase 6 — 주석 (`annotations[]`) 편집. 자리는 Content 의 기준선 편집 아래. 행 하나 = 주석 하나
 * (종류 · 종류가 읽는 칸 · 이름), 삭제는 행 메뉴, 추가는 구획 머리줄의 「+」 (≤ `CHART_ANNOTATIONS_MAX`). 편집은 배열
 * 전체 교체 한 번 — 빈 배열은 키를 지운다 (기준선 편집과 같은 규약). 주석을 읽는 종류에서만 보인다.
 *
 * 칸: band — X · X 끝 (범주 · 날짜 구간) 또는 값 · 값 끝 (값 구간), event — X, forecast — X (시작),
 * trend — 선 모양 · 색 · 끝 흐림, weekends — 최소 폭 · 채움, deadline — X · 채움, projection — 목표 값 · 칸 수 · 선 모양
 * (ADR-352 Phase 7-B).
 */
export const ChartAnnotationControls = memo(function ChartAnnotationControls({
  fields,
  choices,
  onPatch,
}: {
  fields: ResolvedField[];
  /** 색 Select 의 선택지 · 견본. */
  choices: ChartPaletteChoices;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const { t } = useI18n();
  const props = Object.fromEntries(
    fields.map((field) => [field.key, field.currentValue]),
  ) as Record<string, unknown>;
  const chartType = (props.chartType ??
    CHART_DEFAULT_PROPS.chartType) as ChartType;
  if (!chartTypesReading("annotations").includes(chartType)) return null;
  const list = readAnnotations(props.annotations);
  const write = (next: ChartAnnotation[]): void => {
    onPatch({ annotations: next.length === 0 ? undefined : next });
  };
  const update = (index: number, patch: Partial<ChartAnnotation>) => {
    write(
      list.map((item, i) => {
        if (i !== index) return item;
        const merged: Record<string, unknown> = { ...item, ...patch };
        // 빈 칸은 키를 지운다 — 저장 문서에 빈 값을 남기지 않는다.
        for (const key of Object.keys(merged))
          if (merged[key] === "" || merged[key] === undefined)
            delete merged[key];
        return merged as unknown as ChartAnnotation;
      }),
    );
  };
  const typeLabel: Record<ChartAnnotationType, string> = {
    band: t("chart.annotationBand"),
    event: t("chart.annotationEvent"),
    forecast: t("chart.annotationForecast"),
    trend: t("chart.annotationTrend"),
    weekends: t("chart.annotationWeekends"),
    deadline: t("chart.annotationDeadline"),
    projection: t("chart.annotationProjection"),
  };
  const typeOptions = CHART_ANNOTATION_TYPES.map((value) => ({
    value,
    label: typeLabel[value],
  }));
  /** 종류마다 비운 값의 채움 — 비우면 key 를 지운다. */
  const fillCell = (
    index: number,
    value: ChartAnnotation["pattern"],
    choicesOf: readonly NonNullable<ChartAnnotation["pattern"]>[],
  ) => (
    <PropertySelect
      label={t("chart.annotationFill")}
      value={value ?? "solid"}
      options={choicesOf.map((key) => ({
        value: key,
        label: {
          solid: t("chart.annotationSolid"),
          lines: t("chart.annotationLines"),
          gradient: chartTerm(t, "Gradient"),
        }[key],
      }))}
      translateOptions={false}
      onChange={(next) =>
        update(index, {
          pattern:
            next === "solid"
              ? undefined
              : (next as NonNullable<ChartAnnotation["pattern"]>),
        })
      }
    />
  );
  const lineCell = (
    index: number,
    value: ChartLineType | undefined,
    natural: ChartLineType,
  ) => (
    <PropertySelect
      label={t("chart.referenceLineType")}
      value={value ?? natural}
      options={[
        { value: "solid", label: t("chart.lineSolid") },
        { value: "dashed", label: t("chart.lineDashed") },
        { value: "dotted", label: t("chart.lineDotted") },
      ]}
      translateOptions={false}
      onChange={(next) =>
        update(index, {
          lineType: next === natural ? undefined : (next as ChartLineType),
        })
      }
    />
  );
  return (
    <div
      className="chart-annotations"
      data-chart-annotations={list.length}
      style={{ display: "contents" }}
    >
      {list.map((item, index) => {
        const name = `${t("chart.annotations")} ${index + 1}`;
        const readsX =
          item.type === "band" ||
          item.type === "event" ||
          item.type === "forecast" ||
          item.type === "deadline";
        // 인스펙터 행은 칸 둘 + 아이콘 칸 (`--inspector-row-columns`) — 칸 둘씩 줄을 나눈다.
        return (
          <div
            key={index}
            className="chart-annotation"
            data-type={item.type}
            // 행들이 섹션 세로 간격 (`.section-content` gap) 을 그대로 받게 상자를 만들지 않는다.
            style={{ display: "contents" }}
          >
            <div className="fieldset-row chart-annotation-row">
              <PropertySelect
                label={t("chart.annotationType")}
                value={item.type}
                options={typeOptions}
                translateOptions={false}
                onChange={(value) =>
                  update(index, { type: value as ChartAnnotationType })
                }
              />
              {item.type !== "weekends" ? (
                <PropertyInput
                  label={t("chart.annotationLabel")}
                  value={item.label ?? ""}
                  onChange={(text) => update(index, { label: text })}
                />
              ) : (
                // ADR-352 Phase 7 — 하루가 이보다 좁으면 음영을 그리지 않는다.
                <PropertyNumberInput
                  label={t("chart.annotationMinDayWidth")}
                  value={item.minDayWidth}
                  min={0}
                  onChange={(value) =>
                    update(index, { minDayWidth: value || undefined })
                  }
                />
              )}
              <div className="fieldset-actions actions-chart-annotation">
                <PropertyRowMenu
                  label={`${name} ${t("chart.rowActions")}`}
                  items={[
                    {
                      id: "remove",
                      label: t("chart.removeAnnotation"),
                      icon: ACTION_ICONS.delete,
                    },
                  ]}
                  onAction={(id) => {
                    if (id === "remove")
                      write(list.filter((_, i) => i !== index));
                  }}
                />
              </div>
            </div>
            {readsX ? (
              <div className="fieldset-row chart-annotation-row">
                <PropertyInput
                  label={t("chart.annotationX")}
                  value={item.x ?? ""}
                  onChange={(text) => update(index, { x: text })}
                />
                {item.type === "band" ? (
                  <PropertyInput
                    label={t("chart.annotationXEnd")}
                    value={item.xEnd ?? ""}
                    onChange={(text) => update(index, { xEnd: text })}
                  />
                ) : null}
              </div>
            ) : null}
            {item.type === "band" ? (
              <div className="fieldset-row chart-annotation-row">
                <PropertyNumberInput
                  label={t("chart.annotationY")}
                  value={toNumber(item.y)}
                  onChange={(value) => update(index, { y: value })}
                />
                <PropertyNumberInput
                  label={t("chart.annotationYEnd")}
                  value={toNumber(item.yEnd)}
                  onChange={(value) => update(index, { yEnd: value })}
                />
              </div>
            ) : null}
            {item.type === "forecast" ? (
              // ADR-352 Phase 7 — 음영 없이 점선만.
              <div className="fieldset-row chart-annotation-row">
                <PropertySelect
                  label={t("chart.annotationFill")}
                  value={item.shade === false ? "none" : "solid"}
                  options={[
                    { value: "solid", label: t("chart.annotationSolid") },
                    { value: "none", label: t("chart.annotationNoFill") },
                  ]}
                  translateOptions={false}
                  onChange={(value) =>
                    update(index, {
                      shade: value === "none" ? false : undefined,
                    })
                  }
                />
              </div>
            ) : null}
            {item.type === "band" ? (
              // ADR-352 Phase 4 — 구간의 빗금 채움.
              <div className="fieldset-row chart-annotation-row">
                {fillCell(index, item.pattern, ["solid", "lines"])}
              </div>
            ) : null}
            {item.type === "weekends" || item.type === "deadline" ? (
              <div className="fieldset-row chart-annotation-row">
                {fillCell(
                  index,
                  item.pattern,
                  item.type === "deadline"
                    ? ["solid", "lines", "gradient"]
                    : ["solid", "lines"],
                )}
              </div>
            ) : null}
            {item.type === "trend" ? (
              <>
                <div className="fieldset-row chart-annotation-row">
                  {lineCell(index, item.lineType, "dashed")}
                  <PropertySelect
                    label={t("chart.seriesColor")}
                    value={item.colorToken ?? ""}
                    options={choices.options}
                    grid
                    gridSections={choices.gridSections.slice(0, 2)}
                    translateOptions={false}
                    swatches={choices.swatches}
                    onChange={(next) => update(index, { colorToken: next })}
                  />
                </div>
                <div className="fieldset-row chart-annotation-row">
                  <PropertySelect
                    label={chartTerm(t, "Edge Fade")}
                    value={item.fade ?? "none"}
                    options={[
                      { value: "none", label: t("chart.none") },
                      { value: "start", label: chartTerm(t, "Start") },
                      { value: "end", label: chartTerm(t, "End") },
                      { value: "both", label: chartTerm(t, "Both") },
                    ]}
                    translateOptions={false}
                    onChange={(next) =>
                      update(index, {
                        fade:
                          next === "none" ? undefined : (next as ChartEdgeFade),
                      })
                    }
                  />
                </div>
              </>
            ) : null}
            {item.type === "projection" ? (
              <>
                <div className="fieldset-row chart-annotation-row">
                  <PropertyNumberInput
                    label={t("chart.annotationGoal")}
                    value={toNumber(item.y)}
                    onChange={(value) => update(index, { y: value })}
                  />
                  <PropertyNumberInput
                    label={t("chart.annotationSteps")}
                    value={item.steps}
                    min={1}
                    max={60}
                    step={1}
                    onChange={(value) => update(index, { steps: value })}
                  />
                </div>
                <div className="fieldset-row chart-annotation-row">
                  {lineCell(index, item.lineType, "dotted")}
                </div>
              </>
            ) : null}
          </div>
        );
      })}
      <div className="chart-actions">
        {list.length >= CHART_ANNOTATIONS_MAX ? (
          <span slot="description" role="status">
            {t("chart.annotationMaxHint", { max: CHART_ANNOTATIONS_MAX })}
          </span>
        ) : null}
      </div>
    </div>
  );
});
