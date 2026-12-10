import type { ChartSeriesConfig } from "@composition/rendering";
import type { ResolvedField } from "@composition/shared";
import { Button } from "react-aria-components/Button";
import { useI18n } from "@/i18n";
import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";
import { ACTION_ICONS } from "../../config/actionIcons";
import { useOwnedState } from "./useOwnedState";

/** 색 표 (`seriesConfig`) 아래 줄 — 인스턴스 고정 단추와 지금 데이터에 없는 항목 (휴면) 의 목록 · 삭제. */
export function ChartSeriesConfigFooter({
  elementId,
  configField,
  config,
  dormant,
  nameOf,
  isRefInstance,
  onPatch,
}: {
  elementId: string;
  configField: ResolvedField | undefined;
  config: ChartSeriesConfig[];
  dormant: readonly ChartSeriesConfig[];
  nameOf: (entry: ChartSeriesConfig) => string;
  isRefInstance?: boolean;
  onPatch: (patch: Record<string, unknown>, force?: readonly string[]) => void;
}) {
  const { t } = useI18n();
  const [showDormant, setShowDormant] = useOwnedState(elementId, false);
  const canPin = isRefInstance && configField && !configField.isOverridden;
  return (
    <>
      {canPin || dormant.length > 0 ? (
        <div className="chart-actions">
          {canPin && (
            <Button
              type="button"
              className="control-button"
              onPress={() =>
                onPatch({ seriesConfig: config }, ["seriesConfig"])
              }
            >
              {t("chart.pinToInstance")}
            </Button>
          )}
          {dormant.length > 0 && (
            <Button
              type="button"
              className="control-button"
              aria-expanded={showDormant}
              onPress={() => setShowDormant((value) => !value)}
            >
              {t("chart.dormantSeries")} ({dormant.length})
            </Button>
          )}
        </div>
      ) : null}
      {showDormant &&
        dormant.map((entry) => (
          <div key={entry.key} className="fieldset-row chart-field-row">
            <fieldset className="properties-aria chart-field">
              <legend className="fieldset-legend">{nameOf(entry)}</legend>
              <div className="react-aria-control react-aria-Group">
                <span className="chart-field-type">
                  {entry.label ?? nameOf(entry)}
                </span>
              </div>
            </fieldset>
            <div className="fieldset-actions actions-chart-field">
              <PropertyRowMenu
                label={`${nameOf(entry)} ${t("chart.rowActions")}`}
                items={[
                  {
                    id: "remove",
                    label: t("common.remove"),
                    icon: ACTION_ICONS.delete,
                  },
                ]}
                onAction={() =>
                  onPatch({
                    seriesConfig: config.filter(
                      (candidate) => candidate.key !== entry.key,
                    ),
                  })
                }
              />
            </div>
          </div>
        ))}
    </>
  );
}
