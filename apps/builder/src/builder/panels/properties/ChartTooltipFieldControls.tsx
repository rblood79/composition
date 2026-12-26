import type { ChartTooltipField } from "@composition/rendering";
import { ACTION_ICONS } from "../../config/actionIcons";
import { PropertyInput } from "../../components/property/PropertyInput";
import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";
import { PropertySelect } from "../../components/property/PropertySelect";
import { useI18n } from "@/i18n";

/** 저장 모양의 상한 (`catalogChartTooltipFieldsFit`) 과 같다. */
const MAX = 12;
const AGGREGATES = [
  ["sum", "chart.aggregateSum"],
  ["mean", "chart.aggregateMean"],
  ["min", "chart.aggregateMin"],
  ["max", "chart.aggregateMax"],
] as const;
const FORMATS = [
  ["decimal", "chart.formatDecimal"],
  ["currency", "chart.formatCurrency"],
  ["percent", "chart.formatPercent"],
] as const;

const readFields = (raw: unknown): ChartTooltipField[] =>
  Array.isArray(raw)
    ? raw.filter((line) => !!line && typeof line.field === "string")
    : [];

/**
 * ADR-352 Phase 2 — 툴팁 상세 행 (`tooltipFields[]`) 편집. 행 하나 = 필드 하나: 필드 · 이름, 아래 줄에 집계 · 나누는 필드 ·
 * 숫자 형식. 여기 고른 필드만 툴팁이 읽는다. 편집은 배열 전체 교체 한 번, 빈 배열은 키를 지운다 (주석 편집과 같은 규약).
 */
export default function ChartTooltipFieldControls({
  value,
  options,
  onPatch,
}: {
  value: unknown;
  /** 원천의 열 — 저장 값 (`#<fieldId>` 또는 key) 과 이름. */
  options: readonly { value: string; label: string }[];
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const { t } = useI18n();
  const list = readFields(value);
  const write = (next: ChartTooltipField[]) =>
    onPatch({ tooltipFields: next.length === 0 ? undefined : next });
  const update = (index: number, patch: Partial<ChartTooltipField>) =>
    write(
      list.map((line, i) =>
        i === index
          ? (Object.fromEntries(
              Object.entries({ ...line, ...patch }).filter(
                ([, cell]) => cell !== undefined && cell !== "",
              ),
            ) as unknown as ChartTooltipField)
          : line,
      ),
    );
  const none = { value: "", label: t("chart.none") };
  // 원천에 없는 필드도 고른 값으로 보인다 — 말없이 다른 열로 바꾸지 않는다.
  const fieldOptions = (current: string | undefined) =>
    current && !options.some((o) => o.value === current)
      ? [...options, { value: current, label: current }]
      : [...options];
  return (
    <div
      className="chart-tooltip-fields"
      data-chart-tooltip-fields={list.length}
      style={{ display: "contents" }}
    >
      {list.map((line, index) => (
        <div key={index} style={{ display: "contents" }}>
          <div className="fieldset-row chart-tooltip-field-row">
            <PropertySelect
              label={t("chart.tooltipField")}
              value={line.field}
              options={fieldOptions(line.field)}
              translateOptions={false}
              onChange={(field) => {
                if (field) update(index, { field });
              }}
            />
            <PropertyInput
              label={t("chart.tooltipFieldName")}
              value={line.label ?? ""}
              onChange={(label) => update(index, { label })}
            />
            <div className="fieldset-actions actions-chart-tooltip-field">
              <PropertyRowMenu
                label={`${t("chart.tooltipField")} ${index + 1} ${t("chart.rowActions")}`}
                items={[
                  {
                    id: "remove",
                    label: t("chart.removeTooltipField"),
                    icon: ACTION_ICONS.delete,
                  },
                ]}
                onAction={() => write(list.filter((_, i) => i !== index))}
              />
            </div>
          </div>
          <div className="fieldset-row chart-tooltip-field-row">
            <PropertySelect
              label={t("chart.tooltipFieldAggregate")}
              value={line.aggregate ?? ""}
              options={[
                none,
                ...AGGREGATES.map(([value, key]) => ({ value, label: t(key) })),
              ]}
              translateOptions={false}
              onChange={(id) =>
                update(index, {
                  aggregate: (id ||
                    undefined) as ChartTooltipField["aggregate"],
                })
              }
            />
            <PropertySelect
              label={t("chart.tooltipFieldFormat")}
              value={line.format ?? ""}
              options={[
                { value: "", label: t("chart.formatAuto") },
                ...FORMATS.map(([value, key]) => ({ value, label: t(key) })),
              ]}
              translateOptions={false}
              onChange={(id) =>
                update(index, {
                  format: (id || undefined) as ChartTooltipField["format"],
                })
              }
            />
          </div>
          <div className="fieldset-row chart-tooltip-field-row">
            <PropertySelect
              label={t("chart.tooltipFieldDivideBy")}
              value={line.divideBy ?? ""}
              options={[none, ...fieldOptions(line.divideBy)]}
              translateOptions={false}
              onChange={(field) =>
                update(index, { divideBy: field || undefined })
              }
            />
          </div>
        </div>
      ))}
      {options.length > 0 && list.length < MAX ? (
        <div className="fieldset-row chart-tooltip-field-row">
          <PropertySelect
            label={t("chart.addTooltipField")}
            value=""
            options={[none, ...options]}
            translateOptions={false}
            onChange={(field) => {
              if (field) write([...list, { field }]);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
