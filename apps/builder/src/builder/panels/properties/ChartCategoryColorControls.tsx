import { memo } from "react";
import {
  chartColorUsers,
  isChartCategoryIdentity,
  releaseChartColor,
  seriesTokenIndex,
  usedColorTokens,
  type ChartCategoryColorItem,
  type ChartSeriesConfig,
} from "@composition/rendering";
import type { ResolvedField } from "@composition/shared";
import { Button } from "react-aria-components/Button";
import { useI18n } from "@/i18n";
import { PropertySelect } from "../../components/property/PropertySelect";
import "./ChartAuthoringControls.css";
import { readSeriesConfig } from "./chartPresentationPatch";
import { ChartSeriesConfigFooter } from "./ChartSeriesConfigFooter";
import type { ChartPaletteChoices } from "./useChartPaletteChoices";
import { useOwnedState } from "./useOwnedState";

/** 한 번에 여는 범주 수 — 범주색 막대는 범주가 수천일 수 있다. */
const PAGE = 20;

const categoryOf = (entry: ChartSeriesConfig): string =>
  (JSON.parse(entry.key) as [string, string])[1];

/**
 * 범주색 Chart (pie · 시리즈 하나인 radial · `colorBy: "category"` 막대) 의 범주별 색 — 시리즈 표와 같은
 * `seriesConfig` 에 범주 identity 로 저장한다. 색만 정한다: 순서는 `sort`, 이름은 데이터가 정한다.
 * 색을 정한 범주만 저장한다 (항목의 순서에 뜻이 없다).
 */
export const ChartCategoryColorControls = memo(
  function ChartCategoryColorControls({
    elementId,
    fields,
    items,
    choices,
    isRefInstance,
    onPatch,
  }: {
    elementId: string;
    fields: ResolvedField[];
    items: readonly ChartCategoryColorItem[];
    choices: ChartPaletteChoices;
    isRefInstance?: boolean;
    onPatch: (
      patch: Record<string, unknown>,
      force?: readonly string[],
    ) => void;
  }) {
    const { t } = useI18n();
    const [limit, setLimit] = useOwnedState(elementId, PAGE);
    const configField = fields.find((field) => field.key === "seriesConfig");
    const config = readSeriesConfig(configField?.currentValue);
    const byKey = new Map(config.map((entry) => [entry.key, entry]));
    const ids = new Set(items.map((item) => item.id));
    const paletteLength = choices.swatchesWithDefault.length;
    const values = Object.fromEntries(
      fields.map((field) => [field.key, field.currentValue]),
    );
    const users = chartColorUsers(values, items, paletteLength);
    // 색을 정한 범주는 뒤에 있어도 늘 보인다.
    const shown = items.filter(
      (item, index) => index < limit || byKey.has(item.id),
    );
    // 범주가 팔레트보다 많으면 창 · 「기타」 묶음이 기본색 자리를 바꿀 수 있다 — 틀린 견본 대신 비운다.
    const knowsDefault = items.length <= paletteLength;
    const setColor = (id: string, colorToken: string) => {
      // 그 색을 정해 둔 다른 범주 · 레이어는 「기본」 으로 — 남는 색을 받는다.
      const released = releaseChartColor(
        values,
        colorToken,
        id,
        ids,
        paletteLength,
      );
      const rest = (released.seriesConfig ?? config).filter(
        (entry) => entry.key !== id,
      );
      onPatch({
        ...released,
        seriesConfig: colorToken ? [...rest, { key: id, colorToken }] : rest,
      });
    };
    return (
      <>
        {shown.map((item) => {
          const token = byKey.get(item.id)?.colorToken;
          return (
            <PropertySelect
              key={item.id}
              label={item.label}
              value={
                token !== undefined &&
                seriesTokenIndex(token, paletteLength) !== null
                  ? token
                  : ""
              }
              options={choices.options}
              grid
              gridSections={choices.gridSections}
              translateOptions={false}
              swatches={
                knowsDefault
                  ? choices.swatchesWithDefault[item.defaultIndex]
                  : choices.swatches
              }
              disabledKeys={usedColorTokens(users, item.id, paletteLength)}
              onChange={(value) => setColor(item.id, value)}
            />
          );
        })}
        {items.length > limit && (
          <div className="chart-actions">
            <Button
              type="button"
              className="control-button"
              onPress={() => setLimit((value) => value + PAGE)}
            >
              {t("chart.moreCategories")} ({items.length - limit})
            </Button>
          </div>
        )}
        <ChartSeriesConfigFooter
          elementId={elementId}
          configField={configField}
          config={config}
          dormant={config.filter(
            (entry) =>
              isChartCategoryIdentity(entry.key) && !ids.has(entry.key),
          )}
          nameOf={categoryOf}
          isRefInstance={isRefInstance}
          onPatch={onPatch}
        />
      </>
    );
  },
);
